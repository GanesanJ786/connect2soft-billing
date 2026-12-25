import { useState } from 'react';
import type { PricedItem, Unit } from '../db/repository';
import { businessDate } from '../domain/date';
import { paiseToInput, parseRupees } from '../domain/money';
import { itemName } from '../i18n';
import { useApp } from '../ui/app-context';
import { Choice, Field, Sheet, useBusy, useLoad } from '../ui/components';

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
  const [items, reload] = useLoad(() => repo.items(shop.id), [repo, shop.id]);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [adding, setAdding] = useState(false);
  const [busy, run] = useBusy();
  if (!items) return <p className="muted">{t('loading')}</p>;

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
          const margin = c.price && c.cost !== null ? Math.round(((c.price - c.cost) / c.price) * 100) : null;
          return (
            <li key={i.id}>
              <div className="name">
                <b>{itemName(i, lang)}</b>
                <small>
                  {t(i.unit)}
                  {margin !== null && <span className={margin < 0 ? 'neg' : ''}> · {t('margin')} {margin}%{margin < 0 && ` ⚠️ ${t('belowCost')}`}</span>}
                </small>
              </div>
              <Field label={`${t('cost')} ₹`} inputMode="decimal" value={d.cost} bad={c.costBad} onChange={(e) => edit(i, { cost: e.target.value })} />
              <Field label={`${t('price')} ₹`} inputMode="decimal" value={d.price} bad={c.priceBad} onChange={(e) => edit(i, { price: e.target.value })} />
            </li>
          );
        })}
      </ul>
      <button className="primary big sticky" disabled={busy} onClick={save}>{t('saveToday')}</button>
      {adding && <AddItemSheet onClose={() => setAdding(false)} onAdded={reload} />}
    </div>
  );
}

function AddItemSheet({ onClose, onAdded }: { onClose: () => void; onAdded: () => Promise<void> }) {
  const { repo, shop, t, attempt } = useApp();
  const [item, setItem] = useState<{ en: string; hi: string; ta: string; unit: Unit }>({ en: '', hi: '', ta: '', unit: 'kg' });
  const [busy, run] = useBusy();
  const save = () =>
    run(async () => {
      if (await attempt(() => repo.addItem(shop, item))) {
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
      <button className="primary big" disabled={busy} onClick={save}>{t('save')}</button>
    </Sheet>
  );
}
