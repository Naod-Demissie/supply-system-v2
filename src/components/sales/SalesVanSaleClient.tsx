"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { createFieldSaleAction } from "@/features/field/actions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button, buttonVariants } from "@/components/ui/button";
import { TableEmptyState } from "@/components/shared/TableEmptyState";
import { RecordPageHeader } from "@/components/shared/RecordPageHeader";
import { Combobox } from "@/components/ui/combobox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label, RequiredMark } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { compressAndUploadFile } from "@/lib/upload-client";
import { formatETB, formatNumber } from "@/lib/money";
import {
  computeFieldSaleTotals,
  fieldMoneyToCents,
  formatFieldMoney,
} from "@/features/field/sale-totals";
import { CustomerSource } from "@prisma/client";
import { toast } from "sonner";
import {
  Banknote,
  CheckCircle2,
  CreditCard,
  Landmark,
  Plus,
  Share2,
  ShoppingBag,
  Trash2,
  Upload,
} from "lucide-react";

type FieldPaymentMethod = "CASH" | "BANK_TRANSFER" | "CREDIT";

interface DispatchedOrderSummary {
  id: string;
  number: string;
  items: Array<{
    productId: string;
    productUnitId: string;
    quantity: number;
  }>;
}

interface FieldCustomer {
  id: string;
  businessName: string;
  email: string | null;
  source: CustomerSource;
  creditEnabled: boolean;
  creditLimit: string;
  balance: string;
  hasOverdueInvoices: boolean;
  dispatchedOrder: DispatchedOrderSummary | null;
}

interface FieldProduct {
  id: string;
  name: string;
  baseUnitName: string;
  vatApplicable: boolean;
  chargeDelivery: boolean;
  deliveryFee: string;
  availableBaseQuantity: number;
  earliestExpiry: string | null;
  units: Array<{
    id: string;
    name: string;
    factor: number;
    defaultPrice: string;
  }>;
}

interface SaleLine {
  productId: string;
  productUnitId: string;
  quantity: number;
}

function availableInUnit(
  product: FieldProduct,
  unit: FieldProduct["units"][number]
) {
  return Math.floor(product.availableBaseQuantity / unit.factor);
}

function buildVanLinesFromDispatchedOrder(
  customer: FieldCustomer | undefined,
  products: FieldProduct[]
): { lines: SaleLine[]; missingCount: number } | null {
  if (
    !customer ||
    customer.source !== "ONLINE" ||
    !customer.dispatchedOrder?.items.length
  ) {
    return null;
  }

  const populated: SaleLine[] = [];
  let missingCount = 0;

  for (const item of customer.dispatchedOrder.items) {
    const product = products.find((p) => p.id === item.productId);
    if (!product || !product.units.length) {
      missingCount++;
      continue;
    }
    const unit =
      product.units.find((u) => u.id === item.productUnitId) ??
      product.units[0];
    const maxQty = availableInUnit(product, unit);
    if (maxQty < 1) {
      missingCount++;
      continue;
    }
    populated.push({
      productId: product.id,
      productUnitId: unit.id,
      quantity: Math.min(Math.max(1, item.quantity), maxQty),
    });
  }

  return { lines: populated, missingCount };
}

function getDefaultVanLines(products: FieldProduct[]): SaleLine[] {
  const firstAvailable = products.find(
    (p) => p.units[0] && availableInUnit(p, p.units[0]) >= 1
  );
  if (!firstAvailable || !firstAvailable.units[0]) return [];
  return [
    {
      productId: firstAvailable.id,
      productUnitId: firstAvailable.units[0].id,
      quantity: 1,
    },
  ];
}

