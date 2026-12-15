import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import { getActiveWarehouseId } from "@/features/inventory/warehouse-helper";
import { getCreditAccountsPage } from "@/features/customers/queries";
import { CreditAccountListView } from "@/components/customers/CreditAccountListView";
import { parseTablePagination } from "@/lib/table-pagination";
import { TableEmptyState } from "@/components/shared/TableEmptyState";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Credit Accounts",
};

interface CreditAccountsPageProps {
  searchParams: Promise<{
    search?: string;
    balanceStatus?: string;
    page?: string;
    pageSize?: string;
    sortBy?: string;
    sortDirection?: string;
  }>;
}

export default async function CreditAccountsPage({ searchParams,
}: CreditAccountsPageProps) {
  const user = await requireActiveUser();
  requirePermission(user, "customer:read");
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
  const [{ accounts, total, totalBalance, owingCount }, bankAccounts] =
    await Promise.all([
      getCreditAccountsPage(warehouseId, {
        search: query.search,
        balanceStatus,
        take: pageSize,
        skip: (page - 1) * pageSize,
        sortBy: query.sortBy,
        sortDirection: query.sortDirection,
      }),
      db.bankAccount.findMany({
        where: { isActive: true, type: "BANK" },
        orderBy: [{ bankName: "asc" }, { name: "asc" }],
        select: { id: true, name: true, bankName: true, accountNumber: true },
      }),
    ]);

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
      locale="en"
      totalCount={total}
      page={page}
      pageSize={pageSize}
      totalOutstanding={totalBalance}
      accountCount={total}
      accountsWithDebt={owingCount}
      bankAccounts={bankAccounts}
    />
  );
}
