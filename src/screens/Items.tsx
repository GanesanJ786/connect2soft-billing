import { useState } from 'react';
import type { ItemStats, PricedItem, Unit } from '../db/repository';
import { businessDate } from '../domain/date';
import { formatQty, paiseToInput, parseQty, parseRupees } from '../domain/money';
import { itemName } from '../i18n';
import { useApp } from '../ui/app-context';
import { Amount, Choice, Field, Sheet, useBusy, useLoad } from '../ui/components';

interface Draft { price: string; cost: string }

const toDraft = (i: PricedItem): Draft => ({
  price: i.price_paise === null ? '' : paiseToInput(i.price_paise),
  cost: i.cost_paise === null ? '' : paiseToInput(i.cost_paise),
});

function check(d: Draft) {
  const blank = d.price.trim() === '' && d.cost.trim() === '';
  const price = parseRupees(d.price);
  const cost = d.cost.trim() === '' ? null : parseRupees(d.cost);
  const priceBad = !blank && !price;
  const costBad = d.cost.trim() !== '' && cost === null;
  return { blank, price, cost, priceBad, costBad, ok: !priceBad && !costBad };
}

export function ItemsScreen() {
  const { repo, shop, lang, t, toast, attempt } = useApp();
  const [data, reload] = useLoad(async () => ({
    items: await repo.items(shop.id),
    deleted: await repo.deletedItems(shop.id),
    stats: new Map((await repo.itemStats(shop.id)).map((s) => [s.item_id, s])),
  }), [repo, shop.id]);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [adding, setAdding] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [busy, run] = useBusy();
  if (!data) return <p className="muted">{t('loading')}</p>;
  const { items, deleted, stats } = data;
  const opened = items.find((i) => i.id === openId);

  const draftOf = (i: PricedItem) => drafts[i.id] ?? toDraft(i);
  const edit = (i: PricedItem, change: Partial<Draft>) => setDrafts({ ...drafts, [i.id]: { ...draftOf(i), ...change } });

  const save = () =>
    run(async () => {
      const rows = items.map((i) => ({ itemId: i.id, ...check(draftOf(i)) }));
      if (rows.some((r) => !r.ok)) return toast(t('errPrice'), 'error');
      const priced = rows.flatMap((r) => (r.blank || !r.price ? [] : [{ itemId: r.itemId, price: r.price, cost: r.cost }]));
      if (await attempt(() => repo.savePrices(shop.id, priced))) {
        await reload();
        setDrafts({});
        toast(t('saved'));
      }
    });

  return (
    <div className="stack">
      {items.some((i) => i.price_date !== businessDate()) && <p className="warn">⚠️ {t('oldPrices')}</p>}
      <button onClick={() => setAdding(true)}>＋ {t('addItem')}</button>
      <ul className="prices">
        {items.map((i) => {
          const d = draftOf(i);
          const c = check(d);
          const s = stats.get(i.id)!;
          const margin = c.price && c.cost !== null ? Math.round(((c.price - c.cost) / c.price) * 100) : null;
          return (
            <li key={i.id}>
              <button className="name" onClick={() => setOpenId(i.id)}>
                <b>{itemName(i, lang)} ›</b>
                <small>
                  {t(i.unit)}
                  {margin !== null && <span className={margin < 0 ? 'neg' : ''}> · {t('margin')} {margin}%{margin < 0 && ` ⚠️ ${t('belowCost')}`}</span>}
                </small>
                <small>
                  {t('sold')} {formatQty(s.sold_total)}
                  {s.left_milli !== null && <span className={s.left_milli < 0 ? 'neg' : ''}> · {t('stockLeft')} {formatQty(s.left_milli)}</span>}
                </small>
              </button>
              <Field label={`${t('cost')} ₹`} inputMode="decimal" value={d.cost} bad={c.costBad} onChange={(e) => edit(i, { cost: e.target.value })} />
              <Field label={`${t('price')} ₹`} inputMode="decimal" value={d.price} bad={c.priceBad} onChange={(e) => edit(i, { price: e.target.value })} />
            </li>
          );
        })}
      </ul>
      {deleted.length > 0 && (
        <details className="card">
          <summary>{t('deletedItems')} ({deleted.length})</summary>
          {deleted.map((i) => (
            <div key={i.id} className="amount">
              <span>{itemName(i, lang)}</span>
              <button disabled={busy} onClick={() => run(async () => {
                if (await attempt(() => repo.setItemActive(shop.id, i.id, true))) await reload();
              })}>{t('putBack')}</button>
            </div>
          ))}
        </details>
      )}
      <button className="primary big sticky" disabled={busy} onClick={save}>{t('saveToday')}</button>
      {adding && <AddItemSheet onClose={() => setAdding(false)} onAdded={reload} />}
      {opened && <ItemSheet item={opened} stats={stats.get(opened.id)!} onClose={() => setOpenId(null)} onChanged={reload} />}
    </div>
  );
}

