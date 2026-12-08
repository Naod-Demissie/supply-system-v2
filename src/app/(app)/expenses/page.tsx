import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import { getActiveWarehouseId } from "@/features/inventory/warehouse-helper";
import {
  getExpenseManagementData,
  getExpenseTypesForBranch,
  getExpenses,
  getExpensesSummary,
  getExpenseSettingsForPage,
} from "@/features/expenses/queries";
import { ExpenseListView } from "@/components/expenses/ExpenseListView";
import { redirect } from "next/navigation";
import { parseTablePagination } from "@/lib/table-pagination";
import { Role } from "@prisma/client";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Expenses",
};

interface ExpensesPageProps {
  params: Promise<{
    locale: "en" | "am";
  }>;
  searchParams: Promise<{
    search?: string;
    expenseTypeId?: string;
    date?: string;
    dateFrom?: string;
    dateTo?: string;
    page?: string;
    pageSize?: string;
    sortBy?: string;
    sortDirection?: string;
  }>;
}

export default async function ExpensesPage({
  params,
  searchParams,
}: ExpensesPageProps) {
  const user = await requireActiveUser();
  requirePermission(user, "expense:read");

  const { locale } = await params;
  const warehouseId = await getActiveWarehouseId(user);

  if (!warehouseId) {
    redirect(`/${locale}/dashboard`);
  }

  const query = await searchParams;
  const { page, pageSize } = parseTablePagination(query);

  let parsedDateFrom: Date | undefined = undefined;
  let parsedDateTo: Date | undefined = undefined;

  if (query.date) {
    parsedDateFrom = new Date(`${query.date}T00:00:00.000Z`);
    parsedDateTo = new Date(`${query.date}T23:59:59.999Z`);
  } else {
    if (query.dateFrom) {
      parsedDateFrom = new Date(`${query.dateFrom}T00:00:00.000Z`);
    }
    if (query.dateTo) {
      parsedDateTo = new Date(`${query.dateTo}T23:59:59.999Z`);
    }
  }

  const filters = {
    search: query.search,
    expenseTypeId: query.expenseTypeId,
    dateFrom: parsedDateFrom,
    dateTo: parsedDateTo,
  };
  const isFiltered = Boolean(
    query.search ||
      query.expenseTypeId ||
      query.date ||
      query.dateFrom ||
      query.dateTo
  );
  const [
    { expenses, total },
    summary,
    filteredSummary,
    expenseTypes,
    monthSummary,
    managementData,
  ] = await Promise.all([
    getExpenses(warehouseId, {
      ...filters,
      take: pageSize,
      skip: (page - 1) * pageSize,
      sortBy: query.sortBy,
      sortDirection: query.sortDirection,
    }),
    getExpensesSummary(warehouseId),
    isFiltered
      ? getExpensesSummary(warehouseId, filters)
      : Promise.resolve(null),
    getExpenseTypesForBranch(warehouseId),
    getExpenseSettingsForPage(warehouseId),
    user.role === Role.SYSTEM_ADMIN || user.role === Role.ADMIN
      ? getExpenseManagementData()
      : Promise.resolve(null),
  ]);

  return (
    <div className="space-y-6">
      <ExpenseListView
        expenses={expenses.map((e) => ({
          ...e,
          amount: e.amount.toString(),
        }))}
        totalAmount={summary.totalAmount}
        filteredTotalAmount={
          filteredSummary?.totalAmount ?? summary.totalAmount
        }
        totalCount={total}
        page={page}
        pageSize={pageSize}
        warehouseId={warehouseId}
        expenseTypes={expenseTypes}
        monthTotal={monthSummary.totalAmount}
        monthTopType={monthSummary.topType}
        calendar={user.calendarPref}
        canManageTypes={user.role === Role.SYSTEM_ADMIN || user.role === Role.ADMIN}
        managedTypes={managementData?.types ?? []}
        locale={locale}
      />
    </div>
  );
}
