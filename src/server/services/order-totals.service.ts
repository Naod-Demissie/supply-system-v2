import { Prisma } from "@prisma/client";

export interface OrderTotalLineInput {
  quantity: number;
  unitPrice: Prisma.Decimal | string | number;
  vatApplicable: boolean;
  chargeDelivery?: boolean;
  deliveryFeePerUnit?: Prisma.Decimal | string | number | null;
}

export interface OrderTotalLineResult {
  subtotal: Prisma.Decimal;
  vatAmount: Prisma.Decimal;
  deliveryFee: Prisma.Decimal;
  lineTotal: Prisma.Decimal;
}

export interface OrderTotalsResult {
  lines: OrderTotalLineResult[];
  subtotal: Prisma.Decimal;
  vatAmount: Prisma.Decimal;
  deliveryFee: Prisma.Decimal;
  total: Prisma.Decimal;
}

function round2(val: Prisma.Decimal): Prisma.Decimal {
  return new Prisma.Decimal(val.toFixed(2, Prisma.Decimal.ROUND_HALF_UP));
}

/**
 * Pure, deterministic order/sale totals calculation in ETB using Prisma.Decimal.
 * Handles VAT-inclusive and VAT-exclusive pricing, per-product vatApplicable,
 * and per-unit delivery fees.
 */
export function computeOrderTotals(input: {
  items: OrderTotalLineInput[];
  vatRate: Prisma.Decimal | string | number;
  pricesIncludeVat: boolean;
}): OrderTotalsResult {
  const vatRatePct = new Prisma.Decimal(input.vatRate);
  const vatFraction = vatRatePct.dividedBy(100);
  const vatDivisor = new Prisma.Decimal(1).plus(vatFraction);

  let totalSubtotal = new Prisma.Decimal(0);
  let totalVat = new Prisma.Decimal(0);
  let totalDeliveryFee = new Prisma.Decimal(0);
  const lines: OrderTotalLineResult[] = [];

  for (const item of input.items) {
    const qty = new Prisma.Decimal(item.quantity);
    const price = new Prisma.Decimal(item.unitPrice);
    const grossGoods = round2(price.mul(qty));

    let lineSubtotal: Prisma.Decimal;
    let lineVat: Prisma.Decimal;

    if (!item.vatApplicable || vatRatePct.lte(0)) {
      lineSubtotal = grossGoods;
      lineVat = new Prisma.Decimal(0);
    } else if (input.pricesIncludeVat) {
      lineSubtotal = round2(grossGoods.dividedBy(vatDivisor));
      lineVat = round2(grossGoods.minus(lineSubtotal));
    } else {
      lineSubtotal = grossGoods;
      lineVat = round2(lineSubtotal.mul(vatFraction));
    }

    const lineDelivery =
      item.chargeDelivery && item.deliveryFeePerUnit
        ? round2(new Prisma.Decimal(item.deliveryFeePerUnit).mul(qty))
        : new Prisma.Decimal(0);

    const lineTotal = round2(lineSubtotal.plus(lineVat).plus(lineDelivery));

    lines.push({
      subtotal: lineSubtotal,
      vatAmount: lineVat,
      deliveryFee: lineDelivery,
      lineTotal,
    });

    totalSubtotal = totalSubtotal.plus(lineSubtotal);
    totalVat = totalVat.plus(lineVat);
    totalDeliveryFee = totalDeliveryFee.plus(lineDelivery);
  }

  const grandTotal = round2(totalSubtotal.plus(totalVat).plus(totalDeliveryFee));

  return {
    lines,
    subtotal: round2(totalSubtotal),
    vatAmount: round2(totalVat),
    deliveryFee: round2(totalDeliveryFee),
    total: grandTotal,
  };
}
