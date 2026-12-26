import { VEGETABLES } from '../data/vegetables';
import { newCustomerCode, normalizeCustomerCode, normalizePhone } from '../domain/customer';
import { ageCredit, type Ages } from '../domain/ageing';
import { businessDate, daysBetween } from '../domain/date';
import { pointsFor } from '../domain/loyalty';
import { assertAmount, billTotals, creditDue, lineTotal, MAX_QTY_MILLI, qtyForAmount } from '../domain/money';
import { hashSecret, isValidPin, LOCK_SECONDS, MAX_TRIES, newSalt } from '../domain/pin';
import { normalizeUpiId } from '../domain/upi';
import { AppError, type Lang } from '../i18n';
import { createBackup, joinCloud, restoreBackup, type BackupFile } from './backup';
import type { Database, SqlValue, Tx } from './database';

export type Unit = 'kg' | 'piece' | 'bunch';
export type PayMode = 'cash' | 'upi';

export interface Shop {
  id: string;
  shop_type: string;
  name: string;
  phone: string;
  address: string;
  language: Lang;
  round_to_rupee: 0 | 1;
  paper_width_mm: 58 | 80;
  /** Empty when the shop has not set one. */
  upi_id: string;
  /** Bill amount that earns one loyalty point. */
  paise_per_point: number;
}
export interface PricedItem {
  id: string;
  name_en: string;
  name_hi: string;
  name_ta: string;
  unit: Unit;
  price_paise: number | null;
  cost_paise: number | null;
  /** Date the price was last saved; before today means nobody confirmed it this morning. */
  price_date: string | null;
}
export interface ItemStats {
  item_id: string;
  sold_today: number;
  sold_total: number;
  /** Stock added less stock taken out. null when the shop has never entered stock for the item. */
  stock_milli: number | null;
  /** Below zero when more was sold than was entered; that never blocks a sale. */
  left_milli: number | null;
}
export interface Customer {
  id: string;
  customer_code: string;
  name: string;
  phone: string;
  /** The customer agreed to get bills on WhatsApp. */
  whatsapp_consent: 0 | 1;
  due_paise: number;
  points: number;
  visits: number;
  purchase_paise: number;
  /** Date of the latest bill, or null. Cancelled bills never count. */
  last_visit: string | null;
}
export interface CustomerAnalytics {
  /** Customers who bought in the period, and those of them with an earlier or second bill. */
  active: number;
  repeat: number;
  top: { id: string; name: string; purchase: number; bills: number }[];
  /** Last visit 7–14, 15–29 and 30+ days ago. */
  notVisited: [Customer[], Customer[], Customer[]];
  ageing: { id: string; name: string; due: number; ages: Ages }[];
}
export interface BillLine {
  item_id: string;
  name_en: string;
  name_hi: string;
  name_ta: string;
  unit: Unit;
  qty_milli: number;
  price_paise: number;
  line_total_paise: number;
}
export interface Bill {
  id: string;
  bill_no: number;
  bill_date: string;
  status: 'completed' | 'void';
  created_at: string;
  customer_id: string | null;
  customer_name: string | null;
  customer_phone: string | null;
  customer_code: string | null;
  whatsapp_consent: 0 | 1 | null;
  subtotal_paise: number;
  discount_paise: number;
  round_off_paise: number;
  total_paise: number;
  credit_paise: number;
  lines: BillLine[];
  payments: { mode: PayMode; amount_paise: number }[];
}
export interface CartLine {
  item: PricedItem;
  qtyMilli: number;
  /** Set when the customer asked for "₹50 worth": the line costs exactly this. */
  amountPaise?: number;
}

export const cartLineTotal = (l: CartLine): number => l.amountPaise ?? lineTotal(l.item.price_paise!, l.qtyMilli);

