import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { DailySalesSummaryStatus, PaymentMethod, Role, SaleStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import { getActiveWarehouseId } from "@/features/inventory/warehouse-helper";
import { PageHeader } from "@/components/shared/PageHeader";
import { SalesNavTabs } from "@/components/sales/SalesNavTabs";
import { parseTablePagination } from "@/lib/table-pagination";
import { parseSortDirection, parseSortField } from "@/lib/table-sorting";
import {
  SalesSummaryClient,
  type DailySummaryRow,
} from "@/components/sales/SalesSummaryClient";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Sales Summary",
};

interface SalesSummaryPageProps {
  searchParams: Promise<{
    date?: string;
    dateFrom?: string;
    dateTo?: string;
    page?: string;
    pageSize?: string;
    sortBy?: string;
    sortDirection?: string;
  }>;
}

function toEatDateString(d: Date) {
  const eatMs = d.getTime() + 3 * 60 * 60 * 1000;
  return new Date(eatMs).toISOString().slice(0, 10);
}

export default async function SalesSummaryPage({
  searchParams,
}: SalesSummaryPageProps) {
  const user = await requireActiveUser();
  requirePermission(user, "sale:read");

  const cookieStore = await cookies();
  const headerWarehouseCookie = cookieStore.get("active_warehouse")?.value;
  const queryParams = await searchParams;

  let targetWarehouseId: string | undefined = undefined;
  if (headerWarehouseCookie) {
    targetWarehouseId = headerWarehouseCookie;
  } else if (
    user.role !== Role.SYSTEM_ADMIN &&
    user.role !== Role.ADMIN &&
    user.role !== Role.ACCOUNTANT
  ) {
    targetWarehouseId = await getActiveWarehouseId(user);
    if (!targetWarehouseId) redirect("/dashboard");
  }

  let dateFrom: Date | undefined;
  let dateTo: Date | undefined;
  if (queryParams.date && /^\d{4}-\d{2}-\d{2}$/.test(queryParams.date)) {
    dateFrom = new Date(`${queryParams.date}T00:00:00.000+03:00`);
    dateTo = new Date(`${queryParams.date}T23:59:59.999+03:00`);
  } else {
    if (queryParams.dateFrom && /^\d{4}-\d{2}-\d{2}$/.test(queryParams.dateFrom)) {
      dateFrom = new Date(`${queryParams.dateFrom}T00:00:00.000+03:00`);
    }
    if (queryParams.dateTo && /^\d{4}-\d{2}-\d{2}$/.test(queryParams.dateTo)) {
      dateTo = new Date(`${queryParams.dateTo}T23:59:59.999+03:00`);
    }
  }

  const warehouseKey = targetWarehouseId ?? "ALL";

  const [rawSales, closedSummaries] = await Promise.all([
    db.sale.findMany({
      where: {
        status: SaleStatus.COMPLETED,
        ...(targetWarehouseId ? { warehouseId: targetWarehouseId } : {}),
        ...(dateFrom || dateTo
          ? {
              soldAt: {
                ...(dateFrom ? { gte: dateFrom } : {}),
                ...(dateTo ? { lte: dateTo } : {}),
              },
            }
          : {}),
      },
      select: {
        soldAt: true,
        paymentMethod: true,
        total: true,
        amountPaid: true,
        amountDue: true,
      },
      orderBy: [{ soldAt: "desc" }],
      take: 2000,
    }),
    db.dailySalesSummary.findMany({
      where: {
        warehouseKey,
        ...(queryParams.date && /^\d{4}-\d{2}-\d{2}$/.test(queryParams.date)
          ? { date: new Date(`${queryParams.date}T00:00:00.000Z`) }
          : queryParams.dateFrom || queryParams.dateTo
            ? {
                date: {
                  ...(queryParams.dateFrom && /^\d{4}-\d{2}-\d{2}$/.test(queryParams.dateFrom)
                    ? { gte: new Date(`${queryParams.dateFrom}T00:00:00.000Z`) }
                    : {}),
                  ...(queryParams.dateTo && /^\d{4}-\d{2}-\d{2}$/.test(queryParams.dateTo)
                    ? { lte: new Date(`${queryParams.dateTo}T00:00:00.000Z`) }
                    : {}),
                },
              }
            : {}),
      },
      select: {
        date: true,
        status: true,
        invoiceCount: true,
        cashTotal: true,
        bankTotal: true,
        creditTotal: true,
        totalSales: true,
      },
    }),
  ]);

  const summaryByDate = new Map(
    closedSummaries.map((s) => [s.date.toISOString().slice(0, 10), s])
  );

  const dailyMap = new Map<string, DailySummaryRow>();

  for (const s of rawSales) {
    const dateKey = toEatDateString(s.soldAt);
    const t = Number(s.total);
    const paid = Number(s.amountPaid);
    const due = Number(s.amountDue);

    let dayRow = dailyMap.get(dateKey);
    if (!dayRow) {
      const saved = summaryByDate.get(dateKey);
      dayRow = {
        summaryNumber: `SUM-${dateKey}-001`,
        date: dateKey,
        invoiceCount: 0,
        cash: 0,
        bank: 0,
        credit: 0,
        total: 0,
        status: saved?.status ?? DailySalesSummaryStatus.OPEN,
      };
      dailyMap.set(dateKey, dayRow);
    }
    dayRow.invoiceCount += 1;
    dayRow.total += t;
    if (s.paymentMethod === PaymentMethod.CASH) dayRow.cash += paid;
    else if (s.paymentMethod === PaymentMethod.BANK_TRANSFER) dayRow.bank += paid;
    else if (s.paymentMethod === PaymentMethod.CREDIT) dayRow.credit += due;
  }

  for (const [dateKey, saved] of summaryByDate.entries()) {
    if (saved.status === DailySalesSummaryStatus.CLOSED) {
      dailyMap.set(dateKey, {
        summaryNumber: `SUM-${dateKey}-001`,
        date: dateKey,
        invoiceCount: saved.invoiceCount,
        cash: Number(saved.cashTotal),
        bank: Number(saved.bankTotal),
        credit: Number(saved.creditTotal),
        total: Number(saved.totalSales),
        status: DailySalesSummaryStatus.CLOSED,
      });
    }
  }

  const sortBy = parseSortField(
    queryParams.sortBy,
    [
      "summaryNumber",
      "date",
      "invoiceCount",
      "cash",
      "bank",
      "credit",
      "total",
    ] as const,
    "date"
  );
  const sortDirection = parseSortDirection(queryParams.sortDirection, "desc");
  const { page, pageSize } = parseTablePagination(queryParams);

  const dailyRows = Array.from(dailyMap.values()).sort((a, b) => {
    const dir = sortDirection === "asc" ? 1 : -1;
    if (sortBy === "date" || sortBy === "summaryNumber") {
      return a[sortBy].localeCompare(b[sortBy]) * dir;
    }
    return (a[sortBy] - b[sortBy]) * dir;
  });

  const totalCount = dailyRows.length;
  const pagedRows = dailyRows.slice((page - 1) * pageSize, page * pageSize);
  const todayDate = toEatDateString(new Date());

  return (
    <div className="space-y-6">
      <PageHeader
        title="Sales Summary"
        description="Daily sales summary records with cash, bank transfers, credit invoices, and sales representative breakdown"
      />
      <SalesNavTabs />
      <SalesSummaryClient
        dailyRows={pagedRows}
        totalCount={totalCount}
        page={page}
        pageSize={pageSize}
        todayDate={todayDate}
      />
    </div>
  );
}
