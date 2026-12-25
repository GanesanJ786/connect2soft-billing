/**
 * All money is integer paise and all quantities are integer milli-units
 * (1000 = 1 kg, or 1 piece/bunch). Never do money arithmetic on rupee floats.
 */
export const MILLI = 1000;
/** ₹10,00,000. Large enough for a small shop, small enough to stay exact in a JS number. */
export const MAX_PAISE = 100_000_000;
/** 10,000 kg / pieces. */
export const MAX_QTY_MILLI = 10_000_000;

function parseDecimal(text: string, decimals: number): number | null {
  const m = /^(\d{0,9})(?:\.(\d*))?$/.exec(text.trim().replace(/,/g, ''));
  if (!m) return null;
  const whole = m[1] ?? '';
  const frac = m[2] ?? '';
  if (whole === '' && frac === '') return null;
  if (frac.length > decimals) return null;
  return Number(whole || '0') * 10 ** decimals + Number(frac.padEnd(decimals, '0') || '0');
}

/** "12.5" -> 1250. Returns null for anything that is not a clean non-negative amount. */
export function parseRupees(text: string): number | null {
  const paise = parseDecimal(text, 2);
  return paise === null || paise > MAX_PAISE ? null : paise;
}

/** "1.25" -> 1250 milli-units. */
export function parseQty(text: string): number | null {
  const qty = parseDecimal(text, 3);
  return qty === null || qty > MAX_QTY_MILLI ? null : qty;
}

export function formatRupees(paise: number): string {
  const abs = Math.abs(paise);
  const rupees = Math.floor(abs / 100).toLocaleString('en-IN');
  const rest = abs % 100;
  return `${paise < 0 ? '-' : ''}₹${rupees}${rest ? `.${String(rest).padStart(2, '0')}` : ''}`;
}

/** Value for an editable text field: 1250 -> "12.50", 1200 -> "12". */
export function paiseToInput(paise: number): string {
  return paise % 100 ? (paise / 100).toFixed(2) : String(paise / 100);
}

export function formatQty(qtyMilli: number): string {
  return String(qtyMilli / MILLI);
}

/** price per unit × quantity, rounded half-up to the nearest paisa. */
export function lineTotal(pricePaise: number, qtyMilli: number): number {
  assertAmount(pricePaise, 'price');
  if (!Number.isSafeInteger(qtyMilli) || qtyMilli <= 0 || qtyMilli > MAX_QTY_MILLI) {
    throw new Error('Invalid quantity');
  }
  return Math.floor((pricePaise * qtyMilli + MILLI / 2) / MILLI);
}

/**
 * "₹50 worth": the quantity to weigh, to the nearest gram. The customer pays
 * exactly the amount asked for; price × rounded grams could be a few paise off.
 */
export function qtyForAmount(pricePaise: number, amountPaise: number): number | null {
  assertAmount(pricePaise, 'price');
  assertAmount(amountPaise, 'line');
  if (pricePaise === 0) return null;
  const qty = Math.floor((amountPaise * MILLI * 2 + pricePaise) / (pricePaise * 2));
  return qty > 0 && qty <= MAX_QTY_MILLI ? qty : null;
}

export interface BillTotals {
  subtotal: number;
  discount: number;
  /** Signed adjustment that makes the total a whole rupee. */
  roundOff: number;
  total: number;
}

export function billTotals(lineTotals: number[], discount: number, roundToRupee: boolean): BillTotals {
  const subtotal = lineTotals.reduce((sum, n) => sum + n, 0);
  assertAmount(discount, 'discount');
  if (discount > subtotal) throw new Error('Discount is more than the bill');
  const net = subtotal - discount;
  const total = roundToRupee ? Math.floor((net + 50) / 100) * 100 : net;
  return { subtotal, discount, roundOff: total - net, total };
}

/** Whatever is not paid in cash or UPI goes on credit. Overpayment is rejected. */
export function creditDue(total: number, cash: number, upi: number): number {
  assertAmount(cash, 'cash');
  assertAmount(upi, 'UPI');
  const due = total - cash - upi;
  if (due < 0) throw new Error('Payment is more than the bill');
  return due;
}

export function assertAmount(paise: number, what: string): void {
  if (!Number.isSafeInteger(paise) || paise < 0 || paise > MAX_PAISE) {
    throw new Error(`Invalid ${what} amount`);
  }
}
