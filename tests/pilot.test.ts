import { createHash } from 'node:crypto';
import initSqlJs from 'sql.js';
import { describe, expect, it } from 'vitest';
import { parseBackup, type BackupFile } from '../src/db/backup';
import { Database } from '../src/db/database';
import { cartLineTotal, Repository } from '../src/db/repository';
import { BACKUP_TABLES, MIGRATIONS } from '../src/db/schema';
import { sqlJsDriver } from '../src/db/sqlJsDriver';
import { lineTotal, qtyForAmount } from '../src/domain/money';
import { normalizeUpiId, upiLink } from '../src/domain/upi';
import { buildReceipt } from '../src/printer/receipt';
import { setup } from './helpers';

const noOne = { customerId: null, discount: 0, cash: 0, upi: 0 };

describe('UPI QR', () => {
  it('accepts real UPI IDs only', () => {
    expect(normalizeUpiId(' shop.name-1@okaxis ')).toBe('shop.name-1@okaxis');
    for (const bad of ['', 'shop', '@okaxis', 'a b@ok', 'shop@ok&am=1', '9876543210', 'me@mail.com']) expect(normalizeUpiId(bad), bad).toBeNull();
  });
  it('writes the exact amount and escapes the shop name', () => {
    expect(upiLink({ upiId: 'shop@okaxis', shopName: 'Ravi & Sons', amountPaise: 6605, note: 'Bill 7' }))
      .toBe('upi://pay?pa=shop@okaxis&pn=Ravi%20%26%20Sons&am=66.05&cu=INR&tn=Bill%207');
    expect(() => upiLink({ upiId: 'shop@okaxis', shopName: 'x', amountPaise: 0 })).toThrow();
  });
  it('is on the bill for the unpaid-by-cash part only', async () => {
    const { repo, shop, item } = await setup();
    const c = await repo.addCustomer(shop.id, 'Ravi', '9876543210');
    const withUpi = { ...shop, upi_id: 'shop@okaxis' };
    const lines = [{ item: item('Tomato'), qtyMilli: 2000 }]; // ₹60
    const qr = async (pay: object, s = withUpi) =>
      buildReceipt(s, await repo.saveBill(s, { ...noOne, lines, ...pay })).flatMap((l) => (l.kind === 'qr' && l.use === 'upi' ? [/am=([\d.]+)/.exec(l.data)![1]] : []));
    expect(await qr({ upi: 6000 })).toEqual(['60.00']);
    expect(await qr({ cash: 2000, upi: 4000 })).toEqual(['40.00']);
    expect(await qr({ customerId: c.id, cash: 1000 })).toEqual(['50.00']);
    expect(await qr({ cash: 6000 })).toEqual([]);
    expect(await qr({ upi: 6000 }, shop)).toEqual([]);
  });
  it('saves a valid ID and rejects a wrong one', async () => {
    const { repo, shop } = await setup();
    await repo.updateShop({ ...shop, upi_id: 'shop@okaxis' });
    expect((await repo.init('en')).upi_id).toBe('shop@okaxis');
    await expect(repo.updateShop({ ...shop, upi_id: 'nope' })).rejects.toMatchObject({ key: 'errUpiId' });
  });
});

describe('rupee-amount billing', () => {
  it.each([
    [3000, 5000, 1667], // ₹50 of ₹30/kg
    [4000, 5000, 1250],
    [21000, 1000, 48], // ₹10 of garlic: 47.6 g
    [2800, 2000, 714],
  ])('price %i, amount %i -> %i g', (price, amount, qty) => expect(qtyForAmount(price, amount)).toBe(qty));
  it('is always within half a gram of the money asked for', () => {
    for (let price = 100; price <= 30000; price += 77) {
      for (const amount of [1000, 2000, 5000, 12345]) {
        const qty = qtyForAmount(price, amount)!;
        expect(Math.abs(price * qty - amount * 1000)).toBeLessThanOrEqual(price / 2);
        expect(Math.abs(lineTotal(price, qty) - amount)).toBeLessThanOrEqual(price / 2000 + 1);
      }
    }
  });
  it('refuses amounts too small or too large to weigh', () => {
    expect(qtyForAmount(21000, 1)).toBeNull();
    expect(qtyForAmount(1, 100_000_000)).toBeNull();
    expect(qtyForAmount(0, 100)).toBeNull();
  });
  it('charges exactly ₹50, not ₹50.01, and records the cost of the weight given', async () => {
    const { repo, shop, item } = await setup();
    const line = { item: item('Tomato'), qtyMilli: 1667, amountPaise: 5000 };
    expect(cartLineTotal(line)).toBe(5000);
    const exact = { ...shop, round_to_rupee: 0 as const };
    const bill = await repo.saveBill(exact, { ...noOne, lines: [line], cash: 5000 });
    expect(bill).toMatchObject({ total_paise: 5000, credit_paise: 0, lines: [{ qty_milli: 1667, line_total_paise: 5000 }] });
    expect((await repo.analytics(shop.id, '2026-01-15', '2026-01-15')).profit).toBe(5000 - lineTotal(2200, 1667));
    await expect(repo.saveBill(exact, { ...noOne, lines: [{ ...line, qtyMilli: 1000 }], cash: 5000 })).rejects.toThrow(/does not match/);
  });
});

