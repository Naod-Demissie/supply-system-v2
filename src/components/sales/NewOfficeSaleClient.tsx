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
import { compressAndUploadFile } from "@/lib/upload-client";
import { CustomerSource, PaymentMethod } from "@prisma/client";
import { toast } from "sonner";
import {
  Banknote,
  CreditCard,
  Landmark,
  Plus,
  ShoppingBag,
  Trash2,
  Upload,
} from "lucide-react";

interface ProductOption {
  id: string;
  name: string;
  units: Array<{ id: string; name: string; defaultPrice: string }>;
}

interface DispatchedOrderSummary {
  id: string;
  number: string;
  items: Array<{
    productId: string;
    productUnitId: string;
    quantity: number;
  }>;
}

interface CustomerOption {
  id: string;
  businessName: string;
  code: string;
  source: CustomerSource;
  dispatchedOrder: DispatchedOrderSummary | null;
}

interface BankAccountOption {
  id: string;
  bankName: string | null;
  name: string;
  accountNumber: string | null;
}

interface SaleLine {
  productId: string;
  productUnitId: string;
  quantity: number;
}

function buildLinesFromDispatchedOrder(
  customer: CustomerOption | undefined,
  products: ProductOption[]
): SaleLine[] | null {
  if (
    !customer ||
    customer.source !== "ONLINE" ||
    !customer.dispatchedOrder?.items.length
  ) {
    return null;
  }

  const populated: SaleLine[] = [];
  for (const item of customer.dispatchedOrder.items) {
    const product = products.find((p) => p.id === item.productId);
    if (!product || !product.units.length) continue;
    const unit =
      product.units.find((u) => u.id === item.productUnitId) ??
      product.units[0];
    populated.push({
      productId: product.id,
      productUnitId: unit.id,
      quantity: Math.max(1, item.quantity),
    });
  }

  return populated.length > 0 ? populated : null;
}

function getDefaultLines(products: ProductOption[]): SaleLine[] {
  return products[0]?.units[0]
    ? [
        {
          productId: products[0].id,
          productUnitId: products[0].units[0].id,
          quantity: 1,
        },
      ]
    : [];
}