export interface BillSummary {
  id: string;
  bill_no: number;
  created_at: string;
  customer_name: string | null;
  total_paise: number;
  status: 'completed' | 'void';
}
export type PinResult = 'ok' | 'recovered' | 'wrong' | 'locked';
export interface NewBill {
  lines: CartLine[];
  customerId: string | null;
  discount: number;
  cash: number;
  upi: number;
}
export interface DayEnd {
  bills: number;
  sales: number;
  cash: number;
  upi: number;
  creditGiven: number;
  collectedCash: number;
  collectedUpi: number;
  cashExpected: number;
}
export interface ItemProfit {
  item_id: string;
  name_en: string;
  name_hi: string;
  name_ta: string;
  unit: Unit;
  qty_milli: number;
  sales: number;
  /** null when no cost was recorded for any sale of the item. */
  profit: number | null;
}
export interface Analytics {
  bills: number;
  sales: number;
  averageBill: number;
  profit: number;
  salesWithoutCost: number;
  items: ItemProfit[];
}

const DUE_SQL = `
  COALESCE((SELECT SUM(b.credit_paise) FROM bills b WHERE b.customer_id = c.id AND b.status = 'completed'), 0)
  - COALESCE((SELECT SUM(p.amount_paise) FROM credit_payments p WHERE p.customer_id = c.id), 0)`;

const CUSTOMER_SQL = `
  SELECT c.id, c.customer_code, c.name, c.phone, c.whatsapp_consent, ${DUE_SQL} AS due_paise,
         COALESCE((SELECT SUM(CASE e.kind WHEN 'earn' THEN e.points ELSE -e.points END)
           FROM loyalty_entries e LEFT JOIN bills b ON b.id = e.bill_id
           WHERE e.customer_id = c.id AND (b.id IS NULL OR b.status = 'completed')), 0) AS points,
         COALESCE(v.visits, 0) AS visits, COALESCE(v.purchase, 0) AS purchase_paise, v.last_visit
  FROM customers c LEFT JOIN (
    SELECT customer_id, COUNT(*) AS visits, SUM(total_paise) AS purchase, MAX(bill_date) AS last_visit
    FROM bills WHERE status = 'completed' AND customer_id IS NOT NULL GROUP BY customer_id) v ON v.customer_id = c.id`;

const id = () => {
  // randomUUID is missing on older Android WebViews; getRandomValues is not.
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6]! & 0x0f) | 0x40;
  b[8] = (b[8]! & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
};

function insert(tx: Tx, table: string, row: Record<string, SqlValue>): Promise<void> {
  const cols = Object.keys(row);
  return tx.run(
    `INSERT INTO ${table} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`,
    Object.values(row),
  );
}

function assertStock(unit: Unit, qtyMilli: number): void {
  const whole = unit === 'kg' || qtyMilli % 1000 === 0;
  if (!Number.isSafeInteger(qtyMilli) || qtyMilli <= 0 || qtyMilli > MAX_QTY_MILLI || !whole) throw new AppError('errQty');
}

export class Repository {
  /** `now` is injectable so that tests control the business date. */
  constructor(
    private readonly db: Database,
    private readonly now: () => Date = () => new Date(),
  ) {}

  /** Opens the shop, creating it with sample vegetables on first launch. */
  async init(language: Lang): Promise<Shop> {
    await this.db.migrate();
    const [existing] = await this.db.query<Shop>('SELECT * FROM shops ORDER BY created_at LIMIT 1');
    if (existing) return existing;

    const at = this.now().toISOString();
    const stamps = { created_at: at, updated_at: at };
    const shopId = id();
    const shopType = 'vegetable';
    await this.db.transaction(async (tx) => {
      await insert(tx, 'shops', { id: shopId, shop_type: shopType, name: 'My Vegetable Shop', language, ...stamps });
      for (const [i, v] of VEGETABLES.entries()) {
        const itemId = id();
        await insert(tx, 'items', {
          id: itemId, shop_id: shopId, shop_type: shopType,
          name_en: v.en, name_hi: v.hi, name_ta: v.ta, unit: v.unit, sort_order: i, ...stamps,
        });
        await insert(tx, 'daily_prices', {
          id: id(), shop_id: shopId, item_id: itemId, price_date: businessDate(this.now()),
          cost_paise: v.cost * 100, price_paise: v.price * 100, ...stamps,
        });
      }
    });
    return (await this.db.query<Shop>('SELECT * FROM shops WHERE id = ?', [shopId]))[0]!;
  }

