import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import { listOnlineOrders } from "@/features/orders/queries";
import { OrdersListClient } from "@/components/orders/OrdersListClient";
import { serializeForClient } from "@/lib/serialize";
import { OrderStatus } from "@prisma/client";
import { PageHeader } from "@/components/shared/PageHeader";
import { parseTablePagination } from "@/lib/table-pagination";
import { parseSortDirection, parseSortField } from "@/lib/table-sorting";
import { ONLINE_ORDER_SORT_FIELDS } from "@/features/orders/queries";

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<{
    status?: string;
    q?: string;
    date?: string;
    dateFrom?: string;
    dateTo?: string;
    page?: string;
    pageSize?: string;
    sortBy?: string;
    sortDirection?: string;
  }>;
}) {
  const user = await requireActiveUser();
  requirePermission(user, "order:read");

  const sp = await searchParams;
  const status = Object.values(OrderStatus).find(
    (value) => value === sp.status
  );
  const { page, pageSize } = parseTablePagination(sp);
  const sortBy = parseSortField(
    sp.sortBy,
    ONLINE_ORDER_SORT_FIELDS,
    "createdAt"
  );
  const sortDirection = parseSortDirection(sp.sortDirection, "desc");

  let parsedDateFrom: Date | undefined = undefined;
  let parsedDateTo: Date | undefined = undefined;
  if (sp.date) {
    const from = new Date(`${sp.date}T00:00:00.000Z`);
    const to = new Date(`${sp.date}T23:59:59.999Z`);
    if (!Number.isNaN(from.getTime())) parsedDateFrom = from;
    if (!Number.isNaN(to.getTime())) parsedDateTo = to;
  } else {
    if (sp.dateFrom) {
      const from = new Date(`${sp.dateFrom}T00:00:00.000Z`);
      if (!Number.isNaN(from.getTime())) parsedDateFrom = from;
    }
    if (sp.dateTo) {
      const to = new Date(`${sp.dateTo}T23:59:59.999Z`);
      if (!Number.isNaN(to.getTime())) parsedDateTo = to;
    }
  }

  const data = await listOnlineOrders({
    status,
    q: sp.q,
    dateFrom: parsedDateFrom,
    dateTo: parsedDateTo,
    page,
    pageSize,
    sortBy,
    sortDirection,
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Online Orders"
        description="Confirm, verify bank transfers, dispatch via FEFO, and track deliveries"
      />
      <OrdersListClient
        items={serializeForClient(
          data.items.map((o) => ({
            ...o,
            total: o.total.toString(),
            createdAt: o.createdAt.toISOString(),
          }))
        )}
        totalCount={data.total}
        page={data.page}
        pageSize={data.pageSize}
        sortBy={sortBy}
        sortDirection={sortDirection}
        initialStatus={status ?? "ALL"}
        initialQ={sp.q}
      />
    </div>
  );
}
