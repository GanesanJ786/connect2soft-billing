import { useState } from 'react';
import type { Customer, PayMode } from '../db/repository';
import { findCustomers } from '../domain/customer';
import { formatRupees, parseRupees } from '../domain/money';
import { useApp } from '../ui/app-context';
import { printer } from '../printer/printer';
import { buildCustomerCard } from '../printer/receipt';
import { ReceiptView } from '../ui/ReceiptView';
import { ScanSheet } from '../ui/ScanSheet';
import { Amount, Choice, Field, Sheet, useBusy, useLoad } from '../ui/components';

const showDate = (date: string) => date.split('-').reverse().join('/');

function ConsentChoice({ value, onChange }: { value: boolean; onChange: (agreed: boolean) => void }) {
  const { t } = useApp();
  return (
    <Choice<0 | 1> label={t('whatsappConsent')} value={value ? 1 : 0} onChange={(v) => onChange(v === 1)}
      options={[{ value: 0, label: t('no') }, { value: 1, label: t('yes') }]} />
  );
}

/** Search + list + add. Used by the Credit screen and when choosing a customer for a bill. */
export function CustomerPicker({ onPick, onScan, refresh = 0 }: { onPick: (c: Customer) => void; onScan: () => void; refresh?: number }) {
  const { repo, shop, t, attempt } = useApp();
  const [customers, reload] = useLoad(() => repo.customers(shop.id), [repo, shop.id, refresh]);
  const [search, setSearch] = useState('');
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [consent, setConsent] = useState(false);
  const [busy, run] = useBusy();
  if (!customers) return <p className="muted">{t('loading')}</p>;
  const found = findCustomers(customers, search);

  const startAdding = () => {
    // Reuse what was typed in the search box.
    if (/^[\d+\s-]+$/.test(search)) setPhone(search);
    else setName(search);
    setAdding(true);
  };
  const add = () =>
    run(() => attempt(async () => {
      const customer = await repo.addCustomer(shop.id, name, phone, consent);
      setAdding(false);
      setSearch('');
      setName('');
      setPhone('');
      setConsent(false);
      await reload();
      onPick(customer);
    }));

  if (adding) {
    return (
      <div className="stack">
        <Field label={t('name')} value={name} onChange={(e) => setName(e.target.value)} />
        <Field label={t('phone')} type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
        <ConsentChoice value={consent} onChange={setConsent} />
        <div className="row">
          <button onClick={() => setAdding(false)}>{t('close')}</button>
          <button className="primary grow" disabled={busy} onClick={add}>{t('save')}</button>
        </div>
      </div>
    );
  }
  return (
    <div className="stack">
      <input className="search" type="search" placeholder={t('findCustomer')} aria-label={t('findCustomer')} value={search}
        onChange={(e) => setSearch(e.target.value)} />
      <div className="row">
        <button className="grow" onClick={startAdding}>＋ {t('addCustomer')}</button>
        <button aria-label={t('scanQr')} onClick={onScan}>📷</button>
      </div>
      {found.length === 0 && <p className="muted">{t('nothingHere')}</p>}
      <ul className="people">
        {found.map((c) => (
          <li key={c.id}>
            <button onClick={() => onPick(c)}>
              <span>
                <b>{c.name}</b>
                <small>{c.phone}</small>
                {c.last_visit && <small>{t('lastVisit')} {showDate(c.last_visit)} · {t('totalPurchase')} {formatRupees(c.purchase_paise)}</small>}
              </span>
              {c.due_paise > 0 && <b className="due">{t('due')} {formatRupees(c.due_paise)}</b>}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function PickCustomerSheet({ onPick, onScan, onClose }: { onPick: (c: Customer) => void; onScan: () => void; onClose: () => void }) {
  const { t } = useApp();
  return <Sheet title={t('chooseCustomer')} onClose={onClose}><CustomerPicker onPick={onPick} onScan={onScan} /></Sheet>;
}

export function CustomersScreen() {
  const { repo, shop, t } = useApp();
  const [open, setOpen] = useState<Customer | null>(null);
  const [scanning, setScanning] = useState(false);
  const [version, setVersion] = useState(0);
  const [all] = useLoad(() => repo.customers(shop.id), [repo, shop.id, version]);
  return (
    <div className="stack">
      {all && <Amount label={t('totalDue')} value={formatRupees(all.reduce((n, c) => n + c.due_paise, 0))} strong />}
      <CustomerPicker onPick={setOpen} onScan={() => setScanning(true)} refresh={version} />
      {scanning && (
        <ScanSheet onClose={() => setScanning(false)}
          onFound={(c) => {
            setScanning(false);
            setOpen(c);
          }} />
      )}
      {open && (
        <CustomerSheet customer={open} onClose={() => setOpen(null)} onChanged={() => setVersion(version + 1)}
          onPaid={() => {
            setVersion(version + 1);
            setOpen(null);
          }} />
      )}
    </div>
  );
}

export function CustomerSheet({ customer, onClose, onChanged, onPaid }: {
  customer: Customer;
  onClose: () => void;
  onChanged?: () => void;
  onPaid: () => void;
}) {
  const { repo, shop, t, toast, attempt } = useApp();
  const [text, setText] = useState('');
  const [mode, setMode] = useState<PayMode>('cash');
  const [consent, setConsent] = useState(customer.whatsapp_consent === 1);
  const [bills] = useLoad(() => repo.customerBills(shop.id, customer.id), [repo, shop.id, customer.id]);
  const card = buildCustomerCard(shop, customer);
  const [busy, run] = useBusy();
  const amount = parseRupees(text);
  const ok = amount !== null && amount > 0 && amount <= customer.due_paise;

  const collect = () =>
    run(async () => {
      if (ok && (await attempt(() => repo.collectCredit(shop.id, customer.id, amount, mode)))) {
        toast(t('saved'));
        onPaid();
      }
    });
  const changeConsent = (agreed: boolean) =>
    run(async () => {
      if (await attempt(() => repo.setConsent(shop.id, customer.id, agreed))) {
        setConsent(agreed);
        onChanged?.();
      }
    });
  const printCard = () =>
    run(() => attempt(async () => {
      await printer.print({ receipt: card, paperWidthMm: shop.paper_width_mm });
      toast(t(printer.isMock ? 'mockPrinted' : 'saved'));
    }));
  return (
    <Sheet title={customer.name} onClose={onClose}>
      <p>{customer.phone}</p>
      <Amount label={t('due')} value={formatRupees(customer.due_paise)} strong />
      {customer.due_paise > 0 && (
        <div className="stack">
          <Field label={`${t('amount')} ₹`} inputMode="decimal" value={text} bad={text !== '' && !ok} onChange={(e) => setText(e.target.value)} />
          <Choice<PayMode> value={mode} onChange={setMode}
            options={[{ value: 'cash', label: t('cash') }, { value: 'upi', label: t('upi') }]} />
          <button className="primary big" disabled={busy || !ok} onClick={collect}>{t('collect')}</button>
        </div>
      )}
      <div>
        <Amount label={t('totalPurchase')} value={formatRupees(customer.purchase_paise)} />
        <Amount label={t('bills')} value={String(customer.visits)} />
        {customer.last_visit && <Amount label={t('lastVisit')} value={showDate(customer.last_visit)} />}
        <Amount label={t('points')} value={String(customer.points)} />
        <p className="muted">{t('pointsLater')}</p>
      </div>
      <ConsentChoice value={consent} onChange={changeConsent} />
      {bills && bills.length > 0 && (
        <details className="card">
          <summary>{t('recentBills')}</summary>
          {bills.map((b) => (
            <Amount key={b.id} label={`#${b.bill_no} · ${showDate(b.bill_date)}${b.status === 'void' ? ` · ${t('cancelled')}` : ''}`} value={formatRupees(b.total_paise)} />
          ))}
        </details>
      )}
      <ReceiptView receipt={card} widthMm={shop.paper_width_mm} />
      <button disabled={busy} onClick={printCard}>🖨️ {t('printCard')}</button>
    </Sheet>
  );
}
