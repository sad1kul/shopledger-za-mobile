import { describe,expect,it } from "vitest";
import { centsFromInput,money } from "./api";
describe("ZAR-only input",()=>{
  it("converts money to safe integer cents",()=>{expect(centsFromInput("12.50")).toBe(1250);expect(centsFromInput("12.5")).toBe(1250);expect(centsFromInput("0.01")).toBe(1);expect(money(1250)).toBe("R 12.50");expect(money(-500)).toBe("-R 5.00")});
  it("rejects invalid formats and negative amounts",()=>{expect(centsFromInput("12.345")).toBeNull();expect(centsFromInput("-12")).toBeNull();expect(centsFromInput("abc")).toBeNull()});
});
