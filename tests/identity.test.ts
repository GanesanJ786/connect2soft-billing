import { createHash } from 'node:crypto';
import initSqlJs from 'sql.js';
import jsQR from 'jsqr';
import QRCode from 'qrcode';
import { describe, expect, it } from 'vitest';
import { parseBackup, type BackupFile } from '../src/db/backup';
import { Database } from '../src/db/database';
import { Repository } from '../src/db/repository';
import { BACKUP_TABLES, MIGRATIONS } from '../src/db/schema';
import { sqlJsDriver } from '../src/db/sqlJsDriver';
import { ageCredit } from '../src/domain/ageing';
import { findCustomers, formatCustomerCode, qrPayload } from '../src/domain/customer';
import { daysBetween } from '../src/domain/date';
import { pointsFor } from '../src/domain/loyalty';
import { receiptText, whatsappLink } from '../src/domain/whatsapp';
import { buildCustomerCard, buildReceipt } from '../src/printer/receipt';
import { setup } from './helpers';

async function shopWithRavi() {
  const s = await setup();
  const ravi = await s.repo.addCustomer(s.shop.id, 'Ravi', '9876543210');
  const tomato = s.item('Tomato'); // ₹30/kg
  const sell = (kg: number, pay: { cash?: number; upi?: number }, customerId: string | null = ravi.id) =>
    s.repo.saveBill(s.shop, { discount: 0, cash: 0, upi: 0, ...pay, customerId, lines: [{ item: tomato, qtyMilli: kg * 1000 }] });
  const now = async (id = ravi.id) => (await s.repo.customer(s.shop.id, id))!;
  const day = (d: number, month = 0) => (s.clock.now = new Date(2026, month, d, 10, 0));
  return { ...s, ravi, sell, now, day };
}

/** Draws the QR as a camera frame would show it, and reads it as the scanner does. */
function photograph(text: string): string | undefined {
  const { modules } = QRCode.create(text, { errorCorrectionLevel: 'M' });
  const scale = 5;
  const size = (modules.size + 8) * scale;
  const pixels = new Uint8ClampedArray(size * size * 4).fill(255);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const [r, c] = [Math.floor(y / scale) - 4, Math.floor(x / scale) - 4];
      if (r >= 0 && c >= 0 && r < modules.size && c < modules.size && modules.get(r, c)) pixels.fill(0, (y * size + x) * 4, (y * size + x) * 4 + 3);
    }
  }
  return jsQR(pixels, size, size, { inversionAttempts: 'dontInvert' })?.data;
}

describe('customer QR', () => {
  it('holds the random code and nothing else', async () => {
    const { ravi } = await shopWithRavi();
    expect(qrPayload(ravi)).toBe(ravi.customer_code);
    expect(qrPayload(ravi)).toMatch(/^[0-9A-Z]{12}$/);
  });
  it('is read by the scanner and finds the right customer', async () => {
    const { repo, shop, ravi, sell } = await shopWithRavi();
    await repo.addCustomer(shop.id, 'Mala', '9123456780');
    const onBill = buildReceipt(shop, await sell(1, { cash: 3000 })).flatMap((l) => (l.kind === 'qr' ? [l.data] : []));
    expect(onBill).toEqual([ravi.customer_code]);
    expect(await repo.customerByCode(shop.id, photograph(onBill[0]!)!)).toMatchObject({ id: ravi.id, name: 'Ravi' });
  });
  it('can be typed by hand, and other QRs are ignored', async () => {
    const { repo, shop, ravi } = await shopWithRavi();
    const typed = formatCustomerCode(ravi.customer_code).toLowerCase();
    expect(typed).toContain('-');
    expect((await repo.customerByCode(shop.id, typed))!.id).toBe(ravi.id);
    for (const other of ['upi://pay?pa=shop@okaxis&am=1.00', 'https://example.com', '', '000000000000']) {
      expect(await repo.customerByCode(shop.id, other), other).toBeNull();
    }
    expect(await repo.customerByCode('another-shop', ravi.customer_code)).toBeNull();
  });
  it('is on a bill only when a customer is linked and the bill is not cancelled', async () => {
    const { repo, shop, sell } = await shopWithRavi();
    const qrs = (b: Parameters<typeof buildReceipt>[1]) => buildReceipt({ ...shop, upi_id: 'shop@okaxis' }, b).flatMap((l) => (l.kind === 'qr' ? [l.use] : []));
    expect(qrs(await sell(1, { cash: 3000 }, null))).toEqual([]);
    const upiBill = await sell(1, { upi: 3000 });
    expect(qrs(upiBill)).toEqual(['upi', 'customer']);
    await repo.voidBill(shop.id, upiBill.id);
    expect(qrs(await repo.bill(upiBill.id))).toEqual([]);
  });
  it('the customer card shows the shop, the name and the QR, but no phone', async () => {
    const { shop, ravi } = await shopWithRavi();
    const card = JSON.stringify(buildCustomerCard(shop, ravi));
    expect(card).toContain('Ravi');
    expect(card).toContain(shop.name);
    expect(card).toContain(ravi.customer_code);
    expect(card).not.toContain(ravi.phone);
  });
});

