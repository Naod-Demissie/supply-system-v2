"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { RecordPageHeader } from "@/components/shared/RecordPageHeader";
import {
  confirmOnlineOrderAction,
  cancelOnlineOrderAction,
  verifyOrderPaymentAction,
  dispatchOnlineOrderAction,
  deliverOnlineOrderAction,
} from "@/features/orders/actions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { Check, X, Truck, Package, PackageCheck, CheckCircle2, ExternalLink } from "lucide-react";
import { PdfActions } from "@/components/shared/PdfActions";
import {
  BankAccountSelect,
  BankLogo,
  type BankAccountSelectItem,
} from "@/components/sales/BankAccountSelect";
import { ChekiVerifyCard } from "@/components/payments/ChekiVerifyCard";
import type { ChekiVerifyResult } from "@/lib/cheki";

interface OrderDetailProps {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  order: any;
  warehouses: Array<{ id: string; name: string; code: string }>;
  salesReps: Array<{
    id: string;
    name: string;
    ownedVanWarehouse: { id: string; name: string; code: string } | null;
  }>;
  bankAccounts: BankAccountSelectItem[];
  stockMap: Record<string, Record<string, number>>;
  todayIssueBySalesRep: Record<
    string,
    { id: string; number: string; status: string; warehouseId: string }
  >;
  permissions: {
    canConfirm: boolean;
    canDispatch: boolean;
    canDeliver: boolean;
    canVerifyPayment: boolean;
  };
}

