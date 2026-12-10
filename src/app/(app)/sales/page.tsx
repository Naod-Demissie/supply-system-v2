import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import { can } from "@/lib/rbac/permissions";
import { getActiveWarehouseId } from "@/features/inventory/warehouse-helper";
import { getSales, getSalesFilterOptions } from "@/features/sales/queries";
import { SalesRegisterList } from "@/components/sales/SalesRegisterList";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/shared/PageHeader";
import { SalesNavTabs } from "@/components/sales/SalesNavTabs";
import { parseTablePagination } from "@/lib/table-pagination";
import { cookies } from "next/headers";
import { Role } from "@prisma/client";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Sales",
};

interface SalesPageProps {
  searchParams: Promise<{
    warehouseId?: string;
    soldById?: string;
    search?: string;
    method?: string;
    status?: string;
    date?: string;
    dateFrom?: string;
    dateTo?: string;
    page?: string;
    pageSize?: string;
    sortBy?: string;
    sortDirection?: string;
  }>;
}

export default async function SalesPage({ searchParams,
}: SalesPageProps) {
  const user = await requireActiveUser();
  requirePermission(user, "sale:readOwn");
  const cookieStore = await cookies();
  const headerWarehouseCookie = cookieStore.get("active_warehouse")?.value;
  const queryParams = await searchParams;

  // Determine warehouse filter
  let targetWarehouseId: string | undefined = undefined;
  if (queryParams.warehouseId) {
    targetWarehouseId = queryParams.warehouseId;
  } else if (
    user.role !== Role.SALES &&
    headerWarehouseCookie
  ) {
    targetWarehouseId = headerWarehouseCookie;
  } else if (
    user.role !== Role.SYSTEM_ADMIN &&
    user.role !== Role.ADMIN &&
    user.role !== Role.ACCOUNTANT &&
    user.role !== Role.SALES
  ) {
    targetWarehouseId = await getActiveWarehouseId(user);
    if (!targetWarehouseId) {
      redirect("/dashboard");
    }
  }

  const { accessibleWarehouses, salesReps } = await getSalesFilterOptions();
  const { page, pageSize } = parseTablePagination(queryParams);
  const paymentMethod =
    queryParams.method && queryParams.method !== "ALL"
      ? queryParams.method
      : undefined;
  const status =
    queryParams.status && queryParams.status !== "ALL"
      ? queryParams.status
      : undefined;

  let parsedDateFrom: Date | undefined = undefined;
  let parsedDateTo: Date | undefined = undefined;

  if (queryParams.date) {
    parsedDateFrom = new Date(`${queryParams.date}T00:00:00.000Z`);
    parsedDateTo = new Date(`${queryParams.date}T23:59:59.999Z`);
  } else {
    if (queryParams.dateFrom) {
      parsedDateFrom = new Date(`${queryParams.dateFrom}T00:00:00.000Z`);
    }
    if (queryParams.dateTo) {
      parsedDateTo = new Date(`${queryParams.dateTo}T23:59:59.999Z`);
    }
  }

  const { sales, total, summary } = await getSales(targetWarehouseId, {
    search: queryParams.search,
    soldById:
      queryParams.soldById && queryParams.soldById !== "ALL"
        ? queryParams.soldById
        : undefined,
    paymentMethod,
    status,
    dateFrom: parsedDateFrom,
    dateTo: parsedDateTo,
    sortBy: queryParams.sortBy,
    sortDirection: queryParams.sortDirection,
    take: pageSize,
    skip: (page - 1) * pageSize,
  });

  return (
    <div className="space-y-6">
      <PageHeader title={"Sales History"} description={"View and reprint past sales receipts and audit payments"} />
      <SalesNavTabs />
      <SalesRegisterList
        sales={sales.map((s) => ({
          ...s,
          subtotal: s.subtotal.toString(),
          vatAmount: s.vatAmount.toString(),
          total: s.total.toString(),
          amountPaid: s.amountPaid.toString(),
          amountDue: s.amountDue.toString(),
          warehouse: s.warehouse,
          status: s.status,
          payments: s.payments.map((p) => ({
            id: p.id,
            method: p.method as "CASH" | "BANK_TRANSFER" | "CREDIT",
            amount: p.amount.toString(),
            reference: p.reference,
          })),
        }))}
        totalCount={total}
        page={page}
        pageSize={pageSize}
        summary={summary}
        accessibleWarehouses={accessibleWarehouses}
        salesReps={salesReps}
        canFilterSoldBy={can(user.role, "sale:read")}
        canCreateSale={can(user.role, "sale:create")}
        newSaleHref="/sales/new"
      />
    </div>
  );
}
