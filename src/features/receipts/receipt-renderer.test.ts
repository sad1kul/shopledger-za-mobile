import { describe, expect, it } from "vitest";

import type { Bill, BillItem, Business } from "@/src/types/domain";
import { renderReceiptHtml } from "./receipt-renderer";

const business: Business = {
  id: "shop",
  name: "Som & Sons",
  address: "1 <Market> Road",
  phone: "9999999999",
  vatNumber: "VAT-123",
  currency: "ZAR",
  receiptWidth: 58,
  receiptFooter: "Thanks & visit again",
  taxEnabled: true,
  defaultTaxPercentage: 5,
  inventoryTrackingEnabled: true,
  createdAt: "2026-07-19T06:00:00.000Z",
  updatedAt: "2026-07-19T06:00:00.000Z",
};

const bill: Bill = {
  id: "bill-1",
  businessId: "shop",
  billNumber: "INV-000001",
  subtotalCents: 8500,
  discountCents: 500,
  taxCents: 0,
  totalCents: 8000,
  totalUnits: 3,
  paymentMethod: "eft",
  status: "completed",
  printStatus: "not_printed",
  pdfUri: null,
  voidReason: null,
  createdAt: "2026-07-19T06:00:00.000Z",
  voidedAt: null,
};

const items: BillItem[] = [
  {
    id: "item-1",
    billId: "bill-1",
    productId: "tea",
    name: "Masala <Tea>",
    sku: "TEA-001",
    quantity: 2,
    unitPriceCents: 3000,
    lineTotalCents: 6000,
    affectsInventory: true,
    createdAt: bill.createdAt,
  },
  {
    id: "item-2",
    billId: "bill-1",
    productId: null,
    name: "Paper Bag",
    sku: null,
    quantity: 1,
    unitPriceCents: 2500,
    lineTotalCents: 2500,
    affectsInventory: false,
    createdAt: bill.createdAt,
  },
];

describe("renderReceiptHtml", () => {
  it("renders a complete escaped 58 mm receipt", () => {
    const html = renderReceiptHtml({ business, bill, items });

    expect(html).toContain("@page { size: 58mm auto;");
    expect(html).toContain("Som &amp; Sons");
    expect(html).toContain("1 &lt;Market&gt; Road");
    expect(html).toContain("Masala &lt;Tea&gt;");
    expect(html).toContain("INV-000001");
    expect(html).toContain("EFT");
    expect(html).toContain("2 × R30.00");
    expect(html).toContain("R60.00");
    expect(html).toContain("R80.00");
    expect(html).toContain("3 items");
    expect(html).toContain("Thanks &amp; visit again");
  });

  it("uses the configured 80 mm width", () => {
    expect(
      renderReceiptHtml({ business: { ...business, receiptWidth: 80 }, bill, items }),
    ).toContain("@page { size: 80mm auto;");
  });

  it("omits empty optional business fields", () => {
    const html = renderReceiptHtml({
      business: { ...business, address: null, phone: null, vatNumber: null, receiptFooter: null },
      bill,
      items,
    });

    expect(html).not.toContain("Address:");
    expect(html).not.toContain("Phone:");
    expect(html).not.toContain("VAT:");
    expect(html).not.toContain('<div class="receipt-footer');
  });
});
