import { describe, expect, it } from "vitest";
import { computeOrderTotals } from "@/server/services/order-totals.service";

describe("computeOrderTotals", () => {
  it("computes VAT-exclusive totals with per-unit delivery fee", () => {
    const res = computeOrderTotals({
      vatRate: 15,
      pricesIncludeVat: false,
      items: [
        {
          quantity: 2,
          unitPrice: "100.00",
          vatApplicable: true,
          chargeDelivery: true,
          deliveryFeePerUnit: "25.00",
        },
        {
          quantity: 1,
          unitPrice: "50.00",
          vatApplicable: false,
          chargeDelivery: false,
        },
      ],
    });

    expect(res.subtotal.toFixed(2)).toBe("250.00");
    expect(res.vatAmount.toFixed(2)).toBe("30.00");
    expect(res.deliveryFee.toFixed(2)).toBe("50.00");
    expect(res.total.toFixed(2)).toBe("330.00");
  });

  it("computes VAT-inclusive totals accurately", () => {
    const res = computeOrderTotals({
      vatRate: 15,
      pricesIncludeVat: true,
      items: [
        {
          quantity: 1,
          unitPrice: "115.00",
          vatApplicable: true,
          chargeDelivery: false,
        },
      ],
    });

    expect(res.subtotal.toFixed(2)).toBe("100.00");
    expect(res.vatAmount.toFixed(2)).toBe("15.00");
    expect(res.total.toFixed(2)).toBe("115.00");
  });
});
