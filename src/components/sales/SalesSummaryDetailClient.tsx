"use client";

import Link from "next/link";
import {
  Banknote,
  CreditCard,
  FileText,
  Landmark,
  Layers,
  Receipt,
  Users,
} from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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

        {/* Tab 1: Sales by Type (Cash Collected Invoices) */}
        <TabsContent value="by-type" className="mt-0 space-y-4">
          <Card className="gap-0 overflow-hidden py-0">
            <CardHeader className="bg-muted/40 border-b px-6 py-4">
              <CardTitle className="flex items-center gap-2 text-base">
                <Banknote className="size-4 text-emerald-600" />
                <span>Cash Collected Invoices ({cashSales.length})</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {cashSales.length === 0 ? (
                <div className="bg-card p-6">
                  <TableEmptyState title="No cash sales on this date." />
                </div>
              ) : (
                <div className="bg-card overflow-x-auto">
                  <Table className="min-w-[640px]">
                    <TableHeader className="bg-muted/40 text-muted-foreground">
                      <TableRow>
                        <TableHead className="px-4 py-2.5 text-xs font-semibold uppercase">
                          Invoice
                        </TableHead>
                        <TableHead className="px-4 py-2.5 text-xs font-semibold uppercase">
                          Sales Rep
                        </TableHead>
                        <TableHead className="px-4 py-2.5 text-xs font-semibold uppercase">
                          Customer
                        </TableHead>
                        <TableHead className="px-4 py-2.5 text-right text-xs font-semibold uppercase">
                          Amount
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody className="bg-card">
                      {cashSales.map((s) => (
                        <TableRow key={s.id}>
                          <TableCell className="px-4 py-2.5 font-mono text-xs font-semibold">
                            <Link
                              href={`/sales/${s.id}`}
                              className="text-primary hover:underline"
                            >
                              {s.number}
                            </Link>
                          </TableCell>
                          <TableCell className="px-4 py-2.5 text-xs">
                            {s.soldByName}
                          </TableCell>
                          <TableCell className="px-4 py-2.5 text-xs">
                            {s.customerName}
                          </TableCell>
                          <TableCell className="px-4 py-2.5 text-right font-mono text-xs font-semibold">
                            {formatETB(s.amountPaid)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}

              <div className="bg-muted/40 flex items-center justify-between border-t px-4 py-3">
                <span className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">
                  Total Cash Collected
                </span>
                <span className="text-primary font-mono text-base font-bold">
                  {formatETB(dayCashTotal)}
                </span>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab 2: Bank Transfers per Bank Account */}
        <TabsContent value="bank-transfers" className="mt-0 space-y-4">
          <Card className="gap-0 overflow-hidden py-0">
            <CardHeader className="bg-muted/40 border-b px-6 py-4">
              <CardTitle className="flex items-center gap-2 text-base">
                <Landmark className="size-4 text-blue-600" />
                <span>Bank Transfer Summary by Bank Account</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {bankBreakdown.length === 0 ? (
                <div className="bg-card p-6">
                  <TableEmptyState title="No bank accounts configured." />
                </div>
              ) : (
                <div className="bg-card overflow-x-auto">
                  <Table className="min-w-[640px]">
                    <TableHeader className="bg-muted/40 text-muted-foreground">
                      <TableRow>
                        <TableHead className="px-4 py-2.5 text-xs font-semibold uppercase">
                          Bank Name
                        </TableHead>
                        <TableHead className="px-4 py-2.5 text-xs font-semibold uppercase">
                          Account Number
                        </TableHead>
                        <TableHead className="px-4 py-2.5 text-xs font-semibold uppercase">
                          Account Holder
                        </TableHead>
                        <TableHead className="px-4 py-2.5 text-center text-xs font-semibold uppercase">
                          Transfers
                        </TableHead>
                        <TableHead className="px-4 py-2.5 text-right text-xs font-semibold uppercase">
                          Total Amount
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody className="bg-card">
                      {bankBreakdown.map((b) => (
                        <TableRow key={b.id}>
                          <TableCell className="px-4 py-2.5">
                            <div className="flex items-center gap-2.5 font-medium">
                              <BankLogo bankName={b.bankName} />
                              <span>{b.bankName}</span>
                            </div>
                          </TableCell>
                          <TableCell className="px-4 py-2.5 font-mono text-xs">
                            {b.accountNumber}
                          </TableCell>
                          <TableCell className="px-4 py-2.5 text-xs">
                            {b.accountHolder}
                          </TableCell>
                          <TableCell className="px-4 py-2.5 text-center font-mono text-xs">
                            {b.count}
                          </TableCell>
                          <TableCell className="px-4 py-2.5 text-right font-mono text-xs font-semibold">
                            {formatETB(b.amount)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}

              <div className="bg-muted/40 flex items-center justify-between border-t px-4 py-3">
                <span className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">
                  Total Bank Transfers ({bankSales.length})
                </span>
                <span className="text-primary font-mono text-base font-bold">
                  {formatETB(dayBankTotal)}
                </span>
              </div>
            </CardContent>
          </Card>

          {bankSales.length > 0 && (
            <Card className="gap-0 overflow-hidden py-0">
              <CardHeader className="bg-muted/40 border-b px-6 py-4">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Receipt className="size-4 text-blue-600" />
                  <span>Bank Transfer Invoices ({bankSales.length})</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <div className="bg-card overflow-x-auto">
                  <Table className="min-w-[720px]">
                    <TableHeader className="bg-muted/40 text-muted-foreground">
                      <TableRow>
                        <TableHead className="px-4 py-2.5 text-xs font-semibold uppercase">
                          Invoice
                        </TableHead>
                        <TableHead className="px-4 py-2.5 text-xs font-semibold uppercase">
                          Sales Rep
                        </TableHead>
                        <TableHead className="px-4 py-2.5 text-xs font-semibold uppercase">
                          Customer
                        </TableHead>
                        <TableHead className="px-4 py-2.5 text-xs font-semibold uppercase">
                          Bank Account
                        </TableHead>
                        <TableHead className="px-4 py-2.5 text-xs font-semibold uppercase">
                          Reference
                        </TableHead>
                        <TableHead className="px-4 py-2.5 text-right text-xs font-semibold uppercase">
                          Amount
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody className="bg-card">
                      {bankSales.map((s) => (
                        <TableRow key={s.id}>
                          <TableCell className="px-4 py-2.5 font-mono text-xs font-semibold">
                            <Link
                              href={`/sales/${s.id}`}
                              className="text-primary hover:underline"
                            >
                              {s.number}
                            </Link>
                          </TableCell>
                          <TableCell className="px-4 py-2.5 text-xs">
                            {s.soldByName}
                          </TableCell>
                          <TableCell className="px-4 py-2.5 text-xs">
                            {s.customerName}
                          </TableCell>
                          <TableCell className="px-4 py-2.5 text-xs">
                            <div className="flex items-center gap-2">
                              <BankLogo bankName={s.bankName} />
                              <div>
                                <div className="font-medium">{s.bankName}</div>
                                <div className="text-muted-foreground font-mono text-[11px]">
                                  {s.accountNumber} ({s.accountHolder})
                                </div>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="px-4 py-2.5 font-mono text-xs">
                            {s.reference || "—"}
                          </TableCell>
                          <TableCell className="px-4 py-2.5 text-right font-mono text-xs font-semibold">
                            {formatETB(s.amountPaid)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* Tab 3: Credit Invoices */}
        <TabsContent value="credit" className="mt-0">
          <Card className="gap-0 overflow-hidden py-0">
            <CardHeader className="bg-muted/40 border-b px-6 py-4">
              <CardTitle className="flex items-center gap-2 text-base">
                <CreditCard className="size-4 text-amber-600" />
                <span>Credit Invoices ({creditSales.length})</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {creditSales.length === 0 ? (
                <div className="bg-card p-6">
                  <TableEmptyState title="No credit sales recorded on this date." />
                </div>
              ) : (
                <div className="bg-card overflow-x-auto">
                  <Table className="min-w-[780px]">
                    <TableHeader className="bg-muted/40 text-muted-foreground">
                      <TableRow>
                        <TableHead className="px-4 py-2.5 text-xs font-semibold uppercase">
                          Invoice No.
                        </TableHead>
                        <TableHead className="px-4 py-2.5 text-xs font-semibold uppercase">
                          Sales Rep
                        </TableHead>
                        <TableHead className="px-4 py-2.5 text-xs font-semibold uppercase">
                          Customer
                        </TableHead>
                        <TableHead className="px-4 py-2.5 text-xs font-semibold uppercase">
                          Phone
                        </TableHead>
                        <TableHead className="px-4 py-2.5 text-xs font-semibold uppercase">
                          Due Date
                        </TableHead>
                        <TableHead className="px-4 py-2.5 text-right text-xs font-semibold uppercase">
                          Amount Due
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody className="bg-card">
                      {creditSales.map((s) => (
                        <TableRow key={s.id}>
                          <TableCell className="px-4 py-2.5 font-mono text-xs font-semibold">
                            <Link
                              href={`/sales/${s.id}`}
                              className="text-primary inline-flex items-center gap-1.5 hover:underline"
                            >
                              <FileText className="h-3.5 w-3.5" />
                              {s.number}
                            </Link>
                          </TableCell>
                          <TableCell className="px-4 py-2.5 text-xs">
                            {s.soldByName}
                          </TableCell>
                          <TableCell className="px-4 py-2.5 text-xs">
                            <Link
                              href={`/customers/${s.customerId}`}
                              className="font-medium hover:underline"
                            >
                              {s.customerName}
                            </Link>
                          </TableCell>
                          <TableCell className="px-4 py-2.5 font-mono text-xs">
                            {s.customerPhone || "—"}
                          </TableCell>
                          <TableCell className="px-4 py-2.5 font-mono text-xs">
                            {s.dueDateIso ? s.dueDateIso.slice(0, 10) : "—"}
                          </TableCell>
                          <TableCell className="px-4 py-2.5 text-right font-mono text-xs font-semibold text-amber-600 dark:text-amber-400">
                            {formatETB(s.amountDue)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}

              <div className="bg-muted/40 flex items-center justify-between border-t px-4 py-3">
                <span className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">
                  Total Credit Sales ({creditSales.length})
                </span>
                <span className="text-primary font-mono text-base font-bold">
                  {formatETB(dayCreditTotal)}
                </span>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab 4: Sales Representatives Overview */}
        <TabsContent value="reps" className="mt-0">
          <Card className="gap-0 overflow-hidden py-0">
            <CardHeader className="bg-muted/40 border-b px-6 py-4">
              <CardTitle className="flex items-center gap-2 text-base">
                <Users className="text-primary size-4" />
                <span>Sales Representatives Overview ({repOverview.length})</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {repOverview.length === 0 ? (
                <div className="bg-card p-6">
                  <TableEmptyState title="No sales representatives recorded on this date." />
                </div>
              ) : (
                <div className="bg-card overflow-x-auto">
                  <Table className="min-w-[720px]">
                    <TableHeader className="bg-muted/40 text-muted-foreground">
                      <TableRow>
                        <TableHead className="px-4 py-2.5 text-xs font-semibold uppercase">
                          Sales Rep
                        </TableHead>
                        <TableHead className="px-4 py-2.5 text-center text-xs font-semibold uppercase">
                          Invoices
                        </TableHead>
                        <TableHead className="px-4 py-2.5 text-right text-xs font-semibold uppercase">
                          Cash
                        </TableHead>
                        <TableHead className="px-4 py-2.5 text-right text-xs font-semibold uppercase">
                          Bank Transfer
                        </TableHead>
                        <TableHead className="px-4 py-2.5 text-right text-xs font-semibold uppercase">
                          Collected
                        </TableHead>
                        <TableHead className="px-4 py-2.5 text-right text-xs font-semibold uppercase">
                          Credit
                        </TableHead>
                        <TableHead className="px-4 py-2.5 text-right text-xs font-semibold uppercase">
                          Total Sales
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody className="bg-card">
                      {repOverview.map((rep) => (
                        <TableRow key={rep.id}>
                          <TableCell className="px-4 py-2.5">
                            <div className="flex items-center gap-2 font-medium">
                              <Avatar className="size-7 rounded-full">
                                <AvatarImage
                                  src={rep.image ?? undefined}
                                  alt={rep.name}
                                  className="rounded-full object-cover"
                                />
                                <AvatarFallback className="rounded-full text-xs">
                                  {rep.name.trim().charAt(0).toUpperCase() ||
                                    "S"}
                                </AvatarFallback>
                              </Avatar>
                              <span>{rep.name}</span>
                            </div>
                          </TableCell>
                          <TableCell className="px-4 py-2.5 text-center font-mono text-xs">
                            {rep.count}
                          </TableCell>
                          <TableCell className="px-4 py-2.5 text-right font-mono text-xs">
                            {formatETB(rep.cash)}
                          </TableCell>
                          <TableCell className="px-4 py-2.5 text-right font-mono text-xs">
                            {formatETB(rep.bank)}
                          </TableCell>
                          <TableCell className="px-4 py-2.5 text-right font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                            {formatETB(rep.cash + rep.bank)}
                          </TableCell>
                          <TableCell className="px-4 py-2.5 text-right font-mono text-xs text-amber-600 dark:text-amber-400">
                            {formatETB(rep.credit)}
                          </TableCell>
                          <TableCell className="px-4 py-2.5 text-right font-mono text-xs font-bold">
                            {formatETB(rep.total)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}

              <div className="bg-muted/40 flex items-center justify-between border-t px-4 py-3">
                <span className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">
                  Total Sales ({sales.length} invoices)
                </span>
                <span className="text-primary font-mono text-base font-bold">
                  {formatETB(dayTotal)}
                </span>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
