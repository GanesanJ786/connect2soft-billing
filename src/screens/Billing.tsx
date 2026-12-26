import { useEffect, useState } from 'react';
import { cartLineTotal, type Bill, type CartLine, type Customer, type PricedItem } from '../db/repository';
import { formatQty, formatRupees, lineTotal, paiseToInput, parseQty, parseRupees, qtyForAmount } from '../domain/money';
import { itemName } from '../i18n';
import { useApp } from '../ui/app-context';
import { Choice, Field, Sheet, useLoad } from '../ui/components';
import { CustomerChip } from '../ui/CustomerChip';
import { ScanSheet } from '../ui/ScanSheet';
import { LicenceSheet } from './Licence';
import { BillPreview } from './BillPreview';
import { PickCustomerSheet } from './Customers';
import { PaymentSheet } from './PaymentSheet';

const isBelowCost = (i: PricedItem) => i.cost_paise !== null && i.price_paise !== null && i.price_paise < i.cost_paise;

export function BillingScreen({ cart, setCart, customer, setCustomer, savedBill, setSavedBill }: {
  cart: CartLine[];
  setCart: (cart: CartLine[]) => void;
  customer: Customer | null;
  setCustomer: (customer: Customer | null) => void;
  savedBill: Bill | null;
  setSavedBill: (bill: Bill | null) => void;
}) {
  const { repo, shop, lang, t, licence } = useApp();
  const [items] = useLoad(() => repo.items(shop.id), [repo, shop.id]);
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<PricedItem | null>(null);
  const [paying, setPaying] = useState(false);
  const [refused, setRefused] = useState(false);
  const [finding, setFinding] = useState<'search' | 'scan' | null>(null);
  const pick = (c: Customer) => {
    setCustomer(c);
    setFinding(null);
  };
  useEffect(() => {
    // The due may have been collected on the Credit screen in the meantime.
    let current = true;
    if (customer) repo.customer(shop.id, customer.id).then((c) => current && setCustomer(c), console.error);
    return () => void (current = false);
  }, []);

  const query = search.trim().toLowerCase();
  const shown = (items ?? []).filter((i) =>
    [i.name_en, i.name_hi, i.name_ta].some((n) => n.toLowerCase().includes(query)));
  const subtotal = cart.reduce((sum, l) => sum + cartLineTotal(l), 0);

  /** The licence is looked at only here, before the first item. A started bill can always be finished. */
  const tap = (item: PricedItem) => (cart.length === 0 && !licence.standing.canStartBill ? setRefused(true) : setEditing(item));

  /** `line` null removes the item. */
  const setLine = (item: PricedItem, line: CartLine | null) => {
    const exists = cart.some((l) => l.item.id === item.id);
    if (!line) setCart(cart.filter((l) => l.item.id !== item.id));
    else if (exists) setCart(cart.map((l) => (l.item.id === item.id ? line : l)));
    else setCart([...cart, line]);
    setEditing(null);
    setSearch('');
  };

  return (
    <div className="billing">
      <div className="row">
        <input className="search grow" type="search" placeholder={t('search')} aria-label={t('search')} value={search}
          onChange={(e) => setSearch(e.target.value)} />
        <button className="find" aria-label={t('scanQr')} onClick={() => setFinding('scan')}>📷</button>
        <button className="find" aria-label={t('chooseCustomer')} onClick={() => setFinding('search')}>👤</button>
      </div>
      {customer && <CustomerChip customer={customer} onChange={() => setFinding('search')} onRemove={() => setCustomer(null)} />}
      <div className="grid">
        {shown.map((i) => {
          const line = cart.find((l) => l.item.id === i.id);
          return (
            <button key={i.id} className={line ? 'tile picked' : 'tile'} disabled={!i.price_paise} onClick={() => tap(i)}>
              <b>{itemName(i, lang)}</b>
              {lang !== 'en' && <small>{i.name_en}</small>}
              <span>{i.price_paise ? `${formatRupees(i.price_paise)} / ${t(i.unit)}` : t('noPrice')}</span>
              {line && <em>{formatQty(line.qtyMilli)} {t(i.unit)}</em>}
            </button>
          );
        })}
      </div>

      <section className="cart">
        {cart.length === 0 ? <p className="muted">{t('tapItems')}</p> : (
          <>
            <ul>
              {cart.map((l) => (
                <li key={l.item.id}>
                  <button onClick={() => setEditing(l.item)}>
                    <span>{itemName(l.item, lang)} · {formatQty(l.qtyMilli)} {t(l.item.unit)}</span>
                    <b>{formatRupees(cartLineTotal(l))}</b>
                  </button>
                </li>
              ))}
            </ul>
            <div className="row">
              <button onClick={() => {
                setCart([]);
                setCustomer(null);
              }}>{t('clearBill')}</button>
              <button className="primary grow" onClick={() => setPaying(true)}>{t('pay')} {formatRupees(subtotal)}</button>
            </div>
          </>
        )}
      </section>

      {finding === 'scan' && <ScanSheet onFound={pick} onClose={() => setFinding(null)} />}
      {finding === 'search' && <PickCustomerSheet onPick={pick} onScan={() => setFinding('scan')} onClose={() => setFinding(null)} />}
      {editing && (
        <QuantitySheet item={editing} current={cart.find((l) => l.item.id === editing.id)}
          onSave={(line) => setLine(editing, line)} onClose={() => setEditing(null)} />
      )}
      {paying && (
        <PaymentSheet cart={cart} customer={customer} setCustomer={setCustomer} subtotal={subtotal} onClose={() => setPaying(false)}
          onSaved={(bill) => {
            licence.billSaved();
            setPaying(false);
            setCart([]);
            setCustomer(null);
            setSavedBill(bill);
          }} />
      )}
      {refused && <LicenceSheet onClose={() => setRefused(false)} />}
      {savedBill && <BillPreview bill={savedBill} onClose={() => setSavedBill(null)} />}
    </div>
  );
}

