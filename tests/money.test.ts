import { describe, expect, it } from "vitest";
import {
  calculateVat,
  formatETB,
  formatNumber,
  roundHalfUp,
  sumAmounts,
  toDecimal,
} from "@/lib/money";
import { Prisma } from "@prisma/client";

describe("Money and VAT Calculations", () => {
  it("formats ETB properly across locales", () => {
    expect(formatETB(1250, "en")).toBe("ETB 1,250.00");
    expect(formatETB(1250.5, "en")).toBe("ETB 1,250.50");
    expect(formatETB(1250.5, "am")).toBe("1,250.50 ብር");
  });

  it("groups whole and decimal quantities with thousands separators", () => {
    expect(formatNumber(3400)).toBe("3,400");
    expect(formatNumber("3400.5")).toBe("3,400.5");
  });

  it("calculates exclusive VAT (VAT added on top)", () => {
    // 100 ETB + 15% VAT = 15 VAT, 115 total
    const result = calculateVat(100, 15, false);
    expect(result.subtotal.toString()).toBe("100");
    expect(result.vatAmount.toString()).toBe("15");
    expect(result.total.toString()).toBe("115");
  });

  it("calculates inclusive VAT (VAT extracted from total)", () => {
    // 115 ETB total with 15% inclusive VAT = 100 subtotal, 15 VAT
    const result = calculateVat(115, 15, true);
    expect(result.subtotal.toString()).toBe("100");
    expect(result.vatAmount.toString()).toBe("15");
    expect(result.total.toString()).toBe("115");
  });

  it("handles rounding half-up consistently", () => {
    const d1 = new Prisma.Decimal("10.005");
    expect(roundHalfUp(d1, 2).toString()).toBe("10.01");

    const d2 = new Prisma.Decimal("10.004");
    expect(roundHalfUp(d2, 2).toString()).toBe("10");
  });

  it("accurately sums multiple Decimal payments", () => {
    const payments = [new Prisma.Decimal("100.50"), new Prisma.Decimal("49.50"), 200];
    const total = sumAmounts(payments);
    expect(total.toString()).toBe("350");
  });

  it("converts numbers and strings to Decimal", () => {
    expect(toDecimal(12.34).toFixed(2)).toBe("12.34");
    expect(toDecimal("99.95").toFixed(2)).toBe("99.95");
  });
});
