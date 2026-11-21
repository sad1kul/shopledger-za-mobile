import * as Crypto from "expo-crypto";
import {openDatabaseAsync,type SQLiteDatabase} from "expo-sqlite";
import {evaluateTrial,type TrialStatus} from "./trial";

export const DEMO_DATABASE_NAME="shopledger_za_demo.db";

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
    CREATE TABLE IF NOT EXISTS demo_users (
      id TEXT PRIMARY KEY, username TEXT NOT NULL UNIQUE, display_name TEXT NOT NULL,
      salt TEXT NOT NULL, password_digest TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('ADMIN','CASHIER')),active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS demo_products (
      id TEXT PRIMARY KEY,name TEXT NOT NULL,sku TEXT UNIQUE,category TEXT,
      price_cents INTEGER NOT NULL CHECK(price_cents>=0),
      cost_cents INTEGER NOT NULL DEFAULT 0,stock_qty INTEGER NOT NULL DEFAULT 0,
      reorder_level INTEGER NOT NULL DEFAULT 5,track_inventory INTEGER NOT NULL DEFAULT 1,
      active INTEGER NOT NULL DEFAULT 1,created_at TEXT NOT NULL,updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_demo_products_name ON demo_products(name);
    CREATE TABLE IF NOT EXISTS demo_customers (
      id TEXT PRIMARY KEY,name TEXT NOT NULL,phone TEXT,balance_cents INTEGER NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1,created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_demo_customers_name ON demo_customers(name);
    CREATE TABLE IF NOT EXISTS demo_sales (
      id TEXT PRIMARY KEY,receipt_number TEXT UNIQUE NOT NULL,sold_by_id TEXT NOT NULL REFERENCES demo_users(id),
      customer_id TEXT REFERENCES demo_customers(id),payment_method TEXT NOT NULL CHECK(payment_method IN ('CASH','CREDIT')),
      total_cents INTEGER NOT NULL,business_date TEXT NOT NULL,created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS demo_sale_lines (
      id TEXT PRIMARY KEY,sale_id TEXT NOT NULL REFERENCES demo_sales(id),
      product_id TEXT NOT NULL REFERENCES demo_products(id),name TEXT NOT NULL,sku TEXT,
      quantity INTEGER NOT NULL,unit_price_cents INTEGER NOT NULL,line_total_cents INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS demo_ledger (
      id TEXT PRIMARY KEY,customer_id TEXT NOT NULL REFERENCES demo_customers(id),
      type TEXT NOT NULL CHECK(type IN ('CHARGE','PAYMENT')),
      amount_cents INTEGER NOT NULL,sale_id TEXT,note TEXT,created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_demo_ledger_customer ON demo_ledger(customer_id,created_at);
    CREATE TABLE IF NOT EXISTS demo_stock_movements (
      id TEXT PRIMARY KEY,product_id TEXT NOT NULL REFERENCES demo_products(id),
      type TEXT NOT NULL CHECK(type IN ('OPENING','ADJUSTMENT','SALE')),
      before_qty INTEGER NOT NULL,delta_qty INTEGER NOT NULL,after_qty INTEGER NOT NULL,
      sale_id TEXT,created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_demo_stock_moves_product ON demo_stock_movements(product_id,created_at);
  `);
  const trial=await db.getFirstAsync<{id:number}>("SELECT id FROM demo_trial WHERE id=1");
  if(!trial){
    const now=Date.now(),iso=new Date(now).toISOString();
    const salt=newId();
    const digest=await passwordDigest("demo",salt);
    const adminId=newId();
    const examples=[
      {name:"A4 Copy Paper",sku:"PAP-A4-500",category:"Stationery",price:7999,cost:5400,stock:42,reorder:10},
      {name:"Ballpoint Pen",sku:"PEN-BLU",category:"Stationery",price:1250,cost:650,stock:64,reorder:15},
      {name:"Bottled Water 500ml",sku:"WATER-500",category:"Beverages",price:1500,cost:900,stock:80,reorder:20},
      {name:"Notebook A5",sku:"NOTE-A5",category:"Stationery",price:3499,cost:2199,stock:30,reorder:8},
      {name:"USB Cable",sku:"USB-C-1M",category:"Accessories",price:8999,cost:4999,stock:22,reorder:5}
    ];
    await db.withExclusiveTransactionAsync(async tx=>{
      const found=await tx.getFirstAsync<{id:number}>("SELECT id FROM demo_trial WHERE id=1");
      if(found)return;
      await tx.runAsync("INSERT INTO demo_trial(id,started_ms,highest_seen_ms) VALUES (1,?,?)",now,now);
      await tx.runAsync(
        "INSERT INTO demo_users(id,username,display_name,salt,password_digest,role,active,created_at) VALUES (?,?,?,?,?,'ADMIN',1,?)",
        adminId,"demo","Demo Administrator",salt,digest,iso
      );
      for(const p of examples){
        const id=newId();
        await tx.runAsync(`INSERT INTO demo_products
          (id,name,sku,category,price_cents,cost_cents,stock_qty,reorder_level,track_inventory,active,created_at,updated_at)
          VALUES (?,?,?,?,?,?,?,?,1,1,?,?)`,
          id,p.name,p.sku,p.category,p.price,p.cost,p.stock,p.reorder,iso,iso);
        await tx.runAsync(`INSERT INTO demo_stock_movements
          (id,product_id,type,before_qty,delta_qty,after_qty,created_at)
          VALUES (?,?,'OPENING',0,?,?,?)`,newId(),id,p.stock,p.stock,iso);
      }
      await tx.runAsync(
        "INSERT INTO demo_customers(id,name,phone,balance_cents,active,created_at) VALUES (?,?,?,0,1,?)",
        newId(),"Sample Customer","000 000 0000",iso);
    });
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
    if(status.state==="active" && now>row.highest_seen_ms){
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
