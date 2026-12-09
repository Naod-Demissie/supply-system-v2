"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Can } from "@/components/shared/Can";
import { PurchaseOrderStatus } from "@prisma/client";
import { Plus, FileText, Eye, PackageCheck, Edit2, Building2, Download } from "lucide-react";
import { formatETB } from "@/lib/money";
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

export interface PurchaseOrderItemSummary {
  id: string;
  number: string;
  status: PurchaseOrderStatus;
  orderDate: Date;
  expectedDate: Date | null;
  totalAmount: string | number;
  supplier: {
    id: string;
    name: string;
    phone: string | null;
    contactPerson: string | null;
  };
  createdBy: {
    id: string;
    name: string;
  };
  _count: {
    items: number;
    goodsReceipts: number;
  };
}

export function PurchaseOrderListView({
  orders,
  suppliers,
  totalCount,
  page,
  pageSize,
}: {
  orders: PurchaseOrderItemSummary[];
  suppliers: { id: string; name: string }[];
  totalCount: number;
  page: number;
  pageSize: number;
}) {
  const router = useRouter();
const tMessages: Record<string, string> = {"warehouse":"Destination Warehouse","title":"Purchase Orders","supplier":"Supplier","newOrder":"New Purchase Order","editOrder":"Edit Purchase Order","orderNumber":"PO Number","orderDate":"Order Date","expectedDate":"Expected Delivery","notes":"Notes & Terms","items":"Ordered Items","addItem":"Add Item","product":"Product","unit":"Purchase Unit","quantity":"Quantity","received":"Received","unitCost":"Unit Cost (ETB)","lineTotal":"Line Total","totalAmount":"Total Amount","send":"Send Order","cancel":"Cancel Order","downloadPdf":"Download PDF","print":"Print PO","receiveGoods":"Receive Goods","supplierInfo":"Supplier Information","datesAndTerms":"Dates & Terms","notesAndDelivery":"Notes & Delivery Instructions","status.DRAFT":"Draft","status.SENT":"Sent","status.PARTIALLY_RECEIVED":"Partially Received","status.RECEIVED":"Received","status.CANCELLED":"Cancelled","statusHeader":"Status","statusLabel":"Status"};
const t = (key: string) => tMessages[key] ?? key;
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
  } = useUrlTableControls(["search", "status", "supplierId"]);
  const statusFilter = getFilterValue("status");
  const supplierFilter = getFilterValue("supplierId");

  const getStatusBadge = (status: PurchaseOrderStatus) => {
    switch (status) {
      case PurchaseOrderStatus.DRAFT:
        return <Badge variant="secondary">{t(`status.${status}`)}</Badge>;
      case PurchaseOrderStatus.SENT:
        return (
          <Badge
            variant="outline"
            className="border-transparent bg-blue-500/15 text-blue-800 dark:bg-blue-500/25 dark:text-blue-300"
          >
            {t(`status.${status}`)}
          </Badge>
        );
      case PurchaseOrderStatus.PARTIALLY_RECEIVED:
        return (
          <Badge
            variant="outline"
            className="border-transparent bg-amber-500/15 text-amber-800 dark:bg-amber-500/25 dark:text-amber-300"
          >
            {t(`status.${status}`)}
          </Badge>
        );
      case PurchaseOrderStatus.RECEIVED:
        return (
          <Badge
            variant="outline"
            className="border-transparent bg-emerald-500/15 text-emerald-800 dark:bg-emerald-500/25 dark:text-emerald-300"
          >
            {t(`status.${status}`)}
          </Badge>
        );
      case PurchaseOrderStatus.CANCELLED:
        return <Badge variant="destructive">{t(`status.${status}`)}</Badge>;
    }
  };

  return (
    <div className="space-y-4">
      <TableFilterToolbar
        search={search}
        onSearchChange={(value) =>
          updateFilters({ search: value.trim() ? value : null })
        }
        searchPlaceholder={"Search purchasing records..."}
        isFiltered={Boolean(
          search || statusFilter !== "ALL" || supplierFilter !== "ALL"
        )}
        resetLabel={"Clear filters"}
        onReset={resetFilters}
        isLoading={isPending}
        actionComponent={
          <Can permission="purchase:create">
            <Link href="/purchasing/orders/new" className="w-full sm:w-auto">
              <Button className="w-full shrink-0 gap-2 sm:w-auto">
                <Plus className="h-4 w-4" />
                <span>{"New Purchase Order"}</span>
              </Button>
            </Link>
          </Can>
        }
      >
        <TableSelectFilter
          label={"Status"}
          value={statusFilter}
          options={[
            { value: "ALL", label: "All statuses" },
            ...Object.values(PurchaseOrderStatus).map((status) => ({
              value: status,
              label: t(`status.${status}`),
            })),
          ]}
          onValueChange={(value) =>
            updateFilters({ status: value === "ALL" ? null : value })
          }
        />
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
              <th className="p-3 pl-4"><TableSortHeader field="number" title={"PO Number"} activeField={sortBy} direction={sortDirection} onSort={changeSort} /></th>
              <th className="p-3">
                {"Supplier"}
              </th>
              <th className="p-3"><TableSortHeader field="orderDate" title={"Order Date"} activeField={sortBy} direction={sortDirection} onSort={changeSort} /></th>
              <th className="p-3"><TableSortHeader field="status" title={"Status"} activeField={sortBy} direction={sortDirection} onSort={changeSort} /></th>
              <th className="p-3 text-right"><TableSortHeader field="totalAmount" title={"Total Amount"} activeField={sortBy} direction={sortDirection} onSort={changeSort} /></th>
              <th className="p-3 pr-4 text-right">{"Actions"}</th>
            </tr>
          </thead>
          <tbody className="divide-border divide-y">
            {orders.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="p-0"
                >
                  <TableEmptyState />
                </td>
              </tr>
            ) : (
              orders.map((o) => (
                <tr key={o.id} className="hover:bg-muted/30 transition-colors">
                  <td className="p-3 pl-4">
                    <Link
                      href={`/purchasing/orders/${o.id}`}
                      className="text-primary flex items-center gap-1.5 font-medium hover:underline"
                    >
                      <FileText className="text-muted-foreground h-4 w-4 shrink-0" />
                      <span>{o.number}</span>
                    </Link>
                    <div className="text-muted-foreground mt-0.5 text-xs">
                      By {o.createdBy.name}
                    </div>
                  </td>
                  <td className="p-3">
                    <div className="text-foreground font-medium">
                      {o.supplier.name}
                    </div>
                    <div className="text-muted-foreground text-xs">
                      {o._count.items} line items • {o._count.goodsReceipts}{" "}
                      receipts
                    </div>
                  </td>
                  <td className="text-muted-foreground p-3">
                    {formatDateOnly(o.orderDate, {
                      calendar: calendarPreference,
                    })}
                    {o.expectedDate && (
                      <div className="text-muted-foreground text-xs">
                        Exp:{" "}
                        {formatDateOnly(o.expectedDate, {
                          calendar: calendarPreference,
                        })}
                      </div>
                    )}
                  </td>
                  <td className="p-3">{getStatusBadge(o.status)}</td>
                  <td className="text-foreground p-3 text-right font-semibold">
                    {formatETB(o.totalAmount)}
                  </td>
                  <td className="p-3 pr-4 text-right">
                    <TableRowActions>
                      <DropdownMenuItem
                        onClick={() => router.push(`/purchasing/orders/${o.id}`)}
                      >
                        <Eye className="h-4 w-4" />
                        {"View"}
                      </DropdownMenuItem>

                      {(o.status === PurchaseOrderStatus.SENT ||
                        o.status === PurchaseOrderStatus.PARTIALLY_RECEIVED) && (
                        <DropdownMenuItem
                          onClick={() =>
                            router.push(`/purchasing/receipts/new?poId=${o.id}`)
                          }
                        >
                          <PackageCheck className="h-4 w-4 text-emerald-600" />
                          <span>{"Receive Goods"}</span>
                        </DropdownMenuItem>
                      )}

                      {o.status === PurchaseOrderStatus.DRAFT && (
                        <DropdownMenuItem
                          onClick={() =>
                            router.push(`/purchasing/orders/${o.id}/edit`)
                          }
                        >
                          <Edit2 className="h-4 w-4" />
                          <span>{"Edit"}</span>
                        </DropdownMenuItem>
                      )}

                      <DropdownMenuItem
                        onClick={() =>
                          router.push(`/purchasing/suppliers/${o.supplier.id}`)
                        }
                      >
                        <Building2 className="h-4 w-4" />
                        <span>{"Supplier"}</span>
                      </DropdownMenuItem>

                      <DropdownMenuItem
                        onClick={() =>
                          window.open(
                            `/api/purchasing/orders/${o.id}/pdf`,
                            "_blank"
                          )
                        }
                      >
                        <Download className="h-4 w-4" />
                        <span>{"Download PDF"}</span>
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
        {orders.length === 0 ? (
          <TableEmptyState />
        ) : (
          orders.map((o) => (
            <Link
              key={o.id}
              href={`/purchasing/orders/${o.id}`}
              className="border-border bg-card hover:border-primary/50 block space-y-3 rounded-lg border p-4 transition-colors"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-0.5">
                  <div className="text-foreground flex items-center gap-1.5 font-semibold">
                    <FileText className="text-primary h-4 w-4 shrink-0" />
                    <span>{o.number}</span>
                  </div>
                  <div className="text-muted-foreground text-xs font-medium">
                    {o.supplier.name}
                  </div>
                </div>
                {getStatusBadge(o.status)}
              </div>

              <div className="text-muted-foreground border-border flex items-center justify-between border-t pt-1 text-xs">
                <div>
                  {formatDateOnly(o.orderDate, {
                    calendar: calendarPreference,
                  })}{" "}
                  •{" "}
                  {o._count.items} items
                </div>
                <div className="text-foreground text-sm font-semibold">
                  {formatETB(o.totalAmount)}
                </div>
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
