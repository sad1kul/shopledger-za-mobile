export type { PaymentMethod } from "@/src/types/domain";
export type Discount =
  { type: "none" } | { type: "fixed"; value: number } | { type: "percentage"; value: number };
export type CartLine = {
  id: string;
  productId: string | null;
  name: string;
  sku: string | null;
  unitPriceCents: number;
  quantity: number;
  affectsInventory: boolean;
};
export type BillTotals = {
  subtotalCents: number;
  discountCents: number;
  taxCents: number;
  totalCents: number;
  totalUnits: number;
};