describe('walk-in customers', () => {
  it.each([['cash', { cash: 6000 }], ['UPI', { upi: 6000 }], ['split', { cash: 1000, upi: 5000 }]])(
    'pay by %s with no name, phone or QR', async (_, pay) => {
      const { repo, shop, item } = await setup();
      const bill = await repo.saveBill(shop, { ...noOne, lines: [{ item: item('Tomato'), qtyMilli: 2000 }], ...pay });
      expect(bill).toMatchObject({ customer_name: null, credit_paise: 0, total_paise: 6000 });
      expect(await repo.customers(shop.id)).toEqual([]);
    });
});

describe('cancelling a bill', () => {
  const sell = async (s: Awaited<ReturnType<typeof setup>>, pay: object) =>
    s.repo.saveBill(s.shop, { ...noOne, lines: [{ item: s.item('Tomato'), qtyMilli: 2000 }], ...pay });
  it('removes it from cash, sales, profit and dues, but keeps the record and number', async () => {
    const s = await setup();
    const c = await s.repo.addCustomer(s.shop.id, 'Ravi', '9876543210');
    const wrong = await sell(s, { customerId: c.id, cash: 1000 });
    await sell(s, { cash: 6000 });
    await s.repo.voidBill(s.shop.id, wrong.id);
    expect(await s.repo.dayEnd(s.shop.id, '2026-01-15')).toMatchObject({ bills: 1, sales: 6000, cash: 6000, creditGiven: 0, cashExpected: 6000 });
    expect((await s.repo.analytics(s.shop.id, '2026-01-15', '2026-01-15')).sales).toBe(6000);
    expect((await s.repo.customers(s.shop.id))[0]!.due_paise).toBe(0);
    expect((await s.repo.billsOn(s.shop.id, '2026-01-15')).map((b) => [b.bill_no, b.status])).toEqual([[2, 'completed'], [1, 'void']]);
    expect((await sell(s, { cash: 6000 })).bill_no).toBe(3);
    await expect(s.repo.voidBill(s.shop.id, wrong.id)).rejects.toThrow();
  });
  it("refuses yesterday's bills and credit that was already paid back", async () => {
    const s = await setup();
    const c = await s.repo.addCustomer(s.shop.id, 'Ravi', '9876543210');
    const credit = await sell(s, { customerId: c.id });
    await s.repo.collectCredit(s.shop.id, c.id, 100, 'cash');
    await expect(s.repo.voidBill(s.shop.id, credit.id)).rejects.toMatchObject({ key: 'errVoidPaid' });
    const cash = await sell(s, { cash: 6000 });
    s.clock.now = new Date(2026, 0, 16, 9);
    await expect(s.repo.voidBill(s.shop.id, cash.id)).rejects.toMatchObject({ key: 'errVoidOld' });
  });
});

describe('owner PIN', () => {
  it('accepts only the right PIN and stores no readable secret', async () => {
    const { db, repo, shop } = await setup();
    expect(await repo.checkPin(shop.id, 'anything')).toBe('ok'); // no PIN set yet
    const recovery = await repo.setPin(shop.id, '4821');
    expect(await repo.checkPin(shop.id, '0000')).toBe('wrong');
    expect(await repo.checkPin(shop.id, '4821')).toBe('ok');
    const stored = JSON.stringify(await db.query('SELECT * FROM owner_pins'));
    expect(stored).not.toContain('"4821"');
    expect(stored).not.toContain(recovery);
    for (const bad of ['123', '1234567', 'abcd']) await expect(repo.setPin(shop.id, bad)).rejects.toMatchObject({ key: 'errPinFormat' });
  });
  it('locks for a minute after 5 wrong tries, even for the right PIN', async () => {
    const { repo, shop, clock } = await setup();
    await repo.setPin(shop.id, '4821');
    for (let i = 0; i < 4; i++) expect(await repo.checkPin(shop.id, '1111')).toBe('wrong');
    expect(await repo.checkPin(shop.id, '1111')).toBe('locked');
    expect(await repo.checkPin(shop.id, '4821')).toBe('locked');
    clock.now = new Date(clock.now.getTime() + 61_000);
    expect(await repo.checkPin(shop.id, '4821')).toBe('ok');
  });
  it('the recovery code removes a forgotten PIN', async () => {
    const { repo, shop } = await setup();
    const code = await repo.setPin(shop.id, '4821');
    expect(await repo.checkPin(shop.id, code.toLowerCase().replace(/(.{4})(?=.)/g, '$1-'))).toBe('recovered');
    expect(await repo.hasPin(shop.id)).toBe(false);
  });
});

