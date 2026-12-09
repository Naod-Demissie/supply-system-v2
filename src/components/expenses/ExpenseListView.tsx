"use client";

import React, { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus, Trash2, User, Pencil, Receipt, Tags } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatDateOnly } from "@/lib/calendar/date-utils";
import { useCalendarPreference } from "@/components/shared/useCalendarPreference";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { CreateExpenseForm } from "./CreateExpenseForm";
import { deleteExpenseAction } from "@/features/expenses/actions";
import { TableFilterToolbar } from "@/components/shared/TableFilterToolbar";
import { TableSelectFilter } from "@/components/shared/TableSelectFilter";
import { DateFilterDropdown } from "@/components/shared/DateFilterDropdown";
import { TablePagination } from "@/components/shared/TablePagination";
import { useUrlTableControls } from "@/components/shared/useUrlTableControls";
import { TableRowActions } from "@/components/shared/TableRowActions";
import { TableEmptyState } from "@/components/shared/TableEmptyState";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ExpenseTypeManager } from "./ExpenseTypeManager";
import { TableSortHeader } from "@/components/shared/TableSortHeader";
import { useUrlTableSort } from "@/components/shared/useUrlTableSort";
import { formatETB } from "@/lib/money";

export interface ExpenseRow {
  id: string;
  expenseType: { id: string; name: string };
  amount: string | number;
  expenseDate: Date | string;
  reference?: string | null;
  note?: string | null;
  description?: string | null;
  createdBy: {
    id: string;
    name: string;
  };
  warehouse: {
    id: string;
    name: string;
    code: string;
  };
}

export interface ExpenseListViewProps {
  expenses: ExpenseRow[];
  totalAmount: string;
  filteredTotalAmount: string;
  totalCount: number;
  page: number;
  pageSize: number;
  warehouseId: string;
  expenseTypes: { id: string; name: string }[];
  monthTotal: string;
  monthTopType: { id: string; name: string; amount: string } | null;
  calendar: "ETHIOPIAN" | "GREGORIAN";
  canManageTypes: boolean;
  managedTypes: {
    id: string;
    name: string;
    _count: { expenses: number };
  }[];
  locale?: "en" | "am";
}

