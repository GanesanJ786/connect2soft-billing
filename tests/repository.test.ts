import { describe, expect, it } from 'vitest';
import { MockPrinter } from '../src/printer/printer';
import { buildReceipt } from '../src/printer/receipt';
import { setup } from './helpers';

const TABLES = ['shops', 'items', 'daily_prices', 'customers', 'bills', 'bill_items', 'payments', 'credit_payments', 'sync_queue'];

describe('schema and seed', () => {
  it('creates every table, each scoped to a shop', async () => {
    const { db } = await setup();
    for (const table of TABLES) {
      const cols = (await db.query<{ name: string }>(`PRAGMA table_info(${table})`)).map((c) => c.name);
      expect(cols, table).toContain(table === 'shops' ? 'shop_type' : 'shop_id');
    }
  });
  it('seeds 30 priced vegetables in three scripts, once', async () => {
    const { repo, items, shop } = await setup();
    expect(items).toHaveLength(30);
    for (const i of items) {
      expect(i.name_hi, i.name_en).toMatch(/^[\u0900-\u097F ]+$/);
      expect(i.name_ta, i.name_en).toMatch(/^[\u0B80-\u0BFF ]+$/);
      expect(i.price_paise!).toBeGreaterThan(i.cost_paise!);
    }
    expect((await repo.init('ta')).id).toBe(shop.id);
    expect(await repo.items(shop.id)).toHaveLength(30);
  });
});

describe('daily prices', () => {
  it('carries yesterday forward, then overrides today and keeps history', async () => {
    const { db, repo, shop, item, clock } = await setup();
    const tomato = item('Tomato');
    clock.now = new Date(2026, 0, 16, 7, 0);
    const read = async () => (await repo.items(shop.id)).find((i) => i.id === tomato.id)!;
    expect(await read()).toMatchObject({ price_paise: 3000, price_date: '2026-01-15' });
    await repo.savePrices(shop.id, [{ itemId: tomato.id, price: 4000, cost: null }]);
    await repo.savePrices(shop.id, [{ itemId: tomato.id, price: 4200, cost: 3100 }]);
    expect(await read()).toMatchObject({ price_paise: 4200, cost_paise: 3100, price_date: '2026-01-16' });
    expect(await db.query('SELECT id FROM daily_prices WHERE item_id = ?', [tomato.id])).toHaveLength(2);
  });
});

describe('billing', () => {
  it('saves totals, lines and split payment, and does not touch sync_queue', async () => {
    const { db, repo, shop, item } = await setup();
    const c = await repo.addCustomer(shop.id, 'Ravi', '9876543210');
    const bill = await repo.saveBill(shop, {
      lines: [{ item: item('Tomato'), qtyMilli: 1250 }, { item: item('Drumstick'), qtyMilli: 3000 }],
      customerId: c.id, discount: 100, cash: 2000, upi: 1000,
    });
    // 37.50 + 21.00 = 58.50; less 1.00 = 57.50; rounded = 58.00
    expect(bill).toMatchObject({
      bill_no: 1, subtotal_paise: 5850, discount_paise: 100, round_off_paise: 50, total_paise: 5800, credit_paise: 2800,
      payments: [{ mode: 'cash', amount_paise: 2000 }, { mode: 'upi', amount_paise: 1000 }],
    });
    expect((await repo.customers(shop.id))[0]!.due_paise).toBe(2800);
    expect(await db.query('SELECT * FROM sync_queue')).toHaveLength(0);
  });

  it('refuses credit without a customer', async () => {
    const { repo, shop, item } = await setup();
    await expect(
      repo.saveBill(shop, { lines: [{ item: item('Tomato'), qtyMilli: 1000 }], customerId: null, discount: 0, cash: 0, upi: 0 }),
    ).rejects.toMatchObject({ key: 'errCreditCustomer' });
  });

  it('leaves nothing behind when a line fails', async () => {
    const { db, repo, shop, item } = await setup();
    const ghost = { ...item('Tomato'), id: 'missing' };
    await expect(
      repo.saveBill(shop, {
        lines: [{ item: item('Onion'), qtyMilli: 1000 }, { item: ghost, qtyMilli: 1000 }],
        customerId: null, discount: 0, cash: 6600, upi: 0,
      }),
    ).rejects.toThrow();
    expect(await db.query('SELECT id FROM bills')).toHaveLength(0);
    expect(await db.query('SELECT id FROM bill_items')).toHaveLength(0);
  });

  it('numbers simultaneous bills without gaps or clashes', async () => {
    const { repo, shop, item } = await setup();
    const save = () => repo.saveBill(shop, { lines: [{ item: item('Tomato'), qtyMilli: 1000 }], customerId: null, discount: 0, cash: 3000, upi: 0 });
    const bills = await Promise.all([save(), save(), save()]);
    expect(bills.map((b) => b.bill_no).sort()).toEqual([1, 2, 3]);
  });
});

