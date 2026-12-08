import { Prisma } from "@prisma/client";

export interface PayrollCalculationInput {
  basicSalary: string | Prisma.Decimal;
  allowances: string | Prisma.Decimal;
  payrollDaysBasis: string | Prisma.Decimal;
  unpaidLeaveDays: string | Prisma.Decimal;
  absentDays: string | Prisma.Decimal;
  absentDaysAffectPay: boolean;
}

export interface PayrollCalculation {
  grossPay: string;
  payrollDaysBasis: string;
  unpaidLeaveDays: string;
  absentDays: string;
  unpaidDayDeduction: string;
  netPay: string;
}

function decimal(value: string | Prisma.Decimal): Prisma.Decimal {
  return value instanceof Prisma.Decimal ? value : new Prisma.Decimal(value);
}

export function calculatePayroll(
  input: PayrollCalculationInput
): PayrollCalculation {
  const basicSalary = decimal(input.basicSalary);
  const allowances = decimal(input.allowances);
  const payrollDaysBasis = decimal(input.payrollDaysBasis);
  const unpaidLeaveDays = decimal(input.unpaidLeaveDays);
  const absentDays = decimal(input.absentDays);

  if (
    basicSalary.isNegative() ||
    allowances.isNegative() ||
    payrollDaysBasis.isNegative() ||
    unpaidLeaveDays.isNegative() ||
    absentDays.isNegative()
  ) {
    throw new RangeError("Payroll inputs cannot be negative.");
  }
  if (payrollDaysBasis.isZero()) {
    throw new RangeError("Payroll day basis must be greater than zero.");
  }

  const unpaidDays = input.absentDaysAffectPay
    ? unpaidLeaveDays.plus(absentDays)
    : unpaidLeaveDays;
  const deduction = basicSalary
    .dividedBy(payrollDaysBasis)
    .times(unpaidDays)
    .toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
  const grossPay = basicSalary.plus(allowances);

  return {
    grossPay: grossPay.toFixed(2),
    payrollDaysBasis: payrollDaysBasis.toFixed(1),
    unpaidLeaveDays: unpaidLeaveDays.toFixed(1),
    absentDays: absentDays.toFixed(1),
    unpaidDayDeduction: deduction.toFixed(2),
    netPay: grossPay.minus(deduction).toFixed(2),
  };
}

export interface TaxBracketRule {
  minAmount: string | number | Prisma.Decimal;
  maxAmount: string | number | Prisma.Decimal | null;
  rate: string | number | Prisma.Decimal;
  deduction: string | number | Prisma.Decimal;
}

export const DEFAULT_ETHIOPIA_TAX_BRACKETS: TaxBracketRule[] = [
  { minAmount: 0, maxAmount: 600, rate: 0, deduction: 0 },
  { minAmount: 601, maxAmount: 1650, rate: 10, deduction: 60 },
  { minAmount: 1651, maxAmount: 3200, rate: 15, deduction: 142.5 },
  { minAmount: 3201, maxAmount: 5250, rate: 20, deduction: 302.5 },
  { minAmount: 5251, maxAmount: 7800, rate: 25, deduction: 565 },
  { minAmount: 7801, maxAmount: 10900, rate: 30, deduction: 955 },
  { minAmount: 10901, maxAmount: null, rate: 35, deduction: 1500 },
];

export function calculateEthiopianIncomeTax(
  taxableIncome: string | number | Prisma.Decimal,
  brackets: readonly TaxBracketRule[] = DEFAULT_ETHIOPIA_TAX_BRACKETS
): string {
  const income = new Prisma.Decimal(taxableIncome);
  if (income.lte(0)) return "0.00";

  const sorted = [...brackets].sort(
    (a, b) => Number(a.minAmount) - Number(b.minAmount)
  );
  const matched =
    sorted.find((b) => {
      const min = new Prisma.Decimal(b.minAmount);
      const max = b.maxAmount != null ? new Prisma.Decimal(b.maxAmount) : null;
      return income.gte(min) && (max === null || income.lte(max));
    }) ?? sorted[sorted.length - 1];

  if (!matched) return "0.00";

  const rate = new Prisma.Decimal(matched.rate).div(100);
  const ded = new Prisma.Decimal(matched.deduction);
  const tax = income.mul(rate).sub(ded);
  return (tax.isNegative() ? new Prisma.Decimal(0) : tax)
    .toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP)
    .toFixed(2);
}