export function ExpenseListView({
  expenses,
  totalAmount,
  filteredTotalAmount,
  totalCount,
  page,
  pageSize,
  warehouseId,
  expenseTypes,
  monthTotal,
  monthTopType,
  calendar: calendarPreferenceInput,
  canManageTypes,
  managedTypes,
  locale = "en",
}: ExpenseListViewProps) {
  const router = useRouter();
  const calendarPreference = useCalendarPreference(calendarPreferenceInput);
  const { sortBy, sortDirection, changeSort } = useUrlTableSort();
  const [createFormOpen, setCreateFormOpen] = useState(false);
  const [expenseToEdit, setExpenseToEdit] = useState<ExpenseRow | null>(null);
  const [expenseToDelete, setExpenseToDelete] = useState<ExpenseRow | null>(
    null
  );
  const [isDeleting, startDeleteTransition] = useTransition();
  const {
    search,
    getFilterValue,
    searchParams,
    isPending,
    updateFilters,
    resetFilters,
    changePage,
    changePageSize,
  } = useUrlTableControls([
    "search",
    "expenseTypeId",
    "date",
    "dateFrom",
    "dateTo",
  ]);
  const selectedType = getFilterValue("expenseTypeId");
  const filterDate = searchParams.get("date") ?? "";
  const filterDateFrom = searchParams.get("dateFrom") ?? "";
  const filterDateTo = searchParams.get("dateTo") ?? "";
  const isDateFiltered = Boolean(filterDate || filterDateFrom || filterDateTo);
  const isFiltered = Boolean(
    search ||
      (selectedType && selectedType !== "ALL") ||
      isDateFiltered
  );

  const confirmDeleteExpense = (id: string) => {
    startDeleteTransition(async () => {
      const res = await deleteExpenseAction({ id });
      if (res?.data?.success) {
        toast.success("Expense deleted successfully");
        setExpenseToDelete(null);
        router.refresh();
      } else {
        toast.error(res?.serverError || "Could not delete the expense.");
      }
    });
  };

  return (
    <div className="w-full space-y-6">
      <PageHeader title={"Operating Expenses"} description={"Track operating costs, overhead, utilities, and logistics expenses"} />
      <Tabs defaultValue="expenses" className="w-full space-y-6">
        {canManageTypes && (
          <div className="max-w-full overflow-x-auto overflow-y-hidden">
            <TabsList className="!h-10 w-max bg-stone-100/90 p-1 rounded-xl border-0 dark:border-0 dark:bg-zinc-800/80">
              <TabsTrigger
                value="expenses"
                className="flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-2 text-xs sm:text-sm font-semibold transition-all text-muted-foreground hover:text-foreground data-active:bg-white dark:data-active:bg-zinc-700/90 data-active:text-stone-900 dark:data-active:text-zinc-100 data-active:shadow-xs dark:data-active:shadow-none"
              >
                <Receipt className="size-4" />
                <span>{"Expenses"}</span>
                <span className="rounded-full bg-stone-200/70 dark:bg-zinc-800 px-2 py-0.5 text-xs font-semibold text-stone-700 dark:text-zinc-300">
                  {totalCount}
                </span>
              </TabsTrigger>
              <TabsTrigger
                value="types"
                className="flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-2 text-xs sm:text-sm font-semibold transition-all text-muted-foreground hover:text-foreground data-active:bg-white dark:data-active:bg-zinc-700/90 data-active:text-stone-900 dark:data-active:text-zinc-100 data-active:shadow-xs dark:data-active:shadow-none"
              >
                <Tags className="size-4" />
                <span>{"Expense Types"}</span>
                <span className="rounded-full bg-stone-200/70 dark:bg-zinc-800 px-2 py-0.5 text-xs font-semibold text-stone-700 dark:text-zinc-300">
                  {managedTypes.length}
                </span>
              </TabsTrigger>
            </TabsList>
          </div>
        )}
        <TabsContent value="expenses" className="mt-0">
          <div className="w-full space-y-6">
            {/* KPI Cards */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">
                    {!isFiltered ? "Total Expenses" : "Filtered Expenses"}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="font-mono text-2xl font-bold">
                    {formatETB(isFiltered ? filteredTotalAmount : totalAmount)}
                  </div>
                  <p className="text-muted-foreground mt-1 text-xs">
                    {totalCount}{" "}
                    {isFiltered ? "filtered records" : "Total Records"}
                    {isFiltered && (
                      <span className="text-muted-foreground/80 ml-1 font-normal">
                        ({"Total all"}: {formatETB(totalAmount)})
                      </span>
                    )}
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">
                    {"This month"}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="font-mono text-2xl font-bold">
                    {formatETB(monthTotal)}
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">
                    {"Top type"}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="font-semibold">
                    {monthTopType?.name ?? "No expense records found"}
                  </div>
                  {monthTopType && (
                    <p className="text-muted-foreground mt-1 text-xs">
                      {formatETB(monthTopType.amount)}
                    </p>
                  )}
                </CardContent>
              </Card>
            </div>

            <TableFilterToolbar
              search={search}
              onSearchChange={(value) =>
                updateFilters({ search: value.trim() ? value : null })
              }
              searchPlaceholder={"Search descriptions, staff, or dates..."}
              isFiltered={isFiltered}
              resetLabel={"Clear filters"}
              onReset={resetFilters}
              isLoading={isPending}
              actionComponent={
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setCreateFormOpen(true)}
                  className="w-full font-medium sm:w-auto"
                >
                  <Plus className="mr-1.5 h-4 w-4" />
                  {"Record Expense"}
                </Button>
              }
            >
              <TableSelectFilter
                label={"Expense type"}
                value={selectedType}
                options={[
                  { value: "ALL", label: "All expense types" },
                  ...expenseTypes.map((expenseType) => ({
                    value: expenseType.id,
                    label: expenseType.name,
                  })),
                ]}
                onValueChange={(value) =>
                  updateFilters({
                    expenseTypeId: value === "ALL" ? null : value,
                  })
                }
              />

              <DateFilterDropdown
                date={filterDate}
                dateFrom={filterDateFrom}
                dateTo={filterDateTo}
                onChange={updateFilters}
              />
            </TableFilterToolbar>

            <Dialog open={createFormOpen} onOpenChange={setCreateFormOpen}>
              <DialogContent className="sm:max-w-md">
                <DialogHeader>
                  <DialogTitle>{"Record New Operating Expense"}</DialogTitle>
                </DialogHeader>
                <CreateExpenseForm
                  warehouseId={warehouseId}
                  expenseTypes={expenseTypes}
                  onCancel={() => setCreateFormOpen(false)}
                  onSuccess={() => {
                    setCreateFormOpen(false);
                    router.refresh();
                  }}
                />
              </DialogContent>
            </Dialog>

            <Dialog
              open={Boolean(expenseToEdit)}
              onOpenChange={(open) => !open && setExpenseToEdit(null)}
            >
              <DialogContent className="sm:max-w-md">
                <DialogHeader>
                  <DialogTitle>{"Edit Operating Expense"}</DialogTitle>
                </DialogHeader>
                {expenseToEdit && (
                  <CreateExpenseForm
                    warehouseId={warehouseId}
                    expenseTypes={expenseTypes}
                    isEdit
                    initialData={{
                      id: expenseToEdit.id,
                      expenseTypeId: expenseToEdit.expenseType.id,
                      amount:
                        typeof expenseToEdit.amount === "number"
                          ? expenseToEdit.amount.toFixed(2)
                          : String(expenseToEdit.amount),
                      expenseDate:
                        typeof expenseToEdit.expenseDate === "string"
                          ? expenseToEdit.expenseDate.slice(0, 10)
                          : expenseToEdit.expenseDate.toISOString().slice(0, 10),
                      reference: expenseToEdit.reference || "",
                      note:
                        expenseToEdit.note ||
                        expenseToEdit.description ||
                        "",
                    }}
                    onCancel={() => setExpenseToEdit(null)}
                    onSuccess={() => {
                      setExpenseToEdit(null);
                      router.refresh();
                    }}
                  />
                )}
              </DialogContent>
            </Dialog>

            {/* Desktop Expenses Table */}
            <div className="hidden md:block bg-card overflow-x-auto rounded-lg border shadow-xs">
              <Table className="min-w-[700px]">
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-xs font-semibold whitespace-nowrap">
                      <TableSortHeader
                        field="date"
                        title={"Expense Date"}
                        activeField={sortBy}
                        direction={sortDirection}
                        onSort={changeSort}
                      />
                    </TableHead>
                    <TableHead className="text-xs font-semibold whitespace-nowrap">
                      <TableSortHeader
                        field="expenseType"
                        title={"Expense type"}
                        activeField={sortBy}
                        direction={sortDirection}
                        onSort={changeSort}
                      />
                    </TableHead>
                    <TableHead className="text-xs font-semibold">
                      <TableSortHeader
                        field="description"
                        title={"Description"}
                        activeField={sortBy}
                        direction={sortDirection}
                        onSort={changeSort}
                      />
                    </TableHead>
                    <TableHead className="text-xs font-semibold whitespace-nowrap">
                      <TableSortHeader
                        field="recordedBy"
                        title={"Recorded By"}
                        activeField={sortBy}
                        direction={sortDirection}
                        onSort={changeSort}
                      />
                    </TableHead>
                    <TableHead className="text-right text-xs font-semibold whitespace-nowrap">
                      <TableSortHeader
                        field="amount"
                        title={"Amount"}
                        activeField={sortBy}
                        direction={sortDirection}
                        onSort={changeSort}
                      />
                    </TableHead>
                    <TableHead className="text-right text-xs font-semibold whitespace-nowrap">
                      {"Actions"}
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {expenses.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="p-0">
                        <TableEmptyState
                          description={
                            isFiltered ? "No expenses match your search or filter." : "No expense records found"
                          }
                          action={
                            isFiltered ? (
                              <Button
                                variant="link"
                                size="xs"
                                onClick={resetFilters}
                              >
                                {"Clear filters"}
                              </Button>
                            ) : undefined
                          }
                        />
                      </TableCell>
                    </TableRow>
                  ) : (
                    expenses.map((item) => {
                      const amt =
                        typeof item.amount === "number"
                          ? item.amount.toFixed(2)
                          : item.amount;

                      return (
                        <TableRow
                          key={item.id}
                          className="hover:bg-muted/40 transition-colors"
                        >
                          <TableCell className="text-xs whitespace-nowrap">
                            <div className="text-foreground font-medium">
                              {formatDateOnly(item.expenseDate, {
                                calendar: calendarPreference,
                                locale,
                                style: "short",
                              })}
                            </div>
                          </TableCell>

                          <TableCell className="text-xs whitespace-nowrap">
                            <Badge
                              variant="outline"
                              className="text-[10px] font-medium"
                            >
                              {item.expenseType.name}
                            </Badge>
                          </TableCell>

                          <TableCell className="text-foreground max-w-xs text-xs">
                            <div className="truncate font-medium">
                              {item.note || item.description || "—"}
                            </div>
                            {item.reference && (
                              <div className="text-muted-foreground mt-0.5 flex items-center gap-1 font-mono text-[10px]">
                                <Receipt className="size-2.5 text-muted-foreground/80" />
                                <span>Ref: {item.reference}</span>
                              </div>
                            )}
                          </TableCell>

                          <TableCell className="text-muted-foreground text-xs whitespace-nowrap">
                            <span className="flex items-center gap-1">
                              <User className="h-3 w-3" />
                              {item.createdBy.name}
                            </span>
                          </TableCell>

                          <TableCell className="text-right font-mono text-xs font-bold text-rose-600 whitespace-nowrap">
                            {formatETB(item.amount)}
                          </TableCell>

                          <TableCell className="text-right whitespace-nowrap">
                            <TableRowActions>
                              <DropdownMenuItem
                                onClick={() => setExpenseToEdit(item)}
                              >
                                <Pencil />
                                {"Edit"}
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                variant="destructive"
                                onClick={() => setExpenseToDelete(item)}
                                disabled={isDeleting}
                              >
                                <Trash2 />
                                {"Delete"}
                              </DropdownMenuItem>
                            </TableRowActions>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </div>

            {/* Mobile Card View (down to 360px) */}
            <div className="md:hidden space-y-3">
              {expenses.length === 0 ? (
                <TableEmptyState
                  description={
                    isFiltered ? "No expenses match your search or filter." : "No expense records found"
                  }
                  action={
                    isFiltered ? (
                      <Button
                        variant="link"
                        size="xs"
                        onClick={resetFilters}
                      >
                        {"Clear filters"}
                      </Button>
                    ) : undefined
                  }
                />
              ) : (
                expenses.map((item) => {
                  const amt =
                    typeof item.amount === "number"
                      ? item.amount.toFixed(2)
                      : item.amount;
                  return (
                    <div
                      key={item.id}
                      className="relative bg-card space-y-3 rounded-lg border p-4 shadow-xs"
                    >
                      <div className="flex items-start justify-between gap-2 pr-9">
                        <div className="min-w-0 flex-1">
                          <div className="font-semibold text-sm text-foreground line-clamp-2">
                            {item.note || item.description || item.expenseType.name}
                          </div>
                          {item.reference && (
                            <div className="text-muted-foreground mt-0.5 flex items-center gap-1 font-mono text-[11px]">
                              <Receipt className="size-3 text-muted-foreground/70" />
                              <span>Ref: {item.reference}</span>
                            </div>
                          )}
                          <div className="flex items-center gap-2 mt-1 text-xs text-muted-foreground flex-wrap">
                            <span>
                              {formatDateOnly(item.expenseDate, {
                                calendar: calendarPreference,
                                locale,
                                style: "short",
                              })}
                            </span>
                            <span>•</span>
                            <span className="flex items-center gap-1">
                              <User className="h-3 w-3" />
                              {item.createdBy.name}
                            </span>
                          </div>
                        </div>
                        <Badge variant="outline" className="text-[10px] font-medium shrink-0">
                          {item.expenseType.name}
                        </Badge>
                      </div>

                      <div className="absolute top-3.5 right-3">
                        <TableRowActions>
                          <DropdownMenuItem onClick={() => setExpenseToEdit(item)}>
                            <Pencil />
                            {"Edit"}
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            variant="destructive"
                            onClick={() => setExpenseToDelete(item)}
                            disabled={isDeleting}
                          >
                            <Trash2 />
                            {"Delete"}
                          </DropdownMenuItem>
                        </TableRowActions>
                      </div>

                      <div className="bg-muted/30 flex items-center justify-between rounded p-2.5 text-xs">
                        <div className="text-muted-foreground text-[10px] uppercase font-semibold">
                          {"Amount"}
                        </div>
                        <div className="font-mono text-sm font-bold text-rose-600">
                          {formatETB(item.amount)}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
            <TablePagination
              page={page}
              pageSize={pageSize}
              totalCount={totalCount}
              isLoading={isPending}
              onPageChange={changePage}
              onPageSizeChange={changePageSize}
            />

            {/* Delete Confirmation Modal */}
            <ConfirmDialog
              open={Boolean(expenseToDelete)}
              onOpenChange={(open) => !open && setExpenseToDelete(null)}
              title={"Confirm expense deletion"}
              description={"Are you sure you want to delete this recorded warehouse expense?"}
              confirmText={isDeleting ? "Deleting..." : "Delete expense"}
              cancelText={"Cancel"}
              variant="destructive"
              isLoading={isDeleting}
              onConfirm={() => {
                if (expenseToDelete) confirmDeleteExpense(expenseToDelete.id);
              }}
            >
              {expenseToDelete && (
                <div className="bg-muted/30 space-y-1.5 rounded-lg border p-3 text-xs">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">
                      {"Expense type"}:
                    </span>
                    <span className="font-semibold">
                      {expenseToDelete.expenseType.name}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">
                      {"Amount"}:
                    </span>
                    <span className="font-mono font-bold text-rose-600">
                      {formatETB(expenseToDelete.amount)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">
                      {"Expense Date"}:
                    </span>
                    <span>
                      {formatDateOnly(expenseToDelete.expenseDate, {
                        calendar: calendarPreference,
                        locale,
                      })}
                    </span>
                  </div>
                  {expenseToDelete.description && (
                    <div className="flex flex-col gap-0.5 sm:flex-row sm:justify-between sm:gap-2">
                      <span className="text-muted-foreground shrink-0">
                        {"Description"}:
                      </span>
                      <span className="text-foreground break-words">
                        {expenseToDelete.description}
                      </span>
                    </div>
                  )}
                  {expenseToDelete.reference && (
                    <div className="flex flex-col gap-0.5 sm:flex-row sm:justify-between sm:gap-2">
                      <span className="text-muted-foreground shrink-0">
                        {"Reference"}:
                      </span>
                      <span className="text-foreground font-mono break-words">
                        {expenseToDelete.reference}
                      </span>
                    </div>
                  )}
                  <div className="text-destructive border-t pt-2 text-[11px]">
                    {"This removes the expense from operating costs and profit reports."}
                  </div>
                </div>
              )}
            </ConfirmDialog>
          </div>
        </TabsContent>
        {canManageTypes && (
          <TabsContent value="types" className="mt-0 space-y-6">
            <div className="space-y-1">
              <h2 className="text-xl font-semibold">
                {"Expense Types"}
              </h2>
              <p className="text-muted-foreground text-sm">
                {"Manage names used to categorize expenses."}
              </p>
            </div>
            <ExpenseTypeManager types={managedTypes} />
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}
