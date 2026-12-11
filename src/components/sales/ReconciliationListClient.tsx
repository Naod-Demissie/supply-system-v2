"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Plus } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { DateFilterDropdown } from "@/components/shared/DateFilterDropdown";
import { TableFilterToolbar } from "@/components/shared/TableFilterToolbar";
import { TableSelectFilter } from "@/components/shared/TableSelectFilter";
import { TableEmptyState } from "@/components/shared/TableEmptyState";
import { TablePagination } from "@/components/shared/TablePagination";
import { TableSortHeader } from "@/components/shared/TableSortHeader";
import { formatETB } from "@/lib/money";

export interface ReconciliationListRow {
  id: string;
  recNumber: string;
  date: string;
  salesRepId: string;
  salesRepName: string;
  salesRepImage: string | null;
  cashCollected: number;
  bankTotal: number;
  creditCollected: number;
  totalSales: number;
  status: "OPEN" | "RECONCILED";
  countedCash: number | null;
  variance: number | null;
}

export interface SalesRepOption {
  id: string;
  name: string;
  image: string | null;
}

interface ReconciliationListClientProps {
  rows: ReconciliationListRow[];
  totalCount: number;
  page: number;
  pageSize: number;
  salesReps: SalesRepOption[];
  canSwitchRep: boolean;
  canCreateReconciliation: boolean;
}

