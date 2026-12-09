"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Can } from "@/components/shared/Can";
import { RecordPaymentDialog } from "./RecordPaymentDialog";
import {
  CreditCard,
  AlertCircle,
  Building2,
  Calendar,
  Receipt,
  Eye,
} from "lucide-react";
import { TableFilterToolbar } from "@/components/shared/TableFilterToolbar";
import { TableSelectFilter } from "@/components/shared/TableSelectFilter";
import { TablePagination } from "@/components/shared/TablePagination";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TableRowActions } from "@/components/shared/TableRowActions";
import { TableEmptyState } from "@/components/shared/TableEmptyState";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { formatDateOnly } from "@/lib/calendar/date-utils";
import { useCalendarPreference } from "@/components/shared/useCalendarPreference";
import { formatETB } from "@/lib/money";

export interface PayablesData {
  totalOutstanding: string;
  totalOverdue: string;
  unpaidCount: number;
  supplierBalances: Array<{
    supplierId: string;
    supplierName: string;
    supplierPhone: string | null;
    unpaidInvoicesCount: number;
    totalOutstanding: string;
    totalOverdue: string;
    earliestDueDate: Date | null;
  }>;
  unpaidInvoices: Array<{
    id: string;
    invoiceNo: string;
    supplierName: string;
    supplierId: string;
    invoiceDate: Date;
    dueDate: Date | null;
    amount: string;
    paidAmount: string;
    balanceDue: string;
    status: string;
    isOverdue: boolean;
  }>;
}