describe('customers and credit', () => {
  it('rejects duplicate and invalid phones', async () => {
    const { repo, shop } = await setup();
    await repo.addCustomer(shop.id, 'Ravi', '9876543210');
    await expect(repo.addCustomer(shop.id, 'Other', '+91 98765 43210')).rejects.toMatchObject({ key: 'errPhoneExists' });
    await expect(repo.addCustomer(shop.id, 'Other', '123')).rejects.toMatchObject({ key: 'errPhone' });
  });
  it('collects up to the due and never more', async () => {
    const { repo, shop, item } = await setup();
    const c = await repo.addCustomer(shop.id, 'Ravi', '9876543210');
    await repo.saveBill(shop, { lines: [{ item: item('Tomato'), qtyMilli: 2000 }], customerId: c.id, discount: 0, cash: 0, upi: 0 });
    await repo.collectCredit(shop.id, c.id, 2500, 'cash');
    await expect(repo.collectCredit(shop.id, c.id, 3501, 'upi')).rejects.toMatchObject({ key: 'errOverDue' });
    await expect(repo.collectCredit(shop.id, c.id, 0, 'upi')).rejects.toMatchObject({ key: 'errAmount' });
    expect((await repo.customers(shop.id))[0]!.due_paise).toBe(3500);
  });
});

describe('day-end and analytics', () => {
  it('reconciles one day and ignores others', async () => {
    const { repo, shop, item, clock } = await setup();
    const c = await repo.addCustomer(shop.id, 'Ravi', '9876543210');
    const sell = (qtyMilli: number, cash: number, upi: number) =>
      repo.saveBill(shop, { lines: [{ item: item('Tomato'), qtyMilli }], customerId: c.id, discount: 0, cash, upi });
    await sell(1000, 3000, 0);
    clock.now = new Date(2026, 0, 16, 9, 0);
    await sell(2000, 1000, 2000); // 60.00, 30.00 on credit
    await sell(1000, 3000, 0);
    await repo.collectCredit(shop.id, c.id, 500, 'cash');
    await repo.collectCredit(shop.id, c.id, 700, 'upi');
    const d = await repo.dayEnd(shop.id, '2026-01-16');
    expect(d).toEqual({
      bills: 2, sales: 9000, cash: 4000, upi: 2000, creditGiven: 3000, collectedCash: 500, collectedUpi: 700, cashExpected: 4500,
    });
    expect(d.cash + d.upi + d.creditGiven).toBe(d.sales);
    expect((await repo.dayEnd(shop.id, '2026-01-17')).sales).toBe(0);
  });

  it('counts discounts against profit and reports sales with no cost', async () => {
    const { repo, shop, item } = await setup();
    await repo.saveBill(shop, {
      lines: [{ item: item('Tomato'), qtyMilli: 1000 }, { item: { ...item('Onion'), cost_paise: null }, qtyMilli: 1000 }],
      customerId: null, discount: 200, cash: 6400, upi: 0,
    });
    const a = await repo.analytics(shop.id, '2026-01-09', '2026-01-15');
    expect(a).toMatchObject({ bills: 1, sales: 6400, averageBill: 6400, profit: 600, salesWithoutCost: 3600 });
    expect(a.items.find((i) => i.name_en === 'Onion')!.profit).toBeNull();
  });
});

describe('mock printer', () => {
  it('prints the bill in the shop language', async () => {
    const { repo, shop, item } = await setup();
    const bill = await repo.saveBill(shop, { lines: [{ item: item('Tomato'), qtyMilli: 500 }], customerId: null, discount: 0, cash: 1500, upi: 0 });
    const receipt = buildReceipt({ ...shop, language: 'ta' }, bill);
    expect(receipt).toContainEqual({ kind: 'text', text: 'தக்காளி', align: 'left' });
    expect(receipt).toContainEqual({ kind: 'pair', left: '  0.5 கிலோ × ₹30', right: '₹15' });
    expect(receipt).toContainEqual({ kind: 'pair', left: 'மொத்தம்', right: '₹15', strong: true });
    const mock = new MockPrinter();
    await mock.print({ receipt, paperWidthMm: 58 });
    expect(mock.jobs).toHaveLength(1);
  });
});