export function ReconciliationListClient({
  rows,
  totalCount,
  page,
  pageSize,
  salesReps,
  canSwitchRep,
  canCreateReconciliation,
}: ReconciliationListClientProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const [searchText, setSearchText] = useState("");
  const filterDate = searchParams.get("date") ?? "";
  const filterDateFrom = searchParams.get("dateFrom") ?? "";
  const filterDateTo = searchParams.get("dateTo") ?? "";
  const filterRep = searchParams.get("soldById") ?? "ALL";
  const sortBy = searchParams.get("sortBy") ?? "date";
  const sortDirection = searchParams.get("sortDirection") ?? "desc";
  const hasActiveFilter = Boolean(
    searchText ||
      filterDate ||
      filterDateFrom ||
      filterDateTo ||
      filterRep !== "ALL"
  );
  const filteredRows = searchText
    ? rows.filter(
        (r) =>
          r.recNumber.toLowerCase().includes(searchText.toLowerCase()) ||
          r.salesRepName.toLowerCase().includes(searchText.toLowerCase()) ||
          r.date.toLowerCase().includes(searchText.toLowerCase())
      )
    : rows;

  const updateFilters = (updates: Record<string, string | null>) => {
    const params = new URLSearchParams(searchParams.toString());
    Object.entries(updates).forEach(([key, value]) => {
      if (value) params.set(key, value);
      else params.delete(key);
    });
    params.set("page", "1");
    startTransition(() => router.replace(`${pathname}?${params.toString()}`));
  };

  const resetFilters = () => {
    setSearchText("");
    const params = new URLSearchParams(searchParams.toString());
    [
      "date",
      "dateFrom",
      "dateTo",
      "soldById",
      "page",
      "sortBy",
      "sortDirection",
    ].forEach((k) => params.delete(k));
    startTransition(() =>
      router.replace(params.size ? `${pathname}?${params.toString()}` : pathname)
    );
  };

  const changeSort = (field: string) => {
    const direction =
      sortBy === field && sortDirection === "asc" ? "desc" : "asc";
    updateFilters({ sortBy: field, sortDirection: direction });
  };

  const changePage = (nextPage: number) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("page", String(nextPage));
    startTransition(() => router.replace(`${pathname}?${params.toString()}`));
  };

  const changePageSize = (nextPageSize: number) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("pageSize", String(nextPageSize));
    params.set("page", "1");
    startTransition(() => router.replace(`${pathname}?${params.toString()}`));
  };

  return (
    <div className="space-y-4">
      <TableFilterToolbar
        search={searchText}
        onSearchChange={setSearchText}
        searchPlaceholder="Search reconciliation # or sales rep..."
        isFiltered={hasActiveFilter}
        onReset={resetFilters}
        isLoading={isPending}
        actionComponent={
          canCreateReconciliation && salesReps.length > 0 ? (
            <Link
              href="/sales/reconciliation/new"
              className={buttonVariants({
                size: "sm",
                className: "w-full gap-1.5 sm:w-auto",
              })}
            >
              <Plus className="size-4" />
              Create Reconciliation
            </Link>
          ) : undefined
        }
      >
        <DateFilterDropdown
          date={filterDate}
          dateFrom={filterDateFrom}
          dateTo={filterDateTo}
          onChange={updateFilters}
        />
        {canSwitchRep && salesReps.length > 0 && (
          <TableSelectFilter
            label="Sales Rep"
            value={filterRep}
            options={[
              { value: "ALL", label: "All Sales Reps" },
              ...salesReps.map((r) => ({
                value: r.id,
                label: r.name,
                icon: (
                  <Avatar className="size-4 shrink-0 rounded-full">
                    <AvatarImage
                      src={r.image ?? undefined}
                      alt={r.name}
                      className="rounded-full object-cover"
                    />
                    <AvatarFallback className="rounded-full text-[9px]">
                      {r.name.trim().charAt(0).toUpperCase() || "S"}
                    </AvatarFallback>
                  </Avatar>
                ),
              })),
            ]}
            onValueChange={(value) =>
              updateFilters({ soldById: value === "ALL" ? null : value })
            }
          />
        )}
      </TableFilterToolbar>

      <section className="bg-card overflow-hidden rounded-xl border">
        {filteredRows.length === 0 ? (
          <div className="p-6">
            <TableEmptyState title="No cash reconciliation records found." />
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[780px] text-sm">
              <thead className="bg-muted/40 text-muted-foreground border-b text-left text-xs font-semibold uppercase">
                <tr>
                  <th className="px-4 py-3">
                    <TableSortHeader
                      field="recNumber"
                      title="Reconciliation #"
                      activeField={sortBy}
                      direction={sortDirection === "asc" ? "asc" : "desc"}
                      onSort={changeSort}
                    />
                  </th>
                  <th className="px-4 py-3">
                    <TableSortHeader
                      field="date"
                      title="Date"
                      activeField={sortBy}
                      direction={sortDirection === "asc" ? "asc" : "desc"}
                      onSort={changeSort}
                    />
                  </th>
                  <th className="px-4 py-3">
                    <TableSortHeader
                      field="salesRepName"
                      title="Sales Rep"
                      activeField={sortBy}
                      direction={sortDirection === "asc" ? "asc" : "desc"}
                      onSort={changeSort}
                    />
                  </th>
                  <th className="px-4 py-3 text-right">
                    <TableSortHeader
                      field="cashCollected"
                      title="Cash"
                      activeField={sortBy}
                      direction={sortDirection === "asc" ? "asc" : "desc"}
                      onSort={changeSort}
                      className="ml-auto"
                    />
                  </th>
                  <th className="px-4 py-3 text-right">
                    <TableSortHeader
                      field="bankTotal"
                      title="Bank Transfer"
                      activeField={sortBy}
                      direction={sortDirection === "asc" ? "asc" : "desc"}
                      onSort={changeSort}
                      className="ml-auto"
                    />
                  </th>
                  <th className="px-4 py-3 text-right">
                    <TableSortHeader
                      field="creditCollected"
                      title="Credit"
                      activeField={sortBy}
                      direction={sortDirection === "asc" ? "asc" : "desc"}
                      onSort={changeSort}
                      className="ml-auto"
                    />
                  </th>
                  <th className="px-4 py-3 text-right">
                    <TableSortHeader
                      field="totalSales"
                      title="Total Sales"
                      activeField={sortBy}
                      direction={sortDirection === "asc" ? "asc" : "desc"}
                      onSort={changeSort}
                      className="ml-auto"
                    />
                  </th>
                  <th className="px-4 py-3 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {filteredRows.map((row) => (
                  <tr
                    key={row.id}
                    onClick={() =>
                      router.push(`/sales/reconciliation/${row.id}`)
                    }
                    className={`cursor-pointer transition-colors hover:bg-muted/30 ${
                      isPending ? "opacity-70" : ""
                    }`}
                  >
                    <td className="px-4 py-3 font-mono font-semibold">
                      <Link
                        href={`/sales/reconciliation/${row.id}`}
                        className="text-primary hover:underline"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {row.recNumber}
                      </Link>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">
                      {row.date}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2 font-medium">
                        <Avatar className="size-7 rounded-full">
                          <AvatarImage
                            src={row.salesRepImage ?? undefined}
                            alt={row.salesRepName}
                            className="rounded-full object-cover"
                          />
                          <AvatarFallback className="rounded-full text-xs">
                            {row.salesRepName.trim().charAt(0).toUpperCase() ||
                              "S"}
                          </AvatarFallback>
                        </Avatar>
                        <span>{row.salesRepName}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-emerald-600 dark:text-emerald-400">
                      {formatETB(row.cashCollected)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-blue-600 dark:text-blue-400">
                      {formatETB(row.bankTotal)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-amber-600 dark:text-amber-400">
                      {formatETB(row.creditCollected)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-bold">
                      {formatETB(row.totalSales)}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <Badge
                        variant={row.status === "RECONCILED" ? "default" : "secondary"}
                      >
                        {row.status === "RECONCILED" ? "Verified" : "Open"}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
            <ul className="divide-y md:hidden">
              {filteredRows.map((row) => (
                <li
                  key={row.id}
                  className="hover:bg-muted/30 p-4 transition-colors"
                >
                  <Link
                    href={`/sales/reconciliation/${row.id}`}
                    className="block space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-primary font-mono text-sm font-bold">
                        {row.recNumber}
                      </span>
                      <div className="flex items-center gap-2">
                        <Badge
                          variant={row.status === "RECONCILED" ? "default" : "secondary"}
                        >
                          {row.status === "RECONCILED" ? "Verified" : "Open"}
                        </Badge>
                        <span className="text-muted-foreground font-mono text-xs">
                          {row.date}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 text-xs font-medium">
                      <Avatar className="size-5 rounded-full">
                        <AvatarImage
                          src={row.salesRepImage ?? undefined}
                          alt={row.salesRepName}
                          className="rounded-full object-cover"
                        />
                        <AvatarFallback className="rounded-full text-[10px]">
                          {row.salesRepName.trim().charAt(0).toUpperCase() || "S"}
                        </AvatarFallback>
                      </Avatar>
                      <span>{row.salesRepName}</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-xs">
                      <div>
                        <span className="text-muted-foreground block">Cash</span>
                        <span className="font-mono text-emerald-600 dark:text-emerald-400">
                          {formatETB(row.cashCollected)}
                        </span>
                      </div>
                      <div>
                        <span className="text-muted-foreground block">Bank</span>
                        <span className="font-mono text-blue-600 dark:text-blue-400">
                          {formatETB(row.bankTotal)}
                        </span>
                      </div>
                      <div>
                        <span className="text-muted-foreground block">Credit</span>
                        <span className="font-mono text-amber-600 dark:text-amber-400">
                          {formatETB(row.creditCollected)}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between border-t pt-2 text-xs">
                      <span className="text-muted-foreground">Total Sales</span>
                      <span className="font-mono text-sm font-bold">
                        {formatETB(row.totalSales)}
                      </span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <TablePagination
        page={page}
        pageSize={pageSize}
        totalCount={totalCount}
        isLoading={isPending}
        onPageChange={changePage}
        onPageSizeChange={changePageSize}
      />
    </div>
  );
}