describe('phone search', () => {
  const c = (name: string, phone: string) => ({ name, phone, customer_code: 'X' });
  const list = [c('Ravi', '9876543210'), c('Mala', '9000003210'), c('Kumar', '9321055555')];
  const names = (text: string) => findCustomers(list, text).map((x) => x.name);
  it('finds by full number in any format', () => expect(names('+91 98765 43210')).toEqual(['Ravi']));
  it('last 4 digits match only the end, and show everyone who shares them', () => expect(names('3210')).toEqual(['Ravi', 'Mala']));
  it('still finds a part in the middle, or a name', () => {
    expect(names('3210555')).toEqual(['Kumar']);
    expect(names('2105')).toEqual(['Kumar']);
    expect(names('mal')).toEqual(['Mala']);
  });
});

describe('billing with and without a customer', () => {
  it('a walk-in pays by cash or UPI with no customer and leaves no trace', async () => {
    const { db, repo, shop, sell } = await shopWithRavi();
    for (const pay of [{ cash: 60000 }, { upi: 60000 }]) expect(await sell(20, pay, null)).toMatchObject({ customer_id: null, customer_code: null });
    expect(await db.query('SELECT * FROM loyalty_entries')).toEqual([]);
    expect(await repo.customerAnalytics(shop.id, '2026-01-01', '2026-01-31')).toMatchObject({ active: 0, repeat: 0, top: [] });
  });
  it('credit needs a customer', async () => {
    const { sell } = await shopWithRavi();
    await expect(sell(1, { cash: 1000 }, null)).rejects.toMatchObject({ key: 'errCreditCustomer' });
  });
  it('a repeat bill updates the same customer: visits, purchase, due and points', async () => {
    const { repo, shop, ravi, sell, now, day } = await shopWithRavi();
    await sell(5, { cash: 15000 }); // ₹150: 1 point
    day(20);
    const second = await sell(10, { cash: 10000 }); // ₹300, ₹200 on credit: 3 points
    expect(second.customer_id).toBe(ravi.id);
    expect(await now()).toMatchObject({ visits: 2, purchase_paise: 45000, due_paise: 20000, points: 4, last_visit: '2026-01-20' });
    await repo.voidBill(shop.id, second.id);
    expect(await now()).toMatchObject({ visits: 1, purchase_paise: 15000, due_paise: 0, points: 1, last_visit: '2026-01-15' });
    expect((await repo.customerBills(shop.id, ravi.id)).map((b) => b.status)).toEqual(['void', 'completed']);
    expect((await repo.customers(shop.id))[0]).toEqual(await now());
  });
  it('gives points only for full steps, and keeps old points when the rate changes', async () => {
    expect([0, 9999, 10000, 19999, 20000].map((p) => pointsFor(p, 10000))).toEqual([0, 0, 1, 1, 2]);
    expect(() => pointsFor(100, 0)).toThrow();
    const { db, sell, now } = await shopWithRavi();
    await sell(10, { cash: 30000 });
    await db.transaction((tx) => tx.run('UPDATE shops SET paise_per_point = 5000'));
    expect((await now()).points).toBe(3);
  });
});

