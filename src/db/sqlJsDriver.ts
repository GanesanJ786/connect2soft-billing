import type { Database as SqlJsDatabase } from 'sql.js';
import type { Row, SqlDriver } from './database';

/** Real SQLite compiled to WASM. Used by unit tests and by `npm run dev` in a browser. */
export function sqlJsDriver(db: SqlJsDatabase, afterCommit?: () => Promise<void>): SqlDriver {
  db.run('PRAGMA foreign_keys = ON');
  return {
    async query(sql, params) {
      const stmt = db.prepare(sql, params);
      try {
        const rows: Row[] = [];
        while (stmt.step()) rows.push(stmt.getAsObject() as Row);
        return rows;
      } finally {
        stmt.free();
      }
    },
    run: async (sql, params) => void db.run(sql, params),
    begin: async () => void db.run('BEGIN IMMEDIATE'),
    commit: async () => {
      db.run('COMMIT');
      await afterCommit?.();
    },
    rollback: async () => void db.run('ROLLBACK'),
  };
}
