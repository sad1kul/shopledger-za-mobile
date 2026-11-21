import * as Crypto from "expo-crypto";
import {openDatabaseAsync,type SQLiteDatabase} from "expo-sqlite";
import {evaluateTrial,type TrialStatus} from "./trial";
import {DEMO_SCHEMA_SQL} from "./schema";

export const DEMO_DATABASE_NAME="shopledger_za_demo_fresh.db";

let databasePromise:Promise<SQLiteDatabase>|null=null;

export const passwordDigest=async(password:string,salt:string):Promise<string> =>
  Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256,salt+":"+password);

export const newId=():string=>Crypto.randomUUID();

async function initialize():Promise<SQLiteDatabase>{
  const db=await openDatabaseAsync(DEMO_DATABASE_NAME);
  await db.execAsync(DEMO_SCHEMA_SQL);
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
