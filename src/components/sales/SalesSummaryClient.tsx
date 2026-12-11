"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { DateFilterDropdown } from "@/components/shared/DateFilterDropdown";
import { TableEmptyState } from "@/components/shared/TableEmptyState";
import { TableFilterToolbar } from "@/components/shared/TableFilterToolbar";
import { TablePagination } from "@/components/shared/TablePagination";
import { TableSortHeader } from "@/components/shared/TableSortHeader";
import { formatETB } from "@/lib/money";

export interface DailySummaryRow {
  summaryNumber: string;
  date: string;
  invoiceCount: number;
  cash: number;
  bank: number;
  credit: number;
  total: number;
  status: "OPEN" | "CLOSED";
}

interface SalesSummaryClientProps {
  dailyRows: DailySummaryRow[];
  totalCount: number;
  page: number;
  pageSize: number;
}

export function SalesSummaryClient({
  dailyRows,
  totalCount,
  page,
  pageSize,
}: SalesSummaryClientProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const [searchText, setSearchText] = useState("");
  const filterDate = searchParams.get("date") ?? "";
  const filterDateFrom = searchParams.get("dateFrom") ?? "";
  const filterDateTo = searchParams.get("dateTo") ?? "";
  const sortBy = searchParams.get("sortBy") ?? "date";
  const sortDirection = searchParams.get("sortDirection") ?? "desc";
  const hasActiveFilter = Boolean(
    searchText || filterDate || filterDateFrom || filterDateTo
  );
  const filteredRows = searchText
    ? dailyRows.filter(
        (r) =>
          r.summaryNumber.toLowerCase().includes(searchText.toLowerCase()) ||
          r.date.toLowerCase().includes(searchText.toLowerCase())
      )
    : dailyRows;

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
    ["date", "dateFrom", "dateTo", "page", "sortBy", "sortDirection"].forEach(
      (k) => params.delete(k)
    );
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
        searchPlaceholder="Search summary # or date..."
        isFiltered={hasActiveFilter}
        onReset={resetFilters}
        isLoading={isPending}
      >
        <DateFilterDropdown
          date={filterDate}
          dateFrom={filterDateFrom}
          dateTo={filterDateTo}
          onChange={updateFilters}
        />
      </TableFilterToolbar>

      {filteredRows.length === 0 ? (
        <section className="bg-card overflow-hidden rounded-xl border">
          <div className="p-6">
            <TableEmptyState title="No sales found for the selected date range." />
          </div>
        </section>
      ) : (
        <>
          <section className="bg-card hidden overflow-hidden rounded-xl border md:block">
            <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-sm">
              <thead className="bg-muted/40 text-muted-foreground border-b text-left text-xs font-semibold uppercase">
                <tr>
                  <th className="px-4 py-3">
                    <TableSortHeader
                      field="summaryNumber"
                      title="Summary #"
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
                  <th className="px-4 py-3 text-center">
                    <TableSortHeader
                      field="invoiceCount"
                      title="Invoices"
                      activeField={sortBy}
                      direction={sortDirection === "asc" ? "asc" : "desc"}
                      onSort={changeSort}
                      className="mx-auto"
                    />
                  </th>
                  <th className="px-4 py-3 text-right">
                    <TableSortHeader
                      field="cash"
                      title="Cash"
                      activeField={sortBy}
                      direction={sortDirection === "asc" ? "asc" : "desc"}
                      onSort={changeSort}
                      className="ml-auto"
                    />
                  </th>
                  <th className="px-4 py-3 text-right">
                    <TableSortHeader
                      field="bank"
                      title="Bank Transfer"
                      activeField={sortBy}
                      direction={sortDirection === "asc" ? "asc" : "desc"}
                      onSort={changeSort}
                      className="ml-auto"
                    />
                  </th>
                  <th className="px-4 py-3 text-right">
                    <TableSortHeader
                      field="credit"
                      title="Credit"
                      activeField={sortBy}
                      direction={sortDirection === "asc" ? "asc" : "desc"}
                      onSort={changeSort}
                      className="ml-auto"
                    />
                  </th>
                  <th className="px-4 py-3 text-right">
                    <TableSortHeader
                      field="total"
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
                    key={row.date}
                    onClick={() => router.push(`/sales/summary/${row.date}`)}
                    className={`cursor-pointer transition-colors hover:bg-muted/30 ${
                      isPending ? "opacity-70" : ""
                    }`}
                  >
                    <td className="px-4 py-3 font-mono font-semibold">
                      <Link
                        href={`/sales/summary/${row.date}`}
                        className="text-primary hover:underline"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {row.summaryNumber}
                      </Link>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">{row.date}</td>
                    <td className="px-4 py-3 text-center font-mono">
                      {row.invoiceCount}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-emerald-600 dark:text-emerald-400">
                      {formatETB(row.cash)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-blue-600 dark:text-blue-400">
                      {formatETB(row.bank)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-amber-600 dark:text-amber-400">
                      {formatETB(row.credit)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-bold">
                      {formatETB(row.total)}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <Badge
                        variant={row.status === "CLOSED" ? "default" : "secondary"}
                      >
                        {row.status === "CLOSED" ? "Closed" : "Open"}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </section>
          <div className="space-y-3 md:hidden">
            {filteredRows.map((row) => (
              <Link
                key={row.date}
                href={`/sales/summary/${row.date}`}
                className="bg-card hover:bg-muted/30 block space-y-2.5 rounded-lg border p-4 shadow-xs transition-colors"
              >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-primary font-mono text-sm font-bold">
                        {row.summaryNumber}
                      </span>
                      <div className="flex items-center gap-2">
                        <Badge
                          variant={row.status === "CLOSED" ? "default" : "secondary"}
                        >
                          {row.status === "CLOSED" ? "Closed" : "Open"}
                        </Badge>
                        <span className="text-muted-foreground font-mono text-xs">
                          {row.date} · {row.invoiceCount} inv
                        </span>
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-xs">
                      <div>
                        <span className="text-muted-foreground block">Cash</span>
                        <span className="font-mono text-emerald-600 dark:text-emerald-400">
                          {formatETB(row.cash)}
                        </span>
                      </div>
                      <div>
                        <span className="text-muted-foreground block">Bank</span>
                        <span className="font-mono text-blue-600 dark:text-blue-400">
                          {formatETB(row.bank)}
                        </span>
                      </div>
                      <div>
                        <span className="text-muted-foreground block">Credit</span>
                        <span className="font-mono text-amber-600 dark:text-amber-400">
                          {formatETB(row.credit)}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between border-t pt-2 text-xs">
                      <span className="text-muted-foreground">Total Sales</span>
                      <span className="font-mono text-sm font-bold">
                        {formatETB(row.total)}
                      </span>
                    </div>
                  </Link>
              ))}
          </div>
        </>
      )}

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
