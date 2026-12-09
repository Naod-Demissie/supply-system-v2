"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ClipboardCheck, Eye, XCircle } from "lucide-react";
import { TableRowActions } from "@/components/shared/TableRowActions";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { toast } from "sonner";
import { cancelStockCountAction } from "@/features/inventory/actions";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { InventoryRecordsTable, type TableSortState } from "@/components/inventory/InventoryRecordsTable";
import { TableSortHeader } from "@/components/shared/TableSortHeader";
import { StartCountButton } from "@/components/inventory/StartCountButton";
import { InventoryNavTabs } from "@/components/inventory/InventoryNavTabs";
import { InventoryTabHeader } from "@/components/inventory/InventoryTabHeader";
import {
  InventorySummaryCards,
  type InventorySummaryData,
} from "@/components/inventory/InventorySummaryCards";
import { formatEatDateTime } from "@/lib/calendar/date-utils";
import { useCalendarPreference } from "@/components/shared/useCalendarPreference";

interface StockCount {
  id: string;
  number: string;
  createdAt: Date;
  status: string;
  startedBy: { name: string };
  _count: { lines: number };
}

interface Category {
  id: string;
  name: string;
}

interface StockCountsViewProps {
  counts: StockCount[];
  categories: Category[];
  warehouseId: string;
  canCount: boolean;
  summary: InventorySummaryData;
  isCashier: boolean;
}

