"use client";

import { useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Plus } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { DateFilterDropdown } from "@/components/shared/DateFilterDropdown";
import { TableSelectFilter } from "@/components/shared/TableSelectFilter";
import { TableEmptyState } from "@/components/shared/TableEmptyState";
import { formatETB } from "@/lib/money";

export interface ReconciliationListRow {
  id: string;
  recNumber: string;
  date: string;
  salesRepId: string;
  salesRepName: string;
  salesRepImage: string | null;
  cashCollected: number;
  bankTotal: number;
  creditCollected: number;
  totalSales: number;
}

export interface SalesRepOption {
  id: string;
  name: string;
  image: string | null;
}

interface ReconciliationListClientProps {
  rows: ReconciliationListRow[];
  salesReps: SalesRepOption[];
  canSwitchRep: boolean;
  canCreateReconciliation: boolean;
}

export function ReconciliationListClient({
  rows,
  salesReps,
  canSwitchRep,
  canCreateReconciliation,
}: ReconciliationListClientProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const filterDate = searchParams.get("date") ?? "";
  const filterDateFrom = searchParams.get("dateFrom") ?? "";
  const filterDateTo = searchParams.get("dateTo") ?? "";
  const filterRep = searchParams.get("soldById") ?? "ALL";
  const hasActiveFilter = Boolean(
    filterDate || filterDateFrom || filterDateTo || filterRep !== "ALL"
  );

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
    ["date", "dateFrom", "dateTo", "soldById"].forEach((k) => params.delete(k));
    startTransition(() =>
      router.replace(params.size ? `${pathname}?${params.toString()}` : pathname)
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <DateFilterDropdown
            date={filterDate}
            dateFrom={filterDateFrom}
            dateTo={filterDateTo}
            onChange={updateFilters}
          />
          {canSwitchRep && salesReps.length > 0 && (
            <TableSelectFilter
              label="Sales Rep"
              value={filterRep}
              options={[
                { value: "ALL", label: "All Sales Reps" },
                ...salesReps.map((r) => ({
                  value: r.id,
                  label: r.name,
                  icon: (
                    <Avatar className="size-4 shrink-0 rounded-full">
                      <AvatarImage
                        src={r.image ?? undefined}
                        alt={r.name}
                        className="rounded-full object-cover"
                      />
                      <AvatarFallback className="rounded-full text-[9px]">
                        {r.name.trim().charAt(0).toUpperCase() || "S"}
                      </AvatarFallback>
                    </Avatar>
                  ),
                })),
              ]}
              onValueChange={(value) =>
                updateFilters({ soldById: value === "ALL" ? null : value })
              }
            />
          )}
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

        {canCreateReconciliation && salesReps.length > 0 && (
          <Link
            href="/sales/reconciliation/new"
            className={buttonVariants({ size: "sm", className: "gap-1.5" })}
          >
            <Plus className="size-4" />
            Create Reconciliation
          </Link>
        )}
      </div>

      <section className="bg-card overflow-hidden rounded-xl border">
        {rows.length === 0 ? (
          <div className="p-6">
            <TableEmptyState title="No cash reconciliation records found." />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table className="min-w-[780px]">
              <TableHeader className="bg-muted/40">
                <TableRow>
                  <TableHead className="px-4 py-3 text-xs font-semibold uppercase">
                    Reconciliation #
                  </TableHead>
                  <TableHead className="px-4 py-3 text-xs font-semibold uppercase">
                    Date
                  </TableHead>
                  <TableHead className="px-4 py-3 text-xs font-semibold uppercase">
                    Sales Rep
                  </TableHead>
                  <TableHead className="px-4 py-3 text-right text-xs font-semibold uppercase">
                    Cash
                  </TableHead>
                  <TableHead className="px-4 py-3 text-right text-xs font-semibold uppercase">
                    Bank Transfer
                  </TableHead>
                  <TableHead className="px-4 py-3 text-right text-xs font-semibold uppercase">
                    Credit
                  </TableHead>
                  <TableHead className="px-4 py-3 text-right text-xs font-semibold uppercase">
                    Total Sales
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow
                    key={row.id}
                    onClick={() =>
                      router.push(`/sales/reconciliation/${row.id}`)
                    }
                    className={`cursor-pointer ${isPending ? "opacity-70" : ""}`}
                  >
                    <TableCell className="px-4 py-3 font-mono font-semibold">
                      <Link
                        href={`/sales/reconciliation/${row.id}`}
                        className="text-primary hover:underline"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {row.recNumber}
                      </Link>
                    </TableCell>
                    <TableCell className="px-4 py-3 font-mono text-xs">
                      {row.date}
                    </TableCell>
                    <TableCell className="px-4 py-3">
                      <div className="flex items-center gap-2 font-medium">
                        <Avatar className="size-7 rounded-full">
                          <AvatarImage
                            src={row.salesRepImage ?? undefined}
                            alt={row.salesRepName}
                            className="rounded-full object-cover"
                          />
                          <AvatarFallback className="rounded-full text-xs">
                            {row.salesRepName.trim().charAt(0).toUpperCase() ||
                              "S"}
                          </AvatarFallback>
                        </Avatar>
                        <span>{row.salesRepName}</span>
                      </div>
                    </TableCell>
                    <TableCell className="px-4 py-3 text-right font-mono text-emerald-600 dark:text-emerald-400">
                      {formatETB(row.cashCollected)}
                    </TableCell>
                    <TableCell className="px-4 py-3 text-right font-mono text-blue-600 dark:text-blue-400">
                      {formatETB(row.bankTotal)}
                    </TableCell>
                    <TableCell className="px-4 py-3 text-right font-mono text-amber-600 dark:text-amber-400">
                      {formatETB(row.creditCollected)}
                    </TableCell>
                    <TableCell className="px-4 py-3 text-right font-mono font-bold">
                      {formatETB(row.totalSales)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </section>
    </div>
  );
}