  async updateShop(shop: Shop): Promise<void> {
    if (!shop.name.trim()) throw new AppError('errName');
    if (shop.upi_id.trim() && !normalizeUpiId(shop.upi_id)) throw new AppError('errUpiId');
    await this.db.transaction((tx) =>
      tx.run(
        `UPDATE shops SET name = ?, phone = ?, address = ?, language = ?, round_to_rupee = ?, paper_width_mm = ?, upi_id = ?, updated_at = ?
         WHERE id = ?`,
        [shop.name.trim(), shop.phone.trim(), shop.address.trim(), shop.language, shop.round_to_rupee,
          shop.paper_width_mm, shop.upi_id.trim(), this.now().toISOString(), shop.id],
      ),
    );
  }

  /** Whether this shop is already in use, also when every bill was cancelled. */
  async hasBills(): Promise<boolean> {
    return (await this.db.query('SELECT 1 FROM bills LIMIT 1')).length > 0;
  }

  /** Items with the most recent price on or before today. */
  items(shopId: string): Promise<PricedItem[]> {
    return this.db.query<PricedItem>(
      `SELECT i.id, i.name_en, i.name_hi, i.name_ta, i.unit, p.price_paise, p.cost_paise, p.price_date
       FROM items i
       LEFT JOIN daily_prices p ON p.id = (
         SELECT d.id FROM daily_prices d
         WHERE d.shop_id = i.shop_id AND d.item_id = i.id AND d.price_date <= ?
         ORDER BY d.price_date DESC LIMIT 1)
       WHERE i.shop_id = ? AND i.is_active = 1
       ORDER BY i.sort_order, i.name_en`,
      [businessDate(this.now()), shopId],
    );
  }

  /** `stockMilli` is null when the shop does not enter stock. */
  async addItem(shop: Shop, item: { en: string; hi: string; ta: string; unit: Unit }, stockMilli: number | null = null): Promise<void> {
    const en = item.en.trim();
    if (!en) throw new AppError('errName');
    if (stockMilli !== null) assertStock(item.unit, stockMilli);
    const at = this.now().toISOString();
    const itemId = id();
    await this.db.transaction(async (tx) => {
      await insert(tx, 'items', {
        id: itemId, shop_id: shop.id, shop_type: shop.shop_type,
        name_en: en, name_hi: item.hi.trim(), name_ta: item.ta.trim(), unit: item.unit,
        sort_order: 1000, created_at: at, updated_at: at,
      });
      if (stockMilli !== null) await this.insertStock(tx, shop.id, itemId, 'in', stockMilli);
    });
  }

  /** Quantities are milli-units. Cancelled bills do not count. */
  async itemStats(shopId: string): Promise<ItemStats[]> {
    const sold = (extra: string) => `COALESCE((SELECT SUM(l.qty_milli) FROM bill_items l JOIN bills b ON b.id = l.bill_id
      WHERE l.shop_id = i.shop_id AND l.item_id = i.id AND b.status = 'completed'${extra}), 0)`;
    // Stock is counted from the day it was first entered, including that day's earlier sales.
    const rows = await this.db.query<ItemStats & { sold_since: number }>(
      `SELECT i.id AS item_id, ${sold(' AND b.bill_date = ?')} AS sold_today, ${sold('')} AS sold_total,
              s.stock_milli, ${sold(' AND b.bill_date >= s.since')} AS sold_since
       FROM items i LEFT JOIN (
         SELECT item_id, MIN(entry_date) AS since, SUM(CASE kind WHEN 'in' THEN qty_milli ELSE -qty_milli END) AS stock_milli
         FROM stock_entries WHERE shop_id = ? GROUP BY item_id) s ON s.item_id = i.id
       WHERE i.shop_id = ?`,
      [businessDate(this.now()), shopId, shopId],
    );
    return rows.map(({ sold_since, ...r }) => ({ ...r, left_milli: r.stock_milli === null ? null : r.stock_milli - sold_since }));
  }

  /** `out` is for spoiled goods or to correct a wrong entry. */
  async addStock(shopId: string, item: { id: string; unit: Unit }, kind: 'in' | 'out', qtyMilli: number): Promise<void> {
    assertStock(item.unit, qtyMilli);
    await this.db.transaction((tx) => this.insertStock(tx, shopId, item.id, kind, qtyMilli));
  }