function QuantitySheet({ item, current, onSave, onClose }: {
  item: PricedItem;
  current: CartLine | undefined;
  onSave: (line: CartLine | null) => void;
  onClose: () => void;
}) {
  const { lang, t } = useApp();
  const price = item.price_paise!;
  const byWeight = item.unit === 'kg';
  const [mode, setMode] = useState<'qty' | 'amount'>(current?.amountPaise ? 'amount' : 'qty');
  const [text, setText] = useState(
    !current ? '' : current.amountPaise ? paiseToInput(current.amountPaise) : formatQty(current.qtyMilli),
  );

  const lineForAmount = (amountPaise: number | null): CartLine | null => {
    const qtyMilli = amountPaise ? qtyForAmount(price, amountPaise) : null;
    return qtyMilli ? { item, qtyMilli, amountPaise: amountPaise! } : null;
  };
  const lineForQty = (qtyMilli: number | null): CartLine | null =>
    qtyMilli && (byWeight || qtyMilli % 1000 === 0) ? { item, qtyMilli } : null;
  const line = mode === 'amount' ? lineForAmount(parseRupees(text)) : lineForQty(parseQty(text));

  const quick = byWeight ? [250, 500, 750, 1000, 1500, 2000, 3000, 5000] : [1, 2, 3, 4, 5, 6, 10, 12].map((n) => n * 1000);
  return (
    <Sheet title={itemName(item, lang)} onClose={onClose}>
      <p>{formatRupees(price)} / {t(item.unit)}</p>
      {isBelowCost(item) && <p className="warn">⚠️ {t('belowCost')} ({t('cost')} {formatRupees(item.cost_paise!)})</p>}
      {byWeight && (
        <Choice<'qty' | 'amount'> value={mode} options={[{ value: 'qty', label: t('byWeight') }, { value: 'amount', label: t('byAmount') }]}
          onChange={(m) => {
            setMode(m);
            setText('');
          }} />
      )}
      <div className="quick">
        {mode === 'amount'
          ? [10, 20, 30, 40, 50, 100, 200, 500].map((r) => <button key={r} onClick={() => setText(String(r))}>₹{r}</button>)
          : quick.map((q) => <button key={q} onClick={() => onSave({ item, qtyMilli: q })}>{formatQty(q)} {t(item.unit)}</button>)}
      </div>
      <Field label={mode === 'amount' ? `${t('amount')} ₹` : `${t('quantity')} (${t(item.unit)})`}
        inputMode={byWeight ? 'decimal' : 'numeric'} value={text} bad={text !== '' && !line} onChange={(e) => setText(e.target.value)} />
      {mode === 'amount' && line && (
        <p className="weigh" role="status">{t('weigh')}: <b>{formatQty(line.qtyMilli)} {t(item.unit)}</b></p>
      )}
      <div className="row">
        {current && <button className="danger" onClick={() => onSave(null)}>{t('remove')}</button>}
        <button className="primary grow" disabled={!line} onClick={() => line && onSave(line)}>
          {t('add')} {line && formatRupees(line.amountPaise ?? lineTotal(price, line.qtyMilli))}
        </button>
      </div>
    </Sheet>
  );
}
