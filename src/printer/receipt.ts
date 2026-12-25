import type { Bill, Shop } from '../db/repository';
import { formatQty, formatRupees } from '../domain/money';
import { itemName, translate, type StringKey } from '../i18n';

/** Printer-neutral bill layout: drives the preview today and a real printer later. */
export type ReceiptLine =
  | { kind: 'text'; text: string; align: 'left' | 'center'; strong?: boolean }
  | { kind: 'pair'; left: string; right: string; strong?: boolean }
  | { kind: 'rule' };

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
  text(t('thankYou'), 'center');
  return out;
}
