/** Local-only database schema for the seven-day demo. No demo records are seeded. */
export const DEMO_SCHEMA_SQL=String.raw`
    PRAGMA foreign_keys = ON;
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS demo_trial (
      id INTEGER PRIMARY KEY CHECK(id=1),
      started_ms INTEGER NOT NULL,
      highest_seen_ms INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS demo_store (id INTEGER PRIMARY KEY CHECK(id=1),name TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS demo_users (
      id TEXT PRIMARY KEY, username TEXT NOT NULL UNIQUE, display_name TEXT NOT NULL,
      salt TEXT NOT NULL, password_digest TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('ADMIN','CASHIER')),active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS demo_products (
      id TEXT PRIMARY KEY,name TEXT NOT NULL,sku TEXT,category TEXT,
      price_cents INTEGER NOT NULL CHECK(price_cents>=0),
      cost_cents INTEGER NOT NULL DEFAULT 0,stock_qty INTEGER NOT NULL DEFAULT 0,
      reorder_level INTEGER NOT NULL DEFAULT 5,track_inventory INTEGER NOT NULL DEFAULT 1,
      active INTEGER NOT NULL DEFAULT 1,deleted_at TEXT,created_at TEXT NOT NULL,updated_at TEXT NOT NULL
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_demo_products_live_sku ON demo_products(sku) WHERE deleted_at IS NULL AND sku IS NOT NULL;
    CREATE INDEX IF NOT EXISTS idx_demo_products_name ON demo_products(name);
    CREATE TABLE IF NOT EXISTS demo_customers (
      id TEXT PRIMARY KEY,name TEXT NOT NULL,phone TEXT,balance_cents INTEGER NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1,deleted_at TEXT,created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_demo_customers_name ON demo_customers(name);
    CREATE TABLE IF NOT EXISTS demo_sales (
      id TEXT PRIMARY KEY,receipt_number TEXT UNIQUE NOT NULL,sold_by_id TEXT NOT NULL REFERENCES demo_users(id),
      customer_id TEXT REFERENCES demo_customers(id),payment_method TEXT NOT NULL CHECK(payment_method IN ('CASH','CREDIT')),
      total_cents INTEGER NOT NULL,business_date TEXT NOT NULL,created_at TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'completed',void_reason TEXT,voided_at TEXT
    );
    CREATE TABLE IF NOT EXISTS demo_sale_lines (
      id TEXT PRIMARY KEY,sale_id TEXT NOT NULL REFERENCES demo_sales(id),
      product_id TEXT NOT NULL REFERENCES demo_products(id),name TEXT NOT NULL,sku TEXT,
      quantity INTEGER NOT NULL,unit_price_cents INTEGER NOT NULL,line_total_cents INTEGER NOT NULL,
      affects_inventory INTEGER NOT NULL DEFAULT 1
    );
    CREATE TABLE IF NOT EXISTS demo_ledger (
      id TEXT PRIMARY KEY,customer_id TEXT NOT NULL REFERENCES demo_customers(id),
      type TEXT NOT NULL CHECK(type IN ('CHARGE','PAYMENT','REVERSAL')),
      amount_cents INTEGER NOT NULL,sale_id TEXT,note TEXT,created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_demo_ledger_customer ON demo_ledger(customer_id,created_at);
    CREATE TABLE IF NOT EXISTS demo_stock_movements (
      id TEXT PRIMARY KEY,product_id TEXT NOT NULL REFERENCES demo_products(id),
      type TEXT NOT NULL CHECK(type IN ('OPENING','ADJUSTMENT','SALE','RESTOCK')),
      before_qty INTEGER NOT NULL,delta_qty INTEGER NOT NULL,after_qty INTEGER NOT NULL,
      sale_id TEXT,created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_demo_stock_moves_product ON demo_stock_movements(product_id,created_at);
  `;
