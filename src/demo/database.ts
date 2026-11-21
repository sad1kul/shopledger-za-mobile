import * as Crypto from "expo-crypto";
import {openDatabaseAsync,type SQLiteDatabase} from "expo-sqlite";
import {evaluateTrial,type TrialStatus} from "./trial";

export const DEMO_DATABASE_NAME="shopledger_za_demo_fresh.db";

let databasePromise:Promise<SQLiteDatabase>|null=null;

export const passwordDigest=async(password:string,salt:string):Promise<string> =>
  Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256,salt+":"+password);

export const newId=():string=>Crypto.randomUUID();

async function initialize():Promise<SQLiteDatabase>{
  const db=await openDatabaseAsync(DEMO_DATABASE_NAME);
  await db.execAsync(`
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
  `);
  // Empty trial on first launch. No sample products, customers, sales or users.
  const trial=await db.getFirstAsync<{id:number}>("SELECT id FROM demo_trial WHERE id=1");
  if(!trial){
    const now=Date.now();
    await db.runAsync("INSERT OR IGNORE INTO demo_trial(id,started_ms,highest_seen_ms) VALUES (1,?,?)",now,now);
  }
  return db;
}

export const getDemoDatabase=():Promise<SQLiteDatabase>=>{
  if(!databasePromise)databasePromise=initialize().catch(error=>{databasePromise=null;throw error});
  return databasePromise;
};

export async function getDemoStatus():Promise<TrialStatus>{
  const db=await getDemoDatabase();
  const holder:{value?:TrialStatus}={};
  await db.withExclusiveTransactionAsync(async tx=>{
    const row=await tx.getFirstAsync<{started_ms:number;highest_seen_ms:number}>(
      "SELECT started_ms,highest_seen_ms FROM demo_trial WHERE id=1");
    if(!row)throw new Error("Trial record unavailable");
    const now=Date.now();
    const status=evaluateTrial(row.started_ms,row.highest_seen_ms,now);
    // Persist the highest device time, including the first observation of expiry.
    // Otherwise a clock moved forward past day seven and then backward could unlock it.
    if(status.state!=="clock_error" && now>row.highest_seen_ms){
      await tx.runAsync("UPDATE demo_trial SET highest_seen_ms=? WHERE id=1",now);
    }
    holder.value=status;
  });
  if(!holder.value)throw new Error("Trial status unavailable");
  return holder.value;
}
export async function assertDemoActive():Promise<SQLiteDatabase>{
  const status=await getDemoStatus();
  if(status.state==="expired")throw new Error("This seven-day demo has expired.");
  if(status.state==="clock_error")throw new Error("Device date/time changed. Restore automatic date and time.");
  return getDemoDatabase();
}

/** A new installation must create its own local administrator before sign-in. */
export async function isDemoConfigured():Promise<boolean>{
  const db=await getDemoDatabase();
  const row=await db.getFirstAsync<{count:number}>("SELECT count(*) AS count FROM demo_users WHERE role='ADMIN'");
  return (row?.count??0)>0;
}
