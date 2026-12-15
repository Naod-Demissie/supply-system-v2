"use client";

import { useState, useTransition } from "react";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  saveStockCountLineAction,
  completeStockCountAction,
  cancelStockCountAction,
} from "@/features/inventory/actions";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import {
  ClipboardCheck,
  Search,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Loader2,
  Package,
  XCircle,
} from "lucide-react";
import { RecordPageHeader } from "@/components/shared/RecordPageHeader";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatDateOnly } from "@/lib/calendar/date-utils";
import { useCalendarPreference } from "@/components/shared/useCalendarPreference";

interface CountLine {
  id: string;
  batchId: string;
  systemQty: number;
  countedQty: number | null;
  variance: number | null;
  batch: {
    id: string;
    batchNumber: string;
    expiryDate: Date | string;
    product: {
      id: string;
      name?: string;
      genericName?: string;
      brandName: string | null;
      size?: string | null;
      strength?: string | null;
      baseUnitName: string;
      imageUrl?: string | null;
      units?: Array<{
        id: string;
        name: string;
        barcode: string | null;
      }>;
    };
  };
}

interface StockCountWorksheetProps {
  count: {
    id: string;
    number: string;
    status: string;
    startedBy: { name: string; role: string };
    createdAt: Date | string;
    completedAt: Date | string | null;
    lines: CountLine[];
  };
  canManageStock: boolean;
}

type LineState = "idle" | "saving" | "saved" | "failed";

