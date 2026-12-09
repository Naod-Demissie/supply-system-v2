"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Can } from "@/components/shared/Can";
import { Plus, PackageCheck, Eye, FileText, Building2 } from "lucide-react";
import { TableFilterToolbar } from "@/components/shared/TableFilterToolbar";
import { TableSelectFilter } from "@/components/shared/TableSelectFilter";
import { TablePagination } from "@/components/shared/TablePagination";
import { useUrlTableControls } from "@/components/shared/useUrlTableControls";
import { TableRowActions } from "@/components/shared/TableRowActions";
import { TableEmptyState } from "@/components/shared/TableEmptyState";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { formatDateOnly } from "@/lib/calendar/date-utils";
import { useCalendarPreference } from "@/components/shared/useCalendarPreference";
import { TableSortHeader } from "@/components/shared/TableSortHeader";
import { useUrlTableSort } from "@/components/shared/useUrlTableSort";

export interface GoodsReceiptSummary {
  id: string;
  number: string;
  receivedDate: Date;
  supplierInvoiceNo: string | null;
  supplier: {
    id: string;
    name: string;
  };
  purchaseOrder: {
    id: string;
    number: string;
  } | null;
  receivedBy: {
    id: string;
    name: string;
  };
  _count: {
    items: number;
    invoices: number;
  };
}

