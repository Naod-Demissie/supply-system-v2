import { Prisma } from "@prisma/client";

export type DecimalLike = Prisma.Decimal | number | string;

export function formatNumber(value: DecimalLike, locale: "en" | "am" = "en"): string {
  const localeTag = locale === "am" ? "am-ET" : "en-US";
  return new Intl.NumberFormat(localeTag, {
    maximumFractionDigits: 3,
    numberingSystem: "latn",
  }).format(toDecimal(value).toNumber());
}

export function toDecimal(value: DecimalLike): Prisma.Decimal {
  if (value instanceof Prisma.Decimal) {
    return value;
  }
  return new Prisma.Decimal(value);
}

export function roundHalfUp(decimal: Prisma.Decimal, decimals: number = 2): Prisma.Decimal {
  return decimal.toDecimalPlaces(decimals, Prisma.Decimal.ROUND_HALF_UP);
}

export function formatETB(
  amount: DecimalLike,
  locale: "en" | "am" = "en"
): string {
  const dec = toDecimal(amount);
  const num = roundHalfUp(dec, 2).toNumber();

  const formattedNumber = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);

  if (locale === "am") {
    return `${formattedNumber} ብር`;
  }

  return `ETB ${formattedNumber}`;
}

export interface VatBreakdown {
  subtotal: Prisma.Decimal; // ex-VAT
  vatAmount: Prisma.Decimal;
  total: Prisma.Decimal;
}

export function calculateVat(
  amount: DecimalLike,
  vatRatePercent: DecimalLike = 15.0,
  pricesIncludeVat: boolean = false
): VatBreakdown {
  const amt = toDecimal(amount);
  const rate = toDecimal(vatRatePercent).dividedBy(100);

  if (rate.isZero()) {
    const zero = new Prisma.Decimal(0);
    return {
      subtotal: roundHalfUp(amt, 2),
      vatAmount: zero,
      total: roundHalfUp(amt, 2),
    };
  }

  if (pricesIncludeVat) {
    // Total is known, subtotal is total / (1 + rate)
    const divisor = new Prisma.Decimal(1).plus(rate);
    const subtotal = roundHalfUp(amt.dividedBy(divisor), 2);
    const vatAmount = roundHalfUp(amt.minus(subtotal), 2);
    return {
      subtotal,
      vatAmount,
      total: roundHalfUp(amt, 2),
    };
  } else {
    // Subtotal is known, vatAmount is subtotal * rate, total is subtotal + vat
    const subtotal = roundHalfUp(amt, 2);
    const vatAmount = roundHalfUp(subtotal.times(rate), 2);
    const total = roundHalfUp(subtotal.plus(vatAmount), 2);
    return {
      subtotal,
      vatAmount,
      total,
    };
  }
}

export function sumAmounts(amounts: DecimalLike[]): Prisma.Decimal {
  return amounts.reduce<Prisma.Decimal>((acc, val) => {
    return acc.plus(toDecimal(val));
  }, new Prisma.Decimal(0));
}
