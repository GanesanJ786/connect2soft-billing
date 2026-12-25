import initSqlJs from 'sql.js';
import wasmUrl from 'sql.js/dist/sql-wasm-browser.wasm?url';
import type { SqlDriver } from './database';
import { sqlJsDriver } from './sqlJsDriver';

/** Development only: keeps the whole SQLite file in IndexedDB. Phones use nativeDriver. */
export async function openBrowserDriver(): Promise<SqlDriver> {
  const SQL = await initSqlJs({ locateFile: () => wasmUrl });
  const store = await openStore();
  const saved = await store.get();
  const db = new SQL.Database(saved);
  return sqlJsDriver(db, async () => {
    const bytes = db.export();
    // export() reopens the database, which resets this pragma.
    db.run('PRAGMA foreign_keys = ON');
    await store.set(bytes);
  });
}

async function openStore() {
  const idb = await new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open('muse_billing_dev', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('files');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  const request = <T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>) =>
    new Promise<T>((resolve, reject) => {
      const tx = idb.transaction('files', mode);
      const req = fn(tx.objectStore('files'));
      tx.oncomplete = () => resolve(req.result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  return {
    get: () => request<Uint8Array | undefined>('readonly', (s) => s.get('db')),
    set: (bytes: Uint8Array) => request('readwrite', (s) => s.put(bytes, 'db')),
  };
}