export function SalesVanSaleClient({
  customers,
  products,
  bankAccounts,
  vatRate,
  pricesIncludeVat,
  initialCustomerId,
  visitId,
}: {
  customers: FieldCustomer[];
  products: FieldProduct[];
  bankAccounts: Array<{
    id: string;
    bankName: string | null;
    name: string;
    accountNumber: string | null;
  }>;
  vatRate: string;
  pricesIncludeVat: boolean;
  initialCustomerId?: string;
  visitId?: string;
}) {
  const locale = "en";
  const initialCustomer = customers.find((c) => c.id === initialCustomerId);

  const [customerId, setCustomerId] = useState(initialCustomer?.id ?? "");
  const [lines, setLines] = useState<SaleLine[]>(() => {
    const orderResult = buildVanLinesFromDispatchedOrder(
      initialCustomer,
      products
    );
    if (orderResult && orderResult.lines.length > 0) {
      return orderResult.lines;
    }
    return getDefaultVanLines(products);
  });
  const [paymentMethod, setPaymentMethod] =
    useState<FieldPaymentMethod>("CASH");
  const [bankAccountId, setBankAccountId] = useState(bankAccounts[0]?.id ?? "");
  const [reference, setReference] = useState("");
  const [proofUrl, setProofUrl] = useState("");
  const [proofName, setProofName] = useState("");
  const [notes, setNotes] = useState("");
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState<string | null>(null);
  const [saleResult, setSaleResult] = useState<{
    id: string;
    number: string;
  } | null>(null);

  const selectedCustomer = customers.find(
    (customer) => customer.id === customerId
  );

  const customerOptions = customers.map((customer) => ({
    value: customer.id,
    label:
      customer.balance !== "0"
        ? `${customer.businessName} (Bal: ETB ${formatFieldMoney(fieldMoneyToCents(customer.balance), locale)})`
        : customer.businessName,
  }));

  const productOptions = products.map((product) => {
    const defaultUnit = product.units[0];
    const available = defaultUnit ? availableInUnit(product, defaultUnit) : 0;
    return {
      value: product.id,
      label: `${product.name} (${available} ${defaultUnit?.name ?? product.baseUnitName})`,
    };
  });

  const lineDetails = lines.flatMap((line) => {
    const product = products.find((item) => item.id === line.productId);
    const unit = product?.units.find((item) => item.id === line.productUnitId);
    if (!product || !unit) return [];
    return [{ line, product, unit }];
  });

  const totals = useMemo(
    () =>
      computeFieldSaleTotals(
        lineDetails.map(({ line, product, unit }) => ({
          quantity: line.quantity,
          unitPrice: unit.defaultPrice,
          vatApplicable: product.vatApplicable,
          chargeDelivery: product.chargeDelivery,
          deliveryFeePerUnit: product.deliveryFee,
        })),
        vatRate,
        pricesIncludeVat
      ),
    [lineDetails, pricesIncludeVat, vatRate]
  );

  const selectedCustomerBalance = selectedCustomer
    ? fieldMoneyToCents(selectedCustomer.balance)
    : 0;
  const selectedCustomerLimit = selectedCustomer
    ? fieldMoneyToCents(selectedCustomer.creditLimit)
    : 0;
  const creditBlocked =
    !selectedCustomer?.creditEnabled ||
    selectedCustomer.hasOverdueInvoices ||
    (selectedCustomerLimit > 0 &&
      selectedCustomerBalance + totals.totalCents > selectedCustomerLimit);

  const invalidateRequest = () => setIdempotencyKey(null);

  const handleCustomerChange = (nextCustomerId: string) => {
    setCustomerId(nextCustomerId);
    invalidateRequest();
    const nextCustomer = customers.find((c) => c.id === nextCustomerId);
    const orderResult = buildVanLinesFromDispatchedOrder(
      nextCustomer,
      products
    );
    if (orderResult && nextCustomer?.dispatchedOrder) {
      if (orderResult.lines.length > 0) {
        setLines(orderResult.lines);
        toast.info(
          `Pre-populated ${orderResult.lines.length} item(s) from dispatched order ${nextCustomer.dispatchedOrder.number}`
        );
      }
      if (orderResult.missingCount > 0) {
        toast.warning(
          `${orderResult.missingCount} item(s) from order ${nextCustomer.dispatchedOrder.number} are not available in your van stock.`
        );
      }
    }
  };

  const addLine = () => {
    const firstAvailable =
      products.find(
        (p) =>
          p.units[0] &&
          availableInUnit(p, p.units[0]) >= 1 &&
          !lines.some((l) => l.productId === p.id)
      ) ?? products.find((p) => p.units[0] && availableInUnit(p, p.units[0]) >= 1);

    if (!firstAvailable || !firstAvailable.units[0]) return;
    setLines([
      ...lines,
      {
        productId: firstAvailable.id,
        productUnitId: firstAvailable.units[0].id,
        quantity: 1,
      },
    ]);
    invalidateRequest();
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
      invalidateRequest();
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerId || lines.length === 0) {
      toast.error("Choose a customer and add at least one product.");
      return;
    }
    if (paymentMethod === "BANK_TRANSFER" && (!bankAccountId || !proofUrl)) {
      toast.error("Choose the receiving account and upload transfer proof.");
      return;
    }
    if (paymentMethod === "CREDIT" && creditBlocked) {
      toast.error("Credit unavailable");
      return;
    }

    const requestKey = idempotencyKey ?? crypto.randomUUID();
    setIdempotencyKey(requestKey);
    setBusy(true);
    try {
      const res = await createFieldSaleAction({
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
        visitId,
        idempotencyKey: requestKey,
        items: lines.map((line) => ({
          productId: line.productId,
          productUnitId: line.productUnitId,
          quantity: line.quantity,
        })),
      });
      if (res?.serverError) {
        toast.error(res.serverError);
        return;
      }
      if (res?.data?.id && res.data.number) {
        setSaleResult({ id: res.data.id, number: res.data.number });
        toast.success("Sale recorded");
      }
    } catch {
      toast.error("Could not record the sale. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const shareInvoice = async () => {
    if (!saleResult) return;
    const invoiceUrl = new URL(
      `/api/sales/${saleResult.id}/pdf`,
      window.location.origin
    ).toString();
    if (navigator.share) {
      await navigator.share({
        title: "Sales invoice",
        text: `Sales invoice ${saleResult.number}`,
        url: invoiceUrl,
      });
      return;
    }
    await navigator.clipboard.writeText(invoiceUrl);
    toast.success("Invoice link copied.");
  };

  if (saleResult) {
    return (
      <Card className="border-primary/20 overflow-hidden">
        <div className="bg-primary/5 px-5 py-6 text-center">
          <CheckCircle2 className="text-primary mx-auto h-12 w-12" />
          <h1 className="mt-3 text-xl font-bold">{"Sale recorded"}</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            {`Invoice ${saleResult.number}`}
          </p>
        </div>
        <CardContent className="grid gap-3 p-5 sm:grid-cols-2">
          <a
            className={buttonVariants({ className: "h-11 w-full" })}
            href={`/api/sales/${saleResult.id}/pdf`}
            target="_blank"
            rel="noreferrer"
          >
            {"Download invoice"}
          </a>
          <Button
            type="button"
            variant="outline"
            className="h-11 w-full"
            onClick={() => void shareInvoice()}
          >
            <Share2 className="mr-2 h-4 w-4" />
            {"Share invoice"}
          </Button>
          <Button
            type="button"
            variant="ghost"
            className="h-11 sm:col-span-2"
            onClick={() => {
              setSaleResult(null);
              setLines(getDefaultVanLines(products));
              setProofUrl("");
              setProofName("");
              setReference("");
              setNotes("");
              setIdempotencyKey(null);
            }}
          >
            {"Start another sale"}
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <form id="van-sale-form" onSubmit={handleSubmit} className="space-y-6">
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
                !customerId ||
                lines.length === 0 ||
                (paymentMethod === "CREDIT" && creditBlocked) ||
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
            Record Van Sale
          </h1>
          <p className="text-muted-foreground text-sm">
            Record a sale from your assigned van inventory with automatic FEFO
            batch allocation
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
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>
                Customer <RequiredMark />
              </Label>
              <Combobox
                options={customerOptions}
                value={customerId}
                onChange={handleCustomerChange}
                placeholder="Select customer"
                searchPlaceholder="Search your customers..."
              />
              {!customers.length && (
                <p className="text-muted-foreground text-xs">
                  No customers found for your route.
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label>
                Payment Method <RequiredMark />
              </Label>
              <Select
                value={paymentMethod}
                onValueChange={(v) => {
                  setPaymentMethod((v as FieldPaymentMethod) ?? "CASH");
                  invalidateRequest();
                }}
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

          {selectedCustomer && paymentMethod === "CREDIT" && (
            <div
              className={`rounded-lg border p-3 text-sm ${
                creditBlocked
                  ? "border-destructive/30 bg-destructive/5"
                  : "border-primary/20 bg-primary/5"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium">Credit eligibility</span>
                <Badge variant={creditBlocked ? "destructive" : "secondary"}>
                  {creditBlocked ? "Credit unavailable" : "Available"}
                </Badge>
              </div>
              <p className="text-muted-foreground mt-1">
                {`Balance ETB ${formatFieldMoney(selectedCustomerBalance, locale)} · Limit ${
                  selectedCustomerLimit > 0
                    ? formatFieldMoney(selectedCustomerLimit, locale)
                    : "No limit"
                }`}
              </p>
              {selectedCustomer.hasOverdueInvoices && (
                <p className="text-destructive mt-1">
                  This customer has overdue invoices. Credit is blocked.
                </p>
              )}
            </div>
          )}

          {paymentMethod === "BANK_TRANSFER" && (
            <div className="grid gap-4 rounded-lg border p-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="field-bank-account">
                  Deposit Account <RequiredMark />
                </Label>
                <Select
                  value={bankAccountId}
                  onValueChange={(v) => {
                    setBankAccountId(v ?? "");
                    invalidateRequest();
                  }}
                >
                  <SelectTrigger id="field-bank-account" className="h-9">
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
                <Label htmlFor="field-transfer-reference">
                  Transfer Reference ID
                </Label>
                <Input
                  id="field-transfer-reference"
                  placeholder="e.g. bank slip / receipt ref"
                  value={reference}
                  onChange={(event) => {
                    setReference(event.target.value);
                    invalidateRequest();
                  }}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="field-transfer-proof">
                  Transfer Screenshot / Proof <RequiredMark />
                </Label>
                <Input
                  id="field-transfer-proof"
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  className="file:bg-primary/10 file:text-primary h-9 cursor-pointer file:mr-3 file:rounded-md file:border-0 file:px-2.5 file:py-0.5 file:text-xs file:font-medium"
                  onChange={(event) =>
                    void uploadProof(event.target.files?.[0])
                  }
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
            <Label htmlFor="van-sale-notes">Notes</Label>
            <Input
              id="van-sale-notes"
              placeholder="Delivery or invoice notes"
              value={notes}
              onChange={(e) => {
                setNotes(e.target.value);
                invalidateRequest();
              }}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between border-b pb-4">
          <CardTitle className="text-base">
            Sale Items ({formatNumber(lines.length)})
          </CardTitle>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={addLine}
            disabled={!products.length}
          >
            <Plus className="mr-1.5 h-4 w-4" />
            Add Item
          </Button>
        </CardHeader>
        <CardContent className="space-y-4 pt-5">
          {!products.length ? (
            <TableEmptyState
              title={"No sellable stock in your van"}
              description={
                "Request stock from your store keeper to make a sale."
              }
              className="min-h-0 rounded-lg p-5"
            />
          ) : lines.length === 0 ? (
            <p className="text-muted-foreground py-6 text-center text-sm">
              No items added yet. Click &ldquo;Add Item&rdquo; to start.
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
                const maxQuantity =
                  prod && activeUnit ? availableInUnit(prod, activeUnit) : 1;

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
                          const nextUnit = nextP?.units[0];
                          const nextMax =
                            nextP && nextUnit
                              ? Math.max(1, availableInUnit(nextP, nextUnit))
                              : 1;
                          const next = [...lines];
                          next[idx] = {
                            productId: v,
                            productUnitId: nextUnit?.id ?? "",
                            quantity: Math.min(line.quantity, nextMax),
                          };
                          setLines(next);
                          invalidateRequest();
                        }}
                        placeholder="Select product"
                        searchPlaceholder="Search van stock..."
                      />
                    </div>

                    <div className="space-y-1 sm:col-span-3">
                      <Label className="text-muted-foreground text-xs">
                        Unit <RequiredMark />
                      </Label>
                      <Select
                        value={line.productUnitId}
                        onValueChange={(v) => {
                          const nextUnit = units.find((u) => u.id === v);
                          const nextMax =
                            prod && nextUnit
                              ? Math.max(1, availableInUnit(prod, nextUnit))
                              : 1;
                          const next = [...lines];
                          next[idx] = {
                            ...line,
                            productUnitId: v ?? "",
                            quantity: Math.min(line.quantity, nextMax),
                          };
                          setLines(next);
                          invalidateRequest();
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
                        Qty <RequiredMark />{" "}
                        <span className="text-muted-foreground/80">
                          (max {maxQuantity})
                        </span>
                      </Label>
                      <Input
                        type="number"
                        min={1}
                        max={Math.max(1, maxQuantity)}
                        value={line.quantity}
                        onChange={(e) => {
                          const parsed = Number(e.target.value) || 1;
                          const clamped = Math.min(
                            Math.max(1, parsed),
                            Math.max(1, maxQuantity)
                          );
                          const next = [...lines];
                          next[idx] = {
                            ...line,
                            quantity: clamped,
                          };
                          setLines(next);
                          invalidateRequest();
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
                        onClick={() => {
                          setLines(lines.filter((_, i) => i !== idx));
                          invalidateRequest();
                        }}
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
          <div className="flex flex-col items-end gap-1.5 border-t pt-4 text-sm">
            <div className="text-muted-foreground flex w-full max-w-xs justify-between">
              <span>Subtotal</span>
              <span className="font-mono">
                ETB {formatFieldMoney(totals.subtotalCents, locale)}
              </span>
            </div>
            <div className="text-muted-foreground flex w-full max-w-xs justify-between">
              <span>VAT</span>
              <span className="font-mono">
                ETB {formatFieldMoney(totals.vatCents, locale)}
              </span>
            </div>
            {totals.deliveryCents > 0 && (
              <div className="text-muted-foreground flex w-full max-w-xs justify-between">
                <span>Delivery fees</span>
                <span className="font-mono">
                  ETB {formatFieldMoney(totals.deliveryCents, locale)}
                </span>
              </div>
            )}
            <div className="mt-1 flex w-full max-w-xs justify-between border-t pt-2">
              <span className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">
                Total
              </span>
              <span className="text-primary font-mono text-xl font-bold">
                ETB {formatFieldMoney(totals.totalCents, locale)}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>
    </form>
  );
}
