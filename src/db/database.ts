import { MIGRATIONS } from './schema';

export type SqlValue = string | number | null;
export type Row = Record<string, SqlValue>;

/** The only thing that differs between Android/iOS SQLite and the browser/test build. */
export interface SqlDriver {
  query(sql: string, params: SqlValue[]): Promise<Row[]>;
  run(sql: string, params: SqlValue[]): Promise<void>;
  begin(): Promise<void>;
  commit(): Promise<void>;
  rollback(): Promise<void>;
}

export interface Tx {
  query<T>(sql: string, params?: SqlValue[]): Promise<T[]>;
  run(sql: string, params?: SqlValue[]): Promise<void>;
}

export const MIGRATIONS_TABLE =
  'CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL)';

/** Applies every migration after version `from`, recording each one. */
export async function applyMigrations(tx: Tx, from: number, migrations: string[][]): Promise<void> {
  for (let version = from + 1; version <= migrations.length; version++) {
    for (const sql of migrations[version - 1]!) await tx.run(sql);
    await tx.run('INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?)', [version, new Date().toISOString()]);
  }
}

/**
 * Serialises access to the single connection, so that no other statement can
 * slip into the middle of an open transaction.
 */
export class Database {
  private tail: Promise<unknown> = Promise.resolve();
  private readonly raw: Tx;

  constructor(private readonly driver: SqlDriver) {
    this.raw = {
      query: async <T>(sql: string, params: SqlValue[] = []) => (await driver.query(sql, params)) as T[],
      run: (sql, params = []) => driver.run(sql, params),
    };
  }

  query<T>(sql: string, params: SqlValue[] = []): Promise<T[]> {
    return this.exclusive(() => this.raw.query<T>(sql, params));
  }

  /** All writes go through here. Use only `tx` inside `fn`; using the Database would deadlock. */
  transaction<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
    return this.exclusive(async () => {
      await this.driver.begin();
      try {
        const result = await fn(this.raw);
        await this.driver.commit();
        return result;
      } catch (error) {
        // Surface the original failure even if the rollback itself complains.
        await this.driver.rollback().catch(() => undefined);
        throw error;
      }
    });
  }

  /**
   * Runs the migrations this database has not had yet. Each one commits together
   * with its version number, so a failure or a dead battery leaves the previous
   * version and all its data intact, and the next launch tries again.
   */
  async migrate(migrations: string[][] = MIGRATIONS): Promise<void> {
    await this.transaction((tx) => tx.run(MIGRATIONS_TABLE));
    const [row] = await this.query<{ v: number | null }>('SELECT MAX(version) AS v FROM schema_migrations');
    const from = row?.v ?? 0;
    if (from > migrations.length) throw new Error('This data was saved by a newer version of the app. Please update.');
    for (let version = from + 1; version <= migrations.length; version++) {
      await this.transaction((tx) => applyMigrations(tx, version - 1, migrations.slice(0, version)));
    }
  }

  private exclusive<T>(fn: () => Promise<T>): Promise<T> {
    const result = this.tail.then(fn);
    this.tail = result.catch(() => undefined);
    return result;
  }
}
