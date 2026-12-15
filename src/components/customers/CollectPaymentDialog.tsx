"use client";

import React, { useState, useTransition } from "react";
import { toast } from "sonner";
import { PaymentMethod } from "@prisma/client";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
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
  Banknote,
  Building,
} from "lucide-react";
import { collectCreditPaymentAction } from "@/features/customers/actions";
import {
  BankAccountSelect,
  type BankAccountSelectItem,
} from "@/components/sales/BankAccountSelect";
import { ChekiVerifyCard } from "@/components/payments/ChekiVerifyCard";
import type { ChekiVerifyResult } from "@/lib/cheki";

export interface CollectPaymentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  account: {
    id: string;
    name: string;
    balance: string | number;
  };
  bankAccounts?: BankAccountSelectItem[];
  onSuccess: () => void;
}

export function CollectPaymentDialog({
  open,
  onOpenChange,
  account,
  bankAccounts = [],
  onSuccess,
}: CollectPaymentDialogProps) {

  const [amount, setAmount] = useState<string>(
    Number(account.balance).toFixed(2)
  );
  const [method, setMethod] = useState<PaymentMethod>(PaymentMethod.CASH);
  const [bankAccountId, setBankAccountId] = useState<string>(
    bankAccounts[0]?.id ?? ""
  );
  const [reference, setReference] = useState<string>("");
  const [chekiResult, setChekiResult] = useState<ChekiVerifyResult | null>(null);
  const [notes, setNotes] = useState<string>("");
  const [isPending, startTransition] = useTransition();

  const handleCollect = () => {
    const numAmount = parseFloat(amount);
    if (isNaN(numAmount) || numAmount < 0.01 || Math.round(numAmount * 100) !== Number((numAmount * 100).toFixed(6))) {
      toast.error("Please enter a valid amount greater than zero.");
      return;
    }

    startTransition(async () => {
      const res = await collectCreditPaymentAction({
        creditAccountId: account.id,
        amount: numAmount,
        method: method as "CASH" | "BANK_TRANSFER",
        bankAccountId:
          method === "BANK_TRANSFER" && bankAccountId
            ? bankAccountId
            : undefined,
        chekiVerified:
          method === "BANK_TRANSFER" ? Boolean(chekiResult?.verified) : undefined,
        reference: reference.trim() || undefined,
        notes: notes.trim() || undefined,
      });

      if (!res?.data?.payment) {
        toast.error(res?.serverError || "Failed to collect payment.");
        return;
      }

      toast.success("Payment collected successfully.");
      onOpenChange(false);
      onSuccess();
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{"Collect Debt Payment"}</DialogTitle>
          <p className="text-xs text-muted-foreground">
            {"Current Balance"}:{" "}
            <strong className="text-foreground font-mono">
              ETB {Number(account.balance).toFixed(2)}
            </strong>
          </p>
        </DialogHeader>

        <div className="space-y-4 py-2 text-xs">
          <div>
            <Label className="text-xs" required>{"Payment Amount (ETB)"}</Label>
            <Input
              type="number"
              step="0.01"
              min="0.01"
              placeholder="0.00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="mt-1 h-9 font-mono"
            />
          </div>

          <div>
            <Label className="text-xs" required>{"Payment Method"}</Label>
            <Select value={method} onValueChange={(val) => val && setMethod(val as PaymentMethod)}>
              <SelectTrigger className="w-full mt-1 h-9">
                <SelectValue>
                  {method === "CASH" ? "Cash" : "Bank Transfer"}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="CASH">
                  <span className="flex items-center gap-1.5">
                    <Banknote className="h-4 w-4 text-emerald-600" />
                    {"Cash"}
                  </span>
                </SelectItem>
                <SelectItem value="BANK_TRANSFER">
                  <span className="flex items-center gap-1.5">
                    <Building className="h-4 w-4 text-violet-600" />
                    {"Bank Transfer"}
                  </span>
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          {method === "BANK_TRANSFER" && (
            <div className="space-y-3">
              {bankAccounts.length > 0 ? (
                <>
                  <div>
                    <Label className="text-xs" required>
                      {"Receiving Bank Account"}
                    </Label>
                    <div className="mt-1">
                      <BankAccountSelect
                        accounts={bankAccounts}
                        value={bankAccountId}
                        onValueChange={(v) => {
                          setBankAccountId(v);
                          setChekiResult(null);
                        }}
                      />
                    </div>
                  </div>
                  <ChekiVerifyCard
                    bankAccount={
                      bankAccounts.find((a) => a.id === bankAccountId) ?? null
                    }
                    reference={reference}
                    onReferenceChange={setReference}
                    expectedAmount={parseFloat(amount) || undefined}
                    result={chekiResult}
                    onResultChange={setChekiResult}
                    referenceLabel="Payment Reference / Receipt # *"
                    compact
                  />
                </>
              ) : (
                <div>
                  <Label className="text-xs" required>{"Payment Reference / Receipt #"}</Label>
                  <Input
                    placeholder="e.g. CBE Transaction Ref"
                    value={reference}
                    onChange={(e) => setReference(e.target.value)}
                    className="mt-1 h-9 font-mono text-xs"
                  />
                </div>
              )}
            </div>
          )}

          <div>
            <Label className="text-xs">{"Notes"}</Label>
            <Input
              placeholder="e.g. Partial settlement"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="mt-1 h-9 text-xs"
            />
          </div>
        </div>

        <DialogFooter className="flex flex-col sm:flex-row sm:justify-end gap-2">
          <Button
            type="button"
            size="sm"
            onClick={handleCollect}
            disabled={isPending}
            className="w-full sm:w-auto"
          >
            {isPending ? "Saving..." : "Confirm & Record Payment"}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onOpenChange(false)}
            disabled={isPending}
            className="w-full sm:w-auto"
          >
            {"Cancel"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
