import { describe,expect,it } from "vitest";
import { centsFromInput,money,resolveApiBase } from "./api";
describe("ZAR-only input",()=>{
  it("converts money to safe integer cents",()=>{expect(centsFromInput("12.50")).toBe(1250);expect(centsFromInput("12.5")).toBe(1250);expect(centsFromInput("0.01")).toBe(1);expect(money(1250)).toBe("R 12.50");expect(money(-500)).toBe("-R 5.00")});
  it("rejects invalid formats and negative amounts",()=>{expect(centsFromInput("12.345")).toBeNull();expect(centsFromInput("-12")).toBeNull();expect(centsFromInput("abc")).toBeNull()});
});

describe("cPanel API address selection",()=>{
  it("defaults to the chosen hosted HTTPS URL in release builds",()=>{
    expect(resolveApiBase(undefined,false)).toBe("https://mobileapi.sadikul.me/v1");
    expect(resolveApiBase("http://10.0.2.2:3000/v1",false)).toBe("");
    expect(resolveApiBase("https://mobileapi.sadikul.me/v1/",false)).toBe("https://mobileapi.sadikul.me/v1");
  });
  it("preserves emulator development without exposing it in production",()=>{
    expect(resolveApiBase(undefined,true)).toBe("http://10.0.2.2:3000/v1");
    expect(resolveApiBase("http://192.168.1.5:3000/v1",true)).toBe("http://192.168.1.5:3000/v1");
  });
  it("rejects invalid paths and URL query parameters",()=>{
    expect(resolveApiBase("https://api.example.com/v2",false)).toBe("");
    expect(resolveApiBase("https://api.example.com/v1?token=secret",false)).toBe("");
  });
});
