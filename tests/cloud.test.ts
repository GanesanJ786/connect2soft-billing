import { readFileSync } from 'node:fs';
import initSqlJs from 'sql.js';
import { describe, expect, it } from 'vitest';
import { isResetCode } from '../src/cloud/cloud';
import { parseBackup } from '../src/db/backup';
import { Database } from '../src/db/database';
import { Repository } from '../src/db/repository';
import { BACKUP_TABLES, MIGRATIONS } from '../src/db/schema';
import { sqlJsDriver } from '../src/db/sqlJsDriver';
import { setup } from './helpers';

const spec = JSON.parse(readFileSync('public/sync-spec.json', 'utf8')) as Record<string, Record<string, string>>;
type Db = Awaited<ReturnType<typeof setup>>['db'];
const queue = (db: Db) => db.query<{ id: string; table_name: string; row_id: string; payload: string }>('SELECT * FROM sync_queue ORDER BY rowid');
const tables = async (db: Db) => (await queue(db)).map((q) => q.table_name).sort();
const clear = (db: Db) => db.transaction((tx) => tx.run('DELETE FROM sync_queue'));
const noOne = { customerId: null, discount: 0, cash: 0, upi: 0 };

describe('cloud waiting list', () => {
  it('stays empty until the shop joins', async () => {
    const { db, repo, shop, item } = await setup();
    await repo.saveBill(shop, { ...noOne, lines: [{ item: item('Tomato'), qtyMilli: 1000 }], cash: 3000 });
    expect(await queue(db)).toEqual([]);
  });
  it('starts with every row the shop has', async () => {
    const { db, repo, shop, item } = await setup();
    const c = await repo.addCustomer(shop.id, 'Ravi', '9876543210');
    await repo.saveBill(shop, { ...noOne, customerId: c.id, lines: [{ item: item('Tomato'), qtyMilli: 5000 }], cash: 3000 });
    await repo.collectCredit(shop.id, c.id, 1000, 'upi');
    await repo.addStock(shop.id, item('Tomato'), 'in', 5000);
    await repo.joinCloud(shop.id);
    for (const t of Object.keys(spec)) {
      const ids = (await db.query<{ id: string }>(`SELECT id FROM ${t}`)).map((r) => r.id).sort();
      expect(ids.length, t).toBeGreaterThan(0);
      expect((await queue(db)).filter((q) => q.table_name === t).map((q) => q.row_id).sort(), t).toEqual(ids);
    }
  });
  it('then notes each kind of change once, in the same step as the change', async () => {
    const { db, repo, shop, item } = await setup();
    const c = await repo.addCustomer(shop.id, 'Ravi', '9876543210');
    await repo.joinCloud(shop.id);
    const after = async (action: () => Promise<unknown>) => {
      await clear(db);
      await action();
      return tables(db);
    };
    let billId = '';
    expect(await after(async () => {
      billId = (await repo.saveBill(shop, { ...noOne, customerId: c.id, lines: [{ item: item('Tomato'), qtyMilli: 5000 }], cash: 1000, upi: 1000 })).id;
    })).toEqual(['bill_items', 'bills', 'loyalty_entries', 'payments', 'payments']);
    expect(await after(() => repo.voidBill(shop.id, billId))).toEqual(['bills']);
    expect(await after(() => repo.savePrices(shop.id, [{ itemId: item('Tomato').id, price: 3100, cost: null }]))).toEqual(['daily_prices']);
    expect(await after(() => repo.addStock(shop.id, item('Tomato'), 'in', 5000))).toEqual(['stock_entries']);
    expect(await after(() => repo.addItem(shop, { en: 'Mint', hi: '', ta: '', unit: 'bunch' }))).toEqual(['items']);
    expect(await after(() => repo.setItemActive(shop.id, item('Onion').id, false))).toEqual(['items']);
    expect(await after(() => repo.updateShop({ ...shop, address: 'Main road' }))).toEqual(['shops']);
    expect(await after(() => repo.addCustomer(shop.id, 'Mani', '9876543211'))).toEqual(['customers']);
    // Nothing the cloud keeps has changed.
    expect(await after(() => repo.setConsent(shop.id, c.id, true))).toEqual([]);
    // A failed bill leaves nothing behind.
    expect(await after(() => repo.saveBill(shop, { ...noOne, lines: [{ item: item('Tomato'), qtyMilli: 1000 }] }).catch(() => 0))).toEqual([]);
  });
  it('marks a row that changes again, so that sending the older copy does not clear it', async () => {
    const { db, repo, shop, item } = await setup();
    await repo.joinCloud(shop.id);
    await clear(db);
    const save = (price: number) => repo.savePrices(shop.id, [{ itemId: item('Tomato').id, price, cost: null }]);
    await save(3100);
    const [first] = await queue(db);
    await save(3200);
    const [second, ...more] = await queue(db);
    expect(more).toEqual([]);
    expect(second!.id).toBe(first!.id);
    expect(second!.payload).not.toBe(first!.payload);
  });
  it('stops and empties when the owner stops sharing', async () => {
    const { db, repo, shop } = await setup();
    await repo.joinCloud(shop.id);
    await repo.leaveCloud();
    await repo.updateShop({ ...shop, address: 'x' });
    expect([await queue(db), await repo.isInCloud()]).toEqual([[], false]);
  });
});

