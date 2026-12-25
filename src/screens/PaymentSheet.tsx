import { useState } from 'react';
import type { Bill, CartLine, Customer } from '../db/repository';
import { billTotals, creditDue, formatRupees, parseRupees } from '../domain/money';
import { normalizeUpiId, upiLink } from '../domain/upi';
import { useApp } from '../ui/app-context';
import { Amount, Choice, Field, Sheet, useBusy } from '../ui/components';
import { CustomerChip } from '../ui/CustomerChip';
import { QrImage } from '../ui/QrImage';
import { ScanSheet } from '../ui/ScanSheet';
import { PickCustomerSheet } from './Customers';

type Method = 'cash' | 'upi' | 'credit' | 'split';

export function PaymentSheet({ cart, customer, setCustomer, subtotal, onClose, onSaved }: {
  cart: CartLine[];
  customer: Customer | null;
  setCustomer: (customer: Customer | null) => void;
  subtotal: number;
  onClose: () => void;
  onSaved: (bill: Bill) => void;
}) {
  const { repo, shop, t, attempt } = useApp();
  const [method, setMethod] = useState<Method>('cash');
  const [discountText, setDiscountText] = useState('');
  const [cashText, setCashText] = useState('');
  const [upiText, setUpiText] = useState('');
  const [finding, setFinding] = useState<'search' | 'scan' | null>(null);
  const [busy, run] = useBusy();

  const amount = (text: string) => (text.trim() === '' ? 0 : parseRupees(text));
  const discount = amount(discountText);
  const discountOk = discount !== null && discount <= subtotal;
  const totals = billTotals([subtotal], discountOk ? discount : 0, shop.round_to_rupee === 1);
  const cash = method === 'cash' ? totals.total : method === 'split' ? amount(cashText) : 0;
  const upi = method === 'upi' ? totals.total : method === 'split' ? amount(upiText) : 0;
  const paidOk = cash !== null && upi !== null && cash + upi <= totals.total;
  const credit = paidOk ? creditDue(totals.total, cash, upi) : 0;
  const needsCustomer = credit > 0 && !customer;

  const save = () =>
    run(() => attempt(async () => {
      if (!discountOk || !paidOk) return;
      onSaved(await repo.saveBill(shop, { lines: cart, customerId: customer?.id ?? null, discount, cash, upi }));
    }));

  const pick = (c: Customer) => {
    setCustomer(c);
    setFinding(null);
  };
  if (finding === 'scan') return <ScanSheet onFound={pick} onClose={() => setFinding(null)} />;
  if (finding === 'search') return <PickCustomerSheet onPick={pick} onScan={() => setFinding('scan')} onClose={() => setFinding(null)} />;
  return (
    <Sheet title={t('pay')} onClose={onClose}>
      <Amount label={t('total')} value={formatRupees(totals.total)} strong />
      {totals.roundOff !== 0 && <Amount label={t('roundOff')} value={formatRupees(totals.roundOff)} />}
      <Choice<Method> value={method} onChange={setMethod}
        options={(['cash', 'upi', 'credit', 'split'] as const).map((m) => ({ value: m, label: t(m) }))} />
      {method === 'split' && (
        <div className="row">
          <Field label={`${t('cash')} ₹`} inputMode="decimal" value={cashText} bad={!paidOk} onChange={(e) => setCashText(e.target.value)} />
          <Field label={`${t('upi')} ₹`} inputMode="decimal" value={upiText} bad={!paidOk} onChange={(e) => setUpiText(e.target.value)} />
        </div>
      )}
      <Field label={`${t('discount')} ₹`} inputMode="decimal" value={discountText} bad={!discountOk}
        onChange={(e) => setDiscountText(e.target.value)} />
      {paidOk && upi > 0 && (normalizeUpiId(shop.upi_id) ? (
        <figure className="qr">
          <QrImage data={upiLink({ upiId: shop.upi_id, shopName: shop.name, amountPaise: upi })} label={t('scanToPay')} />
          <figcaption>{t('scanToPay')} {formatRupees(upi)}</figcaption>
          <p className="muted">{t('upiCheck')}</p>
        </figure>
      ) : <p className="muted">{t('upiMissing')}</p>)}
      {customer ? <CustomerChip customer={customer} onChange={() => setFinding('search')} onRemove={() => setCustomer(null)} /> : (
        <div className="row">
          <button className="customer-pick grow" onClick={() => setFinding('search')}>
            👤 {t('chooseCustomer')}{method === 'credit' ? '' : ` (${t('optional')})`}
          </button>
          <button aria-label={t('scanQr')} onClick={() => setFinding('scan')}>📷</button>
        </div>
      )}
      {credit > 0 && <Amount label={t('creditGiven')} value={formatRupees(credit)} />}
      {needsCustomer && <p className="warn">{t('errCreditCustomer')}</p>}
      <button className="primary big" disabled={busy || !discountOk || !paidOk || needsCustomer} onClick={save}>
        {t('saveBill')}
      </button>
    </Sheet>
  );
}
