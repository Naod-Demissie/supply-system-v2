import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import {
  BankAccountType,
  DailySalesSummaryStatus,
  Role,
  SalesReconciliationStatus,
  SaleStatus,
} from "@prisma/client";
import { db } from "@/lib/db";
import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import { getActiveWarehouseId } from "@/features/inventory/warehouse-helper";
import { RecordPageHeader } from "@/components/shared/RecordPageHeader";
import { PdfActions } from "@/components/shared/PdfActions";
import { SalesSummaryDayCloseBar } from "@/components/sales/SalesSummaryDayCloseBar";
import {
  SalesSummaryDetailClient,
  type DaySaleDetailItem,
} from "@/components/sales/SalesSummaryDetailClient";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Sales Summary Details",
};

export default async function SalesSummaryDetailPage({
  params,
}: {
  params: Promise<{ date: string }>;
}) {
  const user = await requireActiveUser();
  requirePermission(user, "sale:read");

  const { date } = await params;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return notFound();
  }

  const cookieStore = await cookies();
  const headerWarehouseCookie = cookieStore.get("active_warehouse")?.value;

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

  const startUtc = new Date(`${date}T00:00:00.000+03:00`);
  const endUtc = new Date(`${date}T23:59:59.999+03:00`);
  const dateOnly = new Date(`${date}T00:00:00.000Z`);
  const warehouseKey = targetWarehouseId ?? "ALL";

  const [rawSales, bankAccounts, savedSummary] = await Promise.all([
    db.sale.findMany({
      where: {
        status: SaleStatus.COMPLETED,
        soldAt: { gte: startUtc, lte: endUtc },
        ...(targetWarehouseId ? { warehouseId: targetWarehouseId } : {}),
      },
      include: {
        soldBy: { select: { id: true, name: true, image: true } },
        customer: { select: { id: true, businessName: true, phone: true } },
        bankAccount: {
          select: { id: true, bankName: true, accountNumber: true, name: true },
        },
      },
      orderBy: [{ soldAt: "asc" }],
    }),
    db.bankAccount.findMany({
      where: { isActive: true, type: BankAccountType.BANK },
      select: { id: true, name: true, bankName: true, accountNumber: true },
      orderBy: [{ bankName: "asc" }, { name: "asc" }],
    }),
    db.dailySalesSummary.findUnique({
      where: {
        date_warehouseKey: {
          date: dateOnly,
          warehouseKey,
        },
      },
      include: {
        closedBy: { select: { name: true } },
      },
    }),
  ]);

  const repNames = new Map<string, string>();
  for (const s of rawSales) {
    repNames.set(s.soldBy.id, s.soldBy.name);
  }
  const repIds = Array.from(repNames.keys());

  const reconciliations =
    repIds.length > 0
      ? await db.salesCashReconciliation.findMany({
          where: {
            date: dateOnly,
            salesRepId: { in: repIds },
          },
          select: {
            id: true,
            salesRepId: true,
            status: true,
          },
        })
      : [];

  const reconByRep = new Map(reconciliations.map((r) => [r.salesRepId, r]));
  const unreconciledReps = repIds
    .filter((id) => reconByRep.get(id)?.status !== SalesReconciliationStatus.RECONCILED)
    .map((id) => ({
      id,
      name: repNames.get(id) ?? id,
      reconciliationId: reconByRep.get(id)?.id ?? null,
    }));

  const canCloseDay =
    user.role === Role.ADMIN ||
    user.role === Role.SYSTEM_ADMIN ||
    user.role === Role.ACCOUNTANT;
  const canReopenDay =
    user.role === Role.ADMIN || user.role === Role.SYSTEM_ADMIN;

  const summaryNumber = `SUM-${date}-001`;

  const sales: DaySaleDetailItem[] = rawSales.map((s) => ({
    id: s.id,
    number: s.number,
    soldById: s.soldBy.id,
    soldByName: s.soldBy.name,
    soldByImage: s.soldBy.image,
    customerId: s.customer.id,
    customerName: s.customer.businessName,
    customerPhone: s.customer.phone ?? "",
    paymentMethod: s.paymentMethod,
    total: Number(s.total),
    amountPaid: Number(s.amountPaid),
    amountDue: Number(s.amountDue),
    dueDateIso: s.dueDate ? s.dueDate.toISOString() : null,
    bankAccountId: s.bankAccount?.id ?? null,
    bankName: s.bankAccount?.bankName || s.bankAccount?.name || "Bank Transfer",
    accountNumber: s.bankAccount?.accountNumber || "—",
    accountHolder: s.bankAccount?.name || "—",
    reference: s.reference || "",
  }));

  return (
    <div className="space-y-6">
      <RecordPageHeader
        backHref="/sales/summary"
        backLabel="Back to Sales Summary"
        actions={<PdfActions pdfHref={`/api/sales/summary/${date}/pdf`} />}
      >
        <div>
          <h1 className="text-2xl font-bold">{summaryNumber}</h1>
          <p className="text-muted-foreground text-sm">
            {date} · {sales.length} invoices
          </p>
        </div>
      </RecordPageHeader>

      <SalesSummaryDayCloseBar
        date={date}
        warehouseId={targetWarehouseId}
        status={savedSummary?.status ?? DailySalesSummaryStatus.OPEN}
        closedByName={savedSummary?.closedBy?.name ?? null}
        closedAtIso={savedSummary?.closedAt ? savedSummary.closedAt.toISOString() : null}
        countedCashTotal={
          savedSummary?.countedCashTotal != null
            ? Number(savedSummary.countedCashTotal)
            : null
        }
        varianceTotal={
          savedSummary?.varianceTotal != null
            ? Number(savedSummary.varianceTotal)
            : null
        }
        canCloseDay={canCloseDay}
        canReopenDay={canReopenDay}
        unreconciledReps={unreconciledReps}
      />

      <SalesSummaryDetailClient sales={sales} bankAccounts={bankAccounts} />
    </div>
  );
}
