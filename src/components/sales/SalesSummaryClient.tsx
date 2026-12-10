"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Banknote,
  CreditCard,
  FileText,
  Landmark,
  Layers,
  Search,
  Users,
} from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DateFilterDropdown } from "@/components/shared/DateFilterDropdown";
import { TableEmptyState } from "@/components/shared/TableEmptyState";
import { formatETB } from "@/lib/money";

export interface DailySummaryRow {
  date: string;
  invoiceCount: number;
  cash: number;
  bank: number;
  credit: number;
  total: number;
}

export interface DaySaleItem {
  id: string;
  date: string;
  number: string;
  soldAtIso: string;
  soldById: string;
  soldByName: string;
  soldByImage: string | null;
  customerId: string;
  customerName: string;
  customerPhone: string;
  paymentMethod: "CASH" | "BANK_TRANSFER" | "CREDIT";
  total: number;
  amountPaid: number;
  amountDue: number;
  dueDateIso: string | null;
  bankAccountId: string | null;
  bankName: string;
  accountNumber: string;
  accountHolder: string;
  reference: string;
}

interface SalesSummaryClientProps {
  dailyRows: DailySummaryRow[];
  sales: DaySaleItem[];
  initialSelectedDate: string;
  detailView: boolean;
  bankAccounts: Array<{
    id: string;
    name: string;
    bankName: string | null;
    accountNumber: string | null;
  }>;
}