export function StockCountsView({
  counts,
  categories,
  warehouseId,
  canCount,
  summary,
  isCashier,
}: StockCountsViewProps) {
  const router = useRouter();
  const calendarPreference = useCalendarPreference();
  const [isPending, startTransition] = useTransition();
  const [cancelTargetCount, setCancelTargetCount] = useState<StockCount | null>(null);

  const confirmCancelCount = () => {
    if (!cancelTargetCount) return;
    startTransition(async () => {
      try {
        const res = await cancelStockCountAction({ stockCountId: cancelTargetCount.id });
        if (res?.data?.success) {
          toast.success("Stock count cancelled successfully");
          setCancelTargetCount(null);
          router.refresh();
        } else if (res?.serverError) {
          toast.error(res.serverError);
        }
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : "Failed to cancel stock count"
        );
      }
    });
  };

  const getCountStatusLabel = (status: string) => {
    switch (status) {
      case "COMPLETED":
        return "Completed";
      case "CANCELLED":
        return "Cancelled";
      case "IN_PROGRESS":
      default:
        return "In progress";
    }
  };

  const stockCountSortResolvers = {
    number: (count: StockCount) => count.number,
    createdAt: (count: StockCount) => new Date(count.createdAt).getTime(),
    startedBy: (count: StockCount) => count.startedBy.name,
    lines: (count: StockCount) => count._count.lines,
    status: (count: StockCount) => count.status,
  };

  return (
    <div className="w-full space-y-6">
      <InventoryTabHeader tabKey="physicalStockCount" />
      <InventorySummaryCards {...summary} isCashier={isCashier} />
      <InventoryNavTabs />
      <div className="py-4">
        <InventoryRecordsTable
          rows={counts}
          searchPlaceholder={"Search count number or staff..."}
          getSearchText={(count) =>
            `${count.number} ${count.startedBy.name} ${count.status} ${getCountStatusLabel(count.status)}`
          }
          filterLabel={"Count status"}
          filterOptions={[
            { value: "ALL", label: "All count statuses" },
            { value: "IN_PROGRESS", label: "In progress" },
            { value: "COMPLETED", label: "Completed" },
            { value: "CANCELLED", label: "Cancelled" },
          ]}
          getFilterValue={(count) => count.status}
          emptyMessage={"No stock counts have been conducted for this warehouse yet."}
          noMatchMessage={"No records match your search or filters."}
          resetLabel={"Reset"}
          actionComponent={
            canCount ? (
              <StartCountButton warehouseId={warehouseId} categories={categories} />
            ) : undefined
          }
          sortResolvers={stockCountSortResolvers}
          renderTable={(pageRows, sortState?: TableSortState) => (
            <>
              {/* Desktop Table View */}
              <div className="hidden md:block bg-card overflow-x-auto rounded-lg border shadow-xs">
                <table className="w-full min-w-[700px] text-sm">
                  <thead className="bg-muted/40 text-muted-foreground border-b text-xs font-semibold">
                    <tr>
                      <th className="px-4 py-3 text-left">
                        {sortState ? (
                          <TableSortHeader
                            field="number"
                            title={"Count Reference"}
                            activeField={sortState.sortBy}
                            direction={sortState.sortDirection}
                            onSort={sortState.changeSort}
                          />
                        ) : (
                          "Count Reference"
                        )}
                      </th>
                      <th className="px-4 py-3 text-left">
                        {sortState ? (
                          <TableSortHeader
                            field="createdAt"
                            title={"Started At"}
                            activeField={sortState.sortBy}
                            direction={sortState.sortDirection}
                            onSort={sortState.changeSort}
                          />
                        ) : (
                          "Started At"
                        )}
                      </th>
                      <th className="px-4 py-3 text-left">
                        {sortState ? (
                          <TableSortHeader
                            field="startedBy"
                            title={"Started By"}
                            activeField={sortState.sortBy}
                            direction={sortState.sortDirection}
                            onSort={sortState.changeSort}
                          />
                        ) : (
                          "Started By"
                        )}
                      </th>
                      <th className="px-4 py-3 text-center">
                        {sortState ? (
                          <TableSortHeader
                            field="lines"
                            title={"Batches Tracked"}
                            activeField={sortState.sortBy}
                            direction={sortState.sortDirection}
                            onSort={sortState.changeSort}
                          />
                        ) : (
                          "Batches Tracked"
                        )}
                      </th>
                      <th className="px-4 py-3 text-center">
                        {sortState ? (
                          <TableSortHeader
                            field="status"
                            title={"Status"}
                            activeField={sortState.sortBy}
                            direction={sortState.sortDirection}
                            onSort={sortState.changeSort}
                          />
                        ) : (
                          "Status"
                        )}
                      </th>
                      <th className="px-4 py-3 text-right">{"Actions"}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-border divide-y">
                    {pageRows.map((count) => {
                      const isCompleted = count.status === "COMPLETED";
                      return (
                        <tr key={count.id} className="hover:bg-muted/20">
                          <td className="px-4 py-3 font-mono font-bold">
                            <Link
                              href={`/inventory/counts/${count.id}`}
                              className="text-primary hover:underline"
                            >
                              {count.number}
                            </Link>
                          </td>
                          <td className="px-4 py-3 text-xs">
                            {formatEatDateTime(count.createdAt, true, {
                              calendar: calendarPreference,
                            })}
                          </td>
                          <td className="px-4 py-3 text-xs font-medium">
                            {count.startedBy.name}
                          </td>
                          <td className="px-4 py-3 text-center font-mono">
                            {count._count.lines}
                          </td>
                          <td className="px-4 py-3 text-center">
                            <Badge
                              variant={
                                count.status === "COMPLETED"
                                  ? "outline"
                                  : count.status === "CANCELLED"
                                    ? "destructive"
                                    : "default"
                              }
                              className={
                                isCompleted
                                  ? "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                                  : ""
                              }
                            >
                              {getCountStatusLabel(count.status)}
                            </Badge>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <TableRowActions>
                              <DropdownMenuItem
                                onClick={() =>
                                  router.push(`/inventory/counts/${count.id}`)
                                }
                              >
                                {count.status === "IN_PROGRESS" ? (
                                  <ClipboardCheck />
                                ) : (
                                  <Eye />
                                )}
                                {count.status === "IN_PROGRESS"
                                  ? "Continue Counting"
                                  : "View Worksheet"}
                              </DropdownMenuItem>
                              {count.status === "IN_PROGRESS" && canCount && (
                                <DropdownMenuItem
                                  variant="destructive"
                                  onClick={() => setCancelTargetCount(count)}
                                >
                                  <XCircle className="text-destructive" />
                                  {"Cancel Count"}
                                </DropdownMenuItem>
                              )}
                            </TableRowActions>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Card View (down to 360px) */}
              <div className="md:hidden space-y-3">
                {pageRows.map((count) => {
                  const isCompleted = count.status === "COMPLETED";
                  return (
                    <div
                      key={count.id}
                      className="bg-card space-y-3 rounded-lg border p-4 shadow-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <Link
                            href={`/inventory/counts/${count.id}`}
                            className="font-mono text-base font-bold text-primary hover:underline block"
                          >
                            {count.number}
                          </Link>
                          <div className="text-xs text-muted-foreground mt-0.5">
                            {`By ${count.startedBy.name}`}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <Badge
                            variant={
                              count.status === "COMPLETED"
                                ? "outline"
                                : count.status === "CANCELLED"
                                  ? "destructive"
                                  : "default"
                            }
                            className={
                              isCompleted
                                ? "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                                : ""
                            }
                          >
                            {getCountStatusLabel(count.status)}
                          </Badge>
                          <TableRowActions>
                            <DropdownMenuItem
                              onClick={() =>
                                router.push(`/inventory/counts/${count.id}`)
                              }
                            >
                              {count.status === "IN_PROGRESS" ? (
                                <ClipboardCheck />
                              ) : (
                                <Eye />
                              )}
                              {count.status === "IN_PROGRESS"
                                ? "Continue Counting"
                                : "View Worksheet"}
                            </DropdownMenuItem>
                          </TableRowActions>
                        </div>
                      </div>

                      <div className="bg-muted/30 flex items-center justify-between rounded p-2.5 text-xs">
                        <span className="text-muted-foreground text-[10px] uppercase font-semibold">
                          {"Batches Tracked"}
                        </span>
                        <span className="font-mono font-bold text-foreground">
                          {count._count.lines}
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-xs text-muted-foreground border-t pt-1">
                        <span>{"Started At"}</span>
                        <span>
                          {formatEatDateTime(count.createdAt, true, {
                            calendar: calendarPreference,
                          })}
                        </span>
                      </div>

                      <div className="border-t pt-2">
                        <Link href={`/inventory/counts/${count.id}`}>
                          <Button variant="outline" size="sm" className="w-full gap-2">
                            {count.status === "IN_PROGRESS" ? (
                              <ClipboardCheck className="size-4" />
                            ) : (
                              <Eye className="size-4" />
                            )}
                            {count.status === "IN_PROGRESS"
                              ? "Continue Counting"
                              : "View Worksheet"}
                          </Button>
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        />
      </div>

      {/* Cancel Confirmation Dialog */}
      <Dialog
        open={Boolean(cancelTargetCount)}
        onOpenChange={(open) => {
          if (!open) setCancelTargetCount(null);
        }}
      >
        <DialogContent className="sm:max-w-md font-sans">
          <DialogHeader>
            <div className="flex items-center gap-2 text-destructive">
              <XCircle className="h-5 w-5" />
              <DialogTitle>{"Cancel Physical Count?"}</DialogTitle>
            </div>
            <DialogDescription>
              {`Are you sure you want to cancel physical count ${cancelTargetCount?.number || ""}? Any entered counts will be discarded and no stock movements will be created.`}
            </DialogDescription>
          </DialogHeader>

          <DialogFooter className="gap-2 sm:gap-3">
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={confirmCancelCount}
              disabled={isPending}
            >
              {isPending ? "Cancelling..." : "Yes, Cancel Count"}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setCancelTargetCount(null)}
              disabled={isPending}
            >
              {"Cancel"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
