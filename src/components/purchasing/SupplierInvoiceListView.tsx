"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Can } from "@/components/shared/Can";
import { RecordPaymentDialog } from "./RecordPaymentDialog";
import { CreateInvoiceDialog } from "./CreateInvoiceDialog";
import { SupplierInvoiceStatus } from "@prisma/client";
import {
  Plus,
  Receipt,
  CreditCard,
  Eye,
  AlertCircle,
  Building2,
  PackageCheck,
} from "lucide-react";
import { FormSupplier } from "./PurchaseOrderForm";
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
import { formatETB } from "@/lib/money";

export interface SupplierInvoiceItem {
  id: string;
  invoiceNo: string;
  invoiceDate: Date;
  dueDate: Date | null;
  amount: string | number;
  paidAmount: string | number;
  status: SupplierInvoiceStatus;
  supplier: {
    id: string;
    name: string;
    phone: string | null;
  };
  goodsReceipt: {
    id: string;
    number: string;
  } | null;
  _count: {
    payments: number;
  };
}

export function SupplierInvoiceListView({
  invoices,
  suppliers,
  suppliersForFilter,
  warehouseId,
  totalCount,
  page,
  pageSize,
}: {
  invoices: SupplierInvoiceItem[];
  suppliers: FormSupplier[];
  suppliersForFilter: { id: string; name: string }[];
  warehouseId: string;
  totalCount: number;
  page: number;
  pageSize: number;
}) {
const tMessages: Record<string, string> = {"title":"Supplier Invoices","newInvoice":"New Invoice","invoiceNo":"Invoice Number","invoiceDate":"Invoice Date","dueDate":"Due Date","amount":"Invoice Amount","paidAmount":"Paid Amount","balanceDue":"Balance Due","recordPayment":"Record Payment","pay":"Record Payment","overdue":"Overdue","supplierAccounts":"Supplier Payment Accounts","noAccountsListed":"No bank or digital wallet accounts registered for this supplier.","bank":"Bank / Wallet","accountNumber":"Account / Phone #","accountHolder":"Account Holder","status.UNPAID":"Unpaid","status.PARTIALLY_PAID":"Partially Paid","status.PAID":"Paid","methods.BANK_TRANSFER":"Bank Transfer","methods.TELEBIRR":"Telebirr","methods.CASH":"Cash"};
const t = (key: string) => tMessages[key] ?? key;
  const { sortBy, sortDirection, changeSort } = useUrlTableSort();
  const router = useRouter();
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
  const [selectedInvoice, setSelectedInvoice] = useState<{
    id: string;
    invoiceNo: string;
    supplierName: string;
    amount: string | number;
    paidAmount: string | number;
    balanceDue: string | number;
  } | null>(null);
  const [paymentDialogOpen, setPaymentDialogOpen] = useState(false);
  const [createDialogOpen, setCreateDialogOpen] = useState(false);

  const today = new Date();

  const getStatusBadge = (
    status: SupplierInvoiceStatus,
    isOverdue: boolean
  ) => {
    if (status === SupplierInvoiceStatus.PAID) {
      return (
        <Badge
          variant="outline"
          className="border-transparent bg-emerald-500/15 text-emerald-800 dark:bg-emerald-500/25 dark:text-emerald-300"
        >
          {t(`status.${status}`)}
        </Badge>
      );
    }
    if (isOverdue) {
      return (
        <Badge variant="destructive" className="gap-1 border-transparent">
          <AlertCircle className="h-3 w-3" />
          <span>{"Overdue"}</span>
        </Badge>
      );
    }
    if (status === SupplierInvoiceStatus.PARTIALLY_PAID) {
      return (
        <Badge
          variant="outline"
          className="border-transparent bg-amber-500/15 text-amber-800 dark:bg-amber-500/25 dark:text-amber-300"
        >
          {t(`status.${status}`)}
        </Badge>
      );
    }
    return <Badge variant="secondary">{t(`status.${status}`)}</Badge>;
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
          <Can permission="supplierInvoice:manage">
            <Button
              onClick={() => setCreateDialogOpen(true)}
              className="w-full shrink-0 gap-2 sm:w-auto"
            >
              <Plus className="h-4 w-4" />
              <span>{"New Invoice"}</span>
            </Button>
          </Can>
        }
      >
        <TableSelectFilter
          label={"Status"}
          value={statusFilter}
          options={[
            { value: "ALL", label: "All statuses" },
            ...Object.values(SupplierInvoiceStatus).map((status) => ({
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
            ...suppliersForFilter.map((supplier) => ({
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
              <th className="p-3 pl-4"><TableSortHeader field="invoiceNo" title={"Invoice Number"} activeField={sortBy} direction={sortDirection} onSort={changeSort} /></th>
              <th className="p-3"><TableSortHeader field="supplier" title={"Supplier"} activeField={sortBy} direction={sortDirection} onSort={changeSort} /></th>
              <th className="p-3"><TableSortHeader field="invoiceDate" title={`${"Invoice Date"} / ${"Due Date"}`} activeField={sortBy} direction={sortDirection} onSort={changeSort} /></th>
              <th className="p-3"><TableSortHeader field="status" title={"Status"} activeField={sortBy} direction={sortDirection} onSort={changeSort} /></th>
              <th className="p-3 text-right"><TableSortHeader field="amount" title={"Invoice Amount"} activeField={sortBy} direction={sortDirection} onSort={changeSort} /></th>
              <th className="p-3 text-right">{"Balance Due"}</th>
              <th className="p-3 pr-4 text-right">{"Actions"}</th>
            </tr>
          </thead>
          <tbody className="divide-border divide-y">
            {invoices.length === 0 ? (
              <tr>
                <td
                  colSpan={7}
                  className="p-0"
                >
                  <TableEmptyState />
                </td>
              </tr>
            ) : (
              invoices.map((inv) => {
                const balanceDue = (
                  Number(inv.amount) - Number(inv.paidAmount)
                ).toFixed(2);
                const isOverdue =
                  inv.status !== SupplierInvoiceStatus.PAID &&
                  Boolean(inv.dueDate && new Date(inv.dueDate) < today);

                return (
                  <tr
                    key={inv.id}
                    className="hover:bg-muted/30 transition-colors"
                  >
                    <td className="p-3 pl-4">
                      <Link
                        href={`/purchasing/invoices/${inv.id}`}
                        className="text-primary flex items-center gap-1.5 font-medium hover:underline"
                      >
                        <Receipt className="text-muted-foreground h-4 w-4 shrink-0" />
                        <span>{inv.invoiceNo}</span>
                      </Link>
                      {inv.goodsReceipt && (
                        <div className="text-muted-foreground mt-0.5 text-xs">
                          GRN: {inv.goodsReceipt.number}
                        </div>
                      )}
                    </td>
                    <td className="text-foreground p-3 font-medium">
                      {inv.supplier.name}
                    </td>
                    <td className="text-muted-foreground p-3">
                      <div>
                        {formatDateOnly(inv.invoiceDate, {
                          calendar: calendarPreference,
                        })}
                      </div>
                      {inv.dueDate && (
                        <div
                          className={`text-xs ${
                            isOverdue
                              ? "text-destructive font-semibold"
                              : "text-muted-foreground"
                          }`}
                        >
                          Due:{" "}
                          {formatDateOnly(inv.dueDate, {
                            calendar: calendarPreference,
                          })}
                        </div>
                      )}
                    </td>
                    <td className="p-3">
                      {getStatusBadge(inv.status, isOverdue)}
                    </td>
                    <td className="text-foreground p-3 text-right font-medium">
                      {formatETB(inv.amount)}
                    </td>
                    <td className="text-foreground p-3 text-right font-bold">
                      {formatETB(balanceDue)}
                    </td>
                    <td className="p-3 pr-4 text-right">
                      <TableRowActions>
                        <DropdownMenuItem
                          onClick={() => router.push(`/purchasing/invoices/${inv.id}`)}
                        >
                          <Eye className="h-4 w-4" />
                          {"View"}
                        </DropdownMenuItem>

                        {inv.status !== SupplierInvoiceStatus.PAID && (
                          <Can permission="supplierInvoice:manage">
                            <DropdownMenuItem
                              onClick={() => {
                                setSelectedInvoice({
                                  id: inv.id,
                                  invoiceNo: inv.invoiceNo,
                                  supplierName: inv.supplier.name,
                                  amount: inv.amount,
                                  paidAmount: inv.paidAmount,
                                  balanceDue,
                                });
                                setPaymentDialogOpen(true);
                              }}
                            >
                              <CreditCard className="h-4 w-4" />
                              {"Record Payment"}
                            </DropdownMenuItem>
                          </Can>
                        )}

                        <DropdownMenuItem
                          onClick={() =>
                            router.push(`/purchasing/suppliers/${inv.supplier.id}`)
                          }
                        >
                          <Building2 className="h-4 w-4" />
                          <span>{"Supplier"}</span>
                        </DropdownMenuItem>

                        {inv.goodsReceipt && (
                          <DropdownMenuItem
                            onClick={() =>
                              router.push(
                                `/purchasing/receipts/${inv.goodsReceipt!.id}`
                              )
                            }
                          >
                            <PackageCheck className="h-4 w-4" />
                            <span>GRN: {inv.goodsReceipt.number}</span>
                          </DropdownMenuItem>
                        )}
                      </TableRowActions>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Mobile Card List (360px) */}
      <div className="grid grid-cols-1 gap-3 md:hidden">
        {invoices.length === 0 ? (
          <TableEmptyState />
        ) : (
          invoices.map((inv) => {
            const balanceDue = (
              Number(inv.amount) - Number(inv.paidAmount)
            ).toFixed(2);
            const isOverdue =
              inv.status !== SupplierInvoiceStatus.PAID &&
              Boolean(inv.dueDate && new Date(inv.dueDate) < today);

            return (
              <div
                key={inv.id}
                className="border-border bg-card space-y-3 rounded-lg border p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <Link
                      href={`/purchasing/invoices/${inv.id}`}
                      className="text-primary flex items-center gap-1.5 font-semibold"
                    >
                      <Receipt className="h-4 w-4 shrink-0" />
                      <span>{inv.invoiceNo}</span>
                    </Link>
                    <div className="text-muted-foreground text-xs">
                      {inv.supplier.name}
                    </div>
                  </div>
                  {getStatusBadge(inv.status, isOverdue)}
                </div>

                <div className="text-muted-foreground border-border flex items-center justify-between border-t pt-1 text-xs">
                  <div>
                    Date:{" "}
                    {formatDateOnly(inv.invoiceDate, {
                      calendar: calendarPreference,
                    })}
                    {inv.dueDate && (
                      <span
                        className={
                          isOverdue
                            ? "text-destructive ml-1.5 font-semibold"
                            : "ml-1.5"
                        }
                      >
                        (Due:{" "}
                        {formatDateOnly(inv.dueDate, {
                          calendar: calendarPreference,
                        })})
                      </span>
                    )}
                  </div>
                  <div className="text-right">
                    <div className="text-foreground font-semibold">
                      Due: {formatETB(balanceDue)}
                    </div>
                    <div className="text-[10px]">
                      Total: {formatETB(inv.amount)}
                    </div>
                  </div>
                </div>

                <div className="border-border flex flex-col gap-2 border-t pt-2 sm:flex-row sm:justify-end">
                  <Link href={`/purchasing/invoices/${inv.id}`} className="w-full sm:w-auto">
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-8 w-full gap-1.5 text-xs sm:w-auto"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>{"View"}</span>
                    </Button>
                  </Link>
                  {inv.status !== SupplierInvoiceStatus.PAID && (
                    <Can permission="supplierInvoice:manage">
                      <Button
                        size="sm"
                        onClick={() => {
                          setSelectedInvoice({
                            id: inv.id,
                            invoiceNo: inv.invoiceNo,
                            supplierName: inv.supplier.name,
                            amount: inv.amount,
                            paidAmount: inv.paidAmount,
                            balanceDue,
                          });
                          setPaymentDialogOpen(true);
                        }}
                        className="h-8 w-full gap-1.5 text-xs sm:w-auto"
                      >
                        <CreditCard className="h-3.5 w-3.5" />
                        <span>{"Record Payment"}</span>
                      </Button>
                    </Can>
                  )}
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

      <RecordPaymentDialog
        open={paymentDialogOpen}
        onOpenChange={setPaymentDialogOpen}
        invoice={selectedInvoice}
        onSuccess={() => router.refresh()}
      />

      <CreateInvoiceDialog
        open={createDialogOpen}
        onOpenChange={setCreateDialogOpen}
        warehouseId={warehouseId}
        suppliers={suppliers}
        supplierId=""
        onSuccess={() => router.refresh()}
      />
    </div>
  );
}
