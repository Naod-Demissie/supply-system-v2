import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import { can } from "@/lib/rbac/permissions";
import {
  listStockRequests,
  listStockIssues,
  listWorkflowSalesReps,
} from "@/features/field-workflow/queries";
import { getActiveWarehouseId } from "@/features/inventory/warehouse-helper";
import { getWarehouseInventoryOverview } from "@/features/inventory/queries";
import { IssuesReturnsClient } from "@/components/field-workflow/IssuesReturnsClient";
import { Role } from "@prisma/client";

interface StockIssuesPageProps {
  searchParams: Promise<{
    from?: string;
    to?: string;
    tab?: string;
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

export default async function StockIssuesPage({
  searchParams,
}: StockIssuesPageProps) {
  const user = await requireActiveUser();
  requirePermission(user, "issue:read");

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
  const canCreateIssue = can(user.role, "issue:create");
  const canCreateRequest =
    user.role === Role.SALES && can(user.role, "request:create");
  const canManageRequests = can(user.role, "request:manage");
  const canReadStock = can(user.role, "stock:read");
  if (canReadStock) requirePermission(user, "stock:read");
  const warehouseId = canReadStock ? await getActiveWarehouseId(user) : "";

  const [issues, requests, summary, salesReps] = await Promise.all([
    listStockIssues(dateFilter),
    canCreateRequest || canManageRequests
      ? listStockRequests(dateFilter, true)
      : Promise.resolve([]),
    canReadStock
      ? getWarehouseInventoryOverview(warehouseId, user.role === Role.SALES)
      : Promise.resolve(null),
    listWorkflowSalesReps(),
  ]);

  return (
    <IssuesReturnsClient
      issues={issues.map((issue) => ({
        ...issue,
        createdAt: issue.createdAt.toISOString(),
      }))}
      requests={requests.map((request) => ({
        ...request,
        createdAt: request.createdAt.toISOString(),
      }))}
      returns={[]}
      summary={summary}
      isCashier={user.role === Role.SALES}
      canCreateIssue={canCreateIssue}
      canCreateRequest={canCreateRequest}
      canManageRequests={canManageRequests}
      canCreateReturn={false}
      newIssueHref="/inventory/issues/new"
      newRequestHref="/sales/requests/new"
      newReturnHref="/inventory/returns/new"
      canCountReturns={false}
      canAcknowledgeReturns={false}
      initialTab="issues"
      salesReps={salesReps}
      initialSalesRepId={salesUserId ?? ""}
      initialDateRange={{
        from: validRange?.from?.toISOString().slice(0, 10),
        to: validRange?.to?.toISOString().slice(0, 10),
      }}
    />
  );
}
