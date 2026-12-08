import { describe, expect, it } from "vitest";
import {
  computeFieldSaleTotals,
  formatFieldMoney,
  signedFieldMoneyToCents,
} from "@/features/field/sale-totals";

describe("computeFieldSaleTotals", () => {
  it("adds VAT and per-unit delivery fees using cents", () => {
    expect(
      computeFieldSaleTotals(
        [
          {
            quantity: 2,
            unitPrice: "100.00",
            vatApplicable: true,
            chargeDelivery: true,
            deliveryFeePerUnit: "5.25",
          },
        ],
        "15.00",
        false
      )
    ).toEqual({
      subtotalCents: 20000,
      vatCents: 3000,
      deliveryCents: 1050,
      totalCents: 24050,
    });
  });

  it("extracts inclusive VAT and leaves non-taxable lines unchanged", () => {
    expect(
      computeFieldSaleTotals(
        [
          {
            quantity: 1,
            unitPrice: "115.00",
            vatApplicable: true,
            chargeDelivery: false,
            deliveryFeePerUnit: "0",
          },
          {
            quantity: 1,
            unitPrice: "20.00",
            vatApplicable: false,
            chargeDelivery: false,
            deliveryFeePerUnit: "0",
          },
        ],
        "15.00",
        true
      )
    ).toEqual({
      subtotalCents: 12000,
      vatCents: 1500,
      deliveryCents: 0,
      totalCents: 13500,
    });
  });

  describe("field cash formatting", () => {
    it("formats negative custody balances without corrupting the cents", () => {
      expect(signedFieldMoneyToCents("-12.34")).toBe(-1234);
      expect(formatFieldMoney(-1234, "en")).toBe("-12.34");
    });
  });

  it("rejects fractional quantities and prices with excess precision", () => {
    expect(() =>
      computeFieldSaleTotals(
        [
          {
            quantity: 1.5,
            unitPrice: "10.00",
            vatApplicable: false,
            chargeDelivery: false,
            deliveryFeePerUnit: "0",
          },
        ],
        "15.00",
        false
      )
    ).toThrow(/positive integer/);

    expect(() =>
      computeFieldSaleTotals(
        [
          {
            quantity: 1,
            unitPrice: "10.001",
            vatApplicable: false,
            chargeDelivery: false,
            deliveryFeePerUnit: "0",
          },
        ],
        "15.00",
        false
      )
    ).toThrow(/two decimals/);
  });
});
