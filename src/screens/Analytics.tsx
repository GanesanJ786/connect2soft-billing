import { useState } from 'react';
import { businessDate, daysBefore } from '../domain/date';
import type { Customer } from '../db/repository';
import { formatQty, formatRupees } from '../domain/money';
import { itemName } from '../i18n';
import { useApp } from '../ui/app-context';
import { Amount, Choice, useLoad } from '../ui/components';
import { CustomerSheet } from './Customers';

export function AnalyticsScreen() {
  const { repo, shop, lang, t, attempt } = useApp();
  const [days, setDays] = useState(1);
  const [open, setOpen] = useState<Customer | null>(null);
  const [result, reload] = useLoad(async () => {
    const today = businessDate();
    const from = days ? daysBefore(today, days - 1) : '2000-01-01';
    return { sales: await repo.analytics(shop.id, from, today), people: await repo.customerAnalytics(shop.id, from, today) };
  }, [repo, shop.id, days]);
  const data = result?.sales;
  const people = result?.people;
  const show = (customerId: string) => void attempt(async () => setOpen(await repo.customer(shop.id, customerId)));
  return (
    <div className="stack">
      <Choice value={days} onChange={setDays}
        options={[{ value: 1, label: t('today') }, { value: 7, label: t('days7') }, { value: 30, label: t('days30') }, { value: 0, label: t('allTime') }]} />
      {data && (
        <>
          <div className="stats">
            <div className="card"><span>{t('sales')}</span><b>{formatRupees(data.sales)}</b></div>
            <div className="card"><span>{t('profit')}</span><b>{formatRupees(data.profit)}</b></div>
            <div className="card"><span>{t('bills')}</span><b>{data.bills}</b></div>
            <div className="card"><span>{t('averageBill')}</span><b>{formatRupees(data.averageBill)}</b></div>
          </div>
          {data.salesWithoutCost > 0 && <Amount label={`⚠️ ${t('noCost')}`} value={formatRupees(data.salesWithoutCost)} />}
          <section className="card">
            <h2>{t('profitByItem')}</h2>
            {data.items.length === 0 ? <p className="muted">{t('nothingHere')}</p> : (
              <table>
                <thead><tr><th>{t('item')}</th><th>{t('sales')}</th><th>{t('profit')}</th></tr></thead>
                <tbody>
                  {data.items.map((i) => (
                    <tr key={i.item_id}>
                      <td>{itemName(i, lang)}<small>{t('sold')} {formatQty(i.qty_milli)} {t(i.unit)}</small></td>
                      <td>{formatRupees(i.sales)}</td>
                      <td className={(i.profit ?? 0) < 0 ? 'neg' : ''}>{i.profit === null ? '–' : formatRupees(i.profit)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </>
      )}
      {people && (
        <>
          <section className="card">
            <Amount strong label={t('repeatCustomers')}
              value={people.active ? `${people.repeat} / ${people.active} (${Math.round((people.repeat / people.active) * 100)}%)` : '–'} />
            <h2>{t('topCustomers')}</h2>
            {people.top.length === 0 && <p className="muted">{t('nothingHere')}</p>}
            <ul className="bills">
              {people.top.map((c) => (
                <li key={c.id}><button onClick={() => show(c.id)}><span>{c.name} · {c.bills} {t('bills')}</span><b>{formatRupees(c.purchase)}</b></button></li>
              ))}
            </ul>
          </section>
          <section className="card">
            <h2>{t('creditAge')}</h2>
            {people.ageing.length === 0 && <p className="muted">{t('nothingHere')}</p>}
            <ul className="bills">
              {people.ageing.map((c) => (
                <li key={c.id}>
                  <button onClick={() => show(c.id)}>
                    <span>
                      {c.name}
                      <small>
                        {c.ages.map((amount, i) => amount > 0 && `${['0–7', '8–15', '16–30', '30+'][i]} ${t('days')}: ${formatRupees(amount)}`).filter(Boolean).join(' · ')}
                      </small>
                    </span>
                    <b className="due">{formatRupees(c.due)}</b>
                  </button>
                </li>
              ))}
            </ul>
          </section>
          <section className="card">
            <h2>{t('notVisited')}</h2>
            {people.notVisited.map((group, i) => (
              <details key={i}>
                <summary>{['7–14', '15–29', '30+'][i]} {t('days')} ({group.length})</summary>
                <ul className="bills">
                  {group.map((c) => (
                    <li key={c.id}><button onClick={() => setOpen(c)}><span>{c.name}</span><b>{formatRupees(c.purchase_paise)}</b></button></li>
                  ))}
                </ul>
              </details>
            ))}
          </section>
        </>
      )}
      {open && (
        <CustomerSheet customer={open} onClose={() => setOpen(null)} onChanged={() => void reload()}
          onPaid={() => {
            setOpen(null);
            void reload();
          }} />
      )}
    </div>
  );
}