describe('backup and restore', () => {
  async function busyShop() {
    const s = await setup();
    const c = await s.repo.addCustomer(s.shop.id, 'ரவி', '9876543210');
    await s.repo.saveBill(s.shop, { ...noOne, lines: [{ item: s.item('Tomato'), qtyMilli: 1667, amountPaise: 5000 }], customerId: c.id, cash: 2000 });
    const wrong = await s.repo.saveBill(s.shop, { ...noOne, lines: [{ item: s.item('Onion'), qtyMilli: 1000 }], upi: 3600 });
    await s.repo.voidBill(s.shop.id, wrong.id);
    await s.repo.collectCredit(s.shop.id, c.id, 500, 'upi');
    await s.repo.savePrices(s.shop.id, [{ itemId: s.item('Tomato').id, price: 4500, cost: null }]);
    await s.repo.updateShop({ ...s.shop, name: 'Kumar Vegetables', language: 'ta', upi_id: 'kumar@okaxis' });
    await s.repo.addStock(s.shop.id, s.item('Tomato'), 'in', 20_000);
    await s.repo.setItemActive(s.shop.id, s.item('Drumstick').id, false);
    await s.repo.setPin(s.shop.id, '4821');
    return s;
  }
  const asFile = async (repo: Repository) => parseBackup(JSON.stringify(await repo.backup()));

  it('covers every table except the PIN and the cloud place of this phone', async () => {
    const { db } = await setup();
    const all = (await db.query<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'")).map((t) => t.name);
    expect(all.sort()).toEqual([...BACKUP_TABLES, 'owner_pins', 'sync_state', 'schema_migrations'].sort());
  });
  it('moves the whole shop to a new phone, row for row', async () => {
    const old = await busyShop();
    const file = await asFile(old.repo);
    expect(JSON.stringify(file)).not.toContain('pin_hash');
    const phone2 = await setup();
    const shop = await phone2.repo.restore(file);
    expect(shop).toMatchObject({ id: old.shop.id, name: 'Kumar Vegetables', language: 'ta', upi_id: 'kumar@okaxis' });
    expect((await phone2.repo.backup()).tables).toEqual(file.tables);
    expect((await phone2.repo.customers(shop.id))[0]).toMatchObject({ name: 'ரவி', due_paise: 2500 });
    const next = await phone2.repo.saveBill(shop, { ...noOne, lines: [{ item: (await phone2.repo.items(shop.id))[1]!, qtyMilli: 1000 }], cash: 3600 });
    expect(next.bill_no).toBe(3);
  });
  it("keeps this phone's own PIN, so a restore cannot be used to get past it", async () => {
    const old = await busyShop();
    const file = await asFile(old.repo);
    const phone2 = await setup();
    await phone2.repo.setPin(phone2.shop.id, '9999');
    const shop = await phone2.repo.restore(file);
    expect(await phone2.repo.checkPin(shop.id, '4821')).toBe('wrong');
    expect(await phone2.repo.checkPin(shop.id, '9999')).toBe('ok');
  });
  it('restores hundreds of bills in batches', async () => {
    const s = await setup();
    for (let i = 0; i < 300; i++) await s.repo.saveBill(s.shop, { ...noOne, lines: [{ item: s.item('Tomato'), qtyMilli: 1000 }], cash: 3000 });
    const file = await asFile(s.repo);
    const phone2 = await setup();
    await phone2.repo.restore(file);
    expect((await phone2.repo.backup()).tables).toEqual(file.tables);
  });
  it('accepts a backup made by app 1.1.x, before stock existed', async () => {
    const SQL = await initSqlJs();
    const old = new Database(sqlJsDriver(new SQL.Database()));
    await old.migrate(MIGRATIONS.slice(0, 2));
    const at = '2026-01-15T04:30:00.000Z';
    await old.transaction((tx) => tx.run("INSERT INTO shops (id, shop_type, name, created_at, updated_at) VALUES ('s', 'vegetable', 'Old Shop', ?, ?)", [at, at]));
    const tables: BackupFile['tables'] = {};
    for (const t of BACKUP_TABLES.filter((t) => t !== 'stock_entries' && t !== 'loyalty_entries')) tables[t] = await old.query(`SELECT * FROM ${t}`);
    const checksum = createHash('sha256').update(JSON.stringify(tables)).digest('hex');
    const file = parseBackup(JSON.stringify({ app: 'connect2soft-billing', schemaVersion: 2, createdAt: at, checksum, tables }));
    const { repo } = await setup();
    const shop = await repo.restore(file);
    expect(shop.name).toBe('Old Shop');
    await repo.addItem(shop, { en: 'Mango', hi: '', ta: '', unit: 'kg' }, 5000);
    expect(await repo.itemStats(shop.id)).toMatchObject([{ left_milli: 5000 }]);
  });
  it('rejects damaged, edited, foreign and newer files', async () => {
    const good = JSON.stringify(await (await busyShop()).repo.backup());
    const edit = (fn: (f: BackupFile) => void) => {
      const f = JSON.parse(good) as BackupFile;
      fn(f);
      return JSON.stringify(f);
    };
    for (const bad of ['', '<html>', '{}', 'null', good.slice(0, -50), good.replace('"total_paise":5000', '"total_paise":9000'), edit((f) => delete f.tables.bills)]) {
      expect(() => parseBackup(bad)).toThrow(/not a good/);
    }
    expect(() => parseBackup(edit((f) => (f.schemaVersion = 99)))).toThrow(/newer/);
  });
  it('a restore that fails half-way leaves the phone as it was', async () => {
    const { repo } = await busyShop();
    const before = await repo.backup();
    const broken = structuredClone(before);
    broken.tables.credit_payments![0]!.customer_id = 'nobody';
    await expect(repo.restore(broken)).rejects.toThrow();
    expect((await repo.backup()).tables).toEqual(before.tables);
    expect(await repo.hasPin(before.tables.shops![0]!.id as string)).toBe(true);
  });
});

describe('1.0.0 database', () => {
  it('opens in this version with every bill, due and price', async () => {
    const SQL = await initSqlJs();
    const db = new Database(sqlJsDriver(new SQL.Database()));
    await db.migrate(MIGRATIONS.slice(0, 1));
    const at = '2026-01-15T04:30:00.000Z';
    await db.transaction(async (tx) => {
      await tx.run("INSERT INTO shops (id, shop_type, name, created_at, updated_at) VALUES ('s', 'vegetable', 'Old Shop', ?, ?)", [at, at]);
      await tx.run("INSERT INTO items (id, shop_id, shop_type, name_en, name_hi, name_ta, unit, created_at, updated_at) VALUES ('i', 's', 'vegetable', 'Tomato', '', '', 'kg', ?, ?)", [at, at]);
      await tx.run("INSERT INTO daily_prices (id, shop_id, item_id, price_date, cost_paise, price_paise, created_at, updated_at) VALUES ('d', 's', 'i', '2026-01-15', 2200, 3000, ?, ?)", [at, at]);
      await tx.run("INSERT INTO customers (id, shop_id, customer_code, name, phone, created_at, updated_at) VALUES ('c', 's', '0123456789AB', 'Ravi', '9876543210', ?, ?)", [at, at]);
      await tx.run("INSERT INTO bills (id, shop_id, bill_no, bill_date, customer_id, subtotal_paise, discount_paise, round_off_paise, total_paise, credit_paise, created_at, updated_at) VALUES ('b', 's', 41, '2026-01-15', 'c', 3000, 0, 0, 3000, 3000, ?, ?)", [at, at]);
    });
    const repo = new Repository(db, () => new Date(2026, 0, 16, 9));
    const shop = await repo.init('en');
    expect(shop).toMatchObject({ name: 'Old Shop', upi_id: '' });
    expect((await repo.customers('s'))[0]!.due_paise).toBe(3000);
    expect((await repo.items('s'))[0]).toMatchObject({ price_paise: 3000, cost_paise: 2200 });
    expect((await repo.saveBill(shop, { ...noOne, lines: [{ item: (await repo.items('s'))[0]!, qtyMilli: 1000 }], cash: 3000 })).bill_no).toBe(42);
    expect(await repo.hasPin('s')).toBe(false);
  });
});
