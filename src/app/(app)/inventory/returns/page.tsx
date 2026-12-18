import { requireActiveUser } from "@/lib/auth/session";
import { ForbiddenError, requirePermission } from "@/lib/rbac/guards";
import { can, canAny } from "@/lib/rbac/permissions";
import {
  listStockReturns,
  listWorkflowSalesReps,
} from "@/features/field-workflow/queries";
import { getActiveWarehouseId } from "@/features/inventory/warehouse-helper";
import { getWarehouseInventoryOverview } from "@/features/inventory/queries";
import { IssuesReturnsClient } from "@/components/field-workflow/IssuesReturnsClient";
import { Role } from "@prisma/client";

interface StockReturnsPageProps {
  searchParams: Promise<{
    from?: string;
    to?: string;
    salesRep?: string;
    q?: string;
    status?: string;
  }>;
}

function parseDate(value?: string) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
    ? undefined
    : date;
}

export default async function StockReturnsPage({
  searchParams,
}: StockReturnsPageProps) {
  const user = await requireActiveUser();
  if (
    !canAny(user.role, [
      "issue:read",
      "return:create",
      "return:count",
      "return:acknowledge",
    ])
  ) {
    throw new ForbiddenError("Missing permission to view stock returns");
  }

  const params = await searchParams;
  const from = parseDate(params.from);
  const to = parseDate(params.to);
  const validRange = from && to && from > to ? undefined : { from, to };
  const toExclusive = validRange?.to
    ? new Date(validRange.to.getTime() + 24 * 60 * 60 * 1000)
    : undefined;
  const salesUserId =
    user.role !== Role.SALES ? params.salesRep?.trim() || undefined : undefined;
  const dateFilter = {
    from: validRange?.from,
    toExclusive,
    salesUserId,
    q: params.q?.trim() || undefined,
    status: params.status?.trim() || undefined,
  };

  const canReadStock = can(user.role, "stock:read");
  if (canReadStock) requirePermission(user, "stock:read");
  const warehouseId = canReadStock ? await getActiveWarehouseId(user) : "";

  const [returns, summary, salesReps] = await Promise.all([
    listStockReturns(dateFilter),
    canReadStock
      ? getWarehouseInventoryOverview(warehouseId, user.role === Role.SALES)
      : Promise.resolve(null),
    listWorkflowSalesReps(),
  ]);

  return (
    <IssuesReturnsClient
      issues={[]}
      requests={[]}
      returns={returns.map((stockReturn) => ({
        ...stockReturn,
        submittedAt: stockReturn.submittedAt.toISOString(),
      }))}
      summary={summary}
      isCashier={user.role === Role.SALES}
      canCreateIssue={false}
      canCreateRequest={false}
      canManageRequests={false}
      canCreateReturn={can(user.role, "return:create")}
      newIssueHref="/inventory/issues/new"
      newRequestHref="/sales/requests/new"
      newReturnHref={
        user.role === Role.SALES ? "/sales/returns/new" : "/inventory/returns/new"
      }
      canCountReturns={can(user.role, "return:count")}
      canAcknowledgeReturns={can(user.role, "return:acknowledge")}
      initialTab="returns"
      salesReps={salesReps}
      initialSalesRepId={salesUserId ?? ""}
      initialDateRange={{
        from: validRange?.from?.toISOString().slice(0, 10),
        to: validRange?.to?.toISOString().slice(0, 10),
      }}
    />
  );
}
