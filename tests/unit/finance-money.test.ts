import { describe, expect, it } from "vitest";
import { formatMinor, parseMoneyMinorStrict } from "../../src/modules/finance/money";

describe("Finance integer-cent BRL money", () => {
  it("parses BRL and international decimal formats without floating-point cent drift", () => {
    expect(parseMoneyMinorStrict("0,01")).toBe(1); expect(parseMoneyMinorStrict("1,23")).toBe(123); expect(parseMoneyMinorStrict("1.234,56")).toBe(123456); expect(parseMoneyMinorStrict("1,234.56")).toBe(123456); expect(parseMoneyMinorStrict("1.000")).toBe(100000); expect(parseMoneyMinorStrict("R$ 1.000,00")).toBe(100000); expect(parseMoneyMinorStrict("1000.00")).toBe(100000); expect(parseMoneyMinorStrict("-12,34")).toBe(-1234);
  });
  it("rejects invalid values and more than two fractional digits", () => { for (const value of ["", "abc", "1,234", "1.2345", "1,2,3", "NaN", "Infinity"]) expect(() => parseMoneyMinorStrict(value)).toThrow(); });
  it("formats BRL without losing integer-cent storage", () => { expect(formatMinor(1)).toContain("0,01"); expect(formatMinor(123456)).toContain("1.234,56"); expect(formatMinor(123456)).toContain("R$"); });
});
