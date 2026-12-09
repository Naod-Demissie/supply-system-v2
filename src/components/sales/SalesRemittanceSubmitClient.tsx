"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { submitCashRemittanceAction } from "@/features/field-workflow/actions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { TableEmptyState } from "@/components/shared/TableEmptyState";
import { useCalendarPreference } from "@/components/shared/useCalendarPreference";
import { formatDateOnly } from "@/lib/calendar/date-utils";
import { formatETB } from "@/lib/money";

export function SalesRemittanceSubmitClient({
  bankAccounts,
  remittances,
  fieldDayId,
}: {
  bankAccounts: Array<{ id: string; name: string; bankName: string | null }>;
  remittances: Array<{
    id: string;
    number: string;
    amount: string;
    status: string;
    depositedAt: string;
  }>;
  fieldDayId?: string;
}) {
  const router = useRouter();
  const locale = "en" as "en" | "am";
  const calendarPreference = useCalendarPreference();
  const [bankAccountId, setBankAccountId] = useState(bankAccounts[0]?.id ?? "");
  const [amount, setAmount] = useState("");
  const [reference, setReference] = useState("");
  const [busy, setBusy] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const selectedBankAccount = bankAccounts.find((account) => account.id === bankAccountId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await submitCashRemittanceAction({
        bankAccountId,
        amount: Number(amount) || 0,
        reference: reference || undefined,
        depositedAt: new Date().toISOString(),
        fieldDayId,
      });
      if (res?.serverError) {
        toast.error(res.serverError);
        return;
      }
      toast.success("Cash remittance submitted");
      setAmount("");
      setReference("");
      setDialogOpen(false);
      router.refresh();
    } catch {
      toast.error("Failed to submit remittance");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="text-base">{"Recent Remittances"}</CardTitle>
          <Button
            type="button"
            onClick={() => setDialogOpen(true)}
            disabled={bankAccounts.length === 0}
            className="w-full sm:w-auto"
          >
            {"Submit Remittance"}
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          {remittances.length === 0 ? (
            <TableEmptyState title={"No remittances yet."} />
          ) : (
            <>
              <div className="hidden overflow-x-auto rounded-lg border md:block">
                <table className="w-full min-w-[36rem] text-sm">
                  <thead className="border-b bg-muted/40 text-left text-xs uppercase text-muted-foreground">
                    <tr>
                      <th className="px-4 py-3">
                        {"Ref #"}
                      </th>
                      <th className="px-4 py-3">{"Date"}</th>
                      <th className="px-4 py-3 text-right">
                        {"Amount"}
                      </th>
                      <th className="px-4 py-3">{"Status"}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {remittances.map((r) => (
                      <tr key={r.id} className="hover:bg-muted/30">
                        <td className="px-4 py-3 font-medium">{r.number}</td>
                        <td className="px-4 py-3">
                          {formatDateOnly(new Date(r.depositedAt), {
                            calendar: calendarPreference,
                            locale,
                            style: "short",
                          })}
                        </td>
                        <td className="px-4 py-3 text-right font-semibold">
                          {formatETB(r.amount, locale)}
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant="outline">{r.status}</Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="space-y-3 p-3 md:hidden">
                {remittances.map((r) => (
                  <div
                    key={r.id}
                    className="space-y-3 rounded-lg border bg-card p-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="break-all font-medium">{r.number}</p>
                        <p className="text-muted-foreground mt-1 text-xs">
                          {formatDateOnly(new Date(r.depositedAt), {
                            calendar: calendarPreference,
                            locale,
                            style: "short",
                          })}
                        </p>
                      </div>
                      <Badge variant="outline">{r.status}</Badge>
                    </div>
                    <div className="border-t pt-2">
                      <p className="text-muted-foreground text-xs">
                        {"Amount"}
                      </p>
                      <p className="mt-1 font-semibold">
                        {formatETB(r.amount, locale)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
          {bankAccounts.length === 0 && (
            <p className="border-t px-4 py-3 text-sm text-muted-foreground">
              {"No active bank accounts configured."}
            </p>
          )}
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{"Submit Remittance"}</DialogTitle>
            <DialogDescription>
              {"Submit a bank deposit and review your recent remittances."}
            </DialogDescription>
          </DialogHeader>
          {bankAccounts.length === 0 ? (
            <TableEmptyState title={"No active bank accounts configured."} />
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="remittance-bank-account">
                  {"Bank Account"}
                </Label>
                <Select
                  value={bankAccountId}
                  onValueChange={(v) => setBankAccountId(v ?? "")}
                >
                  <SelectTrigger id="remittance-bank-account">
                    <SelectValue>
                      {selectedBankAccount
                        ? `${selectedBankAccount.bankName ?? "Bank"} — ${selectedBankAccount.name}`
                        : ""}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {bankAccounts.map((b) => (
                      <SelectItem key={b.id} value={b.id}>
                        {b.bankName ?? "Bank"} — {b.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="remittance-amount">
                  {"Deposited Amount (ETB)"}
                </Label>
                <Input
                  id="remittance-amount"
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="remittance-reference">
                  {"Deposit Slip / Reference"}
                </Label>
                <Input
                  id="remittance-reference"
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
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
                <Button
                  type="submit"
                  disabled={busy}
                  className="w-full sm:w-auto"
                >
                  {busy ? "Submitting..." : "Submit Remittance"}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
