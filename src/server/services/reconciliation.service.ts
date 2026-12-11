import {
  BankAccountType,
  DailySalesSummaryStatus,
  PaymentMethod,
  Prisma,
  SalesReconciliationStatus,
  SaleStatus,
} from "@prisma/client";
import { ValidationError } from "@/lib/rbac/guards";

export function toEatDateString(d: Date): string {
  const eatMs = d.getTime() + 3 * 60 * 60 * 1000;
  return new Date(eatMs).toISOString().slice(0, 10);
}

export function toDateOnlyUtc(dateStr: string): Date {
  return new Date(`${dateStr}T00:00:00.000Z`);
}

export function getEatDayBounds(dateStr: string): { startUtc: Date; endUtc: Date } {
  return {
    startUtc: new Date(`${dateStr}T00:00:00.000+03:00`),
    endUtc: new Date(`${dateStr}T23:59:59.999+03:00`),
  };
}

export async function assertDayOpenForSaleMutation(
  tx: Prisma.TransactionClient,
  input: {
    warehouseId?: string | null;
    salesRepId: string;
    dateStr: string;
  }
) {
  const dateOnly = toDateOnlyUtc(input.dateStr);
  const warehouseKeys = input.warehouseId
    ? [input.warehouseId, "ALL"]
    : ["ALL"];

  const closedSummary = await tx.dailySalesSummary.findFirst({
    where: {
      date: dateOnly,
      warehouseKey: { in: warehouseKeys },
      status: DailySalesSummaryStatus.CLOSED,
    },
    select: { id: true },
  });

  if (closedSummary) {
    throw new ValidationError(
      "This day is closed in Sales Summary. Reopen the day before recording or voiding sales."
    );
  }

  const closedRecon = await tx.salesCashReconciliation.findUnique({
    where: {
      salesRepId_date: {
        salesRepId: input.salesRepId,
        date: dateOnly,
      },
    },
    select: { status: true },
  });

  if (closedRecon?.status === SalesReconciliationStatus.RECONCILED) {
    throw new ValidationError(
      "Cash reconciliation for this sales representative and date is already verified and closed."
    );
  }
}

export async function computeRepDaySalesTotals(
  tx: Prisma.TransactionClient,
  input: {
    salesRepId: string;
    dateStr: string;
    warehouseId?: string | null;
  }
) {
  const { startUtc, endUtc } = getEatDayBounds(input.dateStr);

  const [sales, activeBankAccounts] = await Promise.all([
    tx.sale.findMany({
      where: {
        soldById: input.salesRepId,
        status: SaleStatus.COMPLETED,
        soldAt: { gte: startUtc, lte: endUtc },
        ...(input.warehouseId ? { warehouseId: input.warehouseId } : {}),
      },
      select: {
        paymentMethod: true,
        total: true,
        amountPaid: true,
        amountDue: true,
        bankAccountId: true,
        bankAccount: {
          select: { bankName: true, name: true, accountNumber: true },
        },
      },
    }),
    tx.bankAccount.findMany({
      where: { isActive: true, type: BankAccountType.BANK },
      select: { id: true, name: true, bankName: true, accountNumber: true },
    }),
  ]);

  const zero = new Prisma.Decimal(0);
  let cashCollected = zero;
  let creditCollected = zero;
  let totalSales = zero;

  const bankTotals = new Map<
    string,
    { bankName: string; accountNumber: string; amount: Prisma.Decimal }
  >();
  for (const account of activeBankAccounts) {
    bankTotals.set(account.id, {
      bankName: account.bankName || account.name,
      accountNumber: account.accountNumber || "—",
      amount: zero,
    });
  }

  for (const sale of sales) {
    totalSales = totalSales.add(sale.total);
    if (sale.paymentMethod === PaymentMethod.CASH) {
      cashCollected = cashCollected.add(sale.amountPaid);
    } else if (sale.paymentMethod === PaymentMethod.CREDIT) {
      creditCollected = creditCollected.add(sale.amountDue);
    } else if (sale.paymentMethod === PaymentMethod.BANK_TRANSFER) {
      const accountId = sale.bankAccountId ?? "unassigned";
      const current = bankTotals.get(accountId);
      bankTotals.set(accountId, {
        bankName:
          sale.bankAccount?.bankName ||
          sale.bankAccount?.name ||
          "Bank Transfer",
        accountNumber: sale.bankAccount?.accountNumber || "—",
        amount: (current?.amount ?? zero).add(sale.amountPaid),
      });
    }
  }

  const bankTransfers: Prisma.InputJsonValue = Array.from(
    bankTotals.entries()
  ).map(([bankAccountId, account]) => ({
    bankAccountId,
    bankName: account.bankName,
    accountNumber: account.accountNumber,
    amount: account.amount.toFixed(2),
  }));

  return {
    cashCollected,
    creditCollected,
    totalSales,
    bankTransfers,
    saleCount: sales.length,
  };
}

export async function syncSalesCashReconciliationForDay(
  tx: Prisma.TransactionClient,
  input: {
    salesRepId: string;
    dateStr: string;
    actorId: string;
    warehouseId?: string | null;
  }
) {
  const dateOnly = toDateOnlyUtc(input.dateStr);
  const existing = await tx.salesCashReconciliation.findUnique({
    where: {
      salesRepId_date: {
        salesRepId: input.salesRepId,
        date: dateOnly,
      },
    },
    select: { id: true, status: true, warehouseId: true },
  });

  if (existing?.status === SalesReconciliationStatus.RECONCILED) {
    throw new ValidationError(
      "Cash reconciliation for this sales representative and date is already verified and closed."
    );
  }

  const totals = await computeRepDaySalesTotals(tx, {
    salesRepId: input.salesRepId,
    dateStr: input.dateStr,
  });

  if (!existing) {
    return tx.salesCashReconciliation.create({
      data: {
        salesRepId: input.salesRepId,
        createdById: input.actorId,
        warehouseId: input.warehouseId ?? null,
        date: dateOnly,
        cashCollected: totals.cashCollected,
        bankTransfers: totals.bankTransfers,
        creditCollected: totals.creditCollected,
        totalSales: totals.totalSales,
        status: SalesReconciliationStatus.OPEN,
      },
    });
  }

  return tx.salesCashReconciliation.update({
    where: { id: existing.id },
    data: {
      cashCollected: totals.cashCollected,
      bankTransfers: totals.bankTransfers,
      creditCollected: totals.creditCollected,
      totalSales: totals.totalSales,
      warehouseId: existing.warehouseId ?? input.warehouseId ?? null,
    },
  });
}