  private insertStock(tx: Tx, shopId: string, itemId: string, kind: 'in' | 'out', qtyMilli: number): Promise<void> {
    return insert(tx, 'stock_entries', {
      id: id(), shop_id: shopId, item_id: itemId, entry_date: businessDate(this.now()),
      kind, qty_milli: qtyMilli, created_at: this.now().toISOString(),
    });
  }

  /** Deleting only hides the item: old bills and analytics still need it, and it can be put back. */
  async setItemActive(shopId: string, itemId: string, active: boolean): Promise<void> {
    await this.db.transaction((tx) =>
      tx.run('UPDATE items SET is_active = ?, updated_at = ? WHERE id = ? AND shop_id = ?', [
        active ? 1 : 0, this.now().toISOString(), itemId, shopId,
      ]),
    );
  }

  deletedItems(shopId: string): Promise<Pick<PricedItem, 'id' | 'name_en' | 'name_hi' | 'name_ta'>[]> {
    return this.db.query(
      'SELECT id, name_en, name_hi, name_ta FROM items WHERE shop_id = ? AND is_active = 0 ORDER BY updated_at DESC',
      [shopId],
    );
  }

  /** Records today's prices; earlier days are kept as history. */
  async savePrices(shopId: string, prices: { itemId: string; price: number; cost: number | null }[]): Promise<void> {
    const at = this.now().toISOString();
    for (const p of prices) {
      assertAmount(p.price, 'price');
      if (p.cost !== null) assertAmount(p.cost, 'cost');
    }
    await this.db.transaction(async (tx) => {
      for (const p of prices) {
        await tx.run(
          `INSERT INTO daily_prices (id, shop_id, item_id, price_date, cost_paise, price_paise, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT (shop_id, item_id, price_date) DO UPDATE SET
             cost_paise = excluded.cost_paise, price_paise = excluded.price_paise, updated_at = excluded.updated_at`,
          [id(), shopId, p.itemId, businessDate(this.now()), p.cost, p.price, at, at],
        );
      }
    });
  }

  /** There is no customer export or delete. If one is added, put it behind the owner PIN (PinSheet). */
  customers(shopId: string): Promise<Customer[]> {
    return this.db.query<Customer>(`${CUSTOMER_SQL} WHERE c.shop_id = ? ORDER BY due_paise DESC, c.name`, [shopId]);
  }

  async customer(shopId: string, customerId: string): Promise<Customer | null> {
    return (await this.db.query<Customer>(`${CUSTOMER_SQL} WHERE c.shop_id = ? AND c.id = ?`, [shopId, customerId]))[0] ?? null;
  }

  /** For the scanner: null when the text is not a code of one of this shop's customers. */
  async customerByCode(shopId: string, text: string): Promise<Customer | null> {
    const code = normalizeCustomerCode(text);
    if (!code) return null;
    return (await this.db.query<Customer>(`${CUSTOMER_SQL} WHERE c.shop_id = ? AND c.customer_code = ?`, [shopId, code]))[0] ?? null;
  }

  async setConsent(shopId: string, customerId: string, agreed: boolean): Promise<void> {
    const at = this.now().toISOString();
    await this.db.transaction((tx) =>
      tx.run('UPDATE customers SET whatsapp_consent = ?, consent_at = ?, updated_at = ? WHERE id = ? AND shop_id = ?', [
        agreed ? 1 : 0, agreed ? at : null, at, customerId, shopId,
      ]),
    );
  }

  /** Newest first, cancelled ones included and marked. */
  customerBills(shopId: string, customerId: string, limit = 10): Promise<(BillSummary & { bill_date: string })[]> {
    return this.db.query(
      `SELECT b.id, b.bill_no, b.bill_date, b.created_at, NULL AS customer_name, b.total_paise, b.status
       FROM bills b WHERE b.shop_id = ? AND b.customer_id = ? ORDER BY b.bill_no DESC LIMIT ?`,
      [shopId, customerId, limit],
    );
  }

