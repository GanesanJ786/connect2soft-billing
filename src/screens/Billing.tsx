import { useState } from 'react';
import type { Bill, CartLine, PricedItem } from '../db/repository';
import { formatQty, formatRupees, lineTotal, parseQty } from '../domain/money';
import { itemName } from '../i18n';
import { useApp } from '../ui/app-context';
import { Field, Sheet, useLoad } from '../ui/components';
import { BillPreview } from './BillPreview';
import { PaymentSheet } from './PaymentSheet';

const isBelowCost = (i: PricedItem) => i.cost_paise !== null && i.price_paise !== null && i.price_paise < i.cost_paise;

export function BillingScreen({ cart, setCart, savedBill, setSavedBill }: {
  cart: CartLine[];
  setCart: (cart: CartLine[]) => void;
  savedBill: Bill | null;
  setSavedBill: (bill: Bill | null) => void;
}) {
  const { repo, shop, lang, t } = useApp();
  const [items] = useLoad(() => repo.items(shop.id), [repo, shop.id]);
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<PricedItem | null>(null);
  const [paying, setPaying] = useState(false);

  const query = search.trim().toLowerCase();
  const shown = (items ?? []).filter((i) =>
    [i.name_en, i.name_hi, i.name_ta].some((n) => n.toLowerCase().includes(query)));
  const subtotal = cart.reduce((sum, l) => sum + lineTotal(l.item.price_paise!, l.qtyMilli), 0);

  const setQty = (item: PricedItem, qtyMilli: number) => {
    const exists = cart.some((l) => l.item.id === item.id);
    if (qtyMilli === 0) setCart(cart.filter((l) => l.item.id !== item.id));
    else if (exists) setCart(cart.map((l) => (l.item.id === item.id ? { item, qtyMilli } : l)));
    else setCart([...cart, { item, qtyMilli }]);
    setEditing(null);
    setSearch('');
  };

  return (
    <div className="billing">
      <input className="search" type="search" placeholder={t('search')} aria-label={t('search')} value={search}
        onChange={(e) => setSearch(e.target.value)} />
      <div className="grid">
        {shown.map((i) => {
          const line = cart.find((l) => l.item.id === i.id);
          return (
            <button key={i.id} className={line ? 'tile picked' : 'tile'} disabled={!i.price_paise} onClick={() => setEditing(i)}>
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
                    <b>{formatRupees(lineTotal(l.item.price_paise!, l.qtyMilli))}</b>
                  </button>
                </li>
              ))}
            </ul>
            <div className="row">
              <button onClick={() => setCart([])}>{t('clearBill')}</button>
              <button className="primary grow" onClick={() => setPaying(true)}>{t('pay')} {formatRupees(subtotal)}</button>
            </div>
          </>
        )}
      </section>

      {editing && (
        <QuantitySheet item={editing} current={cart.find((l) => l.item.id === editing.id)?.qtyMilli}
          onSave={(q) => setQty(editing, q)} onClose={() => setEditing(null)} />
      )}
      {paying && (
        <PaymentSheet cart={cart} subtotal={subtotal} onClose={() => setPaying(false)}
          onSaved={(bill) => {
            setPaying(false);
            setCart([]);
            setSavedBill(bill);
          }} />
      )}
      {savedBill && <BillPreview bill={savedBill} onClose={() => setSavedBill(null)} />}
    </div>
  );
}

function QuantitySheet({ item, current, onSave, onClose }: {
  item: PricedItem;
  current: number | undefined;
  onSave: (qtyMilli: number) => void;
  onClose: () => void;
}) {
  const { lang, t } = useApp();
  const [text, setText] = useState(current ? formatQty(current) : '');
  const parsed = parseQty(text);
  const byWeight = item.unit === 'kg';
  const valid = parsed !== null && parsed > 0 && (byWeight || parsed % 1000 === 0);
  const quick = byWeight ? [250, 500, 750, 1000, 1500, 2000, 3000, 5000] : [1, 2, 3, 4, 5, 6, 10, 12].map((n) => n * 1000);
  return (
    <Sheet title={itemName(item, lang)} onClose={onClose}>
      <p>{formatRupees(item.price_paise!)} / {t(item.unit)}</p>
      {isBelowCost(item) && <p className="warn">⚠️ {t('belowCost')} ({t('cost')} {formatRupees(item.cost_paise!)})</p>}
      <div className="quick">
        {quick.map((q) => <button key={q} onClick={() => onSave(q)}>{formatQty(q)} {t(item.unit)}</button>)}
      </div>
      <Field label={`${t('quantity')} (${t(item.unit)})`} inputMode={byWeight ? 'decimal' : 'numeric'} value={text}
        bad={text !== '' && !valid} onChange={(e) => setText(e.target.value)} />
      <div className="row">
        {current !== undefined && <button className="danger" onClick={() => onSave(0)}>{t('remove')}</button>}
        <button className="primary grow" disabled={!valid} onClick={() => valid && onSave(parsed)}>
          {t('add')} {valid && formatRupees(lineTotal(item.price_paise!, parsed))}
        </button>
      </div>
    </Sheet>
  );
}
