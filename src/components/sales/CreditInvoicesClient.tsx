"use client";

import { useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { FileText } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { DateFilterDropdown } from "@/components/shared/DateFilterDropdown";
import { TableEmptyState } from "@/components/shared/TableEmptyState";
import { TableFilterToolbar } from "@/components/shared/TableFilterToolbar";
import { TablePagination } from "@/components/shared/TablePagination";
import { TableSelectFilter } from "@/components/shared/TableSelectFilter";
import { TableSortHeader } from "@/components/shared/TableSortHeader";
import { formatETB } from "@/lib/money";

export interface CreditInvoiceRow {
  id: string;
  number: string;
  soldAt: string;
  dueDate: string | null;
  status: string;
  total: number;
  amountPaid: number;
  amountDue: number;
  isOverdue: boolean;
  customer: {
    id: string;
    businessName: string;
    phone: string | null;
  };
  soldBy: {
    id: string;
    name: string;
  };
}

interface CreditInvoicesClientProps {
  invoices: CreditInvoiceRow[];
  totalCount: number;
  page: number;
  pageSize: number;
  accessibleWarehouses: Array<{ id: string; name: string; code: string }>;
  salesReps: Array<{ id: string; name: string }>;
  canFilterSoldBy: boolean;
}

export function CreditInvoicesClient({
  invoices,
  totalCount,
  page,
  pageSize,
  accessibleWarehouses,
  salesReps,
  canFilterSoldBy,
}: CreditInvoicesClientProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const search = searchParams.get("search") ?? "";
  const filterWarehouse = searchParams.get("warehouseId") ?? "ALL";
  const filterSoldBy = searchParams.get("soldById") ?? "ALL";
  const filterStatus = searchParams.get("invoiceStatus") ?? "ALL";
  const filterDate = searchParams.get("date") ?? "";
  const filterDateFrom = searchParams.get("dateFrom") ?? "";
  const filterDateTo = searchParams.get("dateTo") ?? "";
  const sortBy = searchParams.get("sortBy") ?? "soldAt";
  const sortDirection = searchParams.get("sortDirection") ?? "desc";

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
    const params = new URLSearchParams(searchParams.toString());
    [
      "search",
      "warehouseId",
      "soldById",
      "invoiceStatus",
      "date",
      "dateFrom",
      "dateTo",
      "page",
      "sortBy",
      "sortDirection",
    ].forEach((key) => params.delete(key));
    startTransition(() =>
      router.replace(
        params.size ? `${pathname}?${params.toString()}` : pathname
      )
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
        search={search}
        onSearchChange={(value) =>
          updateFilters({ search: value.trim() || null })
        }
        searchPlaceholder="Search invoice # or customer..."
        isFiltered={Boolean(
          search ||
            filterWarehouse !== "ALL" ||
            filterSoldBy !== "ALL" ||
            filterStatus !== "ALL" ||
            filterDate ||
            filterDateFrom ||
            filterDateTo
        )}
        resetLabel="Clear filters"
        onReset={resetFilters}
        isLoading={isPending}
      >
        {accessibleWarehouses.length > 1 && (
          <TableSelectFilter
            label="Warehouse"
            value={filterWarehouse}
            options={[
              { value: "ALL", label: "All Warehouses" },
              ...accessibleWarehouses.map((warehouse) => ({
                value: warehouse.id,
                label: `${warehouse.name} (${warehouse.code})`,
              })),
            ]}
            onValueChange={(value) =>
              updateFilters({ warehouseId: value === "ALL" ? null : value })
            }
          />
        )}
        {canFilterSoldBy && salesReps.length > 0 && (
          <TableSelectFilter
            label="Sold By"
            value={filterSoldBy}
            options={[
              { value: "ALL", label: "All Sales Reps" },
              ...salesReps.map((rep) => ({ value: rep.id, label: rep.name })),
            ]}
            onValueChange={(value) =>
              updateFilters({ soldById: value === "ALL" ? null : value })
            }
          />
        )}
        <TableSelectFilter
          label="Status"
          value={filterStatus}
          options={[
            { value: "ALL", label: "All Statuses" },
            { value: "UNPAID", label: "Unpaid" },
            { value: "PARTIAL", label: "Partial" },
            { value: "OVERDUE", label: "Overdue" },
            { value: "PAID", label: "Paid" },
            { value: "VOIDED", label: "Voided" },
          ]}
          onValueChange={(value) =>
            updateFilters({ invoiceStatus: value === "ALL" ? null : value })
          }
        />
        <DateFilterDropdown
          date={filterDate}
          dateFrom={filterDateFrom}
          dateTo={filterDateTo}
          onChange={updateFilters}
        />
      </TableFilterToolbar>

      <section className="bg-card overflow-hidden rounded-xl border">
        {invoices.length === 0 ? (
          <div className="p-6">
            <TableEmptyState title="No credit invoices found." />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] text-sm">
              <thead className="bg-muted/40 text-muted-foreground border-b text-left text-xs font-semibold uppercase">
                <tr>
                  <th className="px-4 py-3">
                    <TableSortHeader
                      field="number"
                      title="Invoice No."
                      activeField={sortBy}
                      direction={sortDirection === "asc" ? "asc" : "desc"}
                      onSort={changeSort}
                    />
                  </th>
                  <th className="px-4 py-3">
                    <TableSortHeader
                      field="soldAt"
                      title="Date"
                      activeField={sortBy}
                      direction={sortDirection === "asc" ? "asc" : "desc"}
                      onSort={changeSort}
                    />
                  </th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Sales Rep</th>
                  <th className="px-4 py-3">
                    <TableSortHeader
                      field="dueDate"
                      title="Due Date"
                      activeField={sortBy}
                      direction={sortDirection === "asc" ? "asc" : "desc"}
                      onSort={changeSort}
                    />
                  </th>
                  <th className="px-4 py-3 text-right">
                    <TableSortHeader
                      field="total"
                      title="Total"
                      activeField={sortBy}
                      direction={sortDirection === "asc" ? "asc" : "desc"}
                      onSort={changeSort}
                      className="ml-auto"
                    />
                  </th>
                  <th className="px-4 py-3 text-right">
                    <TableSortHeader
                      field="amountPaid"
                      title="Paid"
                      activeField={sortBy}
                      direction={sortDirection === "asc" ? "asc" : "desc"}
                      onSort={changeSort}
                      className="ml-auto"
                    />
                  </th>
                  <th className="px-4 py-3 text-right">
                    <TableSortHeader
                      field="amountDue"
                      title="Balance Due"
                      activeField={sortBy}
                      direction={sortDirection === "asc" ? "asc" : "desc"}
                      onSort={changeSort}
                      className="ml-auto"
                    />
                  </th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {invoices.map((inv) => {
                  const statusLabel =
                    inv.status !== "COMPLETED"
                      ? "Voided"
                      : inv.amountDue <= 0
                        ? "Paid"
                        : inv.isOverdue
                          ? "Overdue"
                          : inv.amountPaid > 0
                            ? "Partial"
                            : "Unpaid";
                  const statusVariant =
                    inv.status !== "COMPLETED" || inv.isOverdue
                      ? "destructive"
                      : inv.amountDue <= 0
                        ? "secondary"
                        : "outline";

                  return (
                    <tr
                      key={inv.id}
                      className={`hover:bg-muted/30 ${isPending ? "opacity-70" : ""}`}
                    >
                      <td className="px-4 py-3 font-mono font-semibold">
                        <Link
                          href={`/sales/${inv.id}`}
                          className="text-primary inline-flex items-center gap-1.5 hover:underline"
                        >
                          <FileText className="h-3.5 w-3.5" />
                          {inv.number}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {inv.soldAt.slice(0, 10)}
                      </td>
                      <td className="px-4 py-3">
                        <Link
                          href={`/customers/${inv.customer.id}`}
                          className="font-medium hover:underline"
                        >
                          {inv.customer.businessName}
                        </Link>
                        {inv.customer.phone && (
                          <div className="text-muted-foreground font-mono text-xs">
                            {inv.customer.phone}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">{inv.soldBy.name}</td>
                      <td className="px-4 py-3 font-mono text-xs">
                        {inv.dueDate ? inv.dueDate.slice(0, 10) : "—"}
                      </td>
                      <td className="px-4 py-3 text-right font-mono">
                        {formatETB(inv.total)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-emerald-600 dark:text-emerald-400">
                        {formatETB(inv.amountPaid)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold">
                        {formatETB(inv.amountDue)}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={statusVariant}>{statusLabel}</Badge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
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
