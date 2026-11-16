import type { BillTotals, CartLine, Discount } from "./billing-types";

export const calculateBillTotals = (
  lines: CartLine[],
  discount: Discount,
  taxEnabled: boolean,
  taxPercentage: number,
): BillTotals => {
  const subtotalCents = lines.reduce((sum, line) => sum + line.unitPriceCents * line.quantity, 0);
  const totalUnits = lines.reduce((sum, line) => sum + line.quantity, 0);
  const requestedDiscount =
    discount.type === "fixed"
      ? Math.max(0, Math.round(discount.value))
      : discount.type === "percentage"
        ? Math.round((subtotalCents * Math.min(100, Math.max(0, discount.value))) / 100)
        : 0;
  const discountCents = Math.min(subtotalCents, requestedDiscount);
  const taxableCents = subtotalCents - discountCents;
  const taxCents = taxEnabled ? Math.round((taxableCents * Math.max(0, taxPercentage)) / 100) : 0;
  return {
    subtotalCents,
    discountCents,
    taxCents,
    totalCents: taxableCents + taxCents,
    totalUnits,
  };
};
