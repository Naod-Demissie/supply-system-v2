"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { submitDayCloseAction } from "@/features/field-workflow/actions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { formatETB } from "@/lib/money";

export function SalesDayCloseClient({
  fieldDayId,
  existing,
}: {
  fieldDayId: string | null;
  existing: {
    status: string;
    expectedCash: string;
    remittedCash: string;
    cashVariance: string;
  } | null;
}) {
  const router = useRouter();
  const locale = "en" as "en" | "am";
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fieldDayId) return;
    setBusy(true);
    try {
      const res = await submitDayCloseAction({ fieldDayId, notes });
      if (res?.serverError) {
        toast.error(res.serverError);
        return;
      }
      toast.success("Day close submitted");
      setDialogOpen(false);
      router.refresh();
    } catch {
      toast.error("Failed to submit day close");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
        <CardTitle className="text-base">{"End of Day Reconciliation"}</CardTitle>
        {existing && <Badge variant="outline">{existing.status}</Badge>}
      </CardHeader>
      <CardContent className="space-y-4">
        {!fieldDayId ? (
          <p className="text-sm text-muted-foreground">
            {"You have not checked in today."}
          </p>
        ) : (
          <>
            {existing && (
              <div className="space-y-1 rounded-md border p-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">
                    {"Expected Cash"}
                  </span>
                  <span>{formatETB(existing.expectedCash, locale)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">
                    {"Remitted Cash"}
                  </span>
                  <span>{formatETB(existing.remittedCash, locale)}</span>
                </div>
                <div className="flex justify-between font-semibold">
                  <span>{"Variance"}</span>
                  <span>{formatETB(existing.cashVariance, locale)}</span>
                </div>
              </div>
            )}
            <Button
              type="button"
              onClick={() => setDialogOpen(true)}
              className="w-full sm:w-auto"
            >
              {"Submit Day Close"}
            </Button>
          </>
        )}
      </CardContent>
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{"Day Close"}</DialogTitle>
            <DialogDescription>
              {"Reconcile and submit the closing report for today's field day."}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="day-close-notes">{"Notes"}</Label>
              <Input
                id="day-close-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
                disabled={busy}
              >
                {"Cancel"}
              </Button>
              <Button type="submit" disabled={busy} className="w-full sm:w-auto">
                {busy ? "Submitting..." : "Submit Day Close"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
