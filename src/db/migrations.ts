export type Migration = { version: number; name: string; sql: string };

export const migrations: Migration[] = [
  {
    version: 1,
    name: "foundation",
    sql: `
    CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, name TEXT NOT NULL, applied_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS businesses (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, address TEXT, phone TEXT, vat_number TEXT,
      currency TEXT NOT NULL DEFAULT 'ZAR', receipt_width INTEGER NOT NULL DEFAULT 58,
      receipt_footer TEXT, tax_enabled INTEGER NOT NULL DEFAULT 0,
      default_tax_percentage REAL NOT NULL DEFAULT 0,
      inventory_tracking_enabled INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL, updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY, business_id TEXT NOT NULL REFERENCES businesses(id), name TEXT NOT NULL,
      sku TEXT, category TEXT, selling_price_cents INTEGER NOT NULL CHECK(selling_price_cents >= 0),
      stock_quantity INTEGER NOT NULL DEFAULT 0, low_stock_threshold INTEGER NOT NULL DEFAULT 0,
      track_inventory INTEGER NOT NULL DEFAULT 1, is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL, updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS bills (
      id TEXT PRIMARY KEY, business_id TEXT NOT NULL REFERENCES businesses(id), bill_number TEXT NOT NULL UNIQUE,
      subtotal_cents INTEGER NOT NULL, discount_cents INTEGER NOT NULL DEFAULT 0, tax_cents INTEGER NOT NULL DEFAULT 0,
      total_cents INTEGER NOT NULL, total_units INTEGER NOT NULL, payment_method TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'completed', print_status TEXT NOT NULL DEFAULT 'not_printed', pdf_uri TEXT,
      void_reason TEXT, created_at TEXT NOT NULL, voided_at TEXT
    );
    CREATE TABLE IF NOT EXISTS bill_items (
      id TEXT PRIMARY KEY, bill_id TEXT NOT NULL REFERENCES bills(id), product_id TEXT REFERENCES products(id),
      product_name_snapshot TEXT NOT NULL, sku_snapshot TEXT, quantity INTEGER NOT NULL,
      unit_price_cents INTEGER NOT NULL, line_total_cents INTEGER NOT NULL,
      affects_inventory INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS inventory_movements (
      id TEXT PRIMARY KEY, product_id TEXT NOT NULL REFERENCES products(id), bill_id TEXT REFERENCES bills(id),
      movement_type TEXT NOT NULL, quantity_before INTEGER NOT NULL, quantity_change INTEGER NOT NULL,
      quantity_after INTEGER NOT NULL, note TEXT, created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS app_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS idx_products_name ON products(name);
    CREATE INDEX IF NOT EXISTS idx_bills_created_at ON bills(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_inventory_movements_product ON inventory_movements(product_id, created_at DESC);
  `,
  },
  { version: 2, name: 'sync_outbox_customers', sql: `
  CREATE TABLE IF NOT EXISTS sync_operations (id TEXT PRIMARY KEY,business_id TEXT NOT NULL REFERENCES businesses(id),event_type TEXT NOT NULL,payload_json TEXT NOT NULL,state TEXT NOT NULL DEFAULT 'pending',retry_count INTEGER NOT NULL DEFAULT 0,last_error TEXT,created_at TEXT NOT NULL,synced_at TEXT);
  CREATE INDEX IF NOT EXISTS idx_sync_pending ON sync_operations(state,created_at);
  CREATE TABLE IF NOT EXISTS customers (id TEXT PRIMARY KEY,business_id TEXT NOT NULL REFERENCES businesses(id),name TEXT NOT NULL,phone TEXT,credit_limit_cents INTEGER,created_at TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS receivable_entries (id TEXT PRIMARY KEY,business_id TEXT NOT NULL REFERENCES businesses(id),customer_id TEXT NOT NULL REFERENCES customers(id),source_type TEXT NOT NULL,source_id TEXT NOT NULL,signed_amount_cents INTEGER NOT NULL,created_at TEXT NOT NULL);
  CREATE INDEX IF NOT EXISTS idx_receivables_customer ON receivable_entries(customer_id,created_at);
  ` },
];
