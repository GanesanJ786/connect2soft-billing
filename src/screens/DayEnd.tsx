import { useState } from 'react';
import type { Bill } from '../db/repository';
import { businessDate } from '../domain/date';
import { formatRupees, parseRupees } from '../domain/money';
import { useApp } from '../ui/app-context';
import { BillPreview } from './BillPreview';
import { backupIsDue } from '../ui/backup-file';
import { Amount, Field, useLoad } from '../ui/components';

export function DayEndScreen() {
  const { repo, shop, t, toast, attempt } = useApp();
  const [open, setOpen] = useState<Bill | null>(null);
  const [date, setDate] = useState(businessDate);
  const [countedText, setCounted] = useState('');
  const [bills, reloadBills] = useLoad(() => repo.billsOn(shop.id, date), [repo, shop.id, date]);
  const [day, reloadDay] = useLoad(() => repo.dayEnd(shop.id, date), [repo, shop.id, date]);
  const counted = parseRupees(countedText);
  const gap = day && counted !== null ? counted - day.cashExpected : null;
  return (
    <div className="stack">
      <Field label={t('date')} type="date" value={date} max={businessDate()} onChange={(e) => e.target.value && setDate(e.target.value)} />
      {day && (
        <>
          <section className="card">
            <Amount label={t('sales')} value={formatRupees(day.sales)} strong />
            <Amount label={t('bills')} value={String(day.bills)} />
            <Amount label={t('cash')} value={formatRupees(day.cash)} />
            <Amount label={t('upi')} value={formatRupees(day.upi)} />
            <Amount label={t('creditGiven')} value={formatRupees(day.creditGiven)} />
          </section>
          <section className="card">
            <Amount label={`${t('creditCollected')} (${t('cash')})`} value={formatRupees(day.collectedCash)} />
            <Amount label={`${t('creditCollected')} (${t('upi')})`} value={formatRupees(day.collectedUpi)} />
          </section>
          <section className="card">
            <Amount label={t('cashExpected')} value={formatRupees(day.cashExpected)} strong />
            <p className="muted">{t('cashHint')}</p>
            <Field label={`${t('cashCounted')} ₹`} inputMode="decimal" value={countedText}
              bad={countedText !== '' && counted === null} onChange={(e) => setCounted(e.target.value)} />
            {gap !== null && (
              <p className={gap === 0 ? 'good' : 'warn'} role="status">
                {gap === 0 ? `✓ ${t('matches')}` : `⚠️ ${t(gap < 0 ? 'short' : 'extra')} ${formatRupees(Math.abs(gap))}`}
              </p>
            )}
          </section>
          {backupIsDue() && <p className="warn">💾 {t('backupDue')}</p>}
        </>
      )}
      {bills && bills.length > 0 && (
        <section className="card">
          <h2>{t('bills')}</h2>
          <ul className="bills">
            {bills.map((b) => (
              <li key={b.id}>
                <button className={b.status} onClick={() => void attempt(async () => setOpen(await repo.bill(b.id)))}>
                  <span>#{b.bill_no} · {new Date(b.created_at).toLocaleTimeString('en-IN', { timeStyle: 'short' })}{b.customer_name && ` · ${b.customer_name}`}</span>
                  <b>{b.status === 'void' && <small>{t('cancelled')} </small>}<span>{formatRupees(b.total_paise)}</span></b>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {open && (
        <BillPreview bill={open} onClose={() => setOpen(null)}
          onVoided={() => {
            setOpen(null);
            toast(t('cancelled'));
            void reloadBills();
            void reloadDay();
          }} />
      )}
    </div>
  );
}