export function StockCountWorksheet({
  count,
  canManageStock,
}: StockCountWorksheetProps) {
  const calendarPreference = useCalendarPreference();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [search, setSearch] = useState("");
  const [lineStatus, setLineStatus] = useState<Record<string, LineState>>({});
  const [lineErrors, setLineErrors] = useState<Record<string, string>>({});
  const [showCompleteDialog, setShowCompleteDialog] = useState(false);
  const [showCancelDialog, setShowCancelDialog] = useState(false);
  const [filterMode, setFilterMode] = useState<"all" | "uncounted" | "discrepancies">("all");

  const [countedValues, setCountedValues] = useState<Record<string, string>>(
    () => {
      const initial: Record<string, string> = {};
      for (const l of count.lines) {
        if (l.countedQty !== null) {
          initial[l.batchId] = String(l.countedQty);
        }
      }
      return initial;
    }
  );

  const isCompleted = count.status === "COMPLETED";

  const handleSaveLine = async (batchId: string, rawValue: string) => {
    if (isCompleted) return;

    const trimmed = rawValue.trim();

    // 1. Clearing count: user deleted the value
    if (trimmed === "") {
      setLineStatus((prev) => ({ ...prev, [batchId]: "saving" }));
      setLineErrors((prev) => {
        const next = { ...prev };
        delete next[batchId];
        return next;
      });

      try {
        const res = await saveStockCountLineAction({
          stockCountId: count.id,
          batchId,
          countedQty: null,
        });

        if (res?.data?.success) {
          setLineStatus((prev) => ({ ...prev, [batchId]: "saved" }));
          toast.info("Count cleared");
          router.refresh();
        } else {
          setLineStatus((prev) => ({ ...prev, [batchId]: "failed" }));
          setLineErrors((prev) => ({
            ...prev,
            [batchId]: res?.serverError || "Failed to clear count",
          }));
        }
      } catch {
        setLineStatus((prev) => ({ ...prev, [batchId]: "failed" }));
        setLineErrors((prev) => ({ ...prev, [batchId]: "Network error" }));
      }
      return;
    }

    // 2. Fractional validation: base units are integers
    if (trimmed.includes(".") || trimmed.includes(",")) {
      setLineStatus((prev) => ({ ...prev, [batchId]: "failed" }));
      const msg = "Fractions not allowed. Base units must be whole numbers.";
      setLineErrors((prev) => ({ ...prev, [batchId]: msg }));
      toast.error(msg);
      return;
    }

    const num = Number(trimmed);
    if (!Number.isInteger(num) || num < 0) {
      setLineStatus((prev) => ({ ...prev, [batchId]: "failed" }));
      const msg = "Please enter a valid non-negative whole number.";
      setLineErrors((prev) => ({ ...prev, [batchId]: msg }));
      toast.error(msg);
      return;
    }

    // 3. Valid integer count (including zero)
    setLineStatus((prev) => ({ ...prev, [batchId]: "saving" }));
    setLineErrors((prev) => {
      const next = { ...prev };
      delete next[batchId];
      return next;
    });

    try {
      const res = await saveStockCountLineAction({
        stockCountId: count.id,
        batchId,
        countedQty: num,
      });

      if (res?.data?.success) {
        setLineStatus((prev) => ({ ...prev, [batchId]: "saved" }));
        router.refresh();
      } else {
        setLineStatus((prev) => ({ ...prev, [batchId]: "failed" }));
        setLineErrors((prev) => ({
          ...prev,
          [batchId]: res?.serverError || "Failed to save count",
        }));
        toast.error(res?.serverError || "Failed to save count");
      }
    } catch {
      setLineStatus((prev) => ({ ...prev, [batchId]: "failed" }));
      setLineErrors((prev) => ({ ...prev, [batchId]: "Failed to save count" }));
      toast.error("Failed to save count");
    }
  };

  const handleCompleteCount = () => {
    setShowCompleteDialog(true);
  };

  const confirmCancelCount = () => {
    startTransition(async () => {
      try {
        const res = await cancelStockCountAction({ stockCountId: count.id });
        if (res?.data?.success) {
          toast.success("Stock count cancelled successfully");
          setShowCancelDialog(false);
          router.push("/inventory/counts");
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

  const confirmCompleteCount = () => {
    startTransition(async () => {
      try {
        const res = await completeStockCountAction({ stockCountId: count.id });
        if (res?.data?.success) {
          toast.success("Stock count completed and variances reconciled");
          setShowCompleteDialog(false);
          router.refresh();
        } else if (res?.serverError) {
          toast.error(res.serverError);
        }
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : "Failed to complete count"
        );
      }
    });
  };

  const totalLines = count.lines.length;
  const countedLines = count.lines.filter((l) => l.countedQty !== null).length;
  const uncountedCount = count.lines.filter((l) => l.countedQty === null).length;
  const discrepancyCount = count.lines.filter(
    (l) => l.countedQty !== null && l.countedQty !== l.systemQty
  ).length;
  const progressPercent =
    totalLines > 0 ? Math.round((countedLines / totalLines) * 100) : 0;

  // Filter lines by status filter and search
  const filteredLines = count.lines.filter((l) => {
    if (filterMode === "uncounted" && l.countedQty !== null) return false;
    if (
      filterMode === "discrepancies" &&
      (l.countedQty === null || l.countedQty === l.systemQty)
    )
      return false;

    if (!search) return true;
    const q = search.toLowerCase();
    const matchesBatch = l.batch.batchNumber.toLowerCase().includes(q);
    const matchesGeneric = (
      l.batch.product.name ??
      l.batch.product.genericName ??
      ""
    )
      .toLowerCase()
      .includes(q);
    const matchesBrand = Boolean(
      l.batch.product.brandName &&
        l.batch.product.brandName.toLowerCase().includes(q)
    );
    return matchesBatch || matchesGeneric || matchesBrand;
  });

  return (
    <div className="space-y-6">
      <RecordPageHeader
        backHref="/inventory/counts"
        backLabel={"Counts"}
        actions={
          !isCompleted && canManageStock ? (
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full sm:w-auto">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowCancelDialog(true)}
                disabled={isPending}
                className="w-full gap-2 text-destructive hover:bg-destructive/10 sm:w-auto"
              >
                <XCircle className="h-4 w-4" />
                {"Cancel Count"}
              </Button>
              <Button
                size="sm"
                onClick={handleCompleteCount}
                disabled={isPending}
                className="w-full gap-2 sm:w-auto"
              >
                <ClipboardCheck className="h-4 w-4" />
                {"Complete & Reconcile"}
              </Button>
            </div>
          ) : undefined
        }
      >
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-foreground font-mono text-xl font-bold">
              {count.number}
            </h1>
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
              {count.status === "COMPLETED"
                ? "Completed"
                : count.status === "CANCELLED"
                  ? "Cancelled"
                  : "In progress"}
            </Badge>
          </div>
          <p className="text-muted-foreground mt-0.5 text-xs">
            {`Started by ${count.startedBy.name} • ${formatDateOnly(count.createdAt, {
                calendar: calendarPreference,
              })}`}
          </p>
        </div>
      </RecordPageHeader>

      {/* Progress & Filters */}
      <div className="bg-card space-y-4 rounded-lg border p-4 shadow-xs">
        <div className="flex flex-col justify-between gap-2 text-sm sm:flex-row sm:items-center">
          <div className="font-medium">
            {`Counting Progress: ${countedLines} / ${totalLines} batches counted (${progressPercent}%)`}
          </div>
          <div className="bg-muted h-2.5 w-full overflow-hidden rounded-full sm:w-48">
            <div
              className="bg-primary h-2.5 rounded-full transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 border-t pt-2 sm:grid-cols-2">
          <div className="space-y-1">
            <label className="text-muted-foreground block text-xs">
              {"Search Worksheet"}
            </label>
            <div className="relative">
              <Search className="text-muted-foreground absolute top-2.5 left-2.5 h-4 w-4" />
              <Input
                type="search"
                placeholder={"Search by product name or batch #..."}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="h-9 w-full pl-8 text-xs border border-input bg-card shadow-2xs"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t pt-3">
          <Button
            type="button"
            variant={filterMode === "all" ? "default" : "outline"}
            size="sm"
            onClick={() => setFilterMode("all")}
            className="h-7 text-xs gap-1.5"
          >
            <span>{"All Batches"}</span>
            <Badge variant="secondary" className="px-1.5 py-0 text-[10px] font-mono">
              {totalLines}
            </Badge>
          </Button>
          <Button
            type="button"
            variant={filterMode === "uncounted" ? "default" : "outline"}
            size="sm"
            onClick={() => setFilterMode("uncounted")}
            className="h-7 text-xs gap-1.5"
          >
            <span>{"Uncounted Only"}</span>
            <Badge variant="secondary" className="px-1.5 py-0 text-[10px] font-mono">
              {uncountedCount}
            </Badge>
          </Button>
          <Button
            type="button"
            variant={filterMode === "discrepancies" ? "default" : "outline"}
            size="sm"
            onClick={() => setFilterMode("discrepancies")}
            className="h-7 text-xs gap-1.5"
          >
            <span>{"Discrepancies Only"}</span>
            <Badge variant="secondary" className="px-1.5 py-0 text-[10px] font-mono">
              {discrepancyCount}
            </Badge>
          </Button>
          {(search || filterMode !== "all") && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 text-xs"
              onClick={() => {
                setSearch("");
                setFilterMode("all");
              }}
            >
              {"Clear filters"}
            </Button>
          )}
        </div>
      </div>

      {/* Count Sheet Table */}
      <div className="bg-card overflow-x-auto rounded-lg border shadow-xs">
        <table className="hidden sm:table w-full min-w-[700px] text-sm">
          <thead className="bg-muted/50 text-muted-foreground border-b text-xs font-semibold uppercase">
            <tr>
              <th className="px-4 py-3 text-left">{"Product"}</th>
              <th className="px-4 py-3 text-left">{"Batch Number"}</th>
              <th className="px-4 py-3 text-left">{"Expiry Date"}</th>
              <th className="px-4 py-3 text-right">{"System Qty"}</th>
              <th className="w-44 px-4 py-3 text-right">{"Counted Qty"}</th>
              <th className="px-4 py-3 text-right">{"Variance"}</th>
            </tr>
          </thead>
          <tbody className="divide-border divide-y">
            {filteredLines.map((line) => {
              const val = countedValues[line.batchId] ?? "";
              const state = lineStatus[line.batchId] || "idle";
              const errorMsg = lineErrors[line.batchId];

              // Distinguish uncounted from 0
              let currentCounted: number | null = null;
              if (val !== "") {
                const parsed = Number(val);
                if (Number.isInteger(parsed) && parsed >= 0) {
                  currentCounted = parsed;
                }
              } else {
                currentCounted = line.countedQty;
              }

              const variance =
                currentCounted !== null
                  ? currentCounted - line.systemQty
                  : null;

              return (
                <tr key={line.id} className="hover:bg-muted/20">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="bg-muted/40 relative size-10 shrink-0 overflow-hidden rounded-md">
                        {line.batch.product.imageUrl ? (
                          <Image
                            src={line.batch.product.imageUrl}
                            alt={
                              line.batch.product.name ??
                              line.batch.product.genericName ??
                              "Product"
                            }
                            fill
                            unoptimized
                            sizes="40px"
                            className="object-cover"
                          />
                        ) : (
                          <div className="text-muted-foreground flex h-full w-full items-center justify-center">
                            <Package className="size-4 opacity-40" />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-foreground font-semibold">
                          {line.batch.product.name ??
                            line.batch.product.genericName}
                        </div>
                        <div className="text-muted-foreground flex gap-1.5 text-xs">
                          {(line.batch.product.size ??
                            line.batch.product.strength) && (
                            <span>
                              {line.batch.product.size ??
                                line.batch.product.strength}
                            </span>
                          )}
                          {line.batch.product.brandName && (
                            <span>• {line.batch.product.brandName}</span>
                          )}
                        </div>
                      </div>
                    </div>
                  </td>

                  <td className="px-4 py-3 font-mono font-medium">
                    {line.batch.batchNumber}
                  </td>

                  <td className="px-4 py-3 text-xs font-medium">
                    {formatDateOnly(line.batch.expiryDate, {
                      calendar: calendarPreference,
                    })}
                  </td>

                  <td className="px-4 py-3 text-right font-mono font-bold">
                    {line.systemQty} {line.batch.product.baseUnitName}
                  </td>

                  <td className="px-4 py-3 text-right">
                    {isCompleted ? (
                      <span className="font-mono font-bold">
                        {line.countedQty !== null
                          ? `${line.countedQty} ${line.batch.product.baseUnitName}`
                          : `— (${"Uncounted"})`}
                      </span>
                    ) : (
                      <div className="space-y-1">
                        <div className="flex items-center justify-end gap-1.5">
                          <Input
                            type="text"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            value={val}
                            onChange={(e) => {
                              const nextVal = e.target.value;
                              setCountedValues((prev) => ({
                                ...prev,
                                [line.batchId]: nextVal,
                              }));
                              if (lineErrors[line.batchId]) {
                                setLineErrors((prev) => {
                                  const c = { ...prev };
                                  delete c[line.batchId];
                                  return c;
                                });
                              }
                            }}
                            onBlur={(e) =>
                              handleSaveLine(line.batchId, e.target.value)
                            }
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                handleSaveLine(line.batchId, val);
                              }
                            }}
                            className={`h-8 w-28 text-right font-mono text-xs ${
                              errorMsg
                                ? "border-destructive ring-destructive ring-1"
                                : ""
                            }`}
                            placeholder={"Uncounted"}
                          />
                          <div className="flex w-5 justify-center">
                            {state === "saving" && (
                              <Loader2 className="text-muted-foreground h-3.5 w-3.5 animate-spin" />
                            )}
                            {state === "saved" && (
                              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                            )}
                            {state === "failed" && (
                              <AlertCircle className="text-destructive h-3.5 w-3.5" />
                            )}
                          </div>
                        </div>
                        {errorMsg ? (
                          <p className="text-destructive text-right text-[10px]">
                            {errorMsg}
                          </p>
                        ) : state === "saved" ? (
                          <p className="text-right text-[10px] text-emerald-600">
                            {"Saved"}
                          </p>
                        ) : null}
                      </div>
                    )}
                  </td>

                  <td className="px-4 py-3 text-right font-mono font-bold">
                    {variance === null ? (
                      <span className="text-muted-foreground text-xs italic">
                        {"Uncounted"}
                      </span>
                    ) : variance === 0 ? (
                      <span className="text-muted-foreground">0</span>
                    ) : variance > 0 ? (
                      <span className="text-emerald-600">+{variance}</span>
                    ) : (
                      <span className="text-destructive">{variance}</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {/* Mobile Card List View (< sm) */}
        <div className="sm:hidden divide-y divide-border">
          {filteredLines.map((line) => {
            const val = countedValues[line.batchId] ?? "";
            const state = lineStatus[line.batchId] || "idle";
            const errorMsg = lineErrors[line.batchId];

            let currentCounted: number | null = null;
            if (val !== "") {
              const parsed = Number(val);
              if (Number.isInteger(parsed) && parsed >= 0) {
                currentCounted = parsed;
              }
            } else {
              currentCounted = line.countedQty;
            }

            const variance =
              currentCounted !== null
                ? currentCounted - line.systemQty
                : null;

            return (
              <div key={line.id} className="p-3 space-y-2.5 bg-card">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-start gap-3">
                    <div className="bg-muted/40 relative size-12 shrink-0 overflow-hidden rounded-md">
                      {line.batch.product.imageUrl ? (
                        <Image
                          src={line.batch.product.imageUrl}
                          alt={
                            line.batch.product.name ??
                            line.batch.product.genericName ??
                            "Product"
                          }
                          fill
                          unoptimized
                          sizes="48px"
                          className="object-cover"
                        />
                      ) : (
                        <div className="text-muted-foreground flex h-full w-full items-center justify-center">
                          <Package className="size-5 opacity-40" />
                        </div>
                      )}
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-semibold text-sm text-foreground">
                        {line.batch.product.name ??
                          line.batch.product.genericName}
                      </h3>
                      <div className="text-muted-foreground text-xs flex gap-1 mt-0.5">
                        {(line.batch.product.size ??
                          line.batch.product.strength) && (
                          <span>
                            {line.batch.product.size ??
                              line.batch.product.strength}
                          </span>
                        )}
                        {line.batch.product.brandName && (
                          <span>• {line.batch.product.brandName}</span>
                        )}
                      </div>
                    </div>
                  </div>
                  <Badge variant="outline" className="font-mono text-xs">
                    {line.batch.batchNumber}
                  </Badge>
                </div>

                <div className="flex items-center justify-between text-xs text-muted-foreground border-y py-1.5 border-dashed">
                  <div>
                    <span>{"Exp:"}{" "}</span>
                    <span className="font-medium text-foreground">
                      {formatDateOnly(line.batch.expiryDate, {
                        calendar: calendarPreference,
                      })}
                    </span>
                  </div>
                  <div>
                    <span>{"System:"}{" "}</span>
                    <span className="font-mono font-bold text-foreground">
                      {line.systemQty} {line.batch.product.baseUnitName}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 pt-1">
                  <div className="text-xs">
                    <span className="text-muted-foreground">{"Variance:"}{" "}</span>
                    {variance === null ? (
                      <span className="text-muted-foreground">—</span>
                    ) : variance === 0 ? (
                      <span className="font-bold text-muted-foreground">0</span>
                    ) : variance > 0 ? (
                      <span className="font-bold text-emerald-600">+{variance}</span>
                    ) : (
                      <span className="font-bold text-destructive">{variance}</span>
                    )}
                  </div>

                  {isCompleted ? (
                    <span className="font-mono font-bold text-sm">
                      {line.countedQty !== null
                        ? `${line.countedQty} ${line.batch.product.baseUnitName}`
                        : "—"}
                    </span>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <Input
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        value={val}
                        onChange={(e) => {
                          const nextVal = e.target.value;
                          setCountedValues((prev) => ({
                            ...prev,
                            [line.batchId]: nextVal,
                          }));
                          if (lineErrors[line.batchId]) {
                            setLineErrors((prev) => {
                              const c = { ...prev };
                              delete c[line.batchId];
                              return c;
                            });
                          }
                        }}
                        onBlur={(e) => handleSaveLine(line.batchId, e.target.value)}
                        className={`h-9 w-28 text-right font-mono text-sm ${
                          errorMsg ? "border-destructive ring-destructive ring-1" : ""
                        }`}
                        placeholder={"Count"}
                      />
                      <div className="flex w-5 justify-center">
                        {state === "saving" && (
                          <Loader2 className="text-muted-foreground h-4 w-4 animate-spin" />
                        )}
                        {state === "saved" && (
                          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                        )}
                        {state === "failed" && (
                          <AlertCircle className="text-destructive h-4 w-4" />
                        )}
                      </div>
                    </div>
                  )}
                </div>
                {errorMsg && (
                  <p className="text-destructive text-[11px] text-right">{errorMsg}</p>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Completion Confirmation Dialog */}
      <Dialog open={showCompleteDialog} onOpenChange={setShowCompleteDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
              <ClipboardCheck className="h-5 w-5" />
              <DialogTitle>{"Complete Stock Count & Reconcile"}</DialogTitle>
            </div>
            <DialogDescription>
              {`Review count summary for worksheet ${count.number} before finalizing reconciliation.`}
            </DialogDescription>
          </DialogHeader>

          <div className="bg-muted/30 space-y-2 rounded-lg border p-3.5 text-xs">
            <div className="flex justify-between">
              <span className="text-muted-foreground">
                {"Total Batches in Count:"}
              </span>
              <span className="font-semibold">{count.lines.length}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">{"Counted Batches:"}</span>
              <span className="font-semibold text-emerald-600">
                {count.lines.filter((l) => l.countedQty !== null).length}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">{"Uncounted Batches:"}</span>
              <span className="font-semibold text-amber-600">
                {count.lines.filter((l) => l.countedQty === null).length}
              </span>
            </div>

            <div className="space-y-1 border-t pt-2">
              <div className="flex justify-between">
                <span className="text-muted-foreground">
                  {"Shortages (Deficits):"}
                </span>
                <span className="text-destructive font-semibold">
                  {`${count.lines.filter(
                      (l) => l.countedQty !== null && l.countedQty < l.systemQty
                    ).length} batches`}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">
                  {"Surpluses (Excess):"}
                </span>
                <span className="font-semibold text-emerald-600">
                  {`${count.lines.filter(
                      (l) => l.countedQty !== null && l.countedQty > l.systemQty
                    ).length} batches`}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">{"Exact Matches:"}</span>
                <span className="text-muted-foreground font-semibold">
                  {`${count.lines.filter(
                      (l) =>
                        l.countedQty !== null && l.countedQty === l.systemQty
                    ).length} batches`}
                </span>
              </div>
            </div>

            {count.lines.filter((l) => l.countedQty === null).length > 0 && (
              <div className="mt-2 flex items-start gap-1.5 rounded border border-amber-200 bg-amber-50 p-2 text-[11px] text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-300">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <span>
                  {`Notice: ${count.lines.filter((l) => l.countedQty === null).length} uncounted batches will be skipped. Stock will only be reconciled for counted batches.`}
                </span>
              </div>
            )}
          </div>

          <DialogFooter className="gap-2 sm:gap-3">
            <Button
              type="button"
              size="sm"
              className=""
              onClick={confirmCompleteCount}
              disabled={isPending}
            >
              {isPending ? "Reconciling..." : "Confirm & Reconcile"}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowCompleteDialog(false)}
              disabled={isPending}
            >
              {"Back to Worksheet"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Cancel Confirmation Dialog */}
      <Dialog open={showCancelDialog} onOpenChange={setShowCancelDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <div className="flex items-center gap-2 text-destructive">
              <XCircle className="h-5 w-5" />
              <DialogTitle>{"Cancel Physical Count?"}</DialogTitle>
            </div>
            <DialogDescription>
              {`Are you sure you want to cancel physical count ${count.number}? Any entered counts will be discarded and no stock movements will be created.`}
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
              onClick={() => setShowCancelDialog(false)}
              disabled={isPending}
            >
              {"Back to Worksheet"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
