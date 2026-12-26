import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { openRepository } from './db';
import type { Bill, CartLine, Customer, Repository, Shop } from './db/repository';
import { AppError, deviceLanguage, translate, type StringKey } from './i18n';
import { licence as licencePlugin, licenceSupported } from './licence/licence';
import type { Facts } from './licence/policy';
import { useLicence } from './licence/useLicence';
import { businessDate } from './domain/date';
import { AnalyticsScreen } from './screens/Analytics';
import { BillingScreen } from './screens/Billing';
import { CustomersScreen } from './screens/Customers';
import { DayEndScreen } from './screens/DayEnd';
import { ItemsScreen } from './screens/Items';
import { LicenceBanner, LicenceSheet } from './screens/Licence';
import { SignUp } from './screens/SignUp';
import { SettingsScreen } from './screens/Settings';
import { AppContext, type AppContextValue } from './ui/app-context';
import { OwnerGate } from './ui/OwnerGate';
import { HelpSheet } from './ui/HelpSheet';
import { listenForBack } from './ui/back';
import { checkForUpdate, updatesSupported, type AvailableUpdate } from './update/updater';
import { UpdatePrompt } from './update/UpdatePrompt';

const TABS = [
  { key: 'billing', icon: '🧾' },
  { key: 'items', icon: '🥕' },
  { key: 'customers', icon: '👥' },
  { key: 'dayEnd', icon: '🌙' },
  { key: 'analytics', icon: '📈' },
  { key: 'settings', icon: '⚙️' },
] as const;
type Tab = (typeof TABS)[number]['key'];

// Module-level so that React StrictMode's double effect cannot open or seed twice.
interface Opened { repo: Repository; shop: Shop; facts: Facts | null }
let opening: Promise<Opened> | undefined;
const open = () =>
  (opening ??= openRepository().then(async (repo) => {
    const shop = await repo.init(deviceLanguage(navigator.language));
    const facts = licenceSupported() ? await licencePlugin.begin(await repo.hasBills()) : null;
    return { repo, shop, facts };
  }));

/** The day on which an already working shop put off the sign-up. It is asked again the next day. */
const ASKED = 'signUpLater';

export function App() {
  const [ready, setReady] = useState<Opened | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  useEffect(() => {
    open().then(setReady, (e: unknown) => {
      console.error(e);
      setFailure(e instanceof Error ? e.message : String(e));
    });
  }, []);

  const lang = deviceLanguage(navigator.language);
  if (failure) {
    return <div className="splash" role="alert"><p>{translate(lang, 'errStart')}</p><small>{failure}</small></div>;
  }
  if (!ready) return <div className="splash"><img src="/logo.svg" alt="Connect2Soft" width="112" height="112" />{translate(lang, 'loading')}</div>;
  return <Shell repo={ready.repo} initialShop={ready.shop} initialFacts={ready.facts} />;
}

function Shell({ repo, initialShop, initialFacts }: { repo: Repository; initialShop: Shop; initialFacts: Facts | null }) {
  const [shop, setShop] = useState(initialShop);
  const [tab, setTab] = useState<Tab>('billing');
  // Lives here so that an unfinished bill survives switching screens.
  const [cart, setCart] = useState<CartLine[]>([]);
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [savedBill, setSavedBill] = useState<Bill | null>(null);
  const [update, setUpdate] = useState<AvailableUpdate | null>(null);
  const [helping, setHelping] = useState(false);
  const licence = useLicence(initialFacts);
  const [licensing, setLicensing] = useState(false);
  const [later, setLater] = useState(() => localStorage.getItem(ASKED) === businessDate());
  const [message, setMessage] = useState<{ text: string; kind: 'ok' | 'error' } | null>(null);
  const timer = useRef<number>(undefined);
  const lang = shop.language;

  const toast = useCallback((text: string, kind: 'ok' | 'error' = 'ok') => {
    window.clearTimeout(timer.current);
    setMessage({ text, kind });
    timer.current = window.setTimeout(() => setMessage(null), kind === 'ok' ? 1800 : 4000);
  }, []);

  const context = useMemo<AppContextValue>(() => {
    const t = (key: StringKey) => translate(lang, key);
    return {
      repo, shop, licence, lang, t, toast,
      updateShop: async (next) => {
        await repo.updateShop(next);
        setShop(next);
      },
      replaceShop: (next) => {
        setCart([]);
        setCustomer(null);
        setSavedBill(null);
        setShop(next);
      },
      attempt: async (action) => {
        try {
          await action();
          return true;
        } catch (e) {
          if (!(e instanceof AppError)) console.error(e);
          toast(t(e instanceof AppError ? e.key : 'errGeneric'), 'error');
          return false;
        }
      },
    };
  }, [repo, shop, licence, lang, toast]);

  useEffect(() => void (document.documentElement.lang = lang), [lang]);

  // Once per launch, in the background. Billing never waits for it, and offline is not an error.
  useEffect(() => {
    if (updatesSupported()) checkForUpdate().then(setUpdate, (e) => console.warn('Update check skipped', e));
  }, []);
  const closeUpdate = useCallback(() => setUpdate(null), []);
  const midBill = tab === 'billing' && (cart.length > 0 || savedBill !== null);

  const tabRef = useRef(tab);
  tabRef.current = tab;
  useEffect(() => listenForBack(() => {
    if (tabRef.current === 'billing') return false;
    setTab('billing');
    return true;
  }), []);

  const { mode, askLater } = licence.standing;
  const toastView = message && <div className={`toast ${message.kind}`} role="status">{message.text}</div>;
  if (mode === 'signup' || (askLater && !later && !midBill)) {
    return (
      <AppContext.Provider value={context}>
        <SignUp onDone={setLicensing} onLater={askLater ? () => {
          localStorage.setItem(ASKED, businessDate());
          setLater(true);
        } : undefined} />
        {update && <UpdatePrompt update={update} onLater={closeUpdate} />}
        {toastView}
      </AppContext.Provider>
    );
  }

  return (
    <AppContext.Provider value={context}>
      <header className="topbar">
        <h1>{context.t(tab)}</h1>
        <span>{shop.name}</span>
        <button aria-label={context.t('help')} onClick={() => setHelping(true)}>?</button>
      </header>
      <LicenceBanner onOpen={() => setLicensing(true)} />
      <main key={tab + shop.id}>
        {tab === 'billing' && <BillingScreen cart={cart} setCart={setCart} customer={customer} setCustomer={setCustomer} savedBill={savedBill} setSavedBill={setSavedBill} />}
        {tab === 'items' && <ItemsScreen />}
        {tab === 'customers' && <CustomersScreen />}
        {tab === 'dayEnd' && <DayEndScreen />}
        {tab === 'analytics' && <OwnerGate><AnalyticsScreen /></OwnerGate>}
        {tab === 'settings' && <OwnerGate><SettingsScreen onUpdate={setUpdate} /></OwnerGate>}
      </main>
      <nav>
        {TABS.map(({ key, icon }) => (
          <button key={key} aria-current={tab === key ? 'page' : undefined} onClick={() => setTab(key)}>
            <span aria-hidden="true">{icon}</span>
            {context.t(key)}
          </button>
        ))}
      </nav>
      {licensing && <LicenceSheet onClose={() => setLicensing(false)} />}
      {helping && <HelpSheet onClose={() => setHelping(false)} />}
      {/* Never interrupts a customer's bill, even when the update is required. */}
      {update && !midBill && <UpdatePrompt update={update} onLater={closeUpdate} />}
      {toastView}
    </AppContext.Provider>
  );
}