export function NewOfficeSaleClient({
  warehouses,
  customers,
  products,
  bankAccounts,
}: {
  warehouses: Array<{ id: string; name: string; code: string }>;
  customers: CustomerOption[];
  products: ProductOption[];
  bankAccounts: BankAccountOption[];
}) {
  const router = useRouter();
  const initialCustomer = customers[0];
  const [warehouseId, setWarehouseId] = useState(warehouses[0]?.id ?? "");
  const [customerId, setCustomerId] = useState(initialCustomer?.id ?? "");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("CASH");
  const [bankAccountId, setBankAccountId] = useState(bankAccounts[0]?.id ?? "");
  const [reference, setReference] = useState("");
  const [proofUrl, setProofUrl] = useState("");
  const [proofName, setProofName] = useState("");
  const [uploading, setUploading] = useState(false);
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState<SaleLine[]>(() => {
    return (
      buildLinesFromDispatchedOrder(initialCustomer, products) ??
      getDefaultLines(products)
    );
  });
  const [busy, setBusy] = useState(false);

  const selectedCustomer = customers.find((c) => c.id === customerId);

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

  const handleCustomerChange = (nextCustomerId: string) => {
    setCustomerId(nextCustomerId);
    const nextCustomer = customers.find((c) => c.id === nextCustomerId);
    const orderLines = buildLinesFromDispatchedOrder(nextCustomer, products);
    if (orderLines && nextCustomer?.dispatchedOrder) {
      setLines(orderLines);
      toast.info(
        `Pre-populated ${orderLines.length} item(s) from dispatched order ${nextCustomer.dispatchedOrder.number}`
      );
    }
  };

  const addLine = () => {
    const p = products[0];
    if (!p || !p.units[0]) return;
    setLines([
      ...lines,
      { productId: p.id, productUnitId: p.units[0].id, quantity: 1 },
    ]);
  };

  const uploadProof = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error("The proof file must be 5 MB or smaller.");
      return;
    }
    setUploading(true);
    try {
      const url = await compressAndUploadFile(file, "payment-proofs");
      setProofUrl(url);
      setProofName(file.name);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Could not upload the transfer proof."
      );
    } finally {
      setUploading(false);
    }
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
    if (paymentMethod === "BANK_TRANSFER" && (!bankAccountId || !proofUrl)) {
      toast.error("Choose the receiving account and upload transfer proof.");
      return;
    }
    setBusy(true);
    try {
      const res = await createOfficeSaleAction({
        warehouseId,
        customerId,
        paymentMethod,
        bankAccountId:
          paymentMethod === "BANK_TRANSFER" ? bankAccountId : undefined,
        reference:
          paymentMethod === "BANK_TRANSFER" && reference
            ? reference
            : undefined,
        proofUrl: paymentMethod === "BANK_TRANSFER" ? proofUrl : undefined,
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
              disabled={
                busy ||
                uploading ||
                lines.length === 0 ||
                (paymentMethod === "BANK_TRANSFER" &&
                  (!bankAccountId || !proofUrl))
              }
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
                onChange={handleCustomerChange}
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
                    <span className="flex items-center gap-2">
                      {paymentMethod === "CASH" ? (
                        <>
                          <Banknote className="text-muted-foreground h-4 w-4" />
                          <span>Cash</span>
                        </>
                      ) : paymentMethod === "BANK_TRANSFER" ? (
                        <>
                          <Landmark className="text-muted-foreground h-4 w-4" />
                          <span>Bank Transfer</span>
                        </>
                      ) : (
                        <>
                          <CreditCard className="text-muted-foreground h-4 w-4" />
                          <span>Credit</span>
                        </>
                      )}
                    </span>
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="CASH">
                    <Banknote className="text-muted-foreground h-4 w-4" />
                    <span>Cash</span>
                  </SelectItem>
                  <SelectItem value="BANK_TRANSFER">
                    <Landmark className="text-muted-foreground h-4 w-4" />
                    <span>Bank Transfer</span>
                  </SelectItem>
                  <SelectItem value="CREDIT">
                    <CreditCard className="text-muted-foreground h-4 w-4" />
                    <span>Credit</span>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {selectedCustomer?.source === "ONLINE" &&
            selectedCustomer.dispatchedOrder && (
              <div className="border-primary/20 bg-primary/5 rounded-lg border px-3 py-2 text-sm">
                Pre-populated from dispatched online order{" "}
                <span className="font-mono font-semibold">
                  {selectedCustomer.dispatchedOrder.number}
                </span>
                .
              </div>
            )}

          {paymentMethod === "BANK_TRANSFER" && (
            <div className="grid gap-4 rounded-lg border p-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="office-bank-account">
                  Deposit Account <RequiredMark />
                </Label>
                <Select
                  value={bankAccountId}
                  onValueChange={(v) => setBankAccountId(v ?? "")}
                >
                  <SelectTrigger id="office-bank-account" className="h-9">
                    <SelectValue placeholder="Choose a bank account" />
                  </SelectTrigger>
                  <SelectContent>
                    {bankAccounts.map((account) => (
                      <SelectItem key={account.id} value={account.id}>
                        {account.bankName ?? "Bank"} · {account.name}
                        {account.accountNumber
                          ? ` · ${account.accountNumber}`
                          : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {!bankAccounts.length && (
                  <p className="text-destructive text-xs">
                    No active bank accounts are configured.
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="sale-ref">Transfer Reference ID</Label>
                <Input
                  id="sale-ref"
                  placeholder="e.g. bank slip / receipt ref"
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="office-transfer-proof">
                  Transfer Screenshot / Proof <RequiredMark />
                </Label>
                <Input
                  id="office-transfer-proof"
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  className="file:bg-primary/10 file:text-primary h-9 cursor-pointer file:mr-3 file:rounded-md file:border-0 file:px-2.5 file:py-0.5 file:text-xs file:font-medium"
                  onChange={(e) => void uploadProof(e.target.files?.[0])}
                  disabled={uploading}
                  required={!proofUrl}
                />
                {uploading && (
                  <p className="text-muted-foreground text-xs">
                    Uploading proof…
                  </p>
                )}
                {proofName && (
                  <p className="text-primary flex items-center gap-1.5 text-xs">
                    <Upload className="h-3.5 w-3.5" />
                    <span className="truncate">{proofName}</span>
                  </p>
                )}
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="sale-notes">Notes</Label>
            <Input
              id="sale-notes"
              placeholder="Delivery or invoice notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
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
