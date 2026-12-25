import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { openRepository } from './db';
import type { Bill, CartLine, Customer, Repository, Shop } from './db/repository';
import { AppError, deviceLanguage, translate, type StringKey } from './i18n';
import { AnalyticsScreen } from './screens/Analytics';
import { BillingScreen } from './screens/Billing';
import { CustomersScreen } from './screens/Customers';
import { DayEndScreen } from './screens/DayEnd';
import { ItemsScreen } from './screens/Items';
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
let opening: Promise<{ repo: Repository; shop: Shop }> | undefined;
const open = () =>
  (opening ??= openRepository().then(async (repo) => ({
    repo,
    shop: await repo.init(deviceLanguage(navigator.language)),
  })));

export function App() {
  const [ready, setReady] = useState<{ repo: Repository; shop: Shop } | null>(null);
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
  return <Shell repo={ready.repo} initialShop={ready.shop} />;
}

function Shell({ repo, initialShop }: { repo: Repository; initialShop: Shop }) {
  const [shop, setShop] = useState(initialShop);
  const [tab, setTab] = useState<Tab>('billing');
  // Lives here so that an unfinished bill survives switching screens.
  const [cart, setCart] = useState<CartLine[]>([]);
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [savedBill, setSavedBill] = useState<Bill | null>(null);
  const [update, setUpdate] = useState<AvailableUpdate | null>(null);
  const [helping, setHelping] = useState(false);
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
      repo, shop, lang, t, toast,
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
  }, [repo, shop, lang, toast]);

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

  return (
    <AppContext.Provider value={context}>
      <header className="topbar">
        <h1>{context.t(tab)}</h1>
        <span>{shop.name}</span>
        <button aria-label={context.t('help')} onClick={() => setHelping(true)}>?</button>
      </header>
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
      {helping && <HelpSheet onClose={() => setHelping(false)} />}
      {/* Never interrupts a customer's bill, even when the update is required. */}
      {update && !midBill && <UpdatePrompt update={update} onLater={closeUpdate} />}
      {message && <div className={`toast ${message.kind}`} role="status">{message.text}</div>}
    </AppContext.Provider>
  );
}
