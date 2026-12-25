import { CapacitorSQLite, SQLiteConnection } from '@capacitor-community/sqlite';
import type { Row, SqlDriver } from './database';

const DB_NAME = 'muse_billing';

/** SQLite file on the phone, via @capacitor-community/sqlite. */
export async function openNativeDriver(): Promise<SqlDriver> {
  const sqlite = new SQLiteConnection(CapacitorSQLite);
  // After a WebView reload the native side may still hold the old connection.
  const consistent = (await sqlite.checkConnectionsConsistency()).result;
  const exists = (await sqlite.isConnection(DB_NAME, false)).result;
  const db =
    consistent && exists
      ? await sqlite.retrieveConnection(DB_NAME, false)
      : await sqlite.createConnection(DB_NAME, false, 'no-encryption', 1, false);
  await db.open();

  return {
    query: async (sql, params) => ((await db.query(sql, params)).values ?? []) as Row[],
    run: async (sql, params) => {
      // `false`: do not let the plugin wrap each statement in its own transaction.
      await db.run(sql, params, false);
    },
    begin: async () => void (await db.beginTransaction()),
    commit: async () => void (await db.commitTransaction()),
    rollback: async () => void (await db.rollbackTransaction()),
  };
}