  async addCustomer(shopId: string, name: string, phoneText: string, consent = false): Promise<Customer> {
    const phone = normalizePhone(phoneText);
    if (!name.trim()) throw new AppError('errName');
    if (!phone) throw new AppError('errPhone');
    const at = this.now().toISOString();
    const customer = {
      id: id(), customer_code: newCustomerCode(), name: name.trim(), phone, whatsapp_consent: consent ? 1 : 0,
    } as const;
    await this.db.transaction(async (tx) => {
      const taken = await tx.query('SELECT id FROM customers WHERE shop_id = ? AND phone = ?', [shopId, phone]);
      if (taken.length) throw new AppError('errPhoneExists');
      await insert(tx, 'customers', { ...customer, consent_at: consent ? at : null, shop_id: shopId, created_at: at, updated_at: at });
    });
    return { ...customer, due_paise: 0, points: 0, visits: 0, purchase_paise: 0, last_visit: null };
  }

  async collectCredit(shopId: string, customerId: string, amount: number, mode: PayMode): Promise<void> {
    if (!Number.isSafeInteger(amount) || amount <= 0) throw new AppError('errAmount');
    await this.db.transaction(async (tx) => {
      const [row] = await tx.query<{ due: number }>(
        `SELECT ${DUE_SQL} AS due FROM customers c WHERE c.id = ? AND c.shop_id = ?`,
        [customerId, shopId],
      );
      if (!row || amount > row.due) throw new AppError('errOverDue');
      await insert(tx, 'credit_payments', {
        id: id(), shop_id: shopId, customer_id: customerId, payment_date: businessDate(this.now()),
        mode, amount_paise: amount, created_at: this.now().toISOString(),
      });
    });
  }

  /** Bill, lines and payments are written together or not at all. */
  async saveBill(shop: Shop, input: NewBill): Promise<Bill> {
    if (!input.lines.length) throw new Error('Empty bill');
    const lines = input.lines.map((line) => {
      const { item, qtyMilli, amountPaise } = line;
      if (!item.price_paise) throw new Error('Item has no price');
      if (amountPaise !== undefined && qtyForAmount(item.price_paise, amountPaise) !== qtyMilli) {
        throw new Error('Quantity does not match the amount');
      }
      return {
        item_id: item.id, name_en: item.name_en, name_hi: item.name_hi, name_ta: item.name_ta, unit: item.unit,
        qty_milli: qtyMilli, price_paise: item.price_paise,
        line_total_paise: cartLineTotal(line),
        line_cost_paise: item.cost_paise === null ? null : lineTotal(item.cost_paise, qtyMilli),
      };
    });
    const totals = billTotals(lines.map((l) => l.line_total_paise), input.discount, shop.round_to_rupee === 1);
    assertAmount(totals.total, 'bill');
    const credit = creditDue(totals.total, input.cash, input.upi);
    if (credit > 0 && !input.customerId) throw new AppError('errCreditCustomer');

    const points = input.customerId ? pointsFor(totals.total, shop.paise_per_point) : 0;
    const billId = id();
    const now = this.now();
    const at = now.toISOString();
    await this.db.transaction(async (tx) => {
      const [last] = await tx.query<{ n: number | null }>('SELECT MAX(bill_no) AS n FROM bills WHERE shop_id = ?', [shop.id]);
      await insert(tx, 'bills', {
        id: billId, shop_id: shop.id, bill_no: (last?.n ?? 0) + 1, bill_date: businessDate(now),
        customer_id: input.customerId, subtotal_paise: totals.subtotal, discount_paise: totals.discount,
        round_off_paise: totals.roundOff, total_paise: totals.total, credit_paise: credit,
        created_at: at, updated_at: at,
      });
      for (const [i, line] of lines.entries()) {
        await insert(tx, 'bill_items', { id: id(), shop_id: shop.id, bill_id: billId, line_no: i + 1, ...line, created_at: at });
      }
      for (const mode of ['cash', 'upi'] as const) {
        if (input[mode] > 0) {
          await insert(tx, 'payments', { id: id(), shop_id: shop.id, bill_id: billId, mode, amount_paise: input[mode], created_at: at });
        }
      }
      if (points > 0) {
        await insert(tx, 'loyalty_entries', {
          id: id(), shop_id: shop.id, customer_id: input.customerId, bill_id: billId, kind: 'earn', points, created_at: at,
        });
      }
    });
    return this.bill(billId);
  }

