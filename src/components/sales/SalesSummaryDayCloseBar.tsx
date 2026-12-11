"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, Lock, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import {
  closeSalesDayAction,
  reopenSalesDayAction,
} from "@/features/sales/summary-actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatETB } from "@/lib/money";

export interface UnreconciledRepItem {
  id: string;
  name: string;
  reconciliationId: string | null;
}

interface SalesSummaryDayCloseBarProps {
  date: string;
  warehouseId?: string;
  status: "OPEN" | "CLOSED";
  closedByName: string | null;
  closedAtIso: string | null;
  countedCashTotal: number | null;
  varianceTotal: number | null;
  canCloseDay: boolean;
  canReopenDay: boolean;
  unreconciledReps: UnreconciledRepItem[];
}

export function SalesSummaryDayCloseBar({
  date,
  warehouseId,
  status,
  closedByName,
  closedAtIso,
  countedCashTotal,
  varianceTotal,
  canCloseDay,
  canReopenDay,
  unreconciledReps,
}: SalesSummaryDayCloseBarProps) {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [closeOpen, setCloseOpen] = useState(false);
  const [closeNotes, setCloseNotes] = useState("");
  const [reopenOpen, setReopenOpen] = useState(false);
  const [reopenReason, setReopenReason] = useState("");

  const isClosed = status === "CLOSED";
  const hasUnreconciled = unreconciledReps.length > 0;

  const handleCloseDay = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const res = await closeSalesDayAction({
        date,
        warehouseId,
        notes: closeNotes.trim() || undefined,
      });
      if (res && "error" in res && res.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Sales day closed");
      setCloseOpen(false);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to close day");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReopenDay = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const res = await reopenSalesDayAction({
        date,
        warehouseId,
        reason: reopenReason,
      });
      if (res && "error" in res && res.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Sales day reopened");
      setReopenOpen(false);
      setReopenReason("");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to reopen day");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <div className="bg-card flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <Badge variant={isClosed ? "default" : "secondary"} className="gap-1">
              {isClosed ? (
                <>
                  <Lock className="size-3" />
                  Day Closed
                </>
              ) : (
                "Open"
              )}
            </Badge>
            {isClosed && closedByName && (
              <span className="text-muted-foreground text-xs">
                Closed by {closedByName}
                {closedAtIso
                  ? ` on ${new Date(closedAtIso).toLocaleString()}`
                  : ""}
              </span>
            )}
            {isClosed && countedCashTotal != null && (
              <span className="text-muted-foreground font-mono text-xs">
                · Counted Cash: {formatETB(countedCashTotal)}
                {varianceTotal != null
                  ? ` · Variance: ${formatETB(varianceTotal)}`
                  : ""}
              </span>
            )}
          </div>

          {!isClosed && hasUnreconciled && (
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-amber-600 dark:text-amber-400">
              <AlertTriangle className="size-3.5 shrink-0" />
              <span>Pending rep cash reconciliation:</span>
              {unreconciledReps.map((rep, idx) => (
                <span key={rep.id}>
                  <Link
                    href={
                      rep.reconciliationId
                        ? `/sales/reconciliation/${rep.reconciliationId}`
                        : `/sales/reconciliation/new?date=${date}&soldById=${rep.id}`
                    }
                    className="font-medium underline"
                  >
                    {rep.name}
                  </Link>
                  {idx < unreconciledReps.length - 1 ? ", " : ""}
                </span>
              ))}
            </div>
          )}

          {!isClosed && !hasUnreconciled && (
            <div className="flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="size-3.5 shrink-0" />
              <span>All sales representatives are reconciled for this day.</span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          {!isClosed && canCloseDay && (
            <Button
              type="button"
              size="sm"
              onClick={() => setCloseOpen(true)}
              disabled={hasUnreconciled || isSubmitting}
              className="gap-1.5"
            >
              <Lock className="size-3.5" />
              Close Day
            </Button>
          )}
          {isClosed && canReopenDay && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setReopenOpen(true)}
              disabled={isSubmitting}
              className="gap-1.5"
            >
              <RotateCcw className="size-3.5" />
              Reopen Day
            </Button>
          )}
        </div>
      </div>

      <Dialog open={closeOpen} onOpenChange={setCloseOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Close Sales Day ({date})</DialogTitle>
            <DialogDescription>
              Closing this day locks the daily sales summary and prevents
              recording or voiding sales for {date}.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCloseDay} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="close-day-notes">Closing Notes (optional)</Label>
              <Input
                id="close-day-notes"
                value={closeNotes}
                onChange={(e) => setCloseNotes(e.target.value)}
                placeholder="Any end-of-day remarks..."
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCloseOpen(false)}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? "Closing..." : "Confirm Close Day"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={reopenOpen} onOpenChange={setReopenOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Reopen Sales Day ({date})</DialogTitle>
            <DialogDescription>
              Reopening allows adjustments or new sales for {date}. Please
              provide a reason for the audit trail.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleReopenDay} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="reopen-day-reason">Reason</Label>
              <Input
                id="reopen-day-reason"
                value={reopenReason}
                onChange={(e) => setReopenReason(e.target.value)}
                placeholder="e.g. Missed invoice correction"
                minLength={3}
                required
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setReopenOpen(false)}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? "Reopening..." : "Confirm Reopen"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