export function PayablesSummaryView({ payables }: { payables: PayablesData }) {
const tInvoicesMessages: Record<string, string> = {"title":"Supplier Invoices","newInvoice":"New Invoice","invoiceNo":"Invoice Number","invoiceDate":"Invoice Date","dueDate":"Due Date","amount":"Invoice Amount","paidAmount":"Paid Amount","balanceDue":"Balance Due","recordPayment":"Record Payment","pay":"Record Payment","overdue":"Overdue","supplierAccounts":"Supplier Payment Accounts","noAccountsListed":"No bank or digital wallet accounts registered for this supplier.","bank":"Bank / Wallet","accountNumber":"Account / Phone #","accountHolder":"Account Holder","status.UNPAID":"Unpaid","status.PARTIALLY_PAID":"Partially Paid","status.PAID":"Paid","methods.BANK_TRANSFER":"Bank Transfer","methods.TELEBIRR":"Telebirr","methods.CASH":"Cash"};
const tInvoices = (key: string) => tInvoicesMessages[key] ?? key;
  const router = useRouter();
  const calendarPreference = useCalendarPreference();

  const [selectedInvoice, setSelectedInvoice] = useState<{
    id: string;
    invoiceNo: string;
    supplierName: string;
    amount: string | number;
    paidAmount: string | number;
    balanceDue: string | number;
  } | null>(null);
  const [paymentDialogOpen, setPaymentDialogOpen] = useState(false);
  const [balancesSearch, setBalancesSearch] = useState("");
  const [balancesFilter, setBalancesFilter] = useState("ALL");
  const [balancesPage, setBalancesPage] = useState(1);
  const [balancesPageSize, setBalancesPageSize] = useState(10);
  const [invoicesSearch, setInvoicesSearch] = useState("");
  const [invoicesFilter, setInvoicesFilter] = useState("ALL");
  const [invoicesPage, setInvoicesPage] = useState(1);
  const [invoicesPageSize, setInvoicesPageSize] = useState(10);

  const filteredBalances = payables.supplierBalances.filter((supplier) => {
    if (balancesFilter === "OVERDUE" && Number(supplier.totalOverdue) <= 0) {
      return false;
    }
    const term = balancesSearch.trim().toLowerCase();
    return (
      !term ||
      supplier.supplierName.toLowerCase().includes(term) ||
      (supplier.supplierPhone?.toLowerCase().includes(term) ?? false)
    );
  });
  const visibleBalances = filteredBalances.slice(
    (balancesPage - 1) * balancesPageSize,
    balancesPage * balancesPageSize
  );

  const filteredInvoices = payables.unpaidInvoices.filter((invoice) => {
    if (invoicesFilter === "OVERDUE" && !invoice.isOverdue) return false;
    if (
      invoicesFilter !== "ALL" &&
      invoicesFilter !== "OVERDUE" &&
      invoice.status !== invoicesFilter
    ) {
      return false;
    }
    const term = invoicesSearch.trim().toLowerCase();
    return (
      !term ||
      invoice.invoiceNo.toLowerCase().includes(term) ||
      invoice.supplierName.toLowerCase().includes(term)
    );
  });
  const visibleInvoices = filteredInvoices.slice(
    (invoicesPage - 1) * invoicesPageSize,
    invoicesPage * invoicesPageSize
  );

  const resetBalancesFilters = () => {
    setBalancesSearch("");
    setBalancesFilter("ALL");
    setBalancesPage(1);
  };
  const resetInvoicesFilters = () => {
    setInvoicesSearch("");
    setInvoicesFilter("ALL");
    setInvoicesPage(1);
  };

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {/* Total Outstanding */}
        <div className="border-border bg-card space-y-1 rounded-lg border p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground text-xs font-medium">
              {"Total Outstanding"}
            </span>
            <CreditCard className="text-muted-foreground h-4 w-4" />
          </div>
          <div className="text-foreground text-2xl font-bold">
            {formatETB(payables.totalOutstanding)}
          </div>
          <div className="text-muted-foreground text-xs">
            Across all active suppliers
          </div>
        </div>

        {/* Overdue */}
        <div className="border-border bg-card space-y-1 rounded-lg border p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground text-xs font-medium">
              {"Overdue Payables"}
            </span>
            <AlertCircle className="text-muted-foreground h-4 w-4" />
          </div>
          <div className="text-foreground text-2xl font-bold">
            {formatETB(payables.totalOverdue)}
          </div>
          <div className="text-muted-foreground text-xs">
            Past payment terms/due date
          </div>
        </div>

        {/* Unpaid Count */}
        <div className="border-border bg-card space-y-1 rounded-lg border p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground text-xs font-medium">
              {"Unpaid Invoices"}
            </span>
            <Receipt className="text-muted-foreground h-4 w-4" />
          </div>
          <div className="text-foreground text-2xl font-bold">
            {payables.unpaidCount}
          </div>
          <div className="text-muted-foreground text-xs">
            Invoices pending settlement
          </div>
        </div>
      </div>

      <Tabs defaultValue="balances" className="w-full space-y-4">
        <div className="max-w-full overflow-x-auto overflow-y-hidden">
          <TabsList className="!h-10 w-max bg-stone-100/90 p-1 rounded-xl border-0 dark:border-0 dark:bg-zinc-800/80">
            <TabsTrigger
              value="balances"
              className="flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-2 text-xs sm:text-sm font-semibold transition-all text-muted-foreground hover:text-foreground data-active:bg-white dark:data-active:bg-zinc-700/90 data-active:text-stone-900 dark:data-active:text-zinc-100 data-active:shadow-xs dark:data-active:shadow-none"
            >
              <Building2 className="size-4" />
              {`Supplier Balances (${filteredBalances.length})`}
            </TabsTrigger>
            <TabsTrigger
              value="invoices"
              className="flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-2 text-xs sm:text-sm font-semibold transition-all text-muted-foreground hover:text-foreground data-active:bg-white dark:data-active:bg-zinc-700/90 data-active:text-stone-900 dark:data-active:text-zinc-100 data-active:shadow-xs dark:data-active:shadow-none"
            >
              <Receipt className="size-4" />
              {`Unsettled Invoices (${filteredInvoices.length})`}
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="balances" className="space-y-3 outline-none">

        <TableFilterToolbar
          search={balancesSearch}
          onSearchChange={(value) => {
            setBalancesSearch(value);
            setBalancesPage(1);
          }}
          searchPlaceholder={"Search suppliers..."}
          isFiltered={Boolean(balancesSearch || balancesFilter !== "ALL")}
          resetLabel={"Clear filters"}
          onReset={resetBalancesFilters}
        >
          <TableSelectFilter
            label={"Status"}
            value={balancesFilter}
            options={[
              { value: "ALL", label: "All invoices" },
              { value: "OVERDUE", label: "Overdue" },
            ]}
            onValueChange={(value) => {
              setBalancesFilter(value);
              setBalancesPage(1);
            }}
          />
        </TableFilterToolbar>

        {payables.supplierBalances.length === 0 ? (
          <TableEmptyState />
        ) : filteredBalances.length === 0 ? (
          <TableEmptyState />
        ) : (
          <>
            {/* Desktop Balances Table */}
            <div className="hidden md:block border-border bg-card overflow-x-auto rounded-lg border">
              <table className="w-full min-w-[600px] text-sm">
                <thead className="bg-muted/50 border-border text-muted-foreground border-b text-left font-medium">
                  <tr>
                    <th className="p-3 pl-4">{"Supplier"}</th>
                    <th className="p-3">{"Unpaid Invoices"}</th>
                    <th className="p-3">{"Due Date"}</th>
                    <th className="p-3 text-right">{"Overdue"}</th>
                    <th className="p-3 pr-4 text-right">
                      {"Balance Due"}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-border divide-y">
                  {visibleBalances.map((s) => (
                    <tr key={s.supplierId} className="hover:bg-muted/30">
                      <td className="p-3 pl-4">
                        <Link
                          href={`/purchasing/suppliers/${s.supplierId}`}
                          className="text-foreground font-semibold hover:underline hover:text-primary transition-colors block"
                        >
                          {s.supplierName}
                        </Link>
                        {s.supplierPhone && (
                          <div className="text-muted-foreground text-xs">
                            {s.supplierPhone}
                          </div>
                        )}
                      </td>
                      <td className="text-muted-foreground p-3 font-medium">
                        {((s.unpaidInvoicesCount) === 1 ? `${s.unpaidInvoicesCount} invoice` : `${s.unpaidInvoicesCount} invoices`)}
                      </td>
                      <td className="text-muted-foreground p-3 text-xs">
                        {s.earliestDueDate ? (
                          <span className="flex items-center gap-1">
                            <Calendar className="h-3 w-3" />
                            <span>
                              {formatDateOnly(s.earliestDueDate, {
                                calendar: calendarPreference,
                              })}
                            </span>
                          </span>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="p-3 text-right">
                        {Number(s.totalOverdue) > 0 ? (
                          <span className="text-destructive font-bold">
                            {formatETB(s.totalOverdue)}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">0.00 ETB</span>
                        )}
                      </td>
                      <td className="text-foreground p-3 pr-4 text-right font-bold">
                        {formatETB(s.totalOutstanding)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Balances Card View (down to 360px) */}
            <div className="md:hidden space-y-3">
              {visibleBalances.map((s) => (
                <div
                  key={s.supplierId}
                  className="bg-card space-y-3 rounded-lg border p-4 shadow-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-bold text-base text-foreground">
                        {s.supplierName}
                      </div>
                      {s.supplierPhone && (
                        <div className="text-muted-foreground text-xs mt-0.5">
                          {s.supplierPhone}
                        </div>
                      )}
                    </div>
                    <Badge variant="outline" className="text-xs">
                      {((s.unpaidInvoicesCount) === 1 ? `${s.unpaidInvoicesCount} invoice` : `${s.unpaidInvoicesCount} invoices`)}
                    </Badge>
                  </div>

                  <div className="grid grid-cols-2 gap-2 bg-muted/30 rounded p-2.5 text-xs">
                    <div>
                      <div className="text-muted-foreground text-[10px] uppercase font-semibold">
                        {"Overdue"}
                      </div>
                      <div className="font-mono text-sm font-bold">
                        {Number(s.totalOverdue) > 0 ? (
                          <span className="text-destructive">{formatETB(s.totalOverdue)}</span>
                        ) : (
                          <span className="text-muted-foreground">0.00 ETB</span>
                        )}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-muted-foreground text-[10px] uppercase font-semibold">
                        {"Balance Due"}
                      </div>
                      <div className="font-mono text-sm font-bold text-foreground">
                        {formatETB(s.totalOutstanding)}
                      </div>
                    </div>
                  </div>

                  {s.earliestDueDate && (
                    <div className="flex items-center gap-1 text-xs text-muted-foreground">
                      <Calendar className="h-3 w-3" />
                      <span>
                        Earliest Due:{" "}
                        {formatDateOnly(s.earliestDueDate, {
                          calendar: calendarPreference,
                        })}
                      </span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </>
        )}
        {payables.supplierBalances.length > 0 && (
          <TablePagination
            page={balancesPage}
            pageSize={balancesPageSize}
            totalCount={filteredBalances.length}
            onPageChange={setBalancesPage}
            onPageSizeChange={(size) => {
              setBalancesPageSize(size);
              setBalancesPage(1);
            }}
          />
        )}
        </TabsContent>

        <TabsContent value="invoices" className="space-y-3 outline-none">

        <TableFilterToolbar
          search={invoicesSearch}
          onSearchChange={(value) => {
            setInvoicesSearch(value);
            setInvoicesPage(1);
          }}
          searchPlaceholder={"Search invoices or suppliers..."}
          isFiltered={Boolean(invoicesSearch || invoicesFilter !== "ALL")}
          resetLabel={"Clear filters"}
          onReset={resetInvoicesFilters}
        >
          <TableSelectFilter
            label={"Status"}
            value={invoicesFilter}
            options={[
              { value: "ALL", label: "All invoices" },
              { value: "UNPAID", label: "Unpaid" },
              {
                value: "PARTIALLY_PAID",
                label: "Partially Paid",
              },
              { value: "OVERDUE", label: "Overdue" },
            ]}
            onValueChange={(value) => {
              setInvoicesFilter(value);
              setInvoicesPage(1);
            }}
          />
        </TableFilterToolbar>

        {payables.unpaidInvoices.length === 0 ? (
          <TableEmptyState />
        ) : filteredInvoices.length === 0 ? (
          <TableEmptyState />
        ) : (
          <>
            {/* Desktop Invoices Table */}
            <div className="hidden md:block border-border bg-card overflow-x-auto rounded-lg border">
              <table className="w-full min-w-[650px] text-sm">
                <thead className="bg-muted/50 border-border text-muted-foreground border-b text-left font-medium">
                  <tr>
                    <th className="p-3 pl-4">{"Invoice Number"}</th>
                    <th className="p-3">{"Supplier"}</th>
                    <th className="p-3">{"Due Date"}</th>
                    <th className="p-3">{"Status"}</th>
                    <th className="p-3 text-right">{"Balance Due"}</th>
                    <th className="p-3 pr-4 text-right">{"Actions"}</th>
                  </tr>
                </thead>
                <tbody className="divide-border divide-y">
                  {visibleInvoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-muted/30">
                      <td className="p-3 pl-4">
                        <Link
                          href={`/purchasing/invoices/${inv.id}`}
                          className="text-primary font-medium hover:underline"
                        >
                          {inv.invoiceNo}
                        </Link>
                      </td>
                      <td className="text-foreground p-3">
                        <Link
                          href={`/purchasing/suppliers/${inv.supplierId}`}
                          className="hover:underline hover:text-primary transition-colors"
                        >
                          {inv.supplierName}
                        </Link>
                      </td>
                      <td className="p-3 text-xs">
                        {inv.dueDate ? (
                          <span
                            className={
                              inv.isOverdue
                                ? "text-destructive font-bold"
                                : "text-muted-foreground"
                            }
                          >
                            {formatDateOnly(inv.dueDate, {
                              calendar: calendarPreference,
                            })}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="p-3">
                        {inv.isOverdue ? (
                          <Badge variant="destructive" className="gap-1 text-xs">
                            <AlertCircle className="h-3 w-3" />
                            <span>{"Overdue"}</span>
                          </Badge>
                        ) : (
                          <Badge variant="secondary" className="text-xs">
                            {tInvoices(`status.${inv.status}`)}
                          </Badge>
                        )}
                      </td>
                      <td className="text-foreground p-3 text-right font-bold">
                        {formatETB(inv.balanceDue)}
                      </td>
                      <td className="p-3 pr-4 text-right">
                        <TableRowActions>
                          <Can permission="supplierInvoice:manage">
                            <DropdownMenuItem
                              onClick={() => {
                                setSelectedInvoice(inv);
                                setPaymentDialogOpen(true);
                              }}
                            >
                              <CreditCard />
                              {"Record Payment"}
                            </DropdownMenuItem>
                          </Can>
                          <DropdownMenuItem
                            onClick={() => router.push(`/purchasing/invoices/${inv.id}`)}
                          >
                            <Eye />
                            {"View"}
                          </DropdownMenuItem>
                        </TableRowActions>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Invoices Card View (down to 360px) */}
            <div className="md:hidden space-y-3">
              {visibleInvoices.map((inv) => (
                <div
                  key={inv.id}
                  className="bg-card space-y-3 rounded-lg border p-4 shadow-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <Link
                        href={`/purchasing/invoices/${inv.id}`}
                        className="font-bold text-base text-primary hover:underline block"
                      >
                        {inv.invoiceNo}
                      </Link>
                      <div className="text-xs text-muted-foreground font-medium mt-0.5">
                        {inv.supplierName}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {inv.isOverdue ? (
                        <Badge variant="destructive" className="gap-1 text-xs">
                          <AlertCircle className="h-3 w-3" />
                          <span>{"Overdue"}</span>
                        </Badge>
                      ) : (
                        <Badge variant="secondary" className="text-xs">
                          {tInvoices(`status.${inv.status}`)}
                        </Badge>
                      )}
                      <TableRowActions>
                        <Can permission="supplierInvoice:manage">
                          <DropdownMenuItem
                            onClick={() => {
                              setSelectedInvoice(inv);
                              setPaymentDialogOpen(true);
                            }}
                          >
                            <CreditCard />
                            {"Record Payment"}
                          </DropdownMenuItem>
                        </Can>
                        <DropdownMenuItem onClick={() => router.push(`/purchasing/invoices/${inv.id}`)}>
                          <Eye />
                          {"View"}
                        </DropdownMenuItem>
                      </TableRowActions>
                    </div>
                  </div>

                  <div className="bg-muted/30 flex items-center justify-between rounded p-2.5 text-xs">
                    <div>
                      <div className="text-muted-foreground text-[10px] uppercase font-semibold">
                        {"Due Date"}
                      </div>
                      <div className="text-xs font-medium">
                        {inv.dueDate ? (
                          <span className={inv.isOverdue ? "text-destructive font-bold" : "text-muted-foreground"}>
                            {formatDateOnly(inv.dueDate, {
                              calendar: calendarPreference,
                            })}
                          </span>
                        ) : (
                          "—"
                        )}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-muted-foreground text-[10px] uppercase font-semibold">
                        {"Balance Due"}
                      </div>
                      <div className="font-mono text-sm font-bold text-foreground">
                        {formatETB(inv.balanceDue)}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
        {payables.unpaidInvoices.length > 0 && (
          <TablePagination
            page={invoicesPage}
            pageSize={invoicesPageSize}
            totalCount={filteredInvoices.length}
            onPageChange={setInvoicesPage}
            onPageSizeChange={(size) => {
              setInvoicesPageSize(size);
              setInvoicesPage(1);
            }}
          />
        )}
        </TabsContent>
      </Tabs>

      <RecordPaymentDialog
        open={paymentDialogOpen}
        onOpenChange={setPaymentDialogOpen}
        invoice={selectedInvoice}
        onSuccess={() => router.refresh()}
      />
    </div>
  );
}
