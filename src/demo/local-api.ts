import {z,type ZodType} from "zod";
import type {SQLiteDatabase} from "expo-sqlite";
import {assertDemoActive,newId,passwordDigest} from "./database";
import type {Session,User,Product,Customer,CustomerDetail,Sale,DailyReport,StockMovement} from "../online/types";

// Client-side demo only: no HTTP requests, network authentication or backend.
// Session tokens exist in memory solely to control demo UI roles.
const sessions=new Map<string,string>();

type UserRow={id:string;username:string;display_name:string;salt:string;password_digest:string;role:"ADMIN"|"CASHIER";active:number;created_at:string};
type ProductRow={
  id:string;name:string;sku:string|null;category:string|null;price_cents:number;
  cost_cents:number;stock_qty:number;reorder_level:number;track_inventory:number;active:number;
  created_at:string;updated_at:string;
};
type CustomerRow={id:string;name:string;phone:string|null;balance_cents:number;active:number;created_at:string};
type SaleRow={id:string;receipt_number:string;total_cents:number;payment_method:"CASH"|"CREDIT";created_at:string;status:"completed"|"voided";void_reason:string|null;customer_name?:string|null};
type LedgerRow={id:string;type:"CHARGE"|"PAYMENT"|"REVERSAL";amount_cents:number;note:string|null;created_at:string;sale_id:string|null};
type MovementRow={id:string;type:"OPENING"|"ADJUSTMENT"|"SALE"|"RESTOCK";before_qty:number;delta_qty:number;after_qty:number;created_at:string;sale_id:string|null};
type ReportRow={cash_count:number;credit_count:number;cash_cents:number;credit_cents:number;total_cents:number};
const price=z.number().int().min(0).max(2_000_000_000);
const positiveInteger=z.number().int().positive().max(1_000_000);
const productInput=z.object({
  name:z.string().trim().min(1).max(160),
  sku:z.string().trim().max(64).nullable().optional(),
  category:z.string().trim().max(80).nullable().optional(),
  priceCents:price,costCents:price,
  stockQty:z.number().int().min(0).max(1_000_000),
  reorderLevel:z.number().int().min(0).max(1_000_000),
  trackInventory:z.boolean(),
  active:z.boolean()
}).strict();
const customerInput=z.object({name:z.string().trim().min(1).max(160),phone:z.string().trim().max(40).nullable().optional()}).strict();
const userInput=z.object({username:z.string().trim().toLowerCase().regex(/^[a-z0-9._-]{3,40}$/),displayName:z.string().trim().min(1).max(120),password:z.string().min(1).max(128),role:z.enum(["ADMIN","CASHIER"])}).strict();
const saleInput=z.object({
  id:z.string().uuid(),
  paymentMethod:z.enum(["CASH","CREDIT"]),
  customerId:z.string().uuid().optional(),
  lines:z.array(z.object({
    productId:z.string().uuid(),
    quantity:positiveInteger,
    expectedPriceCents:price
  }).strict()).min(1).max(100)
}).strict();
const paymentInput=z.object({id:z.string().uuid(),amountCents:positiveInteger,note:z.string().trim().max(250).optional()}).strict();
const loginInput=z.object({username:z.string().trim().toLowerCase(),password:z.string()}).strict();
const firstRunInput=z.object({
  storeName:z.string().trim().min(1).max(120),
  displayName:z.string().trim().min(1).max(120),
  username:z.string().trim().toLowerCase().regex(/^[a-z0-9._-]{3,40}$/),
  password:z.string().min(1).max(128)
}).strict();

