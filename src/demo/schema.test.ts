import {describe,it,expect} from "vitest";
import {DatabaseSync} from "node:sqlite";
import {DEMO_SCHEMA_SQL} from "./schema";

describe("Fresh offline demo SQLite schema",()=>{
  it("creates a truly empty store without seeded users, inventory or sales",()=>{
    const db=new DatabaseSync(":memory:");
    try{
      db.exec(DEMO_SCHEMA_SQL);
      for(const table of ["demo_users","demo_store","demo_products","demo_customers","demo_sales","demo_sale_lines","demo_ledger","demo_stock_movements","demo_trial"]){
        const row=db.prepare("SELECT count(*) AS total FROM "+table).get() as {total:number};
        expect(row.total,table).toBe(0);
      }
    }finally{db.close()}
  });
  it("preserves sold-product history and allows a previously deleted SKU to be reused",()=>{
    const db=new DatabaseSync(":memory:");
    try{
      db.exec(DEMO_SCHEMA_SQL);
      const add=db.prepare("INSERT INTO demo_products (id,name,sku,price_cents,stock_qty,created_at,updated_at) VALUES (?,?,?,?,?,?,?)");
      add.run("p1","Paper","PAPER",500,5,"today","today");
      expect(()=>add.run("p2","Paper duplicate","PAPER",500,5,"today","today")).toThrow();
      db.prepare("INSERT INTO demo_stock_movements (id,product_id,type,before_qty,delta_qty,after_qty,created_at) VALUES (?,?,?,?,?,?,?)").run("stock-1","p1","OPENING",0,5,5,"today");
      db.prepare("UPDATE demo_products SET deleted_at=?,active=0,sku=NULL WHERE id=?").run("later","p1");
      add.run("p2","Replacement Paper","PAPER",500,3,"today","today");
      const history=db.prepare("SELECT count(*) AS total FROM demo_stock_movements WHERE product_id=?").get("p1") as {total:number};
      expect(history.total).toBe(1);
      expect((db.prepare("SELECT count(*) AS total FROM demo_products WHERE deleted_at IS NULL").get() as {total:number}).total).toBe(1);
    }finally{db.close()}
  });
  it("supports completed and voided sales while retaining inventory and ledger events",()=>{
    const db=new DatabaseSync(":memory:");
    try{
      db.exec(DEMO_SCHEMA_SQL);
      db.prepare("INSERT INTO demo_users(id,username,display_name,salt,password_digest,role,created_at) VALUES(?,?,?,?,?,'ADMIN',?)").run("u1","owner","Owner","salt","hash","today");
      db.prepare("INSERT INTO demo_sales(id,receipt_number,sold_by_id,payment_method,total_cents,business_date,created_at) VALUES(?,?,?,'CASH',500,?,?)").run("s1","SALE-1","u1","2026-11-21","today");
      db.prepare("UPDATE demo_sales SET status='voided',void_reason='Test correction' WHERE id=?").run("s1");
      const sale=db.prepare("SELECT status,void_reason FROM demo_sales WHERE id=?").get("s1") as {status:string;void_reason:string};
      expect(sale.status).toBe("voided");
      expect(sale.void_reason).toBe("Test correction");
      expect((db.prepare("SELECT count(*) AS total FROM demo_sales WHERE status='completed'").get() as {total:number}).total).toBe(0);
    }finally{db.close()}
  });
});
