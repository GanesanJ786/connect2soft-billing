import initSqlJs from 'sql.js';
import { Database } from '../src/db/database';
import { Repository } from '../src/db/repository';
import { sqlJsDriver } from '../src/db/sqlJsDriver';

export async function setup() {
  const SQL = await initSqlJs();
  const clock = { now: new Date(2026, 0, 15, 10, 0) };
  const db = new Database(sqlJsDriver(new SQL.Database()));
  const repo = new Repository(db, () => clock.now);
  const shop = await repo.init('en');
  const items = await repo.items(shop.id);
  const item = (name: string) => items.find((i) => i.name_en === name)!;
  return { db, repo, shop, items, item, clock };
}