function ItemSheet({ item, stats, onClose, onChanged }: {
  item: PricedItem;
  stats: ItemStats;
  onClose: () => void;
  onChanged: () => Promise<void>;
}) {
  const { repo, shop, lang, t, toast, attempt } = useApp();
  const [kind, setKind] = useState<'in' | 'out'>('in');
  const [text, setText] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [busy, run] = useBusy();
  const qty = (milli: number) => `${formatQty(milli)} ${t(item.unit)}`;

  const saveStock = () =>
    run(async () => {
      if (await attempt(() => repo.addStock(shop.id, item, kind, parseQty(text) ?? 0))) {
        await onChanged();
        setText('');
        toast(t('saved'));
      }
    });
  const remove = () =>
    run(async () => {
      if (await attempt(() => repo.setItemActive(shop.id, item.id, false))) {
        onClose();
        await onChanged();
      }
    });

  return (
    <Sheet title={itemName(item, lang)} onClose={onClose}>
      <div>
        <Amount label={t('soldToday')} value={qty(stats.sold_today)} />
        <Amount label={t('soldTotal')} value={qty(stats.sold_total)} />
        {stats.stock_milli !== null && <Amount label={t('stockTotal')} value={qty(stats.stock_milli)} />}
        {stats.left_milli !== null && <Amount strong label={t('stockLeft')} value={qty(stats.left_milli)} />}
      </div>
      <Choice<'in' | 'out'> value={kind} onChange={setKind}
        options={[{ value: 'in', label: t('stockIn') }, { value: 'out', label: t('stockOut') }]} />
      {kind === 'out' && <p className="muted">{t('stockOutHint')}</p>}
      <Field label={`${t('quantity')} (${t(item.unit)})`} inputMode="decimal" value={text} onChange={(e) => setText(e.target.value)} />
      <button className="primary big" disabled={busy || !text.trim()} onClick={saveStock}>{t('save')}</button>
      {deleting ? (
        <>
          <p className="warn">{t('deleteItemHint')}</p>
          <div className="row">
            <button onClick={() => setDeleting(false)}>{t('close')}</button>
            <button className="danger grow" disabled={busy} onClick={remove}>{t('deleteItem')}</button>
          </div>
        </>
      ) : <button onClick={() => setDeleting(true)}>🗑️ {t('deleteItem')}</button>}
    </Sheet>
  );
}

function AddItemSheet({ onClose, onAdded }: { onClose: () => void; onAdded: () => Promise<void> }) {
  const { repo, shop, t, attempt } = useApp();
  const [item, setItem] = useState<{ en: string; hi: string; ta: string; unit: Unit }>({ en: '', hi: '', ta: '', unit: 'kg' });
  const [stock, setStock] = useState('');
  const [busy, run] = useBusy();
  const save = () =>
    run(async () => {
      if (await attempt(() => repo.addItem(shop, item, stock.trim() ? parseQty(stock) ?? 0 : null))) {
        await onAdded();
        onClose();
      }
    });
  return (
    <Sheet title={t('addItem')} onClose={onClose}>
      <Field label={t('nameEn')} value={item.en} onChange={(e) => setItem({ ...item, en: e.target.value })} />
      <Field label={t('nameHi')} value={item.hi} onChange={(e) => setItem({ ...item, hi: e.target.value })} />
      <Field label={t('nameTa')} value={item.ta} onChange={(e) => setItem({ ...item, ta: e.target.value })} />
      <Choice<Unit> value={item.unit} onChange={(unit) => setItem({ ...item, unit })}
        options={(['kg', 'piece', 'bunch'] as const).map((u) => ({ value: u, label: t(u) }))} />
      <Field label={`${t('stockTotal')} (${t(item.unit)}, ${t('optional')})`} inputMode="decimal" value={stock} onChange={(e) => setStock(e.target.value)} />
      <button className="primary big" disabled={busy} onClick={save}>{t('save')}</button>
    </Sheet>
  );
}