export function OrderDetailClient({
  order,
  warehouses,
  salesReps,
  bankAccounts,
  stockMap,
  todayIssueBySalesRep,
  permissions,
}: OrderDetailProps) {
  const router = useRouter();
  const [warehouseId] = useState<string>(
    order.warehouseId || warehouses[0]?.id || ""
  );
  const [salesUserId, setSalesUserId] = useState<string>(
    order.assignedSalesUserId || salesReps[0]?.id || ""
  );
  const [qtys, setQtys] = useState<Record<string, number>>(() => {
    const map: Record<string, number> = {};
    for (const item of order.items) {
      map[item.id] = item.confirmedQuantity ?? item.quantity;
    }
    return map;
  });
  const [qtyInputs, setQtyInputs] = useState<Record<string, string>>({});
  const [cancelReason, setCancelReason] = useState("");
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
  const [dispatchDialogOpen, setDispatchDialogOpen] = useState(false);
  const [codCollected, setCodCollected] = useState(
    order.paymentMethod === "CASH"
  );
  const [selectedBankAccountId, setSelectedBankAccountId] = useState<string>(
    order.bankAccountId || bankAccounts[0]?.id || ""
  );
  const [paymentReference, setPaymentReference] = useState<string>(
    order.paymentReference || ""
  );
  const [chekiResult, setChekiResult] = useState<ChekiVerifyResult | null>(null);
  const [busy, setBusy] = useState(false);

  const selectedBankAccount =
    bankAccounts.find((a) => a.id === selectedBankAccountId) ||
    order.bankAccount ||
    null;
  const savedVerifiedData = order.paymentVerifiedData as
    | {
        verified?: boolean;
        bank?: string;
        reference?: string;
        amount?: number;
        currency?: string;
        senderName?: string;
        receiverName?: string;
        date?: string;
        sourceUrl?: string;
      }
    | null;

  const addr = order.addressSnapshot as Record<string, string> | null;

  const runAction = async (
    fn: () => Promise<{ data?: unknown; serverError?: string }>,
    okMsg: string
  ) => {
    setBusy(true);
    try {
      const res = await fn();
      if (res?.serverError) {
        toast.error(res.serverError);
        return;
      }
      toast.success(okMsg);
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Operation failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <RecordPageHeader
        backHref="/orders"
        backLabel="Back to Orders"
        actions={
          <div className="flex flex-wrap gap-2">
            <PdfActions pdfHref={`/api/orders/${order.id}/delivery-note`} />
            {order.status === "CONFIRMED" && permissions.canDispatch && (
              <Button
                size="sm"
                disabled={busy || salesReps.length === 0}
                onClick={() => setDispatchDialogOpen(true)}
              >
                <Truck className="mr-1.5 h-4 w-4" />
                Dispatch Order
              </Button>
            )}
          </div>
        }
      >
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold">{order.number}</h1>
            <Badge variant="outline">{order.status.replace("_", " ")}</Badge>
            <Badge variant="secondary">
              {order.paymentVerification.replace("_", " ")}
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            {order.customer.businessName} ({order.customer.code}) •{" "}
            {order.customer.phone}
          </p>
        </div>
      </RecordPageHeader>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="min-w-0 space-y-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Order Items &amp; Confirmation</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full text-sm">
                  <thead className="border-b text-left text-xs uppercase text-muted-foreground">
                    <tr>
                      <th className="py-2 pr-3">Product</th>
                      <th className="px-2 py-2 text-right">Ordered</th>
                      <th className="px-2 py-2 text-right">Confirmed</th>
                      <th className="px-2 py-2 text-right">Avail (Base)</th>
                      <th className="py-2 pl-2 text-right">Line Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                    {order.items.map((item: any) => {
                      const avail = warehouseId
                        ? stockMap[warehouseId]?.[item.productId] ?? 0
                        : 0;
                      const neededBase =
                        (qtys[item.id] ?? item.quantity) * item.productUnit.factor;
                      const enough = avail >= neededBase;
                      return (
                        <tr key={item.id}>
                          <td className="py-2.5 pr-3">
                            <div className="flex items-center gap-3">
                              <div className="bg-muted/40 relative size-10 shrink-0 overflow-hidden rounded-md border">
                                {item.product.imageUrl ? (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img
                                    src={item.product.imageUrl}
                                    alt={item.product.name}
                                    className="h-full w-full object-cover"
                                  />
                                ) : (
                                  <div className="text-muted-foreground flex h-full w-full items-center justify-center">
                                    <Package className="size-4 opacity-40" />
                                  </div>
                                )}
                              </div>
                              <div>
                                <div className="font-medium">{item.product.name}</div>
                                <div className="text-xs text-muted-foreground">
                                  {item.productUnit.name} (×{item.productUnit.factor}) @{" "}
                                  {Number(item.unitPrice).toFixed(2)} ETB
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-2 py-2.5 text-right">{item.quantity}</td>
                          <td className="px-2 py-2.5 text-right">
                            {order.status === "PENDING" && permissions.canConfirm ? (
                              <Input
                                type="number"
                                min={0}
                                max={item.quantity}
                                value={
                                  qtyInputs[item.id] ??
                                  String(qtys[item.id] ?? item.quantity)
                                }
                                onChange={(e) => {
                                  const raw = e.target.value;
                                  if (raw === "") {
                                    setQtyInputs((prev) => ({
                                      ...prev,
                                      [item.id]: "",
                                    }));
                                    setQtys((prev) => ({ ...prev, [item.id]: 0 }));
                                  } else {
                                    const parsed = Math.floor(Number(raw));
                                    if (Number.isNaN(parsed)) return;
                                    const clamped = Math.max(
                                      0,
                                      Math.min(item.quantity, parsed)
                                    );
                                    setQtyInputs((prev) => ({
                                      ...prev,
                                      [item.id]:
                                        parsed > item.quantity
                                          ? String(clamped)
                                          : raw,
                                    }));
                                    setQtys((prev) => ({
                                      ...prev,
                                      [item.id]: clamped,
                                    }));
                                  }
                                }}
                                onBlur={() => {
                                  setQtyInputs((prev) => {
                                    const next = { ...prev };
                                    delete next[item.id];
                                    return next;
                                  });
                                }}
                                className="ml-auto w-20 text-right"
                              />
                            ) : (
                              item.confirmedQuantity ?? item.quantity
                            )}
                          </td>
                          <td
                            className={`px-2 py-2.5 text-right text-xs font-medium ${
                              enough ? "text-emerald-700" : "text-destructive"
                            }`}
                          >
                            {avail} / {neededBase}
                          </td>
                          <td className="py-2.5 pl-2 text-right font-medium">
                            {Number(item.lineTotal).toFixed(2)} ETB
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="space-y-3 md:hidden">
                {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                {order.items.map((item: any) => {
                  const avail = warehouseId
                    ? stockMap[warehouseId]?.[item.productId] ?? 0
                    : 0;
                  const neededBase =
                    (qtys[item.id] ?? item.quantity) * item.productUnit.factor;
                  const enough = avail >= neededBase;
                  return (
                    <div
                      key={item.id}
                      className="space-y-3 rounded-xl border p-3"
                    >
                      <div className="flex items-center gap-3">
                        <div className="bg-muted/40 relative size-10 shrink-0 overflow-hidden rounded-md border">
                          {item.product.imageUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={item.product.imageUrl}
                              alt={item.product.name}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="text-muted-foreground flex h-full w-full items-center justify-center">
                              <Package className="size-4 opacity-40" />
                            </div>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-medium">
                            {item.product.name}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {item.productUnit.name} (×{item.productUnit.factor}) @{" "}
                            {Number(item.unitPrice).toFixed(2)} ETB
                          </div>
                        </div>
                      </div>
                      <div className="grid grid-cols-3 gap-2 border-t pt-2 text-xs">
                        <div>
                          <span className="text-muted-foreground block">
                            Ordered
                          </span>
                          <span className="font-mono font-medium">
                            {item.quantity}
                          </span>
                        </div>
                        <div>
                          <span className="text-muted-foreground block">
                            Confirmed
                          </span>
                          {order.status === "PENDING" && permissions.canConfirm ? (
                            <Input
                              type="number"
                              min={0}
                              max={item.quantity}
                              value={
                                qtyInputs[item.id] ??
                                String(qtys[item.id] ?? item.quantity)
                              }
                              onChange={(e) => {
                                const raw = e.target.value;
                                if (raw === "") {
                                  setQtyInputs((prev) => ({
                                    ...prev,
                                    [item.id]: "",
                                  }));
                                  setQtys((prev) => ({ ...prev, [item.id]: 0 }));
                                } else {
                                  const parsed = Math.floor(Number(raw));
                                  if (Number.isNaN(parsed)) return;
                                  const clamped = Math.max(
                                    0,
                                    Math.min(item.quantity, parsed)
                                  );
                                  setQtyInputs((prev) => ({
                                    ...prev,
                                    [item.id]:
                                      parsed > item.quantity
                                        ? String(clamped)
                                        : raw,
                                  }));
                                  setQtys((prev) => ({
                                    ...prev,
                                    [item.id]: clamped,
                                  }));
                                }
                              }}
                              onBlur={() => {
                                setQtyInputs((prev) => {
                                  const next = { ...prev };
                                  delete next[item.id];
                                  return next;
                                });
                              }}
                              className="mt-1 h-8 w-full text-right"
                            />
                          ) : (
                            <span className="font-mono font-medium">
                              {item.confirmedQuantity ?? item.quantity}
                            </span>
                          )}
                        </div>
                        <div className="text-right">
                          <span className="text-muted-foreground block">
                            Avail (Base)
                          </span>
                          <span
                            className={`font-mono font-medium ${
                              enough ? "text-emerald-700" : "text-destructive"
                            }`}
                          >
                            {avail} / {neededBase}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center justify-between border-t pt-2 text-xs font-medium">
                        <span className="text-muted-foreground">Line Total</span>
                        <span className="font-mono font-semibold">
                          {Number(item.lineTotal).toFixed(2)} ETB
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {order.status === "PENDING" && permissions.canConfirm && (
                <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
                  <Button
                    disabled={busy || !warehouseId}
                    onClick={() =>
                      runAction(
                        () =>
                          confirmOnlineOrderAction({
                            orderId: order.id,
                            warehouseId,
                            items: order.items.map(
                              (i: { id: string; quantity: number }) => ({
                                itemId: i.id,
                                confirmedQty: qtys[i.id] ?? i.quantity,
                              })
                            ),
                          }),
                        "Order confirmed"
                      )
                    }
                  >
                    <Check className="mr-1.5 h-4 w-4" />
                    Confirm Order
                  </Button>

                  <Button
                    variant="destructive"
                    disabled={busy}
                    onClick={() => setCancelDialogOpen(true)}
                  >
                    <X className="mr-1.5 h-4 w-4" />
                    Cancel Order
                  </Button>
                </div>
              )}

              <Dialog
                open={cancelDialogOpen}
                onOpenChange={(open) => {
                  setCancelDialogOpen(open);
                  if (!open) setCancelReason("");
                }}
              >
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Cancel Order</DialogTitle>
                    <DialogDescription>
                      Please provide a reason for cancelling order {order.number}.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-2">
                    <Label htmlFor="cancel-order-reason">Cancellation Reason</Label>
                    <Input
                      id="cancel-order-reason"
                      placeholder="Enter reason (min 3 characters)..."
                      value={cancelReason}
                      onChange={(e) => setCancelReason(e.target.value)}
                    />
                  </div>
                  <DialogFooter>
                    <Button
                      variant="outline"
                      disabled={busy}
                      onClick={() => setCancelDialogOpen(false)}
                    >
                      Keep Order
                    </Button>
                    <Button
                      variant="destructive"
                      disabled={busy || cancelReason.trim().length < 3}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          const res = await cancelOnlineOrderAction({
                            orderId: order.id,
                            reason: cancelReason,
                          });
                          if (res?.serverError) {
                            toast.error(res.serverError);
                            return;
                          }
                          toast.success("Order cancelled");
                          setCancelDialogOpen(false);
                          setCancelReason("");
                          router.refresh();
                        } catch (e) {
                          toast.error(
                            e instanceof Error ? e.message : "Operation failed"
                          );
                        } finally {
                          setBusy(false);
                        }
                      }}
                    >
                      Confirm Cancellation
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>

              {order.status === "PENDING_DISPATCH" && (
                <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
                  Pending dispatch approval from{" "}
                  <span className="font-medium">
                    {order.assignedSalesUser?.name ?? "assigned sales rep"}
                  </span>
                  {order.stockIssue?.number
                    ? ` (Issue ${order.stockIssue.number})`
                    : ""}
                  . Warehouse stock will be deducted once the sales rep approves
                  receipt.
                </div>
              )}

              {order.status === "DISPATCHED" && permissions.canDeliver && (
                <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
                  {order.paymentMethod === "CASH" ? (
                    <div className="flex items-center gap-2">
                      <Checkbox
                        id="codCollected"
                        checked={codCollected}
                        onCheckedChange={(v) => setCodCollected(v === true)}
                      />
                      <Label htmlFor="codCollected">
                        COD cash collected ({Number(order.total).toFixed(2)} ETB)
                      </Label>
                    </div>
                  ) : (
                    <span className="text-sm text-muted-foreground">
                      Bank Transfer verification: {order.paymentVerification}
                    </span>
                  )}
                  <Button
                    disabled={busy}
                    onClick={() =>
                      runAction(
                        () =>
                          deliverOnlineOrderAction({
                            orderId: order.id,
                            codCollected,
                          }),
                        "Order marked as delivered"
                      )
                    }
                  >
                    <PackageCheck className="mr-1.5 h-4 w-4" />
                    Mark Delivered
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="min-w-0 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Totals &amp; Payment</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Subtotal</span>
                <span>{Number(order.subtotal).toFixed(2)} ETB</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">VAT</span>
                <span>{Number(order.vatAmount).toFixed(2)} ETB</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Delivery Fee</span>
                <span>{Number(order.deliveryFee).toFixed(2)} ETB</span>
              </div>
              <div className="flex justify-between border-t pt-2 font-bold">
                <span>Total</span>
                <span>{Number(order.total).toFixed(2)} ETB</span>
              </div>

              <div className="space-y-1 pt-2">
                <p>
                  <span className="text-muted-foreground">Method:</span>{" "}
                  {order.paymentMethod.replace("_", " ")}
                </p>
                {order.bankAccount && (
                  <div className="flex items-center gap-2 pt-1">
                    <BankLogo
                      bankName={order.bankAccount.bankName || order.bankAccount.name}
                      size="sm"
                    />
                    <span className="text-xs font-medium">
                      {order.bankAccount.bankName || order.bankAccount.name}{" "}
                      <span className="font-mono text-muted-foreground">
                        ({order.bankAccount.accountNumber || order.bankAccount.name})
                      </span>
                    </span>
                  </div>
                )}
                {order.paymentReference && (
                  <p>
                    <span className="text-muted-foreground">Reference:</span>{" "}
                    <span className="font-mono text-xs">{order.paymentReference}</span>
                  </p>
                )}
                {order.assignedSalesUser && (
                  <p>
                    <span className="text-muted-foreground">Sales Rep:</span>{" "}
                    {order.assignedSalesUser.name}
                  </p>
                )}
                {order.sale && (
                  <p>
                    <span className="text-muted-foreground">Sale Invoice:</span>{" "}
                    {order.sale.number}
                  </p>
                )}
              </div>

              {order.paymentProofUrl && (
                <div className="pt-2">
                  <p className="mb-1 text-xs text-muted-foreground">Payment Proof</p>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={order.paymentProofUrl}
                    alt="Payment proof"
                    className="max-h-48 rounded border object-contain"
                  />
                </div>
              )}

              {order.paymentVerification === "VERIFIED" && savedVerifiedData?.verified && (
                <div className="mt-2 space-y-1.5 rounded-lg border border-emerald-300 bg-emerald-50/70 p-2.5 text-xs dark:border-emerald-800 dark:bg-emerald-950/30">
                  <div className="flex items-center gap-1.5 font-semibold text-emerald-800 dark:text-emerald-300">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                    Cheki.et Verified Receipt
                  </div>
                  {typeof savedVerifiedData.amount === "number" && (
                    <p className="font-mono text-[11px]">
                      Confirmed: {savedVerifiedData.currency || "ETB"}{" "}
                      {savedVerifiedData.amount.toFixed(2)}
                    </p>
                  )}
                  {savedVerifiedData.senderName && (
                    <p className="text-[11px] text-muted-foreground">
                      Sender: <span className="text-foreground">{savedVerifiedData.senderName}</span>
                    </p>
                  )}
                  {savedVerifiedData.date && (
                    <p className="text-[11px] text-muted-foreground">
                      Date: <span className="text-foreground">{savedVerifiedData.date}</span>
                    </p>
                  )}
                  {savedVerifiedData.sourceUrl && (
                    <a
                      href={savedVerifiedData.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                    >
                      Official Receipt <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              )}

              {order.paymentMethod === "BANK_TRANSFER" &&
                order.paymentVerification !== "VERIFIED" &&
                permissions.canVerifyPayment && (
                  <div className="space-y-3 pt-3 border-t">
                    {bankAccounts.length > 0 && (
                      <div className="space-y-1.5">
                        <Label className="text-xs font-medium">
                          Receiving Bank Account
                        </Label>
                        <BankAccountSelect
                          accounts={bankAccounts}
                          value={selectedBankAccountId}
                          onValueChange={(v) => {
                            setSelectedBankAccountId(v);
                            setChekiResult(null);
                          }}
                        />
                      </div>
                    )}

                    <ChekiVerifyCard
                      bankAccount={selectedBankAccount}
                      reference={paymentReference}
                      onReferenceChange={setPaymentReference}
                      expectedAmount={Number(order.total)}
                      defaultPhone={order.customer?.phone || ""}
                      result={chekiResult}
                      onResultChange={setChekiResult}
                    />

                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        className="flex-1"
                        disabled={busy}
                        onClick={() =>
                          runAction(
                            () =>
                              verifyOrderPaymentAction({
                                orderId: order.id,
                                approved: true,
                                bankAccountId: selectedBankAccountId || undefined,
                                paymentReference: paymentReference.trim() || undefined,
                                chekiVerification: chekiResult?.verified
                                  ? {
                                      verified: true,
                                      bank: chekiResult.bank,
                                      bankCode: chekiResult.bankCode,
                                      reference: chekiResult.reference,
                                      amount: chekiResult.amount,
                                      currency: chekiResult.currency,
                                      senderName: chekiResult.senderName,
                                      receiverName: chekiResult.receiverName,
                                      receiverAccount: chekiResult.receiverAccount,
                                      date: chekiResult.date,
                                      sourceUrl: chekiResult.sourceUrl,
                                    }
                                  : undefined,
                              }),
                            "Payment verified"
                          )
                        }
                      >
                        <Check className="mr-1 h-3.5 w-3.5" />
                        {chekiResult?.verified ? "Approve Verified Payment" : "Verify Payment"}
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        disabled={busy}
                        onClick={() =>
                          runAction(
                            () =>
                              verifyOrderPaymentAction({
                                orderId: order.id,
                                approved: false,
                                bankAccountId: selectedBankAccountId || undefined,
                                paymentReference: paymentReference.trim() || undefined,
                              }),
                            "Payment rejected"
                          )
                        }
                      >
                        <X className="mr-1 h-3.5 w-3.5" />
                        Reject
                      </Button>
                    </div>
                  </div>
                )}
            </CardContent>
          </Card>

          {addr && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Delivery Address</CardTitle>
              </CardHeader>
              <CardContent className="space-y-1 text-sm text-muted-foreground">
                <p className="font-medium text-foreground">
                  {addr.label || "Delivery"}
                </p>
                <p>
                  {addr.recipientName} — {addr.phone}
                </p>
                <p>{addr.streetAddress}</p>
                <p>
                  {addr.city}, {addr.region}
                </p>
                {order.customerNote && (
                  <p className="pt-1 text-xs italic">Note: {order.customerNote}</p>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      <Dialog open={dispatchDialogOpen} onOpenChange={setDispatchDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Dispatch Order</DialogTitle>
            <DialogDescription>
              Select a sales representative to assign this dispatch.
            </DialogDescription>
          </DialogHeader>
          {(() => {
            const existingIssue = salesUserId
              ? todayIssueBySalesRep[salesUserId]
              : undefined;
            const wrongWarehouse =
              existingIssue && existingIssue.warehouseId !== order.warehouseId;
            const isDraftIssue =
              existingIssue && existingIssue.status === "DRAFT";
            const canSubmit =
              Boolean(salesUserId) && !wrongWarehouse && !isDraftIssue && !busy;

            return (
              <>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="dispatch-sales-rep">
                      Sales Representative
                    </Label>
                    <Select
                      value={salesUserId}
                      onValueChange={(v) => setSalesUserId(v ?? "")}
                    >
                      <SelectTrigger id="dispatch-sales-rep" className="w-full">
                        <SelectValue placeholder="Select sales representative">
                          {salesReps.find((rep) => rep.id === salesUserId)
                            ?.name || "Select sales representative"}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {salesReps.map((rep) => (
                          <SelectItem key={rep.id} value={rep.id}>
                            {rep.name}
                            {rep.ownedVanWarehouse
                              ? ` (${rep.ownedVanWarehouse.code})`
                              : ""}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {salesUserId && !existingIssue && (
                    <div className="rounded-md border bg-muted/40 p-3 text-sm text-muted-foreground">
                      This sales rep has no issue for today. A new issue will be
                      created with <span className="font-medium text-foreground">Pending Approval</span>{" "}
                      status. Warehouse inventory will not be deducted until the
                      sales rep approves it.
                    </div>
                  )}

                  {existingIssue && !wrongWarehouse && !isDraftIssue && (
                    <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
                      This sales rep already has today&apos;s issue (
                      <span className="font-mono font-medium">
                        {existingIssue.number}
                      </span>
                      ). Confirming will reload these products onto that issue.
                      Warehouse inventory will be deducted when the sales rep
                      approves receiving the reload.
                    </div>
                  )}

                  {wrongWarehouse && (
                    <div className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
                      This sales rep already has today&apos;s issue (
                      <span className="font-mono font-medium">
                        {existingIssue.number}
                      </span>
                      ) from a different warehouse and cannot be reloaded from
                      this order&apos;s warehouse.
                    </div>
                  )}

                  {isDraftIssue && (
                    <div className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
                      This sales rep has an unfinalized draft issue (
                      <span className="font-mono font-medium">
                        {existingIssue.number}
                      </span>
                      ) today. Finalize or cancel it first.
                    </div>
                  )}
                </div>

                <DialogFooter>
                  <Button
                    variant="outline"
                    onClick={() => setDispatchDialogOpen(false)}
                    disabled={busy}
                  >
                    Cancel
                  </Button>
                  <Button
                    disabled={!canSubmit}
                    onClick={async () => {
                      await runAction(
                        () =>
                          dispatchOnlineOrderAction({
                            orderId: order.id,
                            salesUserId,
                          }),
                        existingIssue
                          ? `Products reloaded onto ${existingIssue.number} (pending sales rep approval)`
                          : "Pending dispatch issue created for sales rep approval"
                      );
                      setDispatchDialogOpen(false);
                    }}
                  >
                    <Truck className="mr-1.5 h-4 w-4" />
                    {existingIssue
                      ? "Reload to Sales Rep's Issue"
                      : "Send Pending Dispatch"}
                  </Button>
                </DialogFooter>
              </>
            );
          })()}
        </DialogContent>
      </Dialog>
    </div>
  );
}