function validate<T>(schema:ZodType<T>,value:unknown):T{
  const result=schema.safeParse(value);
  if(!result.success)throw new Error(result.error.issues.map(issue=>issue.message).join("; "));
  return result.data;
}
function readBody(init:RequestInit):unknown{
  if(typeof init.body!=="string")return {};
  try{return JSON.parse(init.body) as unknown}
  catch{throw new Error("Invalid request body")}
}
function mapUser(row:UserRow):User{
  return {id:row.id,username:row.username,displayName:row.display_name,role:row.role,active:row.active===1,businessId:"demo-store"};
}
function mapProduct(row:ProductRow):Product{
  return {id:row.id,name:row.name,sku:row.sku,category:row.category,priceCents:row.price_cents,
    costCents:row.cost_cents,stockQty:row.stock_qty,reorderLevel:row.reorder_level,
    trackInventory:row.track_inventory===1,active:row.active===1};
}
function mapCustomer(row:CustomerRow):Customer{
  return {id:row.id,name:row.name,phone:row.phone,balanceCents:row.balance_cents,active:row.active===1};
}
function mapSale(row:SaleRow):Sale{
  return {id:row.id,receiptNumber:row.receipt_number,totalCents:row.total_cents,paymentMethod:row.payment_method,createdAt:row.created_at,status:row.status,voidReason:row.void_reason,customerName:row.customer_name||null};
}
const dateZA=(date:Date):string=>{
  const parts=new Intl.DateTimeFormat("en-GB",{timeZone:"Africa/Johannesburg",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(date);
  const pick=(type:string)=>parts.find(part=>part.type===type)?.value;
  return [pick("year"),pick("month"),pick("day")].join("-");
};
const regexId=/^[a-f\d]{8}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{12}$/i;
function assertId(id:string){if(!regexId.test(id))throw new Error("Invalid record ID")}
function requireAdmin(user:UserRow){if(user.role!=="ADMIN")throw new Error("Administrator access required")}
function checkCents(n:number){if(!Number.isSafeInteger(n)||n<0||n>2_000_000_000)throw new Error("Invalid monetary amount")}

async function signedIn(db:SQLiteDatabase,token:string|null):Promise<UserRow>{
  const id=sessions.get(token||"");
  if(!id)throw new Error("Please sign in");
  const user=await db.getFirstAsync<UserRow>("SELECT * FROM demo_users WHERE id=? AND active=1",id);
  if(!user)throw new Error("Account unavailable. Sign in again");
  return user;
}

export async function demoApi<T>(path:string,token:string|null,init:RequestInit):Promise<T>{
  const db=await assertDemoActive();
  const method=(init.method||"GET").toUpperCase();
  const pathname=path.split("?")[0];
  const query=path.includes("?")?path.slice(path.indexOf("?")+1):"";
  const queryValue=(name:string)=>new URLSearchParams(query).get(name)||"";
  const payload=readBody(init);
  let result:unknown;

  if(pathname==="/auth/setup"&&method==="POST"){
    const input=validate(firstRunInput,payload);
    const id=newId(),salt=newId(),digest=await passwordDigest(input.password,salt),createdAt=new Date().toISOString();
    await db.withExclusiveTransactionAsync(async tx=>{
      const existing=await tx.getFirstAsync<{count:number}>("SELECT count(*) AS count FROM demo_users");
      if((existing?.count??0)>0)throw new Error("Store is already configured. Sign in as administrator.");
      await tx.runAsync("INSERT INTO demo_store(id,name) VALUES(1,?)",input.storeName);
      await tx.runAsync("INSERT INTO demo_users(id,username,display_name,salt,password_digest,role,active,created_at) VALUES (?,?,?,?,?,'ADMIN',1,?)",
        id,input.username,input.displayName,salt,digest,createdAt);
    });
    const current=await db.getFirstAsync<UserRow>("SELECT * FROM demo_users WHERE id=?",id);
    if(!current)throw new Error("Could not create administrator");
    const sessionId=newId();sessions.set(sessionId,id);
    return {token:sessionId,user:mapUser(current),business:{id:"demo-store",name:input.storeName,currency:"ZAR"}} as T;
  }

  if(pathname==="/auth/login"&&method==="POST"){
    const p=validate(loginInput,payload);
    const user=await db.getFirstAsync<UserRow>("SELECT * FROM demo_users WHERE username=?",p.username);
    if(!user || user.active!==1 || await passwordDigest(p.password,user.salt)!==user.password_digest)throw new Error("Invalid username or password");
    const generatedToken=newId();
    sessions.set(generatedToken,user.id);
    const store=await db.getFirstAsync<{name:string}>("SELECT name FROM demo_store WHERE id=1");
    result={token:generatedToken,user:mapUser(user),business:{id:"demo-store",name:store?.name||"ShopLedger ZA Demo",currency:"ZAR"}} satisfies Session;
    return result as T;
  }
  const actor=await signedIn(db,token);

  if(pathname==="/auth/me"&&method==="GET")result=mapUser(actor);
  else if(pathname==="/products"&&method==="GET"){
    const q=queryValue("q").trim().slice(0,80).toLowerCase();
    const rows=q?
      await db.getAllAsync<ProductRow>("SELECT * FROM demo_products WHERE deleted_at IS NULL AND (lower(name) LIKE ? OR lower(coalesce(sku,'')) LIKE ?) ORDER BY name LIMIT 50","%"+q+"%","%"+q+"%"):
      await db.getAllAsync<ProductRow>("SELECT * FROM demo_products WHERE deleted_at IS NULL ORDER BY name LIMIT 50");
    result=rows.map(mapProduct);
  }
  else if(pathname==="/products"&&method==="POST"){
    requireAdmin(actor);
    const p=validate(productInput,payload),now=new Date().toISOString(),id=newId();
    await db.withExclusiveTransactionAsync(async tx=>{
      await tx.runAsync("INSERT INTO demo_products(id,name,sku,category,price_cents,cost_cents,stock_qty,reorder_level,track_inventory,active,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)",
        id,p.name,p.sku||null,p.category||null,p.priceCents,p.costCents,p.stockQty,p.reorderLevel,p.trackInventory?1:0,p.active?1:0,now,now);
      if(p.stockQty>0)await tx.runAsync("INSERT INTO demo_stock_movements(id,product_id,type,before_qty,delta_qty,after_qty,created_at) VALUES(?,?,'OPENING',0,?,?,?)",newId(),id,p.stockQty,p.stockQty,now);
      result=mapProduct((await tx.getFirstAsync<ProductRow>("SELECT * FROM demo_products WHERE id=?",id))!);
    });
  }
  else if(pathname.startsWith("/products/")&&method==="PATCH"){
    requireAdmin(actor);
    const id=pathname.slice("/products/".length);assertId(id);
    const p=validate(productInput.partial(),payload);
    await db.withExclusiveTransactionAsync(async tx=>{
      const old=await tx.getFirstAsync<ProductRow>("SELECT * FROM demo_products WHERE id=? AND deleted_at IS NULL",id);
      if(!old)throw new Error("Product not found");
      const now=new Date().toISOString(),newStock=p.stockQty??old.stock_qty;
      await tx.runAsync("UPDATE demo_products SET name=?,sku=?,category=?,price_cents=?,cost_cents=?,stock_qty=?,reorder_level=?,track_inventory=?,active=?,updated_at=? WHERE id=?",
        p.name??old.name,p.sku===undefined?old.sku:(p.sku||null),p.category===undefined?old.category:(p.category||null),
        p.priceCents??old.price_cents,p.costCents??old.cost_cents,newStock,p.reorderLevel??old.reorder_level,
        (p.trackInventory??Boolean(old.track_inventory))?1:0,(p.active??Boolean(old.active))?1:0,now,id);
      if(newStock!==old.stock_qty)await tx.runAsync("INSERT INTO demo_stock_movements(id,product_id,type,before_qty,delta_qty,after_qty,created_at) VALUES(?,?,'ADJUSTMENT',?,?,?,?)",newId(),id,old.stock_qty,newStock-old.stock_qty,newStock,now);
      result=mapProduct((await tx.getFirstAsync<ProductRow>("SELECT * FROM demo_products WHERE id=?",id))!);
    });
  }
  else if(pathname.startsWith("/products/")&&method==="DELETE"){
    requireAdmin(actor);
    const id=pathname.slice("/products/".length);assertId(id);
    await db.withExclusiveTransactionAsync(async tx=>{
      const item=await tx.getFirstAsync<ProductRow>("SELECT * FROM demo_products WHERE id=? AND deleted_at IS NULL",id);
      if(!item)throw new Error("Product not found");
      await tx.runAsync("UPDATE demo_products SET deleted_at=?,active=0,sku=NULL,updated_at=? WHERE id=?",
        new Date().toISOString(),new Date().toISOString(),id);
    });
    result={deleted:true};
  }
  else if(pathname.startsWith("/products/")&&pathname.endsWith("/movements")&&method==="GET"){
    requireAdmin(actor);const id=pathname.slice("/products/".length,-"/movements".length);assertId(id);
    const rows=await db.getAllAsync<MovementRow>("SELECT * FROM demo_stock_movements WHERE product_id=? ORDER BY created_at DESC LIMIT 100",id);
    result=rows.map(row=>({id:row.id,type:row.type,beforeQty:row.before_qty,deltaQty:row.delta_qty,afterQty:row.after_qty,createdAt:row.created_at,saleId:row.sale_id} satisfies StockMovement));
  }
  else if(pathname==="/customers"&&method==="GET"){
    const q=queryValue("q").trim().slice(0,80).toLowerCase();
    const rows=q?
      await db.getAllAsync<CustomerRow>("SELECT * FROM demo_customers WHERE deleted_at IS NULL AND (lower(name) LIKE ? OR lower(coalesce(phone,'')) LIKE ?) ORDER BY name LIMIT 50","%"+q+"%","%"+q+"%"):
      await db.getAllAsync<CustomerRow>("SELECT * FROM demo_customers WHERE deleted_at IS NULL ORDER BY name LIMIT 50");
    result=rows.map(mapCustomer);
  }
  else if(pathname==="/customers"&&method==="POST"){
    requireAdmin(actor);const p=validate(customerInput,payload),id=newId();
    await db.runAsync("INSERT INTO demo_customers(id,name,phone,balance_cents,active,created_at) VALUES (?,?,?,0,1,?)",id,p.name,p.phone||null,new Date().toISOString());
    result=mapCustomer((await db.getFirstAsync<CustomerRow>("SELECT * FROM demo_customers WHERE id=?",id))!);
  }
  else if(pathname.startsWith("/customers/")&&method==="DELETE"){
    requireAdmin(actor);
    const id=pathname.slice("/customers/".length);assertId(id);
    await db.withExclusiveTransactionAsync(async tx=>{
      const customer=await tx.getFirstAsync<CustomerRow>("SELECT * FROM demo_customers WHERE id=? AND deleted_at IS NULL",id);
      if(!customer)throw new Error("Customer not found");
      if(customer.balance_cents!==0)throw new Error("Settle the outstanding balance before deleting this customer");
      await tx.runAsync("UPDATE demo_customers SET deleted_at=?,active=0 WHERE id=?",new Date().toISOString(),id);
    });
    result={deleted:true};
  }
  else if(pathname.startsWith("/customers/")&&method==="PATCH"){
    requireAdmin(actor);
    const id=pathname.slice("/customers/".length);assertId(id);
    const p=validate(customerInput.partial(),payload);
    const old=await db.getFirstAsync<CustomerRow>("SELECT * FROM demo_customers WHERE id=? AND deleted_at IS NULL",id);
    if(!old)throw new Error("Customer not found");
    await db.runAsync("UPDATE demo_customers SET name=?,phone=? WHERE id=?",p.name??old.name,p.phone===undefined?old.phone:(p.phone||null),id);
    result=mapCustomer((await db.getFirstAsync<CustomerRow>("SELECT * FROM demo_customers WHERE id=?",id))!);
  }
  else if(pathname.startsWith("/customers/")&&pathname.endsWith("/ledger")&&method==="GET"){
    const id=pathname.slice("/customers/".length,-"/ledger".length);assertId(id);
    const customer=await db.getFirstAsync<CustomerRow>("SELECT * FROM demo_customers WHERE id=?",id);
    if(!customer)throw new Error("Customer not found");
    const entries=await db.getAllAsync<LedgerRow>("SELECT * FROM demo_ledger WHERE customer_id=? ORDER BY created_at DESC LIMIT 100",id);
    result={customer:mapCustomer(customer),entries:entries.map(row=>({
      id:row.id,type:row.type,amountCents:row.amount_cents,note:row.note,createdAt:row.created_at,saleId:row.sale_id
    }))} satisfies CustomerDetail;
  }
  else if(pathname.startsWith("/customers/")&&pathname.endsWith("/payments")&&method==="POST"){
    const id=pathname.slice("/customers/".length,-"/payments".length);assertId(id);
    const p=validate(paymentInput,payload);
    await db.withExclusiveTransactionAsync(async tx=>{
      const existing=await tx.getFirstAsync<LedgerRow&{customer_id:string}>("SELECT * FROM demo_ledger WHERE id=?",p.id);
      if(existing){
        if(existing.customer_id!==id || existing.amount_cents!==-p.amountCents||existing.type!=="PAYMENT")throw new Error("Payment ID already used");
        result=mapCustomer((await tx.getFirstAsync<CustomerRow>("SELECT * FROM demo_customers WHERE id=?",id))!);
        return;
      }
      const customer=await tx.getFirstAsync<CustomerRow>("SELECT * FROM demo_customers WHERE id=? AND active=1 AND deleted_at IS NULL",id);
      if(!customer)throw new Error("Customer unavailable");
      if(customer.balance_cents<p.amountCents)throw new Error("Payment exceeds the outstanding balance");
      await tx.runAsync("UPDATE demo_customers SET balance_cents=balance_cents-? WHERE id=?",p.amountCents,id);
      await tx.runAsync("INSERT INTO demo_ledger(id,customer_id,type,amount_cents,note,created_at) VALUES (?,?,'PAYMENT',?,?,?)",
        p.id,id,-p.amountCents,p.note||null,new Date().toISOString());
      result=mapCustomer((await tx.getFirstAsync<CustomerRow>("SELECT * FROM demo_customers WHERE id=?",id))!);
    });
  }
  else if(pathname==="/users"&&method==="GET"){
    requireAdmin(actor);
    const users=await db.getAllAsync<UserRow>("SELECT * FROM demo_users ORDER BY created_at");
    result=users.map(mapUser);
  }
  else if(pathname==="/users"&&method==="POST"){
    requireAdmin(actor);
    const p=validate(userInput,payload),id=newId(),salt=newId(),digest=await passwordDigest(p.password,salt);
    await db.runAsync("INSERT INTO demo_users(id,username,display_name,salt,password_digest,role,active,created_at) VALUES (?,?,?,?,?,?,1,?)",
      id,p.username,p.displayName,salt,digest,p.role,new Date().toISOString());
    result=mapUser((await db.getFirstAsync<UserRow>("SELECT * FROM demo_users WHERE id=?",id))!);
  }
  else if(pathname.startsWith("/users/")&&method==="PATCH"){
    requireAdmin(actor);
    const id=pathname.slice("/users/".length);assertId(id);
    const p=validate(z.object({active:z.boolean().optional(),displayName:z.string().trim().min(1).max(120).optional(),password:z.string().min(1).max(128).optional()}).strict(),payload);
    const user=await db.getFirstAsync<UserRow>("SELECT * FROM demo_users WHERE id=?",id);
    if(!user)throw new Error("User not found");
    if(id===actor.id&&p.active===false)throw new Error("You cannot disable your own account");
    const salt=p.password?newId():user.salt,digest=p.password?await passwordDigest(p.password,salt):user.password_digest;
    await db.runAsync("UPDATE demo_users SET active=?,display_name=?,salt=?,password_digest=? WHERE id=?",
      p.active===undefined?user.active:(p.active?1:0),p.displayName??user.display_name,salt,digest,id);
    result=mapUser((await db.getFirstAsync<UserRow>("SELECT * FROM demo_users WHERE id=?",id))!);
  }
  else if(pathname==="/sales"&&method==="POST"){
    const p=validate(saleInput,payload);
    if(p.paymentMethod==="CREDIT"&&!p.customerId)throw new Error("Choose a credit customer");
    if(p.paymentMethod==="CASH"&&p.customerId)throw new Error("Cash sales cannot have a customer account");
    await db.withExclusiveTransactionAsync(async tx=>{
      const existing=await tx.getFirstAsync<SaleRow>("SELECT * FROM demo_sales WHERE id=?",p.id);
      if(existing){result=mapSale(existing);return;}
      const requested=new Map<string,{quantity:number;expectedPriceCents:number}>();
      for(const line of p.lines){
        const old=requested.get(line.productId);
        if(old&&old.expectedPriceCents!==line.expectedPriceCents)throw new Error("Conflicting prices for a product");
        requested.set(line.productId,{quantity:(old?.quantity||0)+line.quantity,expectedPriceCents:line.expectedPriceCents});
      }
      const now=new Date(),iso=now.toISOString();
      const prepared:{product:ProductRow;quantity:number;lineTotalCents:number}[]=[];
      let total=0;
      for(const [id,info] of requested){
        const item=await tx.getFirstAsync<ProductRow>("SELECT * FROM demo_products WHERE id=? AND active=1 AND deleted_at IS NULL",id);
        if(!item)throw new Error("A product is unavailable");
        if(item.price_cents!==info.expectedPriceCents)throw new Error("Product price changed. Refresh your cart");
        if(item.track_inventory===1 && item.stock_qty<info.quantity)throw new Error(item.name+" has insufficient stock");
        const lineTotalCents=item.price_cents*info.quantity;
        total+=lineTotalCents;checkCents(total);
        prepared.push({product:item,quantity:info.quantity,lineTotalCents});
      }
      const customer=p.paymentMethod==="CREDIT"?
        await tx.getFirstAsync<CustomerRow>("SELECT * FROM demo_customers WHERE id=? AND active=1",p.customerId!):null;
      if(p.paymentMethod==="CREDIT"&&!customer)throw new Error("Select an active credit customer");
      if(customer&&customer.balance_cents+total>2_000_000_000)throw new Error("Credit balance limit exceeded");
      const receiptNumber="DEMO-"+p.id.replace(/-/g,"").slice(0,12).toUpperCase();
      await tx.runAsync(
        "INSERT INTO demo_sales(id,receipt_number,sold_by_id,customer_id,payment_method,total_cents,business_date,created_at) VALUES(?,?,?,?,?,?,?,?)",
        p.id,receiptNumber,actor.id,p.customerId||null,p.paymentMethod,total,dateZA(now),iso);
      for(const entry of prepared){
        const item=entry.product;
        await tx.runAsync("INSERT INTO demo_sale_lines(id,sale_id,product_id,name,sku,quantity,unit_price_cents,line_total_cents,affects_inventory) VALUES(?,?,?,?,?,?,?,?,?)",
          newId(),p.id,item.id,item.name,item.sku,entry.quantity,item.price_cents,entry.lineTotalCents,item.track_inventory);
        if(item.track_inventory===1){
          await tx.runAsync("UPDATE demo_products SET stock_qty=stock_qty-?,updated_at=? WHERE id=?",entry.quantity,iso,item.id);
          await tx.runAsync("INSERT INTO demo_stock_movements(id,product_id,type,before_qty,delta_qty,after_qty,sale_id,created_at) VALUES(?,?,'SALE',?,?,?,?,?)",
            newId(),item.id,item.stock_qty,-entry.quantity,item.stock_qty-entry.quantity,p.id,iso);
        }
      }
      if(customer){
        await tx.runAsync("UPDATE demo_customers SET balance_cents=balance_cents+? WHERE id=?",total,customer.id);
        await tx.runAsync("INSERT INTO demo_ledger(id,customer_id,type,amount_cents,sale_id,note,created_at) VALUES(?,?,'CHARGE',?,?,?,?)",
          newId(),customer.id,total,p.id,receiptNumber,iso);
      }
      result={id:p.id,receiptNumber,totalCents:total,paymentMethod:p.paymentMethod,createdAt:iso} satisfies Sale;
    });
  }
  else if(pathname.startsWith("/sales/")&&method==="GET"){
    const id=pathname.slice("/sales/".length);assertId(id);
    const sale=await db.getFirstAsync<SaleRow>(
      "SELECT s.*,c.name AS customer_name FROM demo_sales AS s LEFT JOIN demo_customers AS c ON c.id=s.customer_id WHERE s.id=?",id);
    if(!sale)throw new Error("Sale not found");
    const lines=await db.getAllAsync<{name:string;sku:string|null;quantity:number;unit_price_cents:number;line_total_cents:number}>(
      "SELECT name,sku,quantity,unit_price_cents,line_total_cents FROM demo_sale_lines WHERE sale_id=?",id);
    result={...mapSale(sale),lines:lines.map(line=>({name:line.name,sku:line.sku,quantity:line.quantity,unitPriceCents:line.unit_price_cents,lineTotalCents:line.line_total_cents}))};
  }
  else if(pathname.startsWith("/sales/")&&pathname.endsWith("/void")&&method==="POST"){
    requireAdmin(actor);
    const id=pathname.slice("/sales/".length,-"/void".length);assertId(id);
    const input=validate(z.object({reason:z.string().trim().max(200).optional()}).strict(),payload);
    await db.withExclusiveTransactionAsync(async tx=>{
      const sale=await tx.getFirstAsync<SaleRow&{customer_id:string|null}>("SELECT * FROM demo_sales WHERE id=?",id);
      if(!sale)throw new Error("Sale not found");
      if(sale.status!=="completed")throw new Error("Sale already voided");
      const rows=await tx.getAllAsync<{product_id:string;quantity:number;affects_inventory:number}>(
        "SELECT product_id,quantity,affects_inventory FROM demo_sale_lines WHERE sale_id=?",id);
      for(const row of rows){
        if(!row.affects_inventory)continue;
        const item=await tx.getFirstAsync<{stock_qty:number}>("SELECT stock_qty FROM demo_products WHERE id=?",row.product_id);
        if(!item)throw new Error("Product for sale is unavailable");
        await tx.runAsync("UPDATE demo_products SET stock_qty=stock_qty+?,updated_at=? WHERE id=?",row.quantity,new Date().toISOString(),row.product_id);
        await tx.runAsync("INSERT INTO demo_stock_movements(id,product_id,type,before_qty,delta_qty,after_qty,sale_id,created_at) VALUES(?,?,'RESTOCK',?,?,?,?,?)",
          newId(),row.product_id,item.stock_qty,row.quantity,item.stock_qty+row.quantity,id,new Date().toISOString());
      }
      if(sale.payment_method==="CREDIT"){
        if(!sale.customer_id)throw new Error("Customer is missing from this credit sale");
        const customer=await tx.getFirstAsync<CustomerRow>("SELECT * FROM demo_customers WHERE id=?",sale.customer_id);
        if(!customer||customer.balance_cents<sale.total_cents)throw new Error("Credit sale cannot be voided after repayments reduce the account below the sale total");
        await tx.runAsync("UPDATE demo_customers SET balance_cents=balance_cents-? WHERE id=?",sale.total_cents,sale.customer_id);
        await tx.runAsync("INSERT INTO demo_ledger(id,customer_id,type,amount_cents,sale_id,note,created_at) VALUES(?,?,'REVERSAL',?,?,?,?)",
          newId(),sale.customer_id,-sale.total_cents,id,"Sale voided: "+(input.reason||sale.receipt_number),new Date().toISOString());
      }
      await tx.runAsync("UPDATE demo_sales SET status='voided',void_reason=?,voided_at=? WHERE id=?",input.reason||null,new Date().toISOString(),id);
    });
    result={voided:true};
  }
  else if(pathname==="/sales"&&method==="GET"){
    const rows=await db.getAllAsync<SaleRow>("SELECT s.*,c.name AS customer_name FROM demo_sales AS s LEFT JOIN demo_customers AS c ON c.id=s.customer_id ORDER BY s.created_at DESC LIMIT 100");
    result=rows.map(mapSale);
  }
  else if(pathname==="/reports/daily"&&method==="GET"){
    requireAdmin(actor);
    const date=queryValue("date")||dateZA(new Date());
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date))throw new Error("Invalid report date");
    const row=await db.getFirstAsync<ReportRow>(`
      SELECT
      count(CASE WHEN payment_method='CASH' THEN 1 END) as cash_count,
      count(CASE WHEN payment_method='CREDIT' THEN 1 END) as credit_count,
      coalesce(sum(CASE WHEN payment_method='CASH' THEN total_cents ELSE 0 END),0) as cash_cents,
      coalesce(sum(CASE WHEN payment_method='CREDIT' THEN total_cents ELSE 0 END),0) as credit_cents,
      coalesce(sum(total_cents),0) as total_cents
      FROM demo_sales WHERE business_date=? AND status='completed'`,date);
    const outstanding=await db.getFirstAsync<{total:number}>("SELECT coalesce(sum(balance_cents),0) as total FROM demo_customers");
    const products=await db.getFirstAsync<{total:number}>("SELECT count(*) as total FROM demo_products WHERE active=1");
    result={date,cashCount:row?.cash_count||0,creditCount:row?.credit_count||0,cashCents:row?.cash_cents||0,
      creditCents:row?.credit_cents||0,totalCents:row?.total_cents||0,outstandingCents:outstanding?.total||0,
      activeProducts:products?.total||0} satisfies DailyReport;
  }
  else throw new Error("This demo action is not implemented: "+method+" "+pathname);
  return result as T;
}

export const resetLocalSessions=()=>sessions.clear();
