"use client";

import Link from "next/link";
import {
  Banknote,
  CreditCard,
  FileText,
  Landmark,
  Layers,
  Users,
} from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { TableEmptyState } from "@/components/shared/TableEmptyState";
import { BankLogo } from "@/components/sales/BankAccountSelect";
import { formatETB } from "@/lib/money";

export interface DaySaleDetailItem {
  id: string;
  number: string;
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

export interface BankAccountInfo {
  id: string;
  name: string;
  bankName: string | null;
  accountNumber: string | null;
}

export function SalesSummaryDetailClient({
  sales,
  bankAccounts,
}: {
  sales: DaySaleDetailItem[];
  bankAccounts: BankAccountInfo[];
}) {
  const cashSales = sales.filter((s) => s.paymentMethod === "CASH");
  const bankSales = sales.filter((s) => s.paymentMethod === "BANK_TRANSFER");
  const creditSales = sales.filter((s) => s.paymentMethod === "CREDIT");

  const dayCashTotal = cashSales.reduce((sum, s) => sum + s.amountPaid, 0);
  const dayBankTotal = bankSales.reduce((sum, s) => sum + s.amountPaid, 0);
  const dayCreditTotal = creditSales.reduce((sum, s) => sum + s.amountDue, 0);
  const dayTotal = sales.reduce((sum, s) => sum + s.total, 0);

  // Per-bank-account breakdown (include all configured bank accounts + any historical)
  const bankTotals = new Map<string, { count: number; amount: number }>();
  for (const s of bankSales) {
    const key = s.bankAccountId ?? "unassigned";
    const cur = bankTotals.get(key) ?? { count: 0, amount: 0 };
    cur.count += 1;
    cur.amount += s.amountPaid;
    bankTotals.set(key, cur);
  }

  const configuredIds = new Set(bankAccounts.map((a) => a.id));
  const bankBreakdown = [
    ...bankAccounts.map((acc) => {
      const stats = bankTotals.get(acc.id) ?? { count: 0, amount: 0 };
      return {
        id: acc.id,
        bankName: acc.bankName || acc.name,
        accountNumber: acc.accountNumber || "—",
        accountHolder: acc.name,
        count: stats.count,
        amount: stats.amount,
      };
    }),
    ...Array.from(
      bankSales
        .filter((s) => !s.bankAccountId || !configuredIds.has(s.bankAccountId))
        .reduce((map, s) => {
          const key = s.bankAccountId ?? "unassigned";
          const cur = map.get(key) ?? {
            id: key,
            bankName: s.bankName,
            accountNumber: s.accountNumber,
            accountHolder: s.accountHolder,
            count: 0,
            amount: 0,
          };
          cur.count += 1;
          cur.amount += s.amountPaid;
          map.set(key, cur);
          return map;
        }, new Map<string, { id: string; bankName: string; accountNumber: string; accountHolder: string; count: number; amount: number }>())
        .values()
    ),
  ];

  // Sales Representatives Overview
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
  for (const s of sales) {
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

  return (
    <div className="space-y-6">
      {/* KPI Cards above tab switchers */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="bg-card rounded-xl border p-4">
          <div className="text-muted-foreground flex items-center justify-between text-xs font-medium uppercase">
            <span>Cash Collected ({cashSales.length})</span>
            <Banknote className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-1 font-mono text-2xl font-bold text-emerald-600 dark:text-emerald-400">
            {formatETB(dayCashTotal)}
          </p>
        </div>

        <div className="bg-card rounded-xl border p-4">
          <div className="text-muted-foreground flex items-center justify-between text-xs font-medium uppercase">
            <span>Bank Transfers ({bankSales.length})</span>
            <Landmark className="h-4 w-4 text-blue-600" />
          </div>
          <p className="mt-1 font-mono text-2xl font-bold text-blue-600 dark:text-blue-400">
            {formatETB(dayBankTotal)}
          </p>
        </div>

        <div className="bg-card rounded-xl border p-4">
          <div className="text-muted-foreground flex items-center justify-between text-xs font-medium uppercase">
            <span>Credit Sales ({creditSales.length})</span>
            <CreditCard className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-1 font-mono text-2xl font-bold text-amber-600 dark:text-amber-400">
            {formatETB(dayCreditTotal)}
          </p>
        </div>

        <div className="bg-card rounded-xl border p-4">
          <div className="text-muted-foreground flex items-center justify-between text-xs font-medium uppercase">
            <span>Total Sales ({sales.length})</span>
            <FileText className="h-4 w-4" />
          </div>
          <p className="mt-1 font-mono text-2xl font-bold">
            {formatETB(dayTotal)}
          </p>
        </div>
      </div>

      <Tabs defaultValue="by-type" className="w-full space-y-6">
      <div className="max-w-full overflow-x-auto overflow-y-hidden">
        <TabsList className="!h-10 w-max rounded-xl border-0 bg-stone-100/90 p-1 dark:border-0 dark:bg-zinc-800/80">
          <TabsTrigger
            value="by-type"
            className="text-muted-foreground hover:text-foreground flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-all data-active:bg-white data-active:text-stone-900 data-active:shadow-xs sm:text-sm dark:data-active:bg-zinc-700/90 dark:data-active:text-zinc-100 dark:data-active:shadow-none"
          >
            <Layers className="size-4" />
            <span>Sales by Type</span>
            <span className="rounded-full bg-stone-200/70 px-2 py-0.5 text-xs font-semibold text-stone-700 dark:bg-zinc-800 dark:text-zinc-300">
              {sales.length}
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

      {/* Tab 1: Sales by Type */}
      <TabsContent value="by-type" className="mt-0 space-y-4">
        <section className="bg-card overflow-hidden rounded-xl border">
          <div className="bg-muted/40 border-b px-4 py-3">
            <h3 className="text-sm font-semibold">
              Cash Collected Invoices ({cashSales.length})
            </h3>
          </div>
          {cashSales.length === 0 ? (
            <div className="p-6">
              <TableEmptyState title="No cash sales on this date." />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-sm">
                <thead className="bg-muted/40 text-muted-foreground border-b text-left text-xs font-semibold uppercase">
                  <tr>
                    <th className="px-4 py-2.5">Invoice</th>
                    <th className="px-4 py-2.5">Sales Rep</th>
                    <th className="px-4 py-2.5">Customer</th>
                    <th className="px-4 py-2.5 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {cashSales.map((s) => (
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
                      <td className="px-4 py-2.5 text-right font-mono text-xs font-semibold">
                        {formatETB(s.amountPaid)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </TabsContent>

      {/* Tab 2: Bank Transfers per Bank Account (with Bank Logos) */}
      <TabsContent value="bank-transfers" className="mt-0 space-y-4">
        <section className="bg-card overflow-hidden rounded-xl border">
          <div className="bg-muted/40 border-b px-4 py-3">
            <h3 className="text-sm font-semibold">
              Bank Transfer Summary by Bank Account
            </h3>
          </div>
          {bankBreakdown.length === 0 ? (
            <div className="p-6">
              <TableEmptyState title="No bank accounts configured." />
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
                  {bankBreakdown.map((b) => (
                    <tr key={b.id}>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2.5 font-medium">
                          <BankLogo bankName={b.bankName} />
                          <span>{b.bankName}</span>
                        </div>
                      </td>
                      <td className="px-4 py-2.5 font-mono text-xs">
                        {b.accountNumber}
                      </td>
                      <td className="px-4 py-2.5 text-xs">{b.accountHolder}</td>
                      <td className="px-4 py-2.5 text-center font-mono">
                        {b.count}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono font-semibold">
                        {formatETB(b.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-muted/40 border-t font-bold">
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
            <div className="bg-muted/40 border-b px-4 py-3">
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
                  {bankSales.map((s) => (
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
                        <div className="flex items-center gap-2">
                          <BankLogo bankName={s.bankName} />
                          <div>
                            <div className="font-medium">{s.bankName}</div>
                            <div className="text-muted-foreground font-mono text-[11px]">
                              {s.accountNumber} ({s.accountHolder})
                            </div>
                          </div>
                        </div>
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

      {/* Tab 3: Credit Invoices */}
      <TabsContent value="credit" className="mt-0">
        <section className="bg-card overflow-hidden rounded-xl border">
          {creditSales.length === 0 ? (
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
                  {creditSales.map((s) => (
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
                <tfoot className="bg-muted/40 border-t font-bold">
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
          {repOverview.length === 0 ? (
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
                    <th className="px-4 py-3 text-right">Cash</th>
                    <th className="px-4 py-3 text-right">Bank Transfer</th>
                    <th className="px-4 py-3 text-right">Collected</th>
                    <th className="px-4 py-3 text-right">Credit</th>
                    <th className="px-4 py-3 text-right">Total Sales</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {repOverview.map((rep) => (
                    <tr key={rep.id} className="hover:bg-muted/30">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2 font-medium">
                          <Avatar size="sm" className="size-7">
                            <AvatarImage src={rep.image ?? undefined} alt="" />
                            <AvatarFallback>
                              {rep.name.trim().charAt(0).toUpperCase() || "S"}
                            </AvatarFallback>
                          </Avatar>
                          <span>{rep.name}</span>
                        </div>
                      </td>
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
                <tfoot className="bg-muted/40 border-t font-bold">
                  <tr>
                    <td className="px-4 py-3">Total (All Reps)</td>
                    <td className="px-4 py-3 text-center font-mono">
                      {sales.length}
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
  );
}