describe('customer reports', () => {
  it('ages credit oldest first, and always adds up to the due', async () => {
    const credits = [{ date: '2026-01-31', amount: 100 }, { date: '2025-12-01', amount: 1000 }, { date: '2026-01-10', amount: 500 }, { date: '2026-01-20', amount: 300 }];
    expect(ageCredit(credits, 0, '2026-01-31')).toEqual([100, 300, 500, 1000]);
    expect(ageCredit(credits, 1200, '2026-01-31')).toEqual([100, 300, 300, 0]);
    expect(ageCredit(credits, 1900, '2026-01-31')).toEqual([0, 0, 0, 0]);
    expect([24, 23, 16, 15, 1].map((d) => ageCredit([{ date: `2026-01-${String(d).padStart(2, '0')}`, amount: 1 }], 0, '2026-01-31').indexOf(1))).toEqual([0, 1, 1, 2, 2]);
    expect(daysBetween('2026-02-28', '2026-03-01')).toBe(1);

    const { repo, shop, ravi, sell, now, day } = await shopWithRavi();
    await sell(10, {}); // ₹300 credit on 15 Jan
    day(20);
    await sell(5, {}); // ₹150 credit
    await repo.collectCredit(shop.id, ravi.id, 35000, 'cash');
    day(29);
    const [row] = (await repo.customerAnalytics(shop.id, '2026-01-01', '2026-01-31')).ageing;
    expect(row).toEqual({ id: ravi.id, name: 'Ravi', due: 10000, ages: [0, 10000, 0, 0] });
    expect(row!.due).toBe((await now()).due_paise);
  });
  it('counts repeat customers and ranks by purchase', async () => {
    const { repo, shop, ravi, sell, day } = await shopWithRavi();
    const mala = await repo.addCustomer(shop.id, 'Mala', '9123456780');
    await repo.addCustomer(shop.id, 'Never', '9123456781');
    await sell(1, { cash: 3000 });
    day(20);
    await sell(1, { cash: 3000 });
    await sell(9, { cash: 27000 }, mala.id);
    const report = await repo.customerAnalytics(shop.id, '2026-01-20', '2026-01-20');
    expect(report).toMatchObject({ active: 2, repeat: 1 });
    expect(report.top).toEqual([{ id: mala.id, name: 'Mala', purchase: 27000, bills: 1 }, { id: ravi.id, name: 'Ravi', purchase: 3000, bills: 1 }]);
    expect((await repo.customerAnalytics(shop.id, '2026-01-15', '2026-01-15')).repeat).toBe(0);
  });
  it('groups customers who stopped coming at 7, 15 and 30 days', async () => {
    const { repo, shop, sell, day } = await shopWithRavi();
    await sell(1, { cash: 3000 }); // 15 Jan
    const groupOn = async (d: number, month = 0) => {
      day(d, month);
      return (await repo.customerAnalytics(shop.id, '2026-01-01', '2026-01-31')).notVisited.map((g) => g.length);
    };
    expect(await groupOn(21)).toEqual([0, 0, 0]);
    expect(await groupOn(22)).toEqual([1, 0, 0]);
    expect(await groupOn(29)).toEqual([1, 0, 0]);
    expect(await groupOn(30)).toEqual([0, 1, 0]);
    expect(await groupOn(13, 1)).toEqual([0, 1, 0]);
    expect(await groupOn(14, 1)).toEqual([0, 0, 1]);
  });
});

