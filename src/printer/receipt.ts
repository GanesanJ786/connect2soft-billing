import type { Bill, Shop } from '../db/repository';
import { formatCustomerCode, qrPayload } from '../domain/customer';
import { formatQty, formatRupees } from '../domain/money';
import { upiLink } from '../domain/upi';
import { itemName, translate, type StringKey } from '../i18n';

/** Printer-neutral bill layout: drives the preview today and a real printer later. */
export type ReceiptLine =
  | { kind: 'text'; text: string; align: 'left' | 'center'; strong?: boolean }
  | { kind: 'pair'; left: string; right: string; strong?: boolean }
  | { kind: 'rule' }
  | { kind: 'qr'; use: 'upi' | 'customer'; data: string; caption: string; note?: string };

/**
 * What the customer still has to send by UPI for this bill: the UPI part, or
 * else the credit part. A cash bill gets no QR, so nobody pays twice.
 */
export function upiAmount(bill: Bill): number {
  if (bill.status === 'void') return 0;
  return bill.payments.find((p) => p.mode === 'upi')?.amount_paise ?? bill.credit_paise;
}

export function buildReceipt(shop: Shop, bill: Bill): ReceiptLine[] {
  const t = (key: StringKey) => translate(shop.language, key);
  const out: ReceiptLine[] = [];
  const text = (s: string, align: 'left' | 'center', strong?: boolean) => {
    if (s) out.push({ kind: 'text', text: s, align, strong });
  };
  const pair = (left: string, right: string, strong?: boolean) => out.push({ kind: 'pair', left, right, strong });
  const rule = () => out.push({ kind: 'rule' });

  text(shop.name, 'center', true);
  text(shop.address, 'center');
  text(shop.phone, 'center');
  if (bill.status === 'void') text(`*** ${t('cancelled')} ***`, 'center', true);
  rule();
  pair(
    `${t('billNo')}: ${bill.bill_no}`,
    new Date(bill.created_at).toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' }),
  );
  if (bill.customer_name) text(`${t('customer')}: ${bill.customer_name}`, 'left');
  rule();
  for (const l of bill.lines) {
    text(itemName(l, shop.language), 'left');
    pair(`  ${formatQty(l.qty_milli)} ${t(l.unit)} × ${formatRupees(l.price_paise)}`, formatRupees(l.line_total_paise));
  }
  rule();
  if (bill.discount_paise || bill.round_off_paise) pair(t('subtotal'), formatRupees(bill.subtotal_paise));
  if (bill.discount_paise) pair(t('discount'), formatRupees(-bill.discount_paise));
  if (bill.round_off_paise) pair(t('roundOff'), formatRupees(bill.round_off_paise));
  pair(t('total'), formatRupees(bill.total_paise), true);
  for (const p of bill.payments) pair(t(p.mode), formatRupees(p.amount_paise));
  if (bill.credit_paise) pair(t('credit'), formatRupees(bill.credit_paise), true);
  rule();
  const due = upiAmount(bill);
  if (shop.upi_id && due > 0) {
    const data = upiLink({ upiId: shop.upi_id, shopName: shop.name, amountPaise: due, note: `Bill ${bill.bill_no}` });
    out.push({ kind: 'qr', use: 'upi', data, caption: `${t('scanToPay')} ${formatRupees(due)}`, note: shop.upi_id });
    rule();
  }
  text(t('thankYou'), 'center');
  if (bill.customer_code && bill.status === 'completed') {
    rule();
    out.push(customerQr({ customer_code: bill.customer_code }, t('showNextTime')));
  }
  return out;
}

const customerQr = (customer: { customer_code: string }, caption: string): ReceiptLine =>
  ({ kind: 'qr', use: 'customer', data: qrPayload(customer), caption, note: formatCustomerCode(customer.customer_code) });

/** A card the customer can keep. The QR itself holds only the code. */
export function buildCustomerCard(shop: Shop, customer: { name: string; customer_code: string }): ReceiptLine[] {
  return [
    { kind: 'text', text: shop.name, align: 'center', strong: true },
    { kind: 'text', text: customer.name, align: 'center' },
    customerQr(customer, translate(shop.language, 'showNextTime')),
  ];
}
