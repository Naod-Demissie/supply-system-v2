"use client";

import { useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { FileText } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { TableEmptyState } from "@/components/shared/TableEmptyState";
import { TablePagination } from "@/components/shared/TablePagination";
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
}

export function CreditInvoicesClient({
  invoices,
  totalCount,
  page,
  pageSize,
}: CreditInvoicesClientProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const sortBy = searchParams.get("sortBy") ?? "soldAt";
  const sortDirection = searchParams.get("sortDirection") ?? "desc";

  const changeSort = (field: string) => {
    const direction =
      sortBy === field && sortDirection === "asc" ? "desc" : "asc";
    const params = new URLSearchParams(searchParams.toString());
    params.set("sortBy", field);
    params.set("sortDirection", direction);
    params.set("page", "1");
    startTransition(() => router.replace(`${pathname}?${params.toString()}`));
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
      {invoices.length === 0 ? (
        <section className="bg-card overflow-hidden rounded-xl border">
          <div className="p-6">
            <TableEmptyState title="No credit invoices found." />
          </div>
        </section>
      ) : (
        <>
          <section className="bg-card hidden overflow-hidden rounded-xl border md:block">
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
          </section>
          <div className="space-y-3 md:hidden">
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
                <Link
                  key={inv.id}
                  href={`/sales/${inv.id}`}
                  className="bg-card hover:bg-muted/30 block space-y-2.5 rounded-lg border p-4 shadow-xs transition-colors"
                >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-primary inline-flex items-center gap-1.5 font-mono text-sm font-bold">
                          <FileText className="h-4 w-4" />
                          {inv.number}
                        </span>
                        <Badge variant={statusVariant}>{statusLabel}</Badge>
                      </div>
                      <div className="text-muted-foreground flex flex-wrap gap-x-3 gap-y-1 text-xs">
                        <span className="font-medium text-foreground">
                          {inv.customer.businessName}
                        </span>
                        <span>· {inv.soldBy.name}</span>
                        <span>· {inv.soldAt.slice(0, 10)}</span>
                        {inv.dueDate && (
                          <span>· Due {inv.dueDate.slice(0, 10)}</span>
                        )}
                      </div>
                      <div className="grid grid-cols-3 gap-2 border-t pt-2 text-xs">
                        <div>
                          <span className="text-muted-foreground block">
                            Total
                          </span>
                          <span className="font-mono font-medium">
                            {formatETB(inv.total)}
                          </span>
                        </div>
                        <div>
                          <span className="text-muted-foreground block">
                            Paid
                          </span>
                          <span className="font-mono text-emerald-600 dark:text-emerald-400">
                            {formatETB(inv.amountPaid)}
                          </span>
                        </div>
                        <div>
                          <span className="text-muted-foreground block">
                            Due
                          </span>
                          <span className="font-mono font-bold">
                            {formatETB(inv.amountDue)}
                          </span>
                        </div>
                      </div>
                  </Link>
                );
              })}
          </div>
        </>
      )}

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
