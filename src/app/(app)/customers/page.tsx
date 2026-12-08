import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import { getActiveWarehouseId } from "@/features/inventory/warehouse-helper";
import { getCreditAccountsPage } from "@/features/customers/queries";
import { CreditAccountListView } from "@/components/customers/CreditAccountListView";
import { parseTablePagination } from "@/lib/table-pagination";
import { TableEmptyState } from "@/components/shared/TableEmptyState";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Credit Accounts",
};

interface CreditAccountsPageProps {
  params: Promise<{
    locale: "en" | "am";
  }>;
  searchParams: Promise<{
    search?: string;
    balanceStatus?: string;
    page?: string;
    pageSize?: string;
    sortBy?: string;
    sortDirection?: string;
  }>;
}

export default async function CreditAccountsPage({
  params,
  searchParams,
}: CreditAccountsPageProps) {
  const user = await requireActiveUser();
  requirePermission(user, "customer:read");

  const { locale } = await params;
  const warehouseId = await getActiveWarehouseId(user);

  if (!warehouseId) {
    return <TableEmptyState description={"No active warehouse is assigned to your account. Ask an administrator to assign you to a warehouse."} />;
  }

  const query = await searchParams;
  const { page, pageSize } = parseTablePagination(query);
  const balanceStatus =
    query.balanceStatus === "OWING" || query.balanceStatus === "SETTLED"
      ? query.balanceStatus
      : undefined;
  const { accounts, total, totalBalance, owingCount } =
    await getCreditAccountsPage(warehouseId, {
      search: query.search,
      balanceStatus,
      take: pageSize,
      skip: (page - 1) * pageSize,
      sortBy: query.sortBy,
      sortDirection: query.sortDirection,
    });

  return (
    <CreditAccountListView
      accounts={accounts.map((a) => ({
        id: a.id,
        name: a.name,
        phone: a.phone,
        balance: a.balance.toString(),
        createdAt: a.createdAt,
      }))}
      warehouseId={warehouseId}
      locale={locale}
      totalCount={total}
      page={page}
      pageSize={pageSize}
      totalOutstanding={totalBalance}
      accountCount={total}
      accountsWithDebt={owingCount}
    />
  );
}