export function calculateEthiopianPayrollWithTax(
  input: PayrollCalculationInput & {
    commission?: string | Prisma.Decimal;
    employeePensionRate?: number;
    employerPensionRate?: number;
    taxBrackets?: readonly TaxBracketRule[];
  }
) {
  const base = calculatePayroll(input);
  const basicSalary = decimal(input.basicSalary);
  const commission = input.commission ? decimal(input.commission) : new Prisma.Decimal(0);
  const grossWithComm = new Prisma.Decimal(base.grossPay).add(commission);
  const taxable = grossWithComm.sub(new Prisma.Decimal(base.unpaidDayDeduction));

  const empPensionRate = new Prisma.Decimal(input.employeePensionRate ?? 7).div(100);
  const erPensionRate = new Prisma.Decimal(input.employerPensionRate ?? 11).div(100);
  const pensionEmployee = basicSalary
    .mul(empPensionRate)
    .toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
  const pensionEmployer = basicSalary
    .mul(erPensionRate)
    .toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);

  const incomeTax = new Prisma.Decimal(
    calculateEthiopianIncomeTax(
      taxable,
      input.taxBrackets && input.taxBrackets.length > 0
        ? input.taxBrackets
        : DEFAULT_ETHIOPIA_TAX_BRACKETS
    )
  );

  const netPay = taxable
    .sub(incomeTax)
    .sub(pensionEmployee)
    .toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);

  return {
    ...base,
    commission: commission.toFixed(2),
    grossPay: grossWithComm.toFixed(2),
    incomeTax: incomeTax.toFixed(2),
    pensionEmployee: pensionEmployee.toFixed(2),
    pensionEmployer: pensionEmployer.toFixed(2),
    netPay: (netPay.isNegative() ? new Prisma.Decimal(0) : netPay).toFixed(2),
  };
}

export function countScheduledWorkdays(input: {
  startDate: Date;
  endDate: Date;
  weeklyOffDays: readonly string[];
  hireDate: Date;
  terminationDate?: Date | null;
}): number {
  const start = Math.max(
    dateOnlyUtc(input.startDate).getTime(),
    dateOnlyUtc(input.hireDate).getTime()
  );
  const end = Math.min(
    dateOnlyUtc(input.endDate).getTime(),
    input.terminationDate
      ? dateOnlyUtc(input.terminationDate).getTime()
      : Number.POSITIVE_INFINITY
  );

  if (end < start) return 0;

  const dayNames = [
    "SUNDAY",
    "MONDAY",
    "TUESDAY",
    "WEDNESDAY",
    "THURSDAY",
    "FRIDAY",
    "SATURDAY",
  ];
  let total = 0;
  for (let current = start; current <= end; current += 86_400_000) {
    const date = new Date(current);
    if (!input.weeklyOffDays.includes(dayNames[date.getUTCDay()])) {
      total += 1;
    }
  }
  return total;
}

export function countScheduledLeaveDays(input: {
  startDate: Date;
  endDate: Date;
  startHalfDay: boolean;
  endHalfDay: boolean;
  weeklyOffDays: readonly string[];
}): number {
  const start = dateOnlyUtc(input.startDate);
  const end = dateOnlyUtc(input.endDate);
  if (end < start) {
    throw new RangeError("Leave end date must not be before its start date.");
  }
  if (
    start.getTime() === end.getTime() &&
    input.startHalfDay &&
    input.endHalfDay
  ) {
    throw new RangeError("A same-day request can select at most one half.");
  }

  const workdays = countScheduledWorkdays({
    startDate: start,
    endDate: end,
    hireDate: start,
    weeklyOffDays: input.weeklyOffDays,
  });
  let partialDays = 0;
  if (start.getTime() === end.getTime()) {
    if (input.startHalfDay || input.endHalfDay) partialDays = 0.5;
  } else {
    if (input.startHalfDay) partialDays += 0.5;
    if (input.endHalfDay) partialDays += 0.5;
  }
  return Math.max(0, workdays - partialDays);
}

export function dateOnlyUtc(date: Date): Date {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())
  );
}