describe('cloud and restore', () => {
  it('queues everything again for the same shop and leaves the cloud for another shop', async () => {
    const { db, repo, shop } = await setup();
    await repo.joinCloud(shop.id);
    const own = await repo.backup();
    await clear(db);
    await repo.restore(own);
    expect(await repo.isInCloud()).toBe(true);
    expect((await queue(db)).length).toBeGreaterThan(20);
    await repo.restore(await (await setup()).repo.backup());
    expect([await repo.isInCloud(), await queue(db)]).toEqual([false, []]);
  });
  it('keeps tracking after a restore', async () => {
    const { db, repo, shop } = await setup();
    await repo.joinCloud(shop.id);
    await repo.restore(await repo.backup());
    await clear(db);
    await repo.updateShop({ ...shop, address: 'x' });
    expect(await tables(db)).toEqual(['shops']);
  });
  it('opens a locked backup without a checksum, but still checks its shape', async () => {
    const { repo } = await setup();
    const { checksum: _, ...file } = await repo.backup();
    const text = JSON.stringify(file);
    expect(() => parseBackup(text)).toThrow();
    expect(parseBackup(text, true).tables.shops).toHaveLength(1);
    expect(() => parseBackup(JSON.stringify({ ...file, tables: { ...file.tables, admins: [] } }), true)).toThrow();
  });
  it.each([1, 2, 3, 4])('updates a version %i database with every row unchanged', async (version) => {
    const SQL = await initSqlJs();
    const db = new Database(sqlJsDriver(new SQL.Database()));
    await db.migrate(MIGRATIONS.slice(0, version));
    const at = '2026-01-01T00:00:00.000Z';
    await db.transaction(async (tx) => {
      await tx.run("INSERT INTO shops (id, shop_type, name, created_at, updated_at) VALUES ('s','vegetable','Old',?,?)", [at, at]);
      await tx.run("INSERT INTO customers (id, shop_id, customer_code, name, phone, created_at, updated_at) VALUES ('c','s','X','Ravi','9876543210',?,?)", [at, at]);
      await tx.run("INSERT INTO bills (id, shop_id, bill_no, bill_date, customer_id, subtotal_paise, discount_paise, round_off_paise, total_paise, credit_paise, created_at, updated_at) VALUES ('b','s',1,'2026-01-01','c',100,0,0,100,100,?,?)", [at, at]);
    });
    const read = async () => Promise.all(['shops', 'customers', 'bills'].map((t) => db.query<object>(`SELECT * FROM ${t}`)));
    const before = await read();
    const repo = new Repository(db);
    expect((await repo.init('en')).name).toBe('Old');
    expect(await read()).toMatchObject(before);
    expect([await queue(db), await repo.isInCloud()]).toEqual([[], false]);
  });
});

describe('what may leave the phone', () => {
  it('has no customer name, phone, code or consent, and no UPI ID or PIN', () => {
    expect(Object.keys(spec.customers!)).toEqual(['id', 'created_at']);
    const all = Object.entries(spec).filter(([t]) => t !== 'shops').flatMap(([, c]) => Object.keys(c));
    for (const c of all) expect(c).not.toMatch(/phone|code|consent|upi|pin|^name$/);
    expect(Object.keys(spec.shops!)).toEqual(['id', 'name', 'phone', 'address', 'shop_type', 'language']);
    for (const t of Object.keys(spec)) expect(BACKUP_TABLES).toContain(t);
  });
  it('names real columns, with "?" exactly where a value can be missing', async () => {
    const { db } = await setup();
    for (const [t, columns] of Object.entries(spec)) {
      const real = await db.query<{ name: string; notnull: number }>(`SELECT name, "notnull" FROM pragma_table_info('${t}')`);
      for (const [c, type] of Object.entries(columns)) {
        expect(real.find((r) => r.name === c)?.notnull, `${t}.${c}`).toBe(type.endsWith('?') ? 0 : 1);
      }
    }
  });
});

it('tells our one-time PIN code from the owner\'s own recovery code', () => {
  expect(isResetCode('ABCDE-FGH23')).toBe(true);
  expect(isResetCode('7K3M-9QRS-T0VW')).toBe(false);
});
