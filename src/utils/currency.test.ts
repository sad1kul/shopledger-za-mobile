import { describe, expect, it } from "vitest";

import { formatCurrency } from "./currency";

describe("formatCurrency", () => {
  it("formats integer cents without floating-point drift", () => {
    expect(formatCurrency(12_550, "ZAR")).toBe("R125.50");
  });
});
