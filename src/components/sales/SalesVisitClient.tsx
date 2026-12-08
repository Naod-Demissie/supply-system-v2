"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { completeVisitAction } from "@/features/field/actions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button, buttonVariants } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { VisitOutcome } from "@prisma/client";
import { toast } from "sonner";
import { ShoppingCart } from "lucide-react";

export function SalesVisitClient({
  visit,
}: {
  visit: {
    id: string;
    customerId: string;
    customerName: string;
    customerPhone: string;
    outcome: VisitOutcome | null;
    notes: string | null;
  };
}) {
  const router = useRouter();
  const [outcome, setOutcome] = useState<VisitOutcome>(
    visit.outcome ?? "NO_SALE"
  );
  const [notes, setNotes] = useState(visit.notes ?? "");
  const [busy, setBusy] = useState(false);

  const handleComplete = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await completeVisitAction({
        visitId: visit.id,
        outcome,
        notes,
      });
      if (res?.serverError) {
        toast.error(res.serverError);
        return;
      }
      toast.success("Visit logged");
      router.push("/dashboard");
      router.refresh();
    } catch {
      toast.error("Failed to complete visit");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{visit.customerName}</CardTitle>
          <p className="text-xs text-muted-foreground">{visit.customerPhone}</p>
        </CardHeader>
        <CardContent className="space-y-4">
          <Link
            href={`/sales/new?customerId=${visit.customerId}&visitId=${visit.id}`}
            className={buttonVariants({ className: "w-full" })}
          >
            <ShoppingCart className="mr-1.5 h-4 w-4" />
            Record Sale for This Customer
          </Link>

          <form onSubmit={handleComplete} className="space-y-3 border-t pt-4">
            <div className="space-y-1.5">
              <Label>Visit Outcome</Label>
              <Select
                value={outcome}
                onValueChange={(v) =>
                  setOutcome((v as VisitOutcome) ?? "NO_SALE")
                }
              >
                <SelectTrigger>
                  <SelectValue>
                    {outcome === "SALE"
                      ? "Sale Recorded"
                      : outcome === "NO_SALE"
                        ? "No Sale"
                        : outcome === "FOLLOW_UP"
                          ? "Follow Up"
                          : "Shop Closed"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="SALE">Sale Recorded</SelectItem>
                  <SelectItem value="NO_SALE">No Sale</SelectItem>
                  <SelectItem value="FOLLOW_UP">Follow Up</SelectItem>
                  <SelectItem value="CLOSED_PREMISES">Shop Closed</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Notes</Label>
              <Input value={notes} onChange={(e) => setNotes(e.target.value)} />
            </div>
            <Button type="submit" variant="outline" disabled={busy} className="w-full">
              {busy ? "Saving..." : "Complete Visit"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
