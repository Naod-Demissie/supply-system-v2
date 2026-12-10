"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { createSalesCashReconciliation } from "@/features/sales/reconciliation-actions";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
  todayDate: string;
  defaultRepId: string;
}

export function ReconciliationListClient({
  rows,
  salesReps,
  canSwitchRep,
  canCreateReconciliation,
  todayDate,
  defaultRepId,
}: ReconciliationListClientProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const [createOpen, setCreateOpen] = useState(false);
  const [createDate, setCreateDate] = useState(todayDate);
  const [createRepId, setCreateRepId] = useState(defaultRepId);
  const [isSaving, setIsSaving] = useState(false);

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

  const selectedCreateRep = salesReps.find((r) => r.id === createRepId);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createRepId || !createDate) return;
    setIsSaving(true);
    try {
      const res = await createSalesCashReconciliation({
        salesRepId: createRepId,
        date: createDate,
      });
      if (res && "error" in res && res.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Cash reconciliation created");
      setCreateOpen(false);
      if (res && "id" in res && res.id) {
        router.push(`/sales/reconciliation/${res.id}`);
      } else {
        router.refresh();
      }
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to create reconciliation"
      );
    } finally {
      setIsSaving(false);
    }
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
                ...salesReps.map((r) => ({ value: r.id, label: r.name })),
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
          <Button
            type="button"
            size="sm"
            onClick={() => setCreateOpen(true)}
            className="gap-1.5"
          >
            <Plus className="size-4" />
            Create Reconciliation
          </Button>
        )}
      </div>

      <section className="bg-card overflow-hidden rounded-xl border">
        {rows.length === 0 ? (
          <div className="p-6">
            <TableEmptyState title="No cash reconciliation records found." />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-sm">
              <thead className="bg-muted/40 text-muted-foreground border-b text-left text-xs font-semibold uppercase">
                <tr>
                  <th className="px-4 py-3">Reconciliation #</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Sales Rep</th>
                  <th className="px-4 py-3 text-right">Cash</th>
                  <th className="px-4 py-3 text-right">Bank Transfer</th>
                  <th className="px-4 py-3 text-right">Credit</th>
                  <th className="px-4 py-3 text-right">Total Sales</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {rows.map((row) => (
                  <tr
                    key={row.id}
                    onClick={() =>
                      router.push(`/sales/reconciliation/${row.id}`)
                    }
                    className={`cursor-pointer transition-colors hover:bg-muted/30 ${
                      isPending ? "opacity-70" : ""
                    }`}
                  >
                    <td className="px-4 py-3 font-mono font-semibold">
                      <Link
                        href={`/sales/reconciliation/${row.id}`}
                        className="text-primary hover:underline"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {row.recNumber}
                      </Link>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">{row.date}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2 font-medium">
                        <Avatar size="sm" className="size-7">
                          <AvatarImage
                            src={row.salesRepImage ?? undefined}
                            alt=""
                          />
                          <AvatarFallback>
                            {row.salesRepName.trim().charAt(0).toUpperCase() ||
                              "S"}
                          </AvatarFallback>
                        </Avatar>
                        <span>{row.salesRepName}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-emerald-600 dark:text-emerald-400">
                      {formatETB(row.cashCollected)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-blue-600 dark:text-blue-400">
                      {formatETB(row.bankTotal)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-amber-600 dark:text-amber-400">
                      {formatETB(row.creditCollected)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-bold">
                      {formatETB(row.totalSales)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Create Cash Reconciliation</DialogTitle>
            <DialogDescription>
              Select a sales representative and date to populate their daily
              cash reconciliation record.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="rec-create-date">Date</Label>
              <Input
                id="rec-create-date"
                type="date"
                value={createDate}
                onChange={(e) => setCreateDate(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="rec-create-rep">Sales Representative</Label>
              <Select
                value={createRepId}
                onValueChange={(v) => setCreateRepId(v ?? "")}
              >
                <SelectTrigger id="rec-create-rep" className="w-full">
                  <SelectValue placeholder="Select sales rep">
                    <span>{selectedCreateRep?.name ?? "Select sales rep"}</span>
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {salesReps.map((rep) => (
                    <SelectItem key={rep.id} value={rep.id}>
                      {rep.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateOpen(false)}
                disabled={isSaving}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSaving}>
                {isSaving ? "Creating..." : "Create Reconciliation"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