export function GoodsReceiptListView({
  receipts,
  suppliers,
  totalCount,
  page,
  pageSize,
}: {
  receipts: GoodsReceiptSummary[];
  suppliers: { id: string; name: string }[];
  totalCount: number;
  page: number;
  pageSize: number;
}) {
  const router = useRouter();
  const { sortBy, sortDirection, changeSort } = useUrlTableSort();
  const calendarPreference = useCalendarPreference();

  const {
    search,
    getFilterValue,
    isPending,
    updateFilters,
    resetFilters,
    changePage,
    changePageSize,
  } = useUrlTableControls(["search", "supplierId"]);
  const supplierFilter = getFilterValue("supplierId");

  return (
    <div className="space-y-4">
      <TableFilterToolbar
        search={search}
        onSearchChange={(value) =>
          updateFilters({ search: value.trim() ? value : null })
        }
        searchPlaceholder={"Search purchasing records..."}
        isFiltered={Boolean(search || supplierFilter !== "ALL")}
        resetLabel={"Clear filters"}
        onReset={resetFilters}
        isLoading={isPending}
        actionComponent={
          <Can permission="purchase:receive">
            <Link href="/purchasing/receipts/new" className="w-full sm:w-auto">
              <Button className="w-full shrink-0 gap-2 sm:w-auto">
                <Plus className="h-4 w-4" />
                <span>{"New Goods Receipt"}</span>
              </Button>
            </Link>
          </Can>
        }
      >
        <TableSelectFilter
          label={"Supplier"}
          value={supplierFilter}
          options={[
            { value: "ALL", label: "All suppliers" },
            ...suppliers.map((supplier) => ({
              value: supplier.id,
              label: supplier.name,
            })),
          ]}
          onValueChange={(value) =>
            updateFilters({ supplierId: value === "ALL" ? null : value })
          }
        />
      </TableFilterToolbar>

      {/* Desktop Table View */}
      <div className="border-border bg-card hidden overflow-hidden rounded-md border md:block">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 border-border text-muted-foreground border-b text-left font-medium">
            <tr>
              <th className="p-3 pl-4"><TableSortHeader field="number" title={"GRN Number"} activeField={sortBy} direction={sortDirection} onSort={changeSort} /></th>
              <th className="p-3"><TableSortHeader field="supplier" title={"Supplier"} activeField={sortBy} direction={sortDirection} onSort={changeSort} /></th>
              <th className="p-3">{"Linked Purchase Order"}</th>
              <th className="p-3"><TableSortHeader field="receivedDate" title={"Received Date"} activeField={sortBy} direction={sortDirection} onSort={changeSort} /></th>
              <th className="p-3"><TableSortHeader field="supplierInvoiceNo" title={"Supplier Invoice #"} activeField={sortBy} direction={sortDirection} onSort={changeSort} /></th>
              <th className="p-3 pr-4 text-right">{"Actions"}</th>
            </tr>
          </thead>
          <tbody className="divide-border divide-y">
            {receipts.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="p-0"
                >
                  <TableEmptyState />
                </td>
              </tr>
            ) : (
              receipts.map((r) => (
                <tr key={r.id} className="hover:bg-muted/30 transition-colors">
                  <td className="p-3 pl-4">
                    <Link
                      href={`/purchasing/receipts/${r.id}`}
                      className="text-primary flex items-center gap-1.5 font-medium hover:underline"
                    >
                      <PackageCheck className="h-4 w-4 shrink-0 text-emerald-600" />
                      <span>{r.number}</span>
                    </Link>
                    <div className="text-muted-foreground mt-0.5 text-xs">
                      By {r.receivedBy.name}
                    </div>
                  </td>
                  <td className="text-foreground p-3 font-medium">
                    {r.supplier.name}
                    <div className="text-muted-foreground text-xs">
                      {r._count.items} batches received
                    </div>
                  </td>
                  <td className="p-3">
                    {r.purchaseOrder ? (
                      <Link
                        href={`/purchasing/orders/${r.purchaseOrder.id}`}
                        className="text-primary flex items-center gap-1 text-xs hover:underline"
                      >
                        <FileText className="h-3 w-3" />
                        <span>{r.purchaseOrder.number}</span>
                      </Link>
                    ) : (
                      <span className="text-muted-foreground text-xs">
                        Direct Receipt
                      </span>
                    )}
                  </td>
                  <td className="text-muted-foreground p-3">
                    {formatDateOnly(r.receivedDate, {
                      calendar: calendarPreference,
                    })}
                  </td>
                  <td className="text-muted-foreground p-3">
                    {r.supplierInvoiceNo || "—"}
                  </td>
                  <td className="p-3 pr-4 text-right">
                    <TableRowActions>
                      <DropdownMenuItem
                        onClick={() => router.push(`/purchasing/receipts/${r.id}`)}
                      >
                        <Eye className="h-4 w-4" />
                        {"View"}
                      </DropdownMenuItem>

                      {r.purchaseOrder && (
                        <DropdownMenuItem
                          onClick={() =>
                            router.push(`/purchasing/orders/${r.purchaseOrder!.id}`)
                          }
                        >
                          <FileText className="h-4 w-4" />
                          <span>{"Linked Purchase Order"}</span>
                        </DropdownMenuItem>
                      )}

                      <DropdownMenuItem
                        onClick={() =>
                          router.push(`/purchasing/suppliers/${r.supplier.id}`)
                        }
                      >
                        <Building2 className="h-4 w-4" />
                        <span>{"Supplier"}</span>
                      </DropdownMenuItem>
                    </TableRowActions>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Mobile Card List (360px responsive) */}
      <div className="grid grid-cols-1 gap-3 md:hidden">
        {receipts.length === 0 ? (
          <TableEmptyState />
        ) : (
          receipts.map((r) => (
            <Link
              key={r.id}
              href={`/purchasing/receipts/${r.id}`}
              className="border-border bg-card hover:border-primary/50 block space-y-2.5 rounded-lg border p-4 transition-colors"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-foreground flex items-center gap-1.5 font-semibold">
                    <PackageCheck className="h-4 w-4 shrink-0 text-emerald-600" />
                    <span>{r.number}</span>
                  </div>
                  <div className="text-muted-foreground text-xs">
                    {r.supplier.name}
                  </div>
                </div>
                <div className="text-muted-foreground text-xs">
                  {formatDateOnly(r.receivedDate, {
                    calendar: calendarPreference,
                  })}
                </div>
              </div>

              <div className="text-muted-foreground border-border flex items-center justify-between border-t pt-1.5 text-xs">
                <div>
                  {r.purchaseOrder
                    ? `PO: ${r.purchaseOrder.number}`
                    : "Direct Receipt"}
                </div>
                <div>{r._count.items} batches</div>
              </div>
            </Link>
          ))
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
    </div>
  );
}
