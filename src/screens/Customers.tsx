import QRCode from 'qrcode';
import { useEffect, useState } from 'react';
import type { Customer, PayMode } from '../db/repository';
import { normalizeCustomerCode, normalizePhone, qrPayload } from '../domain/customer';
import { formatRupees, parseRupees } from '../domain/money';
import { useApp } from '../ui/app-context';
import { Amount, Choice, Field, Sheet, useBusy, useLoad } from '../ui/components';

/** Finds by QR code (exact), full phone in any format (exact), or part of a name or number. */
function find(customers: Customer[], text: string): Customer[] {
  const code = normalizeCustomerCode(text);
  const byCode = code ? customers.filter((c) => c.customer_code === code) : [];
  if (byCode.length) return byCode;
  const phone = normalizePhone(text);
  if (phone) return customers.filter((c) => c.phone === phone);
  const q = text.trim().toLowerCase();
  return customers.filter((c) => c.name.toLowerCase().includes(q) || c.phone.includes(q));
}

/** Search + list + add. Used by the Credit screen and when choosing a customer for a bill. */
export function CustomerPicker({ onPick, refresh = 0 }: { onPick: (c: Customer) => void; refresh?: number }) {
  const { repo, shop, t, attempt } = useApp();
  const [customers, reload] = useLoad(() => repo.customers(shop.id), [repo, shop.id, refresh]);
  const [search, setSearch] = useState('');
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [busy, run] = useBusy();
  if (!customers) return <p className="muted">{t('loading')}</p>;
  const found = find(customers, search);

  const startAdding = () => {
    // Reuse what was typed in the search box.
    if (/^[\d+\s-]+$/.test(search)) setPhone(search);
    else setName(search);
    setAdding(true);
  };
  const add = () =>
    run(() => attempt(async () => {
      const customer = await repo.addCustomer(shop.id, name, phone);
      setAdding(false);
      setSearch('');
      setName('');
      setPhone('');
      await reload();
      onPick(customer);
    }));

  if (adding) {
    return (
      <div className="stack">
        <Field label={t('name')} value={name} onChange={(e) => setName(e.target.value)} />
        <Field label={t('phone')} type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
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
      <button onClick={startAdding}>＋ {t('addCustomer')}</button>
      {found.length === 0 && <p className="muted">{t('nothingHere')}</p>}
      <ul className="people">
        {found.map((c) => (
          <li key={c.id}>
            <button onClick={() => onPick(c)}>
              <span><b>{c.name}</b><small>{c.phone}</small></span>
              {c.due_paise > 0 && <b className="due">{t('due')} {formatRupees(c.due_paise)}</b>}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function CustomersScreen() {
  const { repo, shop, t } = useApp();
  const [open, setOpen] = useState<Customer | null>(null);
  const [version, setVersion] = useState(0);
  const [all] = useLoad(() => repo.customers(shop.id), [repo, shop.id, version]);
  return (
    <div className="stack">
      {all && <Amount label={t('totalDue')} value={formatRupees(all.reduce((n, c) => n + c.due_paise, 0))} strong />}
      <CustomerPicker onPick={setOpen} refresh={version} />
      {open && (
        <CustomerSheet customer={open} onClose={() => setOpen(null)}
          onPaid={() => {
            setVersion(version + 1);
            setOpen(null);
          }} />
      )}
    </div>
  );
}

function CustomerSheet({ customer, onClose, onPaid }: { customer: Customer; onClose: () => void; onPaid: () => void }) {
  const { repo, shop, t, toast, attempt } = useApp();
  const [qr, setQr] = useState('');
  const [text, setText] = useState('');
  const [mode, setMode] = useState<PayMode>('cash');
  const [busy, run] = useBusy();
  const amount = parseRupees(text);
  const ok = amount !== null && amount > 0 && amount <= customer.due_paise;

  useEffect(() => {
    void attempt(async () => setQr(await QRCode.toDataURL(qrPayload(customer), { width: 480, margin: 4, errorCorrectionLevel: 'M' })));
  }, [customer]);

  const collect = () =>
    run(async () => {
      if (ok && (await attempt(() => repo.collectCredit(shop.id, customer.id, amount, mode)))) {
        toast(t('saved'));
        onPaid();
      }
    });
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
      <figure className="qr">
        {qr && <img src={qr} alt={t('customerQr')} />}
        <figcaption>{customer.customer_code.replace(/(.{4})(?=.)/g, '$1-')}</figcaption>
      </figure>
    </Sheet>
  );
}