describe('WhatsApp bill', () => {
  it('needs consent, which is off until the customer agrees', async () => {
    const { repo, shop, ravi, now } = await shopWithRavi();
    expect((await now()).whatsapp_consent).toBe(0);
    expect(whatsappLink({ phone: ravi.phone, consent: false }, 'x')).toBeNull();
    expect(whatsappLink({ phone: null, consent: true }, 'x')).toBeNull();
    await repo.setConsent(shop.id, ravi.id, true);
    expect((await now()).whatsapp_consent).toBe(1);
    expect(whatsappLink({ phone: ravi.phone, consent: true }, '₹30 & more')).toBe('https://wa.me/919876543210?text=%E2%82%B930%20%26%20more');
    await repo.setConsent(shop.id, ravi.id, false);
    expect((await now()).whatsapp_consent).toBe(0);
  });
  it('contains the bill and the QR link, but no phone, points or other dues', async () => {
    const { shop, ravi, sell } = await shopWithRavi();
    await sell(10, {}); // an older ₹300 due
    const text = receiptText(buildReceipt({ ...shop, upi_id: 'shop@okaxis' }, await sell(1, { upi: 3000 })));
    expect(text).toContain('*Total  ₹30*');
    expect(text).toContain(`https://connect2soft.com/app/qr#${ravi.customer_code}`);
    for (const secret of [ravi.phone, '300', 'shop@okaxis', 'upi://']) expect(text).not.toContain(secret);
  });
});

describe('moving and updating', () => {
  it('backup and restore keep the code, points, consent and history', async () => {
    const { repo, shop, ravi, sell, now } = await shopWithRavi();
    await sell(10, { cash: 10000 });
    await repo.setConsent(shop.id, ravi.id, true);
    const before = await now();
    expect(before).toMatchObject({ points: 3, whatsapp_consent: 1, due_paise: 20000, visits: 1 });
    const phone2 = await setup();
    const restored = await phone2.repo.restore(parseBackup(JSON.stringify(await repo.backup())));
    expect(await phone2.repo.customerByCode(restored.id, ravi.customer_code)).toEqual(before);
    expect(await phone2.repo.customerBills(restored.id, ravi.id)).toEqual(await repo.customerBills(shop.id, ravi.id));
  });
  it('a 1.2.0 database and its backup open with old customers unconsented and at 0 points', async () => {
    const SQL = await initSqlJs();
    const db = new Database(sqlJsDriver(new SQL.Database()));
    await db.migrate(MIGRATIONS.slice(0, 3));
    const at = '2026-01-10T04:30:00.000Z';
    await db.transaction(async (tx) => {
      await tx.run("INSERT INTO shops (id, shop_type, name, created_at, updated_at) VALUES ('s', 'vegetable', 'Old Shop', ?, ?)", [at, at]);
      await tx.run("INSERT INTO customers (id, shop_id, customer_code, name, phone, created_at, updated_at) VALUES ('c', 's', '0123456789AB', 'Ravi', '9876543210', ?, ?)", [at, at]);
      await tx.run("INSERT INTO bills (id, shop_id, bill_no, bill_date, customer_id, subtotal_paise, discount_paise, round_off_paise, total_paise, credit_paise, created_at, updated_at) VALUES ('b', 's', 1, '2026-01-10', 'c', 30000, 0, 0, 30000, 30000, ?, ?)", [at, at]);
    });
    const tables: BackupFile['tables'] = {};
    for (const t of BACKUP_TABLES.filter((t) => t !== 'loyalty_entries')) tables[t] = await db.query(`SELECT * FROM ${t}`);
    const checksum = createHash('sha256').update(JSON.stringify(tables)).digest('hex');
    const phone2 = await setup();
    await phone2.repo.restore(parseBackup(JSON.stringify({ app: 'connect2soft-billing', schemaVersion: 3, createdAt: at, checksum, tables })));
    const repo = new Repository(db, () => new Date(2026, 0, 15));
    expect((await repo.init('en')).paise_per_point).toBe(10000);
    for (const r of [repo, phone2.repo]) {
      expect(await r.customerByCode('s', '0123456789AB')).toMatchObject({ whatsapp_consent: 0, points: 0, visits: 1, due_paise: 30000 });
    }
  });
});
