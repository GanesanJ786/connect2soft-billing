/** Notes a changed row for the cloud copy, but only on a phone that has joined. */
const trackChange = (table: string, event: 'INSERT' | 'UPDATE') =>
  `CREATE TRIGGER sync_${table}_${event.toLowerCase()} AFTER ${event} ON ${table} WHEN EXISTS (SELECT 1 FROM sync_state) BEGIN
    DELETE FROM sync_queue WHERE id = '${table}:' || NEW.id;
    ${queueRows(table, 'NEW.shop_id', 'NEW.id', '')};
  END`;

/**
 * One waiting entry per row. `payload` is a random mark: the entry is removed after
 * sending only if the mark is still the same, so a change made meanwhile is not lost.
 */
const queueRows = (table: string, shopId: string, rowId: string, from: string) =>
  `INSERT INTO sync_queue (id, shop_id, table_name, row_id, operation, payload, created_at, updated_at)
    SELECT '${table}:' || ${rowId}, ${shopId}, '${table}', ${rowId}, 'update', hex(randomblob(8)), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now')${from}`;

/** Queues everything the shop has, for the first upload and after a restore. */
export const QUEUE_ALL: readonly string[] = [
  'DELETE FROM sync_queue',
  ...['shops', 'items', 'daily_prices', 'stock_entries', 'customers', 'bills', 'bill_items', 'payments', 'credit_payments', 'loyalty_entries']
    .map((t) => queueRows(t, t === 'shops' ? 'id' : 'shop_id', 'id', ` FROM ${t}`)),
];

/**
 * Append-only list of migrations; index + 1 is the version. Never edit one that
 * has shipped. Conventions: ids are UUIDs (mergeable across devices later),
 * *_paise are integer paise, *_milli are thousandths of a unit, *_date are the
 * shop's local YYYY-MM-DD, *_at are UTC ISO timestamps. Every table has shop_id.
 */
