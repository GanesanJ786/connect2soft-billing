import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils.js';
import { AppError } from '../i18n';
import { applyMigrations, MIGRATIONS_TABLE, type Database, type Row, type SqlValue } from './database';
import { BACKUP_TABLES, MIGRATIONS } from './schema';

const APP = 'connect2soft-billing';

export interface BackupFile {
  app: typeof APP;
  schemaVersion: number;
  createdAt: string;
  /** SHA-256 of the tables, to catch damaged or edited files. */
  checksum: string;
  tables: Record<string, Row[]>;
}

const checksum = (tables: BackupFile['tables']) => bytesToHex(sha256(utf8ToBytes(JSON.stringify(tables))));

/** Everything except the owner PIN, read in one transaction so that it is consistent. */
export async function createBackup(db: Database, now: Date): Promise<BackupFile> {
  return db.transaction(async (tx) => {
    const tables: BackupFile['tables'] = {};
    for (const table of BACKUP_TABLES) tables[table] = await tx.query<Row>(`SELECT * FROM ${table}`);
    return { app: APP, schemaVersion: MIGRATIONS.length, createdAt: now.toISOString(), checksum: checksum(tables), tables };
  });
}

/** Checks a file completely before anything on the phone is touched. */
export function parseBackup(text: string): BackupFile {
  let file: BackupFile;
  try {
    file = JSON.parse(text) as BackupFile;
  } catch {
    throw new AppError('errBackupFile');
  }
  if (file?.app !== APP || !Number.isSafeInteger(file.schemaVersion) || file.schemaVersion < 1 || !file.tables) {
    throw new AppError('errBackupFile');
  }
  if (file.schemaVersion > MIGRATIONS.length) throw new AppError('errBackupNewer');
  const names = Object.keys(file.tables);
  const valid =
    names.every((n) => BACKUP_TABLES.includes(n) && Array.isArray(file.tables[n])) &&
    file.tables.shops?.length &&
    names.every((n) => file.tables[n]!.every((r) => Object.keys(r).every((c) => /^[a-z_]+$/.test(c)))) &&
    checksum(file.tables) === file.checksum;
  if (!valid) throw new AppError('errBackupFile');
  return file;
}

/**
 * Replaces all shop data with the backup, in one transaction: any failure leaves
 * the phone exactly as it was. The tables are rebuilt at the backup's own schema
 * version and then migrated, so backups from older app versions keep working.
 * This phone's owner PIN is kept.
 */
export async function restoreBackup(db: Database, file: BackupFile): Promise<void> {
  await db.transaction(async (tx) => {
    const [pin] = await tx.query<Row>('SELECT * FROM owner_pins LIMIT 1');
    await tx.run('DROP TABLE owner_pins');
    for (const table of [...BACKUP_TABLES].reverse()) await tx.run(`DROP TABLE ${table}`);
    await tx.run('DROP TABLE schema_migrations');

    await tx.run(MIGRATIONS_TABLE);
    await applyMigrations(tx, 0, MIGRATIONS.slice(0, file.schemaVersion));
    for (const table of BACKUP_TABLES) {
      const rows = file.tables[table] ?? [];
      if (!rows.length) continue;
      const cols = Object.keys(rows[0]!);
      const perBatch = Math.max(1, Math.floor(900 / cols.length));
      for (let i = 0; i < rows.length; i += perBatch) {
        const batch = rows.slice(i, i + perBatch);
        const values = batch.map(() => `(${cols.map(() => '?').join(', ')})`).join(', ');
        const params = batch.flatMap((r) => cols.map((c): SqlValue => r[c] ?? null));
        await tx.run(`INSERT INTO ${table} (${cols.join(', ')}) VALUES ${values}`, params);
      }
      const [count] = await tx.query<{ n: number }>(`SELECT COUNT(*) AS n FROM ${table}`);
      if (count!.n !== rows.length) throw new Error(`Restore of ${table} is incomplete`);
    }
    await applyMigrations(tx, file.schemaVersion, MIGRATIONS);

    if (pin) {
      const row: Row = { ...pin, shop_id: file.tables.shops![0]!.id! };
      const cols = Object.keys(row);
      await tx.run(`INSERT INTO owner_pins (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`, Object.values(row));
    }
  });
}