export function SalesSummaryClient({
  dailyRows,
  sales,
  initialSelectedDate,
  detailView,
  bankAccounts,
}: SalesSummaryClientProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const filterDate = searchParams.get("date") ?? "";
  const filterDateFrom = searchParams.get("dateFrom") ?? "";
  const filterDateTo = searchParams.get("dateTo") ?? "";
  const hasActiveFilter = Boolean(filterDate || filterDateFrom || filterDateTo);

  const [detailFilter, setDetailFilter] = useState("");
  const activeDate = initialSelectedDate;

  const updateFilters = (updates: Record<string, string | null>) => {
    const params = new URLSearchParams(searchParams.toString());
    Object.entries(updates).forEach(([key, value]) => {
      if (value) params.set(key, value);
      else params.delete(key);
    });
    startTransition(() => router.replace(`${pathname}?${params.toString()}`));
  };

  const resetFilters = () => {
    const params = new URLSearchParams(searchParams.toString());
    ["date", "dateFrom", "dateTo"].forEach((k) => params.delete(k));
    startTransition(() =>
      router.replace(params.size ? `${pathname}?${params.toString()}` : pathname)
    );
  };

  const daySales = sales.filter((s) => s.date === activeDate);
  const cashSales = daySales.filter((s) => s.paymentMethod === "CASH");
  const bankSales = daySales.filter((s) => s.paymentMethod === "BANK_TRANSFER");
  const creditSales = daySales.filter((s) => s.paymentMethod === "CREDIT");

  const dayCashTotal = cashSales.reduce((sum, s) => sum + s.amountPaid, 0);
  const dayBankTotal = bankSales.reduce((sum, s) => sum + s.amountPaid, 0);
  const dayCreditTotal = creditSales.reduce((sum, s) => sum + s.amountDue, 0);
  const dayTotal = daySales.reduce((sum, s) => sum + s.total, 0);

  // Per-bank-account breakdown for the clicked day
  const bankMap = new Map<
    string,
    {
      id: string;
      bankName: string;
      accountNumber: string;
      accountHolder: string;
      count: number;
      amount: number;
    }
  >();
  for (const account of bankAccounts) {
    bankMap.set(account.id, {
      id: account.id,
      bankName: account.bankName || account.name,
      accountNumber: account.accountNumber || "—",
      accountHolder: account.name,
      count: 0,
      amount: 0,
    });
  }
  for (const s of bankSales) {
    const key = s.bankAccountId ?? "unassigned";
    const existing = bankMap.get(key);
    if (existing) {
      existing.count += 1;
      existing.amount += s.amountPaid;
    } else {
      bankMap.set(key, {
        id: key,
        bankName: s.bankName,
        accountNumber: s.accountNumber,
        accountHolder: s.accountHolder,
        count: 1,
        amount: s.amountPaid,
      });
    }
  }
  const bankBreakdown = Array.from(bankMap.values()).sort(
    (a, b) => b.amount - a.amount
  );

  // Sales Representatives Overview for the clicked day
  const repMap = new Map<
    string,
    {
      id: string;
      name: string;
      image: string | null;
      count: number;
      cash: number;
      bank: number;
      credit: number;
      total: number;
    }
  >();
  for (const s of daySales) {
    let rep = repMap.get(s.soldById);
    if (!rep) {
      rep = {
        id: s.soldById,
        name: s.soldByName,
        image: s.soldByImage,
        count: 0,
        cash: 0,
        bank: 0,
        credit: 0,
        total: 0,
      };
      repMap.set(s.soldById, rep);
    }
    rep.count += 1;
    rep.total += s.total;
    if (s.paymentMethod === "CASH") rep.cash += s.amountPaid;
    else if (s.paymentMethod === "BANK_TRANSFER") rep.bank += s.amountPaid;
    else if (s.paymentMethod === "CREDIT") rep.credit += s.amountDue;
  }
  const repOverview = Array.from(repMap.values()).sort((a, b) =>
    a.name.localeCompare(b.name)
  );
  const normalizedFilter = detailFilter.trim().toLowerCase();
  const matchesFilter = (...values: string[]) =>
    !normalizedFilter || values.some((value) => value.toLowerCase().includes(normalizedFilter));
  const filteredDaySales = daySales.filter((sale) =>
    matchesFilter(
      sale.number,
      sale.soldByName,
      sale.customerName,
      sale.paymentMethod,
      sale.bankName,
      sale.accountNumber,
      sale.reference
    )
  );
  const filteredBankBreakdown = bankBreakdown.filter((account) =>
    matchesFilter(account.bankName, account.accountNumber, account.accountHolder)
  );
  const filteredRepOverview = repOverview.filter((rep) => matchesFilter(rep.name));

  const openDayDetails = (date: string) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("date", date);
    params.set("view", "details");
    startTransition(() => router.push(`${pathname}?${params.toString()}`));
  };

  const backParams = new URLSearchParams(searchParams.toString());
  backParams.delete("date");
  backParams.delete("view");
  const backHref = backParams.size ? `${pathname}?${backParams.toString()}` : pathname;

  return (
    <div className="space-y-6">
      {!detailView && (
        <div className="flex flex-wrap items-center gap-2">
          <DateFilterDropdown
            date={filterDate}
            dateFrom={filterDateFrom}
            dateTo={filterDateTo}
            onChange={updateFilters}
          />
          {hasActiveFilter && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={resetFilters}
              disabled={isPending}
            >
              Clear filter
            </Button>
          )}
        </div>
      )}

      {/* Daily Records Table */}
      <section className="bg-card overflow-hidden rounded-xl border">
        {dailyRows.length === 0 ? (
          <div className="p-6">
            <TableEmptyState title="No sales found for the selected date range." />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead className="bg-muted/40 text-muted-foreground border-b text-left text-xs font-semibold uppercase">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3 text-center">Invoices</th>
                  <th className="px-4 py-3 text-right">Cash</th>
                  <th className="px-4 py-3 text-right">Bank Transfer</th>
                  <th className="px-4 py-3 text-right">Credit</th>
                  <th className="px-4 py-3 text-right">Total Sales</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {dailyRows.map((row) => {
                  return (
                    <tr
                      key={row.date}
                      className={`transition-colors hover:bg-muted/30 ${isPending ? "opacity-70" : ""}`}
                    >
                      <td className="px-4 py-3 font-mono font-semibold">
                        <Link
                          href={`${pathname}?date=${row.date}&view=details`}
                          onClick={(event) => {
                            event.preventDefault();
                            openDayDetails(row.date);
                          }}
                          className="text-primary hover:underline"
                        >
                          {row.date}
                        </Link>
                      </td>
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
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {detailView && activeDate && (
        <div className="space-y-4">
          <div className="flex items-center gap-3 border-b pb-4">
            <Link
              href={backHref}
              className={buttonVariants({
                size: "sm",
                variant: "outline",
                className: "gap-2",
              })}
            >
              <ArrowLeft className="size-4" />
              Back
            </Link>
            <div className="h-7 border-l" />
            <h2 className="text-base font-semibold">
              Daily sales details <span className="font-mono text-primary">{activeDate}</span>
            </h2>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="bg-card rounded-lg border p-4">
              <div className="text-muted-foreground flex items-center justify-between text-xs font-medium uppercase">
                <span>Cash Collection</span><Banknote className="size-4 text-emerald-600" />
              </div>
              <p className="mt-2 font-mono text-xl font-bold text-emerald-600 dark:text-emerald-400">{formatETB(dayCashTotal)}</p>
            </div>
            <div className="bg-card rounded-lg border p-4">
              <div className="text-muted-foreground flex items-center justify-between text-xs font-medium uppercase">
                <span>Bank / Telebirr</span><Landmark className="size-4 text-blue-600" />
              </div>
              <p className="mt-2 font-mono text-xl font-bold text-blue-600 dark:text-blue-400">{formatETB(dayBankTotal)}</p>
            </div>
            <div className="bg-card rounded-lg border p-4">
              <div className="text-muted-foreground flex items-center justify-between text-xs font-medium uppercase">
                <span>Credit Sales</span><CreditCard className="size-4 text-amber-600" />
              </div>
              <p className="mt-2 font-mono text-xl font-bold text-amber-600 dark:text-amber-400">{formatETB(dayCreditTotal)}</p>
            </div>
            <div className="bg-card rounded-lg border p-4">
              <div className="text-muted-foreground flex items-center justify-between text-xs font-medium uppercase">
                <span>Total Sales</span><FileText className="size-4" />
              </div>
              <p className="mt-2 font-mono text-xl font-bold">{formatETB(dayTotal)}</p>
            </div>
          </div>

          <Tabs defaultValue="by-type" className="w-full space-y-4">
            <div className="max-w-full overflow-x-auto overflow-y-hidden">
              <TabsList className="!h-10 w-max rounded-xl border-0 bg-stone-100/90 p-1 dark:border-0 dark:bg-zinc-800/80">
                <TabsTrigger
                  value="by-type"
                  className="text-muted-foreground hover:text-foreground flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-all data-active:bg-white data-active:text-stone-900 data-active:shadow-xs sm:text-sm dark:data-active:bg-zinc-700/90 dark:data-active:text-zinc-100 dark:data-active:shadow-none"
                >
                  <Layers className="size-4" />
                  <span>Sales by Type</span>
                  <span className="rounded-full bg-stone-200/70 px-2 py-0.5 text-xs font-semibold text-stone-700 dark:bg-zinc-800 dark:text-zinc-300">
                    {daySales.length}
                  </span>
                </TabsTrigger>

                <TabsTrigger
                  value="bank-transfers"
                  className="text-muted-foreground hover:text-foreground flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-all data-active:bg-white data-active:text-stone-900 data-active:shadow-xs sm:text-sm dark:data-active:bg-zinc-700/90 dark:data-active:text-zinc-100 dark:data-active:shadow-none"
                >
                  <Landmark className="size-4" />
                  <span>Bank Transfers</span>
                  <span className="rounded-full bg-stone-200/70 px-2 py-0.5 text-xs font-semibold text-stone-700 dark:bg-zinc-800 dark:text-zinc-300">
                    {bankSales.length}
                  </span>
                </TabsTrigger>

                <TabsTrigger
                  value="credit"
                  className="text-muted-foreground hover:text-foreground flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-all data-active:bg-white data-active:text-stone-900 data-active:shadow-xs sm:text-sm dark:data-active:bg-zinc-700/90 dark:data-active:text-zinc-100 dark:data-active:shadow-none"
                >
                  <CreditCard className="size-4" />
                  <span>Credit</span>
                  <span className="rounded-full bg-stone-200/70 px-2 py-0.5 text-xs font-semibold text-stone-700 dark:bg-zinc-800 dark:text-zinc-300">
                    {creditSales.length}
                  </span>
                </TabsTrigger>

                <TabsTrigger
                  value="reps"
                  className="text-muted-foreground hover:text-foreground flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-all data-active:bg-white data-active:text-stone-900 data-active:shadow-xs sm:text-sm dark:data-active:bg-zinc-700/90 dark:data-active:text-zinc-100 dark:data-active:shadow-none"
                >
                  <Users className="size-4" />
                  <span>Sales Representatives Overview</span>
                  <span className="rounded-full bg-stone-200/70 px-2 py-0.5 text-xs font-semibold text-stone-700 dark:bg-zinc-800 dark:text-zinc-300">
                    {repOverview.length}
                  </span>
                </TabsTrigger>
              </TabsList>
            </div>

            <div className="relative max-w-sm">
              <Search className="text-muted-foreground absolute left-3 top-1/2 size-4 -translate-y-1/2" />
              <Input
                value={detailFilter}
                onChange={(event) => setDetailFilter(event.target.value)}
                placeholder="Filter detail tables"
                className="pl-9"
                aria-label="Filter detail tables"
              />
            </div>

            <TabsContent value="by-type" className="mt-0">
              <section className="bg-card overflow-hidden rounded-xl border">
                <div className="border-b px-4 py-3">
                  <h3 className="text-sm font-semibold">
                    Sales by Type ({filteredDaySales.length})
                  </h3>
                </div>
                {filteredDaySales.length === 0 ? (
                  <div className="p-6">
                    <TableEmptyState title="No sales match this filter." />
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[760px] text-sm">
                      <thead className="bg-muted/40 text-muted-foreground border-b text-left text-xs font-semibold uppercase">
                        <tr>
                          <th className="px-4 py-2.5">Invoice</th>
                          <th className="px-4 py-2.5">Sales Rep</th>
                          <th className="px-4 py-2.5">Customer</th>
                          <th className="px-4 py-2.5">Payment</th>
                          <th className="px-4 py-2.5 text-right">Paid</th>
                          <th className="px-4 py-2.5 text-right">Due</th>
                          <th className="px-4 py-2.5 text-right">Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {filteredDaySales.map((s) => (
                          <tr key={s.id} className="hover:bg-muted/30">
                            <td className="px-4 py-2.5 font-mono text-xs font-semibold">
                              <Link
                                href={`/sales/${s.id}`}
                                className="text-primary hover:underline"
                              >
                                {s.number}
                              </Link>
                            </td>
                            <td className="px-4 py-2.5 text-xs">{s.soldByName}</td>
                            <td className="px-4 py-2.5 text-xs">{s.customerName}</td>
                            <td className="px-4 py-2.5 text-xs">{s.paymentMethod.replace("_", " ")}</td>
                            <td className="px-4 py-2.5 text-right font-mono text-xs">{formatETB(s.amountPaid)}</td>
                            <td className="px-4 py-2.5 text-right font-mono text-xs">{formatETB(s.amountDue)}</td>
                            <td className="px-4 py-2.5 text-right font-mono text-xs font-semibold">
                              {formatETB(s.total)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </TabsContent>

            {/* Tab 2: Bank Transfers per Bank Account */}
            <TabsContent value="bank-transfers" className="mt-0 space-y-4">
              <section className="bg-card overflow-hidden rounded-xl border">
                <div className="border-b px-4 py-3">
                  <h3 className="text-sm font-semibold">
                    Bank Transfer Summary by Bank Account
                  </h3>
                </div>
                {filteredBankBreakdown.length === 0 ? (
                  <div className="p-6">
                    <TableEmptyState title="No bank transfers recorded on this date." />
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[640px] text-sm">
                      <thead className="bg-muted/40 text-muted-foreground border-b text-left text-xs font-semibold uppercase">
                        <tr>
                          <th className="px-4 py-2.5">Bank Name</th>
                          <th className="px-4 py-2.5">Account Number</th>
                          <th className="px-4 py-2.5">Account Holder</th>
                          <th className="px-4 py-2.5 text-center">Transfers</th>
                          <th className="px-4 py-2.5 text-right">Total Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {filteredBankBreakdown.map((b) => (
                          <tr key={b.id}>
                            <td className="px-4 py-2.5 font-medium">
                              <span className="inline-flex items-center gap-2"><Landmark className="size-4 text-muted-foreground" />{b.bankName}</span>
                            </td>
                            <td className="px-4 py-2.5 font-mono text-xs">
                              {b.accountNumber}
                            </td>
                            <td className="px-4 py-2.5 text-xs">
                              {b.accountHolder}
                            </td>
                            <td className="px-4 py-2.5 text-center font-mono">
                              {b.count}
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono font-semibold">
                              {formatETB(b.amount)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot className="bg-muted/30 border-t font-bold">
                        <tr>
                          <td colSpan={3} className="px-4 py-2.5 text-xs">
                            Total Bank Transfers
                          </td>
                          <td className="px-4 py-2.5 text-center font-mono text-xs">
                            {bankSales.length}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono">
                            {formatETB(dayBankTotal)}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                )}
              </section>

              {bankSales.length > 0 && (
                <section className="bg-card overflow-hidden rounded-xl border">
                  <div className="border-b px-4 py-3">
                    <h3 className="text-sm font-semibold">
                      Bank Transfer Invoices ({bankSales.length})
                    </h3>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[720px] text-sm">
                      <thead className="bg-muted/40 text-muted-foreground border-b text-left text-xs font-semibold uppercase">
                        <tr>
                          <th className="px-4 py-2.5">Invoice</th>
                          <th className="px-4 py-2.5">Sales Rep</th>
                          <th className="px-4 py-2.5">Customer</th>
                          <th className="px-4 py-2.5">Bank Account</th>
                          <th className="px-4 py-2.5">Reference</th>
                          <th className="px-4 py-2.5 text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {filteredDaySales.filter((s) => s.paymentMethod === "BANK_TRANSFER").map((s) => (
                          <tr key={s.id} className="hover:bg-muted/30">
                            <td className="px-4 py-2.5 font-mono text-xs font-semibold">
                              <Link
                                href={`/sales/${s.id}`}
                                className="text-primary hover:underline"
                              >
                                {s.number}
                              </Link>
                            </td>
                            <td className="px-4 py-2.5 text-xs">{s.soldByName}</td>
                            <td className="px-4 py-2.5 text-xs">{s.customerName}</td>
                            <td className="px-4 py-2.5 text-xs">
                              {s.bankName}{" "}
                              <span className="text-muted-foreground font-mono">
                                ({s.accountNumber})
                              </span>
                            </td>
                            <td className="px-4 py-2.5 font-mono text-xs">
                              {s.reference || "—"}
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono text-xs font-semibold">
                              {formatETB(s.amountPaid)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}
            </TabsContent>

            {/* Tab 3: Credit Table with Linked Invoices & Sales Reps */}
            <TabsContent value="credit" className="mt-0">
              <section className="bg-card overflow-hidden rounded-xl border">
                {filteredDaySales.filter((s) => s.paymentMethod === "CREDIT").length === 0 ? (
                  <div className="p-6">
                    <TableEmptyState title="No credit sales recorded on this date." />
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[780px] text-sm">
                      <thead className="bg-muted/40 text-muted-foreground border-b text-left text-xs font-semibold uppercase">
                        <tr>
                          <th className="px-4 py-3">Invoice No.</th>
                          <th className="px-4 py-3">Sales Rep</th>
                          <th className="px-4 py-3">Customer</th>
                          <th className="px-4 py-3">Phone</th>
                          <th className="px-4 py-3">Due Date</th>
                          <th className="px-4 py-3 text-right">Amount Due</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {filteredDaySales.filter((s) => s.paymentMethod === "CREDIT").map((s) => (
                          <tr key={s.id} className="hover:bg-muted/30">
                            <td className="px-4 py-3 font-mono font-semibold">
                              <Link
                                href={`/sales/${s.id}`}
                                className="text-primary inline-flex items-center gap-1.5 hover:underline"
                              >
                                <FileText className="h-3.5 w-3.5" />
                                {s.number}
                              </Link>
                            </td>
                            <td className="px-4 py-3">{s.soldByName}</td>
                            <td className="px-4 py-3">
                              <Link
                                href={`/customers/${s.customerId}`}
                                className="font-medium hover:underline"
                              >
                                {s.customerName}
                              </Link>
                            </td>
                            <td className="px-4 py-3 font-mono text-xs">
                              {s.customerPhone || "—"}
                            </td>
                            <td className="px-4 py-3 font-mono text-xs">
                              {s.dueDateIso ? s.dueDateIso.slice(0, 10) : "—"}
                            </td>
                            <td className="px-4 py-3 text-right font-mono font-semibold text-amber-600 dark:text-amber-400">
                              {formatETB(s.amountDue)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot className="bg-muted/30 border-t font-bold">
                        <tr>
                          <td colSpan={5} className="px-4 py-3 text-xs">
                            Total Credit Sales ({creditSales.length})
                          </td>
                          <td className="px-4 py-3 text-right font-mono">
                            {formatETB(dayCreditTotal)}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                )}
              </section>
            </TabsContent>

            {/* Tab 4: Sales Representatives Overview */}
            <TabsContent value="reps" className="mt-0">
              <section className="bg-card overflow-hidden rounded-xl border">
                {filteredRepOverview.length === 0 ? (
                  <div className="p-6">
                    <TableEmptyState title="No sales representatives recorded on this date." />
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[720px] text-sm">
                      <thead className="bg-muted/40 text-muted-foreground border-b text-left text-xs font-semibold uppercase">
                        <tr>
                          <th className="px-4 py-3">Sales Rep</th>
                          <th className="px-4 py-3 text-center">Invoices</th>
                          <th className="px-4 py-3 text-right">Cash (A)</th>
                          <th className="px-4 py-3 text-right">Bank (B)</th>
                          <th className="px-4 py-3 text-right">Collection (C)</th>
                          <th className="px-4 py-3 text-right">Credit (D)</th>
                          <th className="px-4 py-3 text-right">Total Sales (F)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {filteredRepOverview.map((rep) => (
                          <tr key={rep.id} className="hover:bg-muted/30">
                            <td className="px-4 py-3 font-medium">{rep.name}</td>
                            <td className="px-4 py-3 text-center font-mono">
                              {rep.count}
                            </td>
                            <td className="px-4 py-3 text-right font-mono">
                              {formatETB(rep.cash)}
                            </td>
                            <td className="px-4 py-3 text-right font-mono">
                              {formatETB(rep.bank)}
                            </td>
                            <td className="px-4 py-3 text-right font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                              {formatETB(rep.cash + rep.bank)}
                            </td>
                            <td className="px-4 py-3 text-right font-mono text-amber-600 dark:text-amber-400">
                              {formatETB(rep.credit)}
                            </td>
                            <td className="px-4 py-3 text-right font-mono font-bold">
                              {formatETB(rep.total)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot className="bg-muted/30 border-t font-bold">
                        <tr>
                          <td className="px-4 py-3">Total (All Reps)</td>
                          <td className="px-4 py-3 text-center font-mono">
                            {daySales.length}
                          </td>
                          <td className="px-4 py-3 text-right font-mono">
                            {formatETB(dayCashTotal)}
                          </td>
                          <td className="px-4 py-3 text-right font-mono">
                            {formatETB(dayBankTotal)}
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-emerald-600 dark:text-emerald-400">
                            {formatETB(dayCashTotal + dayBankTotal)}
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-amber-600 dark:text-amber-400">
                            {formatETB(dayCreditTotal)}
                          </td>
                          <td className="px-4 py-3 text-right font-mono">
                            {formatETB(dayTotal)}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                )}
              </section>
            </TabsContent>
          </Tabs>
        </div>
      )}
    </div>
  );
}