export const MIGRATIONS: string[][] = [
  [
    `CREATE TABLE shops (
      id TEXT PRIMARY KEY NOT NULL,
      shop_type TEXT NOT NULL,
      name TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      address TEXT NOT NULL DEFAULT '',
      language TEXT NOT NULL DEFAULT 'en' CHECK (language IN ('en','hi','ta')),
      round_to_rupee INTEGER NOT NULL DEFAULT 1 CHECK (round_to_rupee IN (0,1)),
      paper_width_mm INTEGER NOT NULL DEFAULT 58 CHECK (paper_width_mm IN (58,80)),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`,
    `CREATE TABLE items (
      id TEXT PRIMARY KEY NOT NULL,
      shop_id TEXT NOT NULL REFERENCES shops(id),
      shop_type TEXT NOT NULL,
      name_en TEXT NOT NULL,
      name_hi TEXT NOT NULL,
      name_ta TEXT NOT NULL,
      unit TEXT NOT NULL CHECK (unit IN ('kg','piece','bunch')),
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`,
    `CREATE INDEX idx_items_shop ON items(shop_id, is_active, sort_order)`,
    `CREATE TABLE daily_prices (
      id TEXT PRIMARY KEY NOT NULL,
      shop_id TEXT NOT NULL REFERENCES shops(id),
      item_id TEXT NOT NULL REFERENCES items(id),
      price_date TEXT NOT NULL,
      cost_paise INTEGER CHECK (cost_paise >= 0),
      price_paise INTEGER NOT NULL CHECK (price_paise > 0),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE (shop_id, item_id, price_date)
    )`,
    `CREATE TABLE customers (
      id TEXT PRIMARY KEY NOT NULL,
      shop_id TEXT NOT NULL REFERENCES shops(id),
      customer_code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      phone TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE (shop_id, phone)
    )`,
    `CREATE TABLE bills (
      id TEXT PRIMARY KEY NOT NULL,
      shop_id TEXT NOT NULL REFERENCES shops(id),
      bill_no INTEGER NOT NULL,
      bill_date TEXT NOT NULL,
      customer_id TEXT REFERENCES customers(id),
      subtotal_paise INTEGER NOT NULL CHECK (subtotal_paise >= 0),
      discount_paise INTEGER NOT NULL CHECK (discount_paise >= 0),
      round_off_paise INTEGER NOT NULL,
      total_paise INTEGER NOT NULL CHECK (total_paise >= 0),
      credit_paise INTEGER NOT NULL CHECK (credit_paise >= 0),
      status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('completed','void')),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE (shop_id, bill_no),
      CHECK (total_paise = subtotal_paise - discount_paise + round_off_paise),
      CHECK (credit_paise <= total_paise),
      CHECK (credit_paise = 0 OR customer_id IS NOT NULL)
    )`,
    `CREATE INDEX idx_bills_date ON bills(shop_id, bill_date)`,
    `CREATE INDEX idx_bills_customer ON bills(customer_id)`,
    `CREATE TABLE bill_items (
      id TEXT PRIMARY KEY NOT NULL,
      shop_id TEXT NOT NULL REFERENCES shops(id),
      bill_id TEXT NOT NULL REFERENCES bills(id),
      item_id TEXT NOT NULL REFERENCES items(id),
      line_no INTEGER NOT NULL,
      name_en TEXT NOT NULL,
      name_hi TEXT NOT NULL,
      name_ta TEXT NOT NULL,
      unit TEXT NOT NULL,
      qty_milli INTEGER NOT NULL CHECK (qty_milli > 0),
      price_paise INTEGER NOT NULL CHECK (price_paise > 0),
      line_total_paise INTEGER NOT NULL CHECK (line_total_paise >= 0),
      line_cost_paise INTEGER CHECK (line_cost_paise >= 0),
      created_at TEXT NOT NULL,
      UNIQUE (bill_id, line_no)
    )`,
    `CREATE INDEX idx_bill_items_item ON bill_items(shop_id, item_id)`,
    `CREATE TABLE payments (
      id TEXT PRIMARY KEY NOT NULL,
      shop_id TEXT NOT NULL REFERENCES shops(id),
      bill_id TEXT NOT NULL REFERENCES bills(id),
      mode TEXT NOT NULL CHECK (mode IN ('cash','upi')),
      amount_paise INTEGER NOT NULL CHECK (amount_paise > 0),
      created_at TEXT NOT NULL
    )`,
    `CREATE INDEX idx_payments_bill ON payments(bill_id)`,
    `CREATE TABLE credit_payments (
      id TEXT PRIMARY KEY NOT NULL,
      shop_id TEXT NOT NULL REFERENCES shops(id),
      customer_id TEXT NOT NULL REFERENCES customers(id),
      payment_date TEXT NOT NULL,
      mode TEXT NOT NULL CHECK (mode IN ('cash','upi')),
      amount_paise INTEGER NOT NULL CHECK (amount_paise > 0),
      created_at TEXT NOT NULL
    )`,
    `CREATE INDEX idx_credit_payments_customer ON credit_payments(customer_id)`,
    `CREATE INDEX idx_credit_payments_date ON credit_payments(shop_id, payment_date)`,
    // Filled by the triggers of migration 5.
    `CREATE TABLE sync_queue (
      id TEXT PRIMARY KEY NOT NULL,
      shop_id TEXT NOT NULL REFERENCES shops(id),
      table_name TEXT NOT NULL,
      row_id TEXT NOT NULL,
      operation TEXT NOT NULL CHECK (operation IN ('insert','update','delete')),
      payload TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','done','failed')),
      attempts INTEGER NOT NULL DEFAULT 0,
      last_error TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`,
    `CREATE INDEX idx_sync_queue_status ON sync_queue(shop_id, status, created_at)`,
  ],
  // 2: UPI QR, bill cancellation, owner PIN (app 1.1.0)
  [
    `ALTER TABLE shops ADD COLUMN upi_id TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE bills ADD COLUMN voided_at TEXT`,
    `CREATE TABLE owner_pins (
      shop_id TEXT PRIMARY KEY NOT NULL REFERENCES shops(id),
      salt TEXT NOT NULL,
      pin_hash TEXT NOT NULL,
      recovery_hash TEXT NOT NULL,
      failed_attempts INTEGER NOT NULL DEFAULT 0,
      locked_until TEXT,
      updated_at TEXT NOT NULL
    )`,
  ],
  // 3: optional stock per item (app 1.2.0)
  [
    `CREATE TABLE stock_entries (
      id TEXT PRIMARY KEY NOT NULL,
      shop_id TEXT NOT NULL REFERENCES shops(id),
      item_id TEXT NOT NULL REFERENCES items(id),
      entry_date TEXT NOT NULL,
      kind TEXT NOT NULL CHECK (kind IN ('in','out')),
      qty_milli INTEGER NOT NULL CHECK (qty_milli > 0),
      created_at TEXT NOT NULL
    )`,
    `CREATE INDEX idx_stock_entries_item ON stock_entries(shop_id, item_id)`,
  ],
  // 4: WhatsApp consent and loyalty points (app 1.3.0)
  [
    `ALTER TABLE customers ADD COLUMN whatsapp_consent INTEGER NOT NULL DEFAULT 0 CHECK (whatsapp_consent IN (0,1))`,
    `ALTER TABLE customers ADD COLUMN consent_at TEXT`,
    `ALTER TABLE shops ADD COLUMN paise_per_point INTEGER NOT NULL DEFAULT 10000 CHECK (paise_per_point > 0)`,
    // Nothing writes 'redeem' until offers are built.
    `CREATE TABLE loyalty_entries (
      id TEXT PRIMARY KEY NOT NULL,
      shop_id TEXT NOT NULL REFERENCES shops(id),
      customer_id TEXT NOT NULL REFERENCES customers(id),
      bill_id TEXT REFERENCES bills(id),
      kind TEXT NOT NULL CHECK (kind IN ('earn','redeem')),
      points INTEGER NOT NULL CHECK (points > 0),
      created_at TEXT NOT NULL
    )`,
    `CREATE INDEX idx_loyalty_customer ON loyalty_entries(customer_id)`,
  ],
  // 5: cloud copy (app 1.4.0). One row in sync_state means this phone has joined.
  [
    `CREATE TABLE sync_state (
      shop_id TEXT PRIMARY KEY NOT NULL REFERENCES shops(id),
      joined_at TEXT NOT NULL
    )`,
    // Left over from backups of older versions; nothing was ever written here.
    'DELETE FROM sync_queue',
    trackChange('shops', 'INSERT').replace('NEW.shop_id', 'NEW.id'),
    trackChange('shops', 'UPDATE').replace('NEW.shop_id', 'NEW.id'),
    ...['items', 'daily_prices', 'bills'].flatMap((t) => [trackChange(t, 'INSERT'), trackChange(t, 'UPDATE')]),
    // Only a customer's random ID is ever sent, so later changes do not matter.
    ...['customers', 'stock_entries', 'bill_items', 'payments', 'credit_payments', 'loyalty_entries'].map((t) => trackChange(t, 'INSERT')),
  ],
];

/**
 * Every table with shop data, parents before children. A new table must be added
 * here or it will be missing from backups (a test checks this). owner_pins and
 * sync_state belong to the phone, not the shop, and are left out on purpose.
 */
export const BACKUP_TABLES: readonly string[] = [
  'shops', 'items', 'stock_entries', 'daily_prices', 'customers', 'bills', 'bill_items', 'payments', 'credit_payments', 'loyalty_entries', 'sync_queue',
];
