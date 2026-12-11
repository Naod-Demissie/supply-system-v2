import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { db } from "@/lib/db";
import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import { can } from "@/lib/rbac/permissions";
import { getActiveWarehouseId } from "@/features/inventory/warehouse-helper";
import { PageHeader } from "@/components/shared/PageHeader";
import { SalesNavTabs } from "@/components/sales/SalesNavTabs";
import { parseTablePagination } from "@/lib/table-pagination";
import { parseSortDirection, parseSortField } from "@/lib/table-sorting";
import {
  ReconciliationListClient,
  type ReconciliationListRow,
} from "@/components/sales/ReconciliationListClient";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Cash Reconciliation",
};

interface ReconciliationPageProps {
  searchParams: Promise<{
    date?: string;
    dateFrom?: string;
    dateTo?: string;
    soldById?: string;
    page?: string;
    pageSize?: string;
    sortBy?: string;
    sortDirection?: string;
  }>;
}

export default async function CashReconciliationPage({
  searchParams,
}: ReconciliationPageProps) {
  const user = await requireActiveUser();
  requirePermission(user, "sale:readOwn");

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

  const canSwitchRep =
    user.role === Role.ADMIN ||
    user.role === Role.SYSTEM_ADMIN ||
    user.role === Role.ACCOUNTANT;
  const canCreateReconciliation =
    can(user.role, "sale:create") ||
    user.role === Role.ADMIN ||
    user.role === Role.SYSTEM_ADMIN;

  let dateFrom: Date | undefined;
  let dateTo: Date | undefined;
  if (queryParams.date && /^\d{4}-\d{2}-\d{2}$/.test(queryParams.date)) {
    dateFrom = new Date(`${queryParams.date}T00:00:00.000Z`);
    dateTo = new Date(`${queryParams.date}T00:00:00.000Z`);
  } else {
    if (queryParams.dateFrom && /^\d{4}-\d{2}-\d{2}$/.test(queryParams.dateFrom)) {
      dateFrom = new Date(`${queryParams.dateFrom}T00:00:00.000Z`);
    }
    if (queryParams.dateTo && /^\d{4}-\d{2}-\d{2}$/.test(queryParams.dateTo)) {
      dateTo = new Date(`${queryParams.dateTo}T00:00:00.000Z`);
    }
  }

  const [salesReps, records] = await Promise.all([
    canSwitchRep
      ? db.user.findMany({
          where: { isActive: true, role: Role.SALES },
          select: { id: true, name: true, image: true },
          orderBy: { name: "asc" },
        })
      : Promise.resolve([{ id: user.id, name: user.name, image: user.image ?? null }]),
    db.salesCashReconciliation.findMany({
      where: {
        ...(targetWarehouseId ? { warehouseId: targetWarehouseId } : {}),
        ...(!canSwitchRep
          ? { salesRepId: user.id }
          : queryParams.soldById && queryParams.soldById !== "ALL"
            ? { salesRepId: queryParams.soldById }
            : {}),
        ...(dateFrom || dateTo
          ? {
              date: {
                ...(dateFrom ? { gte: dateFrom } : {}),
                ...(dateTo ? { lte: dateTo } : {}),
              },
            }
          : {}),
      },
      include: {
        salesRep: { select: { id: true, name: true, image: true } },
      },
      orderBy: [{ date: "desc" }, { createdAt: "asc" }],
      take: 1000,
    }),
  ]);

  // Compute deterministic per-day sequence number REC-YYYY-MM-DD-001..N
  const daySeqCount = new Map<string, number>();
  const rows: ReconciliationListRow[] = records.map((rec) => {
    const dateStr = rec.date.toISOString().slice(0, 10);
    const seq = (daySeqCount.get(dateStr) ?? 0) + 1;
    daySeqCount.set(dateStr, seq);

    const bankArr = Array.isArray(rec.bankTransfers)
      ? (rec.bankTransfers as Array<{ amount?: string | number }>)
      : [];
    const bankTotal = bankArr.reduce(
      (sum, item) => sum + (Number(item?.amount ?? 0) || 0),
      0
    );

    return {
      id: rec.id,
      recNumber: `REC-${dateStr}-${String(seq).padStart(3, "0")}`,
      date: dateStr,
      salesRepId: rec.salesRep.id,
      salesRepName: rec.salesRep.name,
      salesRepImage: rec.salesRep.image ?? null,
      cashCollected: Number(rec.cashCollected),
      bankTotal,
      creditCollected: Number(rec.creditCollected),
      totalSales: Number(rec.totalSales),
      status: rec.status,
      countedCash: rec.countedCash != null ? Number(rec.countedCash) : null,
      variance: rec.variance != null ? Number(rec.variance) : null,
    };
  });

  const sortBy = parseSortField(
    queryParams.sortBy,
    [
      "recNumber",
      "date",
      "salesRepName",
      "cashCollected",
      "bankTotal",
      "creditCollected",
      "totalSales",
    ] as const,
    "date"
  );
  const sortDirection = parseSortDirection(queryParams.sortDirection, "desc");
  const { page, pageSize } = parseTablePagination(queryParams);

  const sortedRows = [...rows].sort((a, b) => {
    const dir = sortDirection === "asc" ? 1 : -1;
    if (
      sortBy === "recNumber" ||
      sortBy === "date" ||
      sortBy === "salesRepName"
    ) {
      return a[sortBy].localeCompare(b[sortBy]) * dir;
    }
    return (a[sortBy] - b[sortBy]) * dir;
  });

  const totalCount = sortedRows.length;
  const pagedRows = sortedRows.slice((page - 1) * pageSize, page * pageSize);

  const repOptions = salesReps.map((r) => ({
    id: r.id,
    name: r.name,
    image: r.image ?? null,
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Cash Reconciliation"
        description="Daily cash reconciliation records per sales representative"
      />
      <SalesNavTabs />
      <ReconciliationListClient
        rows={pagedRows}
        totalCount={totalCount}
        page={page}
        pageSize={pageSize}
        salesReps={repOptions}
        canSwitchRep={canSwitchRep}
        canCreateReconciliation={canCreateReconciliation}
      />
    </div>
  );
}
