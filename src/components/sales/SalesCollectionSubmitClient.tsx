"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { collectCreditPaymentAction } from "@/features/customers/actions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { toast } from "sonner";
import { TableEmptyState } from "@/components/shared/TableEmptyState";

export function SalesCollectionSubmitClient({
  customers,
}: {
  customers: Array<{ id: string; businessName: string; balance: string }>;
}) {
  const router = useRouter();
  const [customerId, setCustomerId] = useState(customers[0]?.id ?? "");
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<"CASH" | "BANK_TRANSFER">("CASH");
  const [reference, setReference] = useState("");
  const [busy, setBusy] = useState(false);

  const selected = customers.find((c) => c.id === customerId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await collectCreditPaymentAction({
        creditAccountId: customerId,
        amount: Number(amount) || 0,
        method,
        reference: reference || undefined,
      });
      if (res?.serverError) {
        toast.error(res.serverError);
        return;
      }
      toast.success("Payment collected");
      setAmount("");
      setReference("");
      router.refresh();
    } catch {
      toast.error("Failed to collect payment");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Collect Credit Payment</CardTitle>
      </CardHeader>
      <CardContent>
        {customers.length === 0 ? (
          <TableEmptyState title="No customers with open balances." />
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Customer</Label>
              <Select value={customerId} onValueChange={(v) => setCustomerId(v ?? "")}>
                <SelectTrigger>
                  <SelectValue>
                    {selected
                      ? `${selected.businessName} (Bal: ${Number(selected.balance).toFixed(2)} ETB)`
                      : ""}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {customers.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.businessName} (Bal: {Number(c.balance).toFixed(2)} ETB)
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>
                Amount (ETB){selected ? ` — Max ${Number(selected.balance).toFixed(2)}` : ""}
              </Label>
              <Input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Method</Label>
              <Select
                value={method}
                onValueChange={(v) => setMethod((v as "CASH" | "BANK_TRANSFER") ?? "CASH")}
              >
                <SelectTrigger>
                  <SelectValue>
                    {method === "CASH" ? "Cash" : "Bank Transfer"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="CASH">Cash</SelectItem>
                  <SelectItem value="BANK_TRANSFER">Bank Transfer</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {method === "BANK_TRANSFER" && (
              <div className="space-y-1.5">
                <Label>Bank Reference *</Label>
                <Input
                  required
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                />
              </div>
            )}
            <Button type="submit" disabled={busy} className="w-full">
              {busy ? "Recording..." : "Record Collection"}
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
