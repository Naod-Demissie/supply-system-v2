import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { PaymentMethod, Role, SaleStatus } from "@prisma/client";
import { ClipboardCheck, Landmark, Banknote, CreditCard, TrendingUp } from "lucide-react";
import { db } from "@/lib/db";
import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import { getActiveWarehouseId } from "@/features/inventory/warehouse-helper";
import { PageHeader } from "@/components/shared/PageHeader";
import { SalesNavTabs } from "@/components/sales/SalesNavTabs";
import { SalesSummaryDateBar } from "@/components/sales/SalesSummaryDateBar";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { TableEmptyState } from "@/components/shared/TableEmptyState";
import { formatETB } from "@/lib/money";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Sales Summary",
};

interface SalesSummaryPageProps {
  searchParams: Promise<{
    date?: string;
  }>;
}

function getTodayDateString() {
  const now = new Date();
  const eatMs = now.getTime() + 3 * 60 * 60 * 1000;
  return new Date(eatMs).toISOString().slice(0, 10);
}

export default async function SalesSummaryPage({
  searchParams,
}: SalesSummaryPageProps) {
  const user = await requireActiveUser();
  requirePermission(user, "sale:read");

  const cookieStore = await cookies();
  const headerWarehouseCookie = cookieStore.get("active_warehouse")?.value;
  const queryParams = await searchParams;

  let targetWarehouseId: string | undefined = undefined;
  if (headerWarehouseCookie) {
    targetWarehouseId = headerWarehouseCookie;
  } else if (
    user.role !== Role.SYSTEM_ADMIN &&
    user.role !== Role.ADMIN &&
    user.role !== Role.ACCOUNTANT
  ) {
    targetWarehouseId = await getActiveWarehouseId(user);
    if (!targetWarehouseId) redirect("/dashboard");
  }

  const selectedDate =
    queryParams.date && /^\d{4}-\d{2}-\d{2}$/.test(queryParams.date)
      ? queryParams.date
      : getTodayDateString();

  const startUtc = new Date(`${selectedDate}T00:00:00.000+03:00`);
  const endUtc = new Date(`${selectedDate}T23:59:59.999+03:00`);

  const sales = await db.sale.findMany({
    where: {
      status: SaleStatus.COMPLETED,
      soldAt: { gte: startUtc, lte: endUtc },
      ...(targetWarehouseId ? { warehouseId: targetWarehouseId } : {}),
    },
    include: {
      soldBy: { select: { id: true, name: true } },
      customer: { select: { id: true, businessName: true } },
      bankAccount: {
        select: { id: true, bankName: true, accountNumber: true, name: true },
      },
    },
    orderBy: [{ soldAt: "desc" }],
  });

  let totalCash = 0;
  let totalBank = 0;
  let totalCredit = 0;
  let totalRevenue = 0;

  const repMap = new Map<
    string,
    {
      id: string;
      name: string;
      count: number;
      cash: number;
      bank: number;
      credit: number;
      total: number;
    }
  >();

  const bankMap = new Map<
    string,
    {
      id: string;
      bankName: string;
      accountNumber: string;
      holderName: string;
      count: number;
      amount: number;
    }
  >();

  for (const s of sales) {
    const t = Number(s.total);
    const paid = Number(s.amountPaid);
    const due = Number(s.amountDue);
    totalRevenue += t;

    let rep = repMap.get(s.soldBy.id);
    if (!rep) {
      rep = {
        id: s.soldBy.id,
        name: s.soldBy.name,
        count: 0,
        cash: 0,
        bank: 0,
        credit: 0,
        total: 0,
      };
      repMap.set(s.soldBy.id, rep);
    }
    rep.count += 1;
    rep.total += t;

    if (s.paymentMethod === PaymentMethod.CASH) {
      totalCash += paid;
      rep.cash += paid;
    } else if (s.paymentMethod === PaymentMethod.BANK_TRANSFER) {
      totalBank += paid;
      rep.bank += paid;

      const bKey = s.bankAccount?.id ?? "unassigned";
      let bEntry = bankMap.get(bKey);
      if (!bEntry) {
        bEntry = {
          id: bKey,
          bankName: s.bankAccount?.bankName || "Bank Transfer",
          accountNumber: s.bankAccount?.accountNumber || "—",
          holderName: s.bankAccount?.name || "—",
          count: 0,
          amount: 0,
        };
        bankMap.set(bKey, bEntry);
      }
      bEntry.count += 1;
      bEntry.amount += paid;
    } else if (s.paymentMethod === PaymentMethod.CREDIT) {
      totalCredit += due;
      rep.credit += due;
    }
  }

  const repRows = Array.from(repMap.values()).sort((a, b) =>
    a.name.localeCompare(b.name)
  );
  const bankRows = Array.from(bankMap.values()).sort(
    (a, b) => b.amount - a.amount
  );

  return (
    <div className="space-y-6">
      <div className="print:hidden">
        <PageHeader
          title="Daily Sales Summary"
          description="Consolidated cash, bank transfer, and credit totals across all sales representatives"
        />
        <div className="mt-4">
          <SalesNavTabs />
        </div>
      </div>

      <SalesSummaryDateBar selectedDate={selectedDate} />

      {/* Top KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="bg-card rounded-xl border p-4">
          <div className="text-muted-foreground flex items-center justify-between text-xs font-medium uppercase">
            <span>Total Sales ({sales.length} invoices)</span>
            <TrendingUp className="h-4 w-4" />
          </div>
          <p className="mt-1 font-mono text-2xl font-bold">
            {formatETB(totalRevenue)}
          </p>
        </div>

        <div className="bg-card rounded-xl border p-4">
          <div className="text-muted-foreground flex items-center justify-between text-xs font-medium uppercase">
            <span>Cash Collected</span>
            <Banknote className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-1 font-mono text-2xl font-bold text-emerald-600 dark:text-emerald-400">
            {formatETB(totalCash)}
          </p>
        </div>

        <div className="bg-card rounded-xl border p-4">
          <div className="text-muted-foreground flex items-center justify-between text-xs font-medium uppercase">
            <span>Bank Transfers</span>
            <Landmark className="h-4 w-4 text-blue-600" />
          </div>
          <p className="mt-1 font-mono text-2xl font-bold text-blue-600 dark:text-blue-400">
            {formatETB(totalBank)}
          </p>
        </div>

        <div className="bg-card rounded-xl border p-4">
          <div className="text-muted-foreground flex items-center justify-between text-xs font-medium uppercase">
            <span>Credit Sales</span>
            <CreditCard className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-1 font-mono text-2xl font-bold text-amber-600 dark:text-amber-400">
            {formatETB(totalCredit)}
          </p>
        </div>
      </div>

      {/* Per-Sales-Rep Summary Table */}
      <section className="bg-card overflow-hidden rounded-xl border">
        <div className="border-b px-4 py-3">
          <h2 className="text-sm font-semibold">
            Breakdown by Sales Representative ({selectedDate})
          </h2>
        </div>
        {repRows.length === 0 ? (
          <div className="p-6">
            <TableEmptyState title="No completed sales recorded on this date." />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-sm">
              <thead className="bg-muted/40 text-muted-foreground border-b text-left text-xs font-semibold uppercase">
                <tr>
                  <th className="px-4 py-3">Sales Rep</th>
                  <th className="px-4 py-3 text-center">Invoices</th>
                  <th className="px-4 py-3 text-right">Cash</th>
                  <th className="px-4 py-3 text-right">Bank Transfer</th>
                  <th className="px-4 py-3 text-right">Total Collected</th>
                  <th className="px-4 py-3 text-right">Credit</th>
                  <th className="px-4 py-3 text-right">Total Sales</th>
                  <th className="px-4 py-3 text-right print:hidden">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {repRows.map((rep) => (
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
                    <td className="px-4 py-3 text-right print:hidden">
                      <Link
                        href={`/sales/reconciliation?date=${selectedDate}&soldById=${rep.id}`}
                        className={buttonVariants({
                          variant: "outline",
                          size: "sm",
                        })}
                      >
                        <ClipboardCheck className="mr-1.5 h-3.5 w-3.5" />
                        Reconcile
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-muted/30 border-t font-bold">
                <tr>
                  <td className="px-4 py-3">Total (All Reps)</td>
                  <td className="px-4 py-3 text-center font-mono">
                    {sales.length}
                  </td>
                  <td className="px-4 py-3 text-right font-mono">
                    {formatETB(totalCash)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono">
                    {formatETB(totalBank)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-emerald-600 dark:text-emerald-400">
                    {formatETB(totalCash + totalBank)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-amber-600 dark:text-amber-400">
                    {formatETB(totalCredit)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono">
                    {formatETB(totalRevenue)}
                  </td>
                  <td className="print:hidden" />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>

      {/* Bank Account Breakdown */}
      {bankRows.length > 0 && (
        <section className="bg-card overflow-hidden rounded-xl border">
          <div className="border-b px-4 py-3">
            <h2 className="text-sm font-semibold">
              Bank Account Deposits Breakdown ({selectedDate})
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="bg-muted/40 text-muted-foreground border-b text-left text-xs font-semibold uppercase">
                <tr>
                  <th className="px-4 py-3">Bank Name</th>
                  <th className="px-4 py-3">Account Number</th>
                  <th className="px-4 py-3">Account Holder</th>
                  <th className="px-4 py-3 text-center">Transfers</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {bankRows.map((b) => (
                  <tr key={b.id}>
                    <td className="px-4 py-3 font-medium">{b.bankName}</td>
                    <td className="px-4 py-3 font-mono text-xs">
                      {b.accountNumber}
                    </td>
                    <td className="px-4 py-3 text-xs">{b.holderName}</td>
                    <td className="px-4 py-3 text-center font-mono">
                      {b.count}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold">
                      {formatETB(b.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* All Sales for the Day */}
      {sales.length > 0 && (
        <section className="bg-card overflow-hidden rounded-xl border">
          <div className="border-b px-4 py-3">
            <h2 className="text-sm font-semibold">
              All Invoices ({selectedDate})
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-sm">
              <thead className="bg-muted/40 text-muted-foreground border-b text-left text-xs font-semibold uppercase">
                <tr>
                  <th className="px-4 py-3">Invoice</th>
                  <th className="px-4 py-3">Sales Rep</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Method</th>
                  <th className="px-4 py-3">Bank / Ref</th>
                  <th className="px-4 py-3 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {sales.map((s) => (
                  <tr key={s.id} className="hover:bg-muted/30">
                    <td className="px-4 py-2.5 font-mono text-xs font-semibold">
                      <Link
                        href={`/sales/${s.id}`}
                        className="text-primary hover:underline"
                      >
                        {s.number}
                      </Link>
                    </td>
                    <td className="px-4 py-2.5 text-xs">{s.soldBy.name}</td>
                    <td className="px-4 py-2.5 text-xs">
                      {s.customer.businessName}
                    </td>
                    <td className="px-4 py-2.5">
                      <Badge variant="outline">
                        {s.paymentMethod === "BANK_TRANSFER"
                          ? "Bank Transfer"
                          : s.paymentMethod === "CREDIT"
                            ? "Credit"
                            : "Cash"}
                      </Badge>
                    </td>
                    <td className="text-muted-foreground px-4 py-2.5 text-xs">
                      {s.bankAccount
                        ? `${s.bankAccount.bankName ?? s.bankAccount.name} (${s.bankAccount.accountNumber ?? ""})`
                        : s.reference || "—"}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-xs font-semibold">
                      {formatETB(Number(s.total))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