  async bill(billId: string): Promise<Bill> {
    const [bill] = await this.db.query<Omit<Bill, 'lines' | 'payments'>>(
      `SELECT b.id, b.bill_no, b.bill_date, b.status, b.created_at, b.customer_id, c.name AS customer_name,
              c.phone AS customer_phone, c.customer_code, c.whatsapp_consent, b.subtotal_paise, b.discount_paise,
              b.round_off_paise, b.total_paise, b.credit_paise
       FROM bills b LEFT JOIN customers c ON c.id = b.customer_id WHERE b.id = ?`,
      [billId],
    );
    if (!bill) throw new Error('Bill not found');
    const lines = await this.db.query<BillLine>(
      `SELECT item_id, name_en, name_hi, name_ta, unit, qty_milli, price_paise, line_total_paise
       FROM bill_items WHERE bill_id = ? ORDER BY line_no`,
      [billId],
    );
    const payments = await this.db.query<Bill['payments'][number]>(
      'SELECT mode, amount_paise FROM payments WHERE bill_id = ? ORDER BY mode',
      [billId],
    );
    return { ...bill, lines, payments };
  }

  billsOn(shopId: string, date: string): Promise<BillSummary[]> {
    return this.db.query<BillSummary>(
      `SELECT b.id, b.bill_no, b.created_at, c.name AS customer_name, b.total_paise, b.status
       FROM bills b LEFT JOIN customers c ON c.id = b.customer_id
       WHERE b.shop_id = ? AND b.bill_date = ? ORDER BY b.bill_no DESC`,
      [shopId, date],
    );
  }

  /**
   * Cancels one of today's bills. The bill is kept and marked, never deleted, and
   * leaves sales, cash and credit totals. Earlier days are closed: changing them
   * would alter a cash count the owner has already checked.
   */
  async voidBill(shopId: string, billId: string): Promise<void> {
    const at = this.now().toISOString();
    await this.db.transaction(async (tx) => {
      const [bill] = await tx.query<{ status: string; bill_date: string; customer_id: string | null; credit_paise: number }>(
        'SELECT status, bill_date, customer_id, credit_paise FROM bills WHERE id = ? AND shop_id = ?',
        [billId, shopId],
      );
      if (!bill || bill.status !== 'completed') throw new Error('Bill cannot be cancelled');
      if (bill.bill_date !== businessDate(this.now())) throw new AppError('errVoidOld');
      if (bill.credit_paise > 0) {
        const [c] = await tx.query<{ due: number }>(`SELECT ${DUE_SQL} AS due FROM customers c WHERE c.id = ?`, [bill.customer_id]);
        if (c!.due < bill.credit_paise) throw new AppError('errVoidPaid');
      }
      await tx.run("UPDATE bills SET status = 'void', voided_at = ?, updated_at = ? WHERE id = ?", [at, at, billId]);
    });
  }

  async hasPin(shopId: string): Promise<boolean> {
    return (await this.db.query('SELECT shop_id FROM owner_pins WHERE shop_id = ?', [shopId])).length > 0;
  }

  /** Returns the recovery code, which is shown once and stored only as a hash. */
  async setPin(shopId: string, pin: string): Promise<string> {
    if (!isValidPin(pin)) throw new AppError('errPinFormat');
    const recovery = newCustomerCode();
    const salt = newSalt();
    await this.db.transaction((tx) =>
      tx.run(
        `INSERT INTO owner_pins (shop_id, salt, pin_hash, recovery_hash, updated_at) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT (shop_id) DO UPDATE SET salt = excluded.salt, pin_hash = excluded.pin_hash,
           recovery_hash = excluded.recovery_hash, failed_attempts = 0, locked_until = NULL, updated_at = excluded.updated_at`,
        [shopId, salt, hashSecret(pin, salt), hashSecret(recovery, salt), this.now().toISOString()],
      ),
    );
    return recovery;
  }

