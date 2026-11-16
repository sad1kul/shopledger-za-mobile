import { describe, expect, it, vi } from "vitest";
import type { SQLiteDatabase } from "expo-sqlite";
import { voidBill } from "./bill-void-service";
vi.mock("expo-crypto", () => ({ randomUUID: vi.fn(() => `id-${Math.random()}`) }));
const bill = {
  id: "b1",
  business_id: "shop",
  bill_number: "INV-1",
  subtotal_cents: 6000,
  discount_cents: 0,
  tax_cents: 0,
  total_cents: 6000,
  total_units: 2,
  payment_method: "cash",
  status: "completed",
  print_status: "not_printed",
  pdf_uri: null,
  void_reason: null,
  created_at: "now",
  voided_at: null,
};
const setup = (status = "completed", missingProduct = false) => {
  const calls: { sql: string; args: unknown[] }[] = [];
  const txn = {
    getFirstAsync: async (sql: string) =>
      sql.includes("FROM bills")
        ? { ...bill, status }
        : missingProduct
          ? null
          : { id: "p1", name: "Tea", stock_quantity: 10 },
    getAllAsync: async () => [
      { product_id: "p1", quantity: 2, affects_inventory: 1 },
      { product_id: null, quantity: 1, affects_inventory: 0 },
    ],
    runAsync: async (sql: string, ...args: unknown[]) => {
      calls.push({ sql, args });
    },
  };
  return {
    db: {
      withExclusiveTransactionAsync: async (cb: (t: typeof txn) => Promise<void>) => cb(txn),
    } as unknown as SQLiteDatabase,
    calls,
  };
};
describe("voidBill", () => {
  it("restores stock and records an audit movement", async () => {
    const { db, calls } = setup();
    const result = await voidBill(db, { billId: "b1", reason: " Customer cancelled " });
    expect(result.status).toBe("void");
    expect(result.voidReason).toBe("Customer cancelled");
    expect(calls.some((x) => x.sql.includes("UPDATE products") && x.args[0] === 12)).toBe(true);
    expect(
      calls.some((x) => x.sql.includes("inventory_movements") && x.args.includes("bill_void")),
    ).toBe(true);
  });
  it("rejects invalid and duplicate voids", async () => {
    const { db } = setup();
    await expect(voidBill(db, { billId: "b1", reason: "x" })).rejects.toThrow("at least 3");
    const duplicate = setup("void");
    await expect(voidBill(duplicate.db, { billId: "b1", reason: "Duplicate" })).rejects.toThrow(
      "already voided",
    );
  });
  it("rejects missing tracked products", async () => {
    const { db } = setup("completed", true);
    await expect(voidBill(db, { billId: "b1", reason: "Customer cancelled" })).rejects.toThrow(
      "Product",
    );
  });
});
