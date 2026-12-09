"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createOfficeSaleAction } from "@/features/field-workflow/actions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label, RequiredMark } from "@/components/ui/label";
import { formatETB, formatNumber } from "@/lib/money";
import { Combobox } from "@/components/ui/combobox";
import { RecordPageHeader } from "@/components/shared/RecordPageHeader";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PaymentMethod } from "@prisma/client";
import { toast } from "sonner";
import { Plus, Trash2, ShoppingBag } from "lucide-react";

interface ProductOption {
  id: string;
  name: string;
  units: Array<{ id: string; name: string; defaultPrice: string }>;
}

export function NewOfficeSaleClient({
  warehouses,
  customers,
  products,
}: {
  warehouses: Array<{ id: string; name: string; code: string }>;
  customers: Array<{ id: string; businessName: string; code: string }>;
  products: ProductOption[];
}) {
  const router = useRouter();
  const [warehouseId, setWarehouseId] = useState(warehouses[0]?.id ?? "");
  const [customerId, setCustomerId] = useState(customers[0]?.id ?? "");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("CASH");
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState<
    Array<{ productId: string; productUnitId: string; quantity: number }>
  >(() =>
    products[0]?.units[0]
      ? [
          {
            productId: products[0].id,
            productUnitId: products[0].units[0].id,
            quantity: 1,
          },
        ]
      : []
  );
  const [busy, setBusy] = useState(false);

  const warehouseOptions = warehouses.map((w) => ({
    value: w.id,
    label: `${w.name} (${w.code})`,
  }));

  const customerOptions = customers.map((c) => ({
    value: c.id,
    label: `${c.businessName} (${c.code})`,
  }));

  const productOptions = products.map((p) => ({
    value: p.id,
    label: p.name,
  }));

  const addLine = () => {
    const p = products[0];
    if (!p || !p.units[0]) return;
    setLines([
      ...lines,
      { productId: p.id, productUnitId: p.units[0].id, quantity: 1 },
    ]);
  };

  const estimatedTotal = lines.reduce((sum, line) => {
    const prod = products.find((p) => p.id === line.productId);
    const unit = prod?.units.find((u) => u.id === line.productUnitId);
    const price = Number(unit?.defaultPrice ?? 0);
    return sum + price * line.quantity;
  }, 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!warehouseId || !customerId || lines.length === 0) {
      toast.error("Please select warehouse, customer, and at least one item.");
      return;
    }
    setBusy(true);
    try {
      const res = await createOfficeSaleAction({
        warehouseId,
        customerId,
        paymentMethod,
        reference: reference || undefined,
        notes: notes || undefined,
        idempotencyKey: `OFFICE-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        items: lines,
      });
      if (res?.serverError) {
        toast.error(res.serverError);
        return;
      }
      toast.success(`Sale ${res?.data?.number ?? ""} created`);
      router.push("/sales");
      router.refresh();
    } catch {
      toast.error("Failed to create sale");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form id="office-sale-form" onSubmit={handleSubmit} className="space-y-6">
      <RecordPageHeader
        backHref="/sales"
        backLabel={"Back to Sales"}
        actions={
          <>
            <Link
              href="/sales"
              className={buttonVariants({
                variant: "outline",
                className: "h-11",
              })}
            >
              {"Cancel"}
            </Link>
            <Button
              type="submit"
              className="h-11"
              disabled={busy || lines.length === 0}
            >
              {busy ? "Recording sale…" : "Complete sale"}
            </Button>
          </>
        }
      >
        <div>
          <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
            Record Direct Sale
          </h1>
          <p className="text-muted-foreground text-sm">
            Create a direct office/wholesale sale with automatic FEFO batch
            allocation
          </p>
        </div>
      </RecordPageHeader>
      <Card>
        <CardHeader className="border-b pb-4">
          <CardTitle className="flex items-center gap-2 text-base">
            <ShoppingBag className="text-primary h-4 w-4" />
            Sale Details
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-5 pt-5">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label>
                Warehouse <RequiredMark />
              </Label>
              <Combobox
                options={warehouseOptions}
                value={warehouseId}
                onChange={(v) => setWarehouseId(v)}
                placeholder="Select warehouse"
                searchPlaceholder="Search warehouses..."
              />
            </div>

            <div className="space-y-1.5">
              <Label>
                Customer <RequiredMark />
              </Label>
              <Combobox
                options={customerOptions}
                value={customerId}
                onChange={(v) => setCustomerId(v)}
                placeholder="Select customer"
                searchPlaceholder="Search customers..."
              />
            </div>

            <div className="space-y-1.5">
              <Label>
                Payment Method <RequiredMark />
              </Label>
              <Select
                value={paymentMethod}
                onValueChange={(v) =>
                  setPaymentMethod((v as PaymentMethod) ?? "CASH")
                }
              >
                <SelectTrigger className="h-9">
                  <SelectValue>
                    {paymentMethod === "CASH"
                      ? "Cash"
                      : paymentMethod === "BANK_TRANSFER"
                        ? "Bank Transfer"
                        : "Credit"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="CASH">Cash</SelectItem>
                  <SelectItem value="BANK_TRANSFER">Bank Transfer</SelectItem>
                  <SelectItem value="CREDIT">Credit</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="sale-ref">Reference</Label>
              <Input
                id="sale-ref"
                placeholder="e.g. bank slip / receipt ref"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sale-notes">Notes</Label>
              <Input
                id="sale-notes"
                placeholder="Delivery or invoice notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between border-b pb-4">
          <CardTitle className="text-base">
            Sale Items ({formatNumber(lines.length)})
          </CardTitle>
          <Button type="button" variant="outline" size="sm" onClick={addLine}>
            <Plus className="mr-1.5 h-4 w-4" />
            Add Item
          </Button>
        </CardHeader>
        <CardContent className="space-y-4 pt-5">
          {lines.length === 0 ? (
            <p className="text-muted-foreground py-6 text-center text-sm">
              No products available.
            </p>
          ) : (
            <div className="space-y-3">
              {lines.map((line, idx) => {
                const prod = products.find((p) => p.id === line.productId);
                const units = prod?.units ?? [];
                const activeUnit = units.find(
                  (u) => u.id === line.productUnitId
                );
                const unitPrice = Number(activeUnit?.defaultPrice ?? 0);
                const lineTotal = unitPrice * line.quantity;

                return (
                  <div
                    key={idx}
                    className="bg-muted/20 grid gap-3 rounded-xl border p-3 sm:grid-cols-12 sm:items-end"
                  >
                    <div className="space-y-1 sm:col-span-5">
                      <Label className="text-muted-foreground text-xs">
                        Product <RequiredMark />
                      </Label>
                      <Combobox
                        options={productOptions}
                        value={line.productId}
                        onChange={(v) => {
                          const nextP = products.find((p) => p.id === v);
                          const next = [...lines];
                          next[idx] = {
                            productId: v,
                            productUnitId: nextP?.units[0]?.id ?? "",
                            quantity: line.quantity,
                          };
                          setLines(next);
                        }}
                        placeholder="Select product"
                        searchPlaceholder="Search products..."
                      />
                    </div>

                    <div className="space-y-1 sm:col-span-3">
                      <Label className="text-muted-foreground text-xs">
                        Unit <RequiredMark />
                      </Label>
                      <Select
                        value={line.productUnitId}
                        onValueChange={(v) => {
                          const next = [...lines];
                          next[idx] = { ...line, productUnitId: v ?? "" };
                          setLines(next);
                        }}
                      >
                        <SelectTrigger className="bg-card h-9">
                          <SelectValue>
                            {activeUnit
                              ? `${activeUnit.name} — ${formatETB(activeUnit.defaultPrice)}`
                              : ""}
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          {units.map((u) => (
                            <SelectItem key={u.id} value={u.id}>
                              {u.name} — {formatETB(u.defaultPrice)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1 sm:col-span-2">
                      <Label className="text-muted-foreground text-xs">
                        Qty <RequiredMark />
                      </Label>
                      <Input
                        type="number"
                        min={1}
                        value={line.quantity}
                        onChange={(e) => {
                          const next = [...lines];
                          next[idx] = {
                            ...line,
                            quantity: Math.max(1, Number(e.target.value) || 1),
                          };
                          setLines(next);
                        }}
                        className="bg-card h-9 font-mono"
                      />
                    </div>

                    <div className="flex items-center justify-between gap-2 sm:col-span-2 sm:justify-end">
                      <div className="text-right">
                        <span className="text-muted-foreground block text-[10px] uppercase">
                          Subtotal
                        </span>
                        <span className="font-mono text-sm font-semibold">
                          {formatETB(lineTotal)}
                        </span>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        disabled={lines.length === 1}
                        onClick={() =>
                          setLines(lines.filter((_, i) => i !== idx))
                        }
                        aria-label="Remove item"
                      >
                        <Trash2 className="text-destructive h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Summary & Form Footer */}
          <div className="flex justify-end border-t pt-4">
            <div className="text-right">
              <span className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">
                Estimated Subtotal
              </span>
              <div className="text-primary font-mono text-xl font-bold">
                {formatETB(estimatedTotal)}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </form>
  );
}