  /**
   * Accepts the PIN, or the recovery code, which also removes the forgotten PIN.
   * Wrong tries are counted in the database, so restarting the app does not reset them.
   */
  async checkPin(shopId: string, secret: string): Promise<PinResult> {
    const now = this.now();
    return this.db.transaction(async (tx) => {
      const [row] = await tx.query<{ salt: string; pin_hash: string; recovery_hash: string; failed_attempts: number; locked_until: string | null }>(
        'SELECT salt, pin_hash, recovery_hash, failed_attempts, locked_until FROM owner_pins WHERE shop_id = ?',
        [shopId],
      );
      if (!row) return 'ok';
      if (row.locked_until && row.locked_until > now.toISOString()) return 'locked';
      if (hashSecret(secret.trim(), row.salt) === row.pin_hash) {
        await tx.run('UPDATE owner_pins SET failed_attempts = 0, locked_until = NULL WHERE shop_id = ?', [shopId]);
        return 'ok';
      }
      const code = normalizeCustomerCode(secret);
      if (code && hashSecret(code, row.salt) === row.recovery_hash) {
        await tx.run('DELETE FROM owner_pins WHERE shop_id = ?', [shopId]);
        return 'recovered';
      }
      const tries = row.failed_attempts + 1;
      const lock = tries >= MAX_TRIES;
      await tx.run('UPDATE owner_pins SET failed_attempts = ?, locked_until = ? WHERE shop_id = ?', [
        lock ? 0 : tries,
        lock ? new Date(now.getTime() + LOCK_SECONDS * 1000).toISOString() : null,
        shopId,
      ]);
      return lock ? 'locked' : 'wrong';
    });
  }

  backup(): Promise<BackupFile> {
    return createBackup(this.db, this.now());
  }

  /** Replaces everything and returns the restored shop. */
  async restore(file: BackupFile): Promise<Shop> {
    await restoreBackup(this.db, file);
    return (await this.db.query<Shop>('SELECT * FROM shops ORDER BY created_at LIMIT 1'))[0]!;
  }

  async isInCloud(): Promise<boolean> {
    return (await this.db.query('SELECT shop_id FROM sync_state')).length > 0;
  }

  async joinCloud(shopId: string): Promise<void> {
    await this.db.transaction((tx) => joinCloud(tx, shopId, this.now().toISOString()));
  }

