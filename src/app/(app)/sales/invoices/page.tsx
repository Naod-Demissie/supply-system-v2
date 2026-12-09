import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { PaymentMethod, Role } from "@prisma/client";
import { Download, ExternalLink, FileText, Plus } from "lucide-react";
import { db } from "@/lib/db";
import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import { can } from "@/lib/rbac/permissions";
import { getActiveWarehouseId } from "@/features/inventory/warehouse-helper";
import { PageHeader } from "@/components/shared/PageHeader";
import { SalesNavTabs } from "@/components/sales/SalesNavTabs";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { TableEmptyState } from "@/components/shared/TableEmptyState";
import { formatETB } from "@/lib/money";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Credit Invoices",
};

export default async function CreditInvoicesPage() {
  const user = await requireActiveUser();
  requirePermission(user, "sale:readOwn");

  const cookieStore = await cookies();
  const headerWarehouseCookie = cookieStore.get("active_warehouse")?.value;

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

  const canReadAll = can(user.role, "sale:read");
  const canCreate = can(user.role, "sale:create");

  const invoices = await db.sale.findMany({
    where: {
      paymentMethod: PaymentMethod.CREDIT,
      ...(targetWarehouseId ? { warehouseId: targetWarehouseId } : {}),
      ...(!canReadAll ? { soldById: user.id } : {}),
    },
    include: {
      customer: { select: { id: true, businessName: true, phone: true } },
      soldBy: { select: { id: true, name: true } },
      warehouse: { select: { id: true, name: true, code: true } },
    },
    orderBy: [{ soldAt: "desc" }],
    take: 200,
  });

  const now = new Date();
  let totalInvoiced = 0;
  let totalPaid = 0;
  let totalDue = 0;
  let overdueCount = 0;

  for (const inv of invoices) {
    if (inv.status !== "COMPLETED") continue;
    totalInvoiced += Number(inv.total);
    totalPaid += Number(inv.amountPaid);
    totalDue += Number(inv.amountDue);
    if (Number(inv.amountDue) > 0 && inv.dueDate && inv.dueDate < now) {
      overdueCount += 1;
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Credit Invoices"
        description="Track credit sales invoices, due dates, and outstanding customer balances"
        actions={
          canCreate ? (
            <Link
              href="/sales/new"
              className={buttonVariants({ size: "sm" })}
            >
              <Plus className="mr-1.5 h-4 w-4" />
              New Credit Sale
            </Link>
          ) : undefined
        }
      />

      <SalesNavTabs />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="bg-card rounded-xl border p-4">
          <p className="text-muted-foreground text-xs font-medium uppercase">
            Credit Invoices
          </p>
          <p className="mt-1 text-2xl font-bold">{invoices.length}</p>
        </div>
        <div className="bg-card rounded-xl border p-4">
          <p className="text-muted-foreground text-xs font-medium uppercase">
            Total Invoiced
          </p>
          <p className="mt-1 font-mono text-2xl font-bold">
            {formatETB(totalInvoiced)}
          </p>
        </div>
        <div className="bg-card rounded-xl border p-4">
          <p className="text-muted-foreground text-xs font-medium uppercase">
            Collected
          </p>
          <p className="mt-1 font-mono text-2xl font-bold text-emerald-600 dark:text-emerald-400">
            {formatETB(totalPaid)}
          </p>
        </div>
        <div className="bg-card rounded-xl border p-4">
          <p className="text-muted-foreground text-xs font-medium uppercase">
            Outstanding Due ({overdueCount} overdue)
          </p>
          <p className="mt-1 font-mono text-2xl font-bold text-amber-600 dark:text-amber-400">
            {formatETB(totalDue)}
          </p>
        </div>
      </div>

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
                  <th className="px-4 py-3">Invoice No.</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Sales Rep</th>
                  <th className="px-4 py-3">Due Date</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3 text-right">Paid</th>
                  <th className="px-4 py-3 text-right">Balance Due</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {invoices.map((inv) => {
                  const due = Number(inv.amountDue);
                  const paid = Number(inv.amountPaid);
                  const isOverdue =
                    inv.status === "COMPLETED" &&
                    due > 0 &&
                    inv.dueDate &&
                    inv.dueDate < now;
                  const statusLabel =
                    inv.status !== "COMPLETED"
                      ? "Voided"
                      : due <= 0
                        ? "Paid"
                        : isOverdue
                          ? "Overdue"
                          : paid > 0
                            ? "Partial"
                            : "Unpaid";
                  const statusVariant =
                    inv.status !== "COMPLETED" || isOverdue
                      ? "destructive"
                      : due <= 0
                        ? "secondary"
                        : "outline";

                  return (
                    <tr key={inv.id} className="hover:bg-muted/30">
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
                        {inv.soldAt.toISOString().slice(0, 10)}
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
                        {inv.dueDate ? inv.dueDate.toISOString().slice(0, 10) : "—"}
                      </td>
                      <td className="px-4 py-3 text-right font-mono">
                        {formatETB(Number(inv.total))}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-emerald-600 dark:text-emerald-400">
                        {formatETB(paid)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold">
                        {formatETB(due)}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={statusVariant}>{statusLabel}</Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex justify-end gap-2">
                          <Link
                            href={`/sales/${inv.id}`}
                            className={buttonVariants({
                              variant: "outline",
                              size: "sm",
                            })}
                          >
                            <ExternalLink className="mr-1 h-3.5 w-3.5" />
                            View
                          </Link>
                          <a
                            href={`/api/sales/${inv.id}/pdf`}
                            target="_blank"
                            rel="noreferrer"
                            className={buttonVariants({
                              variant: "outline",
                              size: "sm",
                            })}
                          >
                            <Download className="mr-1 h-3.5 w-3.5" />
                            PDF
                          </a>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
