import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { PaymentMethod, Prisma, Role, SaleStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import { can } from "@/lib/rbac/permissions";
import { getActiveWarehouseId } from "@/features/inventory/warehouse-helper";
import { PageHeader } from "@/components/shared/PageHeader";
import { SalesNavTabs } from "@/components/sales/SalesNavTabs";
import { CreditInvoicesClient } from "@/components/sales/CreditInvoicesClient";
import { parseTablePagination } from "@/lib/table-pagination";
import { parseSortDirection, parseSortField } from "@/lib/table-sorting";
import { formatETB } from "@/lib/money";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Credit Invoices",
};

interface CreditInvoicesPageProps {
  searchParams: Promise<{
    page?: string;
    pageSize?: string;
    sortBy?: string;
    sortDirection?: string;
  }>;
}

export default async function CreditInvoicesPage({
  searchParams,
}: CreditInvoicesPageProps) {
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

  const canReadAll = can(user.role, "sale:read");
  const { page, pageSize } = parseTablePagination(queryParams);
  const sortBy = parseSortField(
    queryParams.sortBy,
    ["number", "soldAt", "dueDate", "total", "amountPaid", "amountDue"] as const,
    "soldAt"
  );
  const sortDirection = parseSortDirection(queryParams.sortDirection, "desc");

  const where: Prisma.SaleWhereInput = {
    paymentMethod: PaymentMethod.CREDIT,
    ...(targetWarehouseId ? { warehouseId: targetWarehouseId } : {}),
    ...(!canReadAll ? { soldById: user.id } : {}),
  };

  const now = new Date();

  const [invoices, totalCount, agg, overdueCount] = await Promise.all([
    db.sale.findMany({
      where,
      include: {
        customer: { select: { id: true, businessName: true, phone: true } },
        soldBy: { select: { id: true, name: true } },
      },
      orderBy: [{ [sortBy]: sortDirection }, { id: "asc" }],
      take: pageSize,
      skip: (page - 1) * pageSize,
    }),
    db.sale.count({ where }),
    db.sale.aggregate({
      where: { ...where, status: SaleStatus.COMPLETED },
      _sum: { total: true, amountPaid: true, amountDue: true },
    }),
    db.sale.count({
      where: {
        ...where,
        status: SaleStatus.COMPLETED,
        amountDue: { gt: 0 },
        dueDate: { lt: now },
      },
    }),
  ]);

  const totalInvoiced = Number(agg._sum.total ?? 0);
  const totalPaid = Number(agg._sum.amountPaid ?? 0);
  const totalDue = Number(agg._sum.amountDue ?? 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Credit Invoices"
        description="Track credit sales invoices, due dates, and outstanding customer balances"
      />

      <SalesNavTabs />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="bg-card rounded-xl border p-4">
          <p className="text-muted-foreground text-xs font-medium uppercase">
            Credit Invoices
          </p>
          <p className="mt-1 text-2xl font-bold">{totalCount}</p>
        </div>
        <div className="bg-card rounded-xl border p-4">
          <p className="text-muted-foreground text-xs font-medium uppercase">
            Total Invoiced
          </p>
          <p className="mt-1 font-mono text-2xl font-bold">
            {formatETB(totalInvoiced)}
          </p>
        </div>
        <div className="bg-card rounded-xl border p-4">
          <p className="text-muted-foreground text-xs font-medium uppercase">
            Collected
          </p>
          <p className="mt-1 font-mono text-2xl font-bold text-emerald-600 dark:text-emerald-400">
            {formatETB(totalPaid)}
          </p>
        </div>
        <div className="bg-card rounded-xl border p-4">
          <p className="text-muted-foreground text-xs font-medium uppercase">
            Outstanding Due ({overdueCount} overdue)
          </p>
          <p className="mt-1 font-mono text-2xl font-bold text-amber-600 dark:text-amber-400">
            {formatETB(totalDue)}
          </p>
        </div>
      </div>

      <CreditInvoicesClient
        invoices={invoices.map((inv) => {
          const due = Number(inv.amountDue);
          return {
            id: inv.id,
            number: inv.number,
            soldAt: inv.soldAt.toISOString(),
            dueDate: inv.dueDate ? inv.dueDate.toISOString() : null,
            status: inv.status,
            total: Number(inv.total),
            amountPaid: Number(inv.amountPaid),
            amountDue: due,
            isOverdue:
              inv.status === SaleStatus.COMPLETED &&
              due > 0 &&
              Boolean(inv.dueDate && inv.dueDate < now),
            customer: inv.customer,
            soldBy: inv.soldBy,
          };
        })}
        totalCount={totalCount}
        page={page}
        pageSize={pageSize}
      />
    </div>
  );
}