  async leaveCloud(): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.run('DELETE FROM sync_state');
      await tx.run('DELETE FROM sync_queue');
    });
  }

  /** Only after Connect2Soft's one-time code was accepted online. */
  async removePin(shopId: string): Promise<void> {
    await this.db.transaction((tx) => tx.run('DELETE FROM owner_pins WHERE shop_id = ?', [shopId]));
  }

  async dayEnd(shopId: string, date: string): Promise<DayEnd> {
    const [b] = await this.db.query<{ bills: number; sales: number; credit: number }>(
      `SELECT COUNT(*) AS bills, COALESCE(SUM(total_paise), 0) AS sales, COALESCE(SUM(credit_paise), 0) AS credit
       FROM bills WHERE shop_id = ? AND bill_date = ? AND status = 'completed'`,
      [shopId, date],
    );
    const paid = await this.db.query<{ mode: PayMode; amount: number }>(
      `SELECT p.mode, SUM(p.amount_paise) AS amount FROM payments p JOIN bills b ON b.id = p.bill_id
       WHERE b.shop_id = ? AND b.bill_date = ? AND b.status = 'completed' GROUP BY p.mode`,
      [shopId, date],
    );
    const collected = await this.db.query<{ mode: PayMode; amount: number }>(
      `SELECT mode, SUM(amount_paise) AS amount FROM credit_payments
       WHERE shop_id = ? AND payment_date = ? GROUP BY mode`,
      [shopId, date],
    );
    const pick = (rows: { mode: PayMode; amount: number }[], mode: PayMode) => rows.find((r) => r.mode === mode)?.amount ?? 0;
    const cash = pick(paid, 'cash');
    const collectedCash = pick(collected, 'cash');
    return {
      bills: b!.bills, sales: b!.sales, creditGiven: b!.credit,
      cash, upi: pick(paid, 'upi'),
      collectedCash, collectedUpi: pick(collected, 'upi'),
      cashExpected: cash + collectedCash,
    };
  }

  /**
   * Gross profit = (line total − line cost) for lines with a known cost, less
   * discounts, plus round-off. Lines without a cost are reported, not guessed.
   */
  async analytics(shopId: string, from: string, to: string): Promise<Analytics> {
    const range = [shopId, from, to];
    const [b] = await this.db.query<{ bills: number; sales: number; adjust: number }>(
      `SELECT COUNT(*) AS bills, COALESCE(SUM(total_paise), 0) AS sales,
              COALESCE(SUM(round_off_paise - discount_paise), 0) AS adjust
       FROM bills WHERE shop_id = ? AND bill_date BETWEEN ? AND ? AND status = 'completed'`,
      range,
    );
    const items = await this.db.query<ItemProfit & { without_cost: number }>(
      `SELECT l.item_id, i.name_en, i.name_hi, i.name_ta, i.unit, SUM(l.qty_milli) AS qty_milli, SUM(l.line_total_paise) AS sales,
              SUM(CASE WHEN l.line_cost_paise IS NOT NULL THEN l.line_total_paise - l.line_cost_paise END) AS profit,
              SUM(CASE WHEN l.line_cost_paise IS NULL THEN l.line_total_paise ELSE 0 END) AS without_cost
       FROM bill_items l JOIN bills b ON b.id = l.bill_id JOIN items i ON i.id = l.item_id
       WHERE b.shop_id = ? AND b.bill_date BETWEEN ? AND ? AND b.status = 'completed'
       GROUP BY l.item_id, i.name_en, i.name_hi, i.name_ta, i.unit
       ORDER BY profit DESC`,
      range,
    );
    const sum = (f: (i: (typeof items)[number]) => number) => items.reduce((n, i) => n + f(i), 0);
    return {
      bills: b!.bills,
      sales: b!.sales,
      averageBill: b!.bills ? Math.round(b!.sales / b!.bills) : 0,
      profit: sum((i) => i.profit ?? 0) + b!.adjust,
      salesWithoutCost: sum((i) => i.without_cost),
      items: items.map(({ without_cost: _, ...i }) => i),
    };
  }

  /** Only bills with a customer count; walk-ins are nobody's visit. */
  async customerAnalytics(shopId: string, from: string, to: string): Promise<CustomerAnalytics> {
    const today = businessDate(this.now());
    const period = await this.db.query<{ id: string; name: string; purchase: number; bills: number; ever: number }>(
      `SELECT c.id, c.name, SUM(b.total_paise) AS purchase, COUNT(*) AS bills,
              (SELECT COUNT(*) FROM bills e WHERE e.customer_id = c.id AND e.status = 'completed' AND e.bill_date <= ?) AS ever
       FROM bills b JOIN customers c ON c.id = b.customer_id
       WHERE b.shop_id = ? AND b.bill_date BETWEEN ? AND ? AND b.status = 'completed'
       GROUP BY c.id, c.name ORDER BY purchase DESC, c.name`,
      [to, shopId, from, to],
    );
    const all = await this.customers(shopId);
    const notVisited: CustomerAnalytics['notVisited'] = [[], [], []];
    for (const c of all) {
      const days = c.last_visit ? daysBetween(c.last_visit, today) : 0;
      if (days >= 7) notVisited[days >= 30 ? 2 : days >= 15 ? 1 : 0].push(c);
    }
    const credits = await this.db.query<{ customer_id: string; date: string; amount: number }>(
      `SELECT customer_id, bill_date AS date, credit_paise AS amount FROM bills
       WHERE shop_id = ? AND status = 'completed' AND credit_paise > 0`,
      [shopId],
    );
    const ageing = all.filter((c) => c.due_paise > 0).map((c) => {
      const own = credits.filter((x) => x.customer_id === c.id);
      const paid = own.reduce((n, x) => n + x.amount, 0) - c.due_paise;
      return { id: c.id, name: c.name, due: c.due_paise, ages: ageCredit(own, paid, today) };
    });
    return {
      active: period.length,
      repeat: period.filter((p) => p.ever > 1).length,
      top: period.slice(0, 10).map(({ ever: _, ...p }) => p),
      notVisited,
      ageing,
    };
  }
}
