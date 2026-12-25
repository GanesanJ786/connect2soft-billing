import initSqlJs from 'sql.js';
import { describe, expect, it } from 'vitest';
import { Database } from '../src/db/database';
import { MIGRATIONS } from '../src/db/schema';
import { sqlJsDriver } from '../src/db/sqlJsDriver';
import { decideUpdate, notesFor, parseVersionInfo, type VersionInfo } from '../src/update/policy';
import { updateErrorKey } from '../src/update/updater';
import { setup } from './helpers';

const info: VersionInfo = {
  latestVersionCode: 5, latestVersionName: '1.4.0', apkUrl: 'https://example.com/a.apk',
  forceUpdate: false, releaseNotes: { en: 'Faster', ta: 'வேகம்' }, minSupportedVersionCode: 3,
};

describe('update decision', () => {
  it.each([[5, 'none'], [6, 'none'], [4, 'optional'], [3, 'optional'], [2, 'required']])('version %i -> %s', (code, d) =>
    expect(decideUpdate(code, info)).toBe(d));
  it('forceUpdate requires it for every older version, but never locks the latest', () => {
    expect(decideUpdate(4, { ...info, forceUpdate: true })).toBe('required');
    expect(decideUpdate(5, { ...info, forceUpdate: true })).toBe('none');
  });
  it('a minimum above the latest APK does not lock shops out', () =>
    expect(decideUpdate(5, { ...info, minSupportedVersionCode: 99 })).toBe('none'));
});

describe('version file', () => {
  it('accepts an object or JSON text', () => {
    expect(parseVersionInfo(info)).toEqual(info);
    expect(parseVersionInfo(JSON.stringify(info))).toEqual(info);
  });
  it.each([
    ['a 404 page', '<html>'], ['nothing', null], ['text version code', { ...info, latestVersionCode: '5' }],
    ['no APK', { ...info, apkUrl: '' }], ['text forceUpdate', { ...info, forceUpdate: 'false' }],
  ])('ignores %s', (_, data) => expect(parseVersionInfo(data)).toBeNull());
  it('shows notes in the shop language, else English', () => {
    expect(notesFor(info, 'ta')).toBe('வேகம்');
    expect(notesFor(info, 'hi')).toBe('Faster');
    expect(notesFor({ ...info, releaseNotes: 'Plain' }, 'hi')).toBe('Plain');
  });
  it('maps native failures to messages', () => {
    expect(updateErrorKey({ code: 'NO_INTERNET' })).toBe('errNoInternet');
    expect(updateErrorKey(new Error('?'))).toBe('errDownload');
  });
});

describe('database upgrade', () => {
  const NEXT = [...MIGRATIONS, ['ALTER TABLE bills ADD COLUMN note TEXT', "UPDATE bills SET note = 'old'"]];

  async function shopWithData() {
    const s = await setup();
    const c = await s.repo.addCustomer(s.shop.id, 'Ravi', '9876543210');
    await s.repo.saveBill(s.shop, { lines: [{ item: s.item('Tomato'), qtyMilli: 2000 }], customerId: c.id, discount: 0, cash: 1000, upi: 0 });
    await s.repo.collectCredit(s.shop.id, c.id, 1500, 'cash');
    const dump = async () => {
      const out: Record<string, unknown[]> = {};
      for (const t of ['shops', 'items', 'daily_prices', 'customers', 'bills', 'bill_items', 'payments', 'credit_payments']) {
        out[t] = await s.db.query(`SELECT * FROM ${t} ORDER BY id`);
      }
      return out;
    };
    return { ...s, dump };
  }

  it('keeps every row, runs once, and carries the due forward', async () => {
    const { db, repo, shop, dump } = await shopWithData();
    const before = await dump();
    await db.migrate(NEXT);
    await db.migrate(NEXT);
    const after = await dump();
    expect(after).toEqual({ ...before, bills: before.bills!.map((b) => ({ ...(b as object), note: 'old' })) });
    expect((await repo.customers(shop.id))[0]!.due_paise).toBe(3500);
  });
  it('a failing migration changes nothing and can be retried', async () => {
    const { db, dump } = await shopWithData();
    const before = await dump();
    await expect(db.migrate([...MIGRATIONS, ['ALTER TABLE bills ADD COLUMN note TEXT', 'DELETE FROM bill_items', 'BROKEN SQL']])).rejects.toThrow();
    expect(await dump()).toEqual(before);
    await db.migrate(NEXT);
    expect(await db.query('SELECT note FROM bills')).toEqual([{ note: 'old' }]);
  });
  it('refuses data from a newer app instead of damaging it', async () => {
    const { db } = await shopWithData();
    await db.migrate(NEXT);
    await expect(db.migrate(MIGRATIONS)).rejects.toThrow(/newer version/);
  });
  it('creates a new database straight at the latest version', async () => {
    const SQL = await initSqlJs();
    const db = new Database(sqlJsDriver(new SQL.Database()));
    await db.migrate(NEXT);
    expect(await db.query('SELECT version FROM schema_migrations ORDER BY version')).toEqual(NEXT.map((_, i) => ({ version: i + 1 })));
  });
});
