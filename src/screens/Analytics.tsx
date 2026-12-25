import { useState } from 'react';
import { businessDate, daysBefore } from '../domain/date';
import { formatQty, formatRupees } from '../domain/money';
import { itemName } from '../i18n';
import { useApp } from '../ui/app-context';
import { Amount, Choice, useLoad } from '../ui/components';

export function AnalyticsScreen() {
  const { repo, shop, lang, t } = useApp();
  const [days, setDays] = useState(1);
  const [data] = useLoad(() => {
    const today = businessDate();
    return repo.analytics(shop.id, days ? daysBefore(today, days - 1) : '2000-01-01', today);
  }, [repo, shop.id, days]);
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
    </div>
  );
}
