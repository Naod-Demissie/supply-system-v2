export interface FieldSaleLineInput {
  quantity: number;
  unitPrice: string;
  vatApplicable: boolean;
  chargeDelivery: boolean;
  deliveryFeePerUnit: string;
}

export interface FieldSaleTotals {
  subtotalCents: number;
  vatCents: number;
  deliveryCents: number;
  totalCents: number;
}

export function fieldMoneyToCents(value: string): number {
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(value);
  if (!match) throw new Error("Money values must have at most two decimals");
  const cents =
    Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
  if (!Number.isSafeInteger(cents)) throw new Error("Money value is too large");
  return cents;
}

export function signedFieldMoneyToCents(value: string): number {
  if (!value.startsWith("-")) return fieldMoneyToCents(value);
  return -fieldMoneyToCents(value.slice(1));
}

function roundRatio(numerator: number, denominator: number): number {
  return Math.floor((numerator + Math.floor(denominator / 2)) / denominator);
}

export function computeFieldSaleTotals(
  items: FieldSaleLineInput[],
  vatRate: string,
  pricesIncludeVat: boolean
): FieldSaleTotals {
  const vatBasisPoints = fieldMoneyToCents(vatRate);
  let subtotalCents = 0;
  let vatCents = 0;
  let deliveryCents = 0;

  for (const item of items) {
    if (!Number.isSafeInteger(item.quantity) || item.quantity < 1) {
      throw new Error("Quantity must be a positive integer");
    }

    const grossCents = fieldMoneyToCents(item.unitPrice) * item.quantity;
    if (!Number.isSafeInteger(grossCents)) {
      throw new Error("Line total is too large");
    }

    let lineSubtotalCents = grossCents;
    let lineVatCents = 0;
    if (item.vatApplicable && vatBasisPoints > 0) {
      if (pricesIncludeVat) {
        lineSubtotalCents = roundRatio(
          grossCents * 10000,
          10000 + vatBasisPoints
        );
        lineVatCents = grossCents - lineSubtotalCents;
      } else {
        lineVatCents = roundRatio(grossCents * vatBasisPoints, 10000);
      }
    }

    const lineDeliveryCents = item.chargeDelivery
      ? fieldMoneyToCents(item.deliveryFeePerUnit) * item.quantity
      : 0;
    if (!Number.isSafeInteger(lineDeliveryCents)) {
      throw new Error("Delivery fee is too large");
    }

    subtotalCents += lineSubtotalCents;
    vatCents += lineVatCents;
    deliveryCents += lineDeliveryCents;
  }

  const totalCents = subtotalCents + vatCents + deliveryCents;
  if (
    ![subtotalCents, vatCents, deliveryCents, totalCents].every(
      Number.isSafeInteger
    )
  ) {
    throw new Error("Sale total is too large");
  }

  return { subtotalCents, vatCents, deliveryCents, totalCents };
}

export function formatFieldMoney(cents: number, locale: string): string {
  const sign = cents < 0 ? "-" : "";
  const absoluteCents = Math.abs(cents);
  const whole = Math.floor(absoluteCents / 100);
  const fraction = String(absoluteCents % 100).padStart(2, "0");
  return `${sign}${new Intl.NumberFormat(locale).format(whole)}.${fraction}`;
}
