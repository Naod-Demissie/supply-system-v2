"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Download,
  User,
  Clock,
  Building,
  CreditCard,
  Eye,
  XCircle,
  ZoomIn,
  ExternalLink,
  ImageIcon,
} from "lucide-react";
import { PdfActions } from "@/components/shared/PdfActions";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { updateFiscalReceiptNumberAction } from "@/features/field-workflow/actions";
import {
  cancelPendingSaleAction,
  completePendingSaleAction,
} from "@/features/orders/actions";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDateOnly, formatEatDateTime } from "@/lib/calendar/date-utils";
import { useCalendarPreference } from "@/components/shared/useCalendarPreference";
import { RecordPageHeader } from "@/components/shared/RecordPageHeader";
import { resolvePaymentMethodInfo } from "@/lib/constants/payment-methods";

export interface SaleDetailProps {
  sale: {
    id: string;
    receiptNo: string;
    soldAt: Date | string;
    status: string;
    subtotal: string | number;
    vatAmount: string | number;
    total: string | number;
    amountPaid: string | number;
    amountDue: string | number;
    fiscalReceiptNumber?: string | null;
    warehouse: {
      name: string;
      code: string;
      phone: string | null;
      streetAddress: string | null;
      region: string;
    };
    soldBy: {
      id: string;
      name: string;
      email?: string | null;
    };
    creditAccount?: {
      id: string;
      name: string;
      phone: string | null;
    } | null;
    customer?: {
      id: string;
      businessName: string;
      phone: string | null;
      creditEnabled?: boolean;
    } | null;
    salesOrder?: {
      id: string;
      number: string;
      status: string;
      paymentVerification: string;
      paymentProofUrl: string | null;
    } | null;
    payments: Array<{
      id: string;
      method: "CASH" | "BANK_TRANSFER" | "CREDIT";
      amount: string | number;
      reference?: string | null;
      proofUrl?: string | null;
    }>;
    items: Array<{
      id: string;
      quantity: number;
      unitPrice: string | number;
      vatAmount: string | number;
      lineTotal: string | number;
      unitCostSnapshot?: string | number;
      product: {
        id: string;
        name?: string;
        brandName?: string | null;
        size?: string | null;
        baseUnitName: string;
      };
      productUnit: {
        id: string;
        name: string;
        factor: number;
      };
      batch: {
        id: string;
        batchNumber: string;
        expiryDate: Date | string;
      };
    }>;
  };
  companySetting?: {
    companyName?: string | null;
    tin: string;
    vatRegistrationNo?: string | null;
    receiptFooter?: string | null;
    vatRate?: string | number | null;
  } | null;
  locale?: "en" | "am";
  canViewCost?: boolean;
  canCompletePendingSale?: boolean;
  bankAccounts?: Array<{
    id: string;
    name: string;
    bankName: string | null;
    accountNumber: string | null;
  }>;
}

export function SaleDetailView({
  sale,
  companySetting,
  locale = "en",
  canViewCost = false,
  canCompletePendingSale = false,
  bankAccounts = [],
}: SaleDetailProps) {
  const router = useRouter();
  const [selectedProof, setSelectedProof] = useState<{
    url: string;
    method: string;
    reference?: string | null;
    amount: string | number;
  } | null>(null);
  const calendarPreference = useCalendarPreference();

  const soldDate = new Date(sale.soldAt);
  const vatPercentage = companySetting?.vatRate || "15";

  // Calculate COGS and Gross Margin if user is authorized
  let totalCogs = 0;
  if (canViewCost) {
    totalCogs = sale.items.reduce((sum, item) => {
      const cost = parseFloat(String(item.unitCostSnapshot || "0"));
      const factor = item.productUnit.factor || 1;
      return sum + cost * factor * item.quantity;
    }, 0);
  }
  const revenueExVat = parseFloat(String(sale.subtotal));
  const grossProfit = revenueExVat - totalCogs;
  const grossMarginPercent = revenueExVat > 0 ? (grossProfit / revenueExVat) * 100 : 0;
  const [fiscalInput, setFiscalInput] = useState(sale.fiscalReceiptNumber ?? "");
  const [savingFiscal, setSavingFiscal] = useState(false);
  const initialMethod = sale.payments[0]?.method ?? "CASH";
  const [pendingMethod, setPendingMethod] = useState<"CASH" | "BANK_TRANSFER" | "CREDIT">(
    initialMethod
  );
  const [codCollected, setCodCollected] = useState(initialMethod === "CASH");
  const [bankAccountId, setBankAccountId] = useState(bankAccounts[0]?.id ?? "");
  const [bankReference, setBankReference] = useState(sale.payments[0]?.reference ?? "");
  const [cancelReason, setCancelReason] = useState("");
  const [pendingBusy, setPendingBusy] = useState(false);

  const isPreVerifiedBankOrder =
    sale.salesOrder?.paymentVerification === "VERIFIED" &&
    pendingMethod === "BANK_TRANSFER";

  async function handleCompletePendingSale() {
    setPendingBusy(true);
    try {
      const res = await completePendingSaleAction({
        saleId: sale.id,
        paymentMethod: pendingMethod,
        bankAccountId:
          pendingMethod === "BANK_TRANSFER" && !isPreVerifiedBankOrder
            ? bankAccountId || null
            : null,
        reference:
          pendingMethod === "BANK_TRANSFER" ? bankReference || null : null,
        proofUrl:
          pendingMethod === "BANK_TRANSFER"
            ? sale.payments[0]?.proofUrl ?? sale.salesOrder?.paymentProofUrl ?? null
            : null,
        codCollected: pendingMethod === "CASH" ? codCollected : undefined,
      });
      if (res?.serverError) {
        toast.error(res.serverError);
        return;
      }
      toast.success("Sale completed and van stock deducted");
      router.refresh();
    } finally {
      setPendingBusy(false);
    }
  }

  async function handleCancelPendingSale() {
    if (cancelReason.trim().length < 3) {
      toast.error("Please enter a cancellation reason (at least 3 characters)");
      return;
    }
    setPendingBusy(true);
    try {
      const res = await cancelPendingSaleAction({
        saleId: sale.id,
        reason: cancelReason.trim(),
      });
      if (res?.serverError) {
        toast.error(res.serverError);
        return;
      }
      toast.success("Pending sale cancelled");
      router.refresh();
    } finally {
      setPendingBusy(false);
    }
  }

  async function handleSaveFiscal() {
    setSavingFiscal(true);
    try {
      const res = await updateFiscalReceiptNumberAction({
        saleId: sale.id,
        fiscalReceiptNumber: fiscalInput,
      });
      if (res?.serverError) {
        toast.error(res.serverError);
      } else {
        toast.success("Fiscal receipt number saved");
      }
    } finally {
      setSavingFiscal(false);
    }
  }

  return (
    <div className="w-full space-y-6">
      <RecordPageHeader
        backHref="/sales"
        backLabel={"Back to Sales"}
        actions={
          <PdfActions pdfHref={`/api/sales/${sale.id}/pdf`} />
        }
      >
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-foreground font-mono text-base font-bold sm:text-lg">
                {sale.receiptNo}
              </span>
              {sale.status === "COMPLETED" ? (
                <Badge
                  variant="outline"
                  className="border-emerald-300 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400"
                >
                  {"Completed"}
                </Badge>
              ) : sale.status === "PENDING" ? (
                <Badge
                  variant="outline"
                  className="border-amber-300 bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300"
                >
                  {"Pending"}
                </Badge>
              ) : (
                <Badge
                  variant="outline"
                  className="border-rose-300 bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400"
                >
                  {"Cancelled"}
                </Badge>
              )}

              <div className="flex items-center gap-1.5">
                <Input
                  value={fiscalInput}
                  onChange={(e) => setFiscalInput(e.target.value)}
                  placeholder="ERCA Fiscal #"
                  className="h-7 w-36 font-mono text-xs"
                  aria-label="ERCA Fiscal Receipt Number"
                />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 px-2 text-xs"
                  disabled={savingFiscal}
                  onClick={handleSaveFiscal}
                >
                  {savingFiscal ? "..." : "Save"}
                </Button>
              </div>
            </div>

            <div className="text-muted-foreground flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
              <span className="flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" />
                {formatEatDateTime(soldDate, true, {
                  calendar: calendarPreference,
                  locale,
                })}
              </span>
              <span className="flex items-center gap-1">
                <User className="h-3.5 w-3.5" />
                {sale.soldBy.name}
              </span>
              <span className="flex items-center gap-1">
                <Building className="h-3.5 w-3.5" />
                {sale.warehouse.name} ({sale.warehouse.code})
              </span>
            </div>
          </div>
        </div>
      </RecordPageHeader>

      {sale.status === "PENDING" && canCompletePendingSale && (
        <Card className="border-amber-300/70 bg-amber-50/40 dark:bg-amber-950/10">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">
              Complete Pending Delivery Sale
              {sale.salesOrder ? ` (Order ${sale.salesOrder.number})` : ""}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div className="space-y-1.5">
                <Label>Payment Method</Label>
                <Select
                  value={pendingMethod}
                  onValueChange={(v) =>
                    setPendingMethod(v as "CASH" | "BANK_TRANSFER" | "CREDIT")
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="CASH">Cash</SelectItem>
                    <SelectItem value="BANK_TRANSFER">Bank Transfer</SelectItem>
                    {sale.customer?.creditEnabled && (
                      <SelectItem value="CREDIT">Credit</SelectItem>
                    )}
                  </SelectContent>
                </Select>
              </div>

              {pendingMethod === "CASH" && (
                <div className="flex items-center gap-2 pt-6">
                  <Checkbox
                    id="pendingCodCollected"
                    checked={codCollected}
                    onCheckedChange={(v) => setCodCollected(v === true)}
                  />
                  <Label htmlFor="pendingCodCollected">
                    Cash collected (ETB {Number(sale.total).toFixed(2)})
                  </Label>
                </div>
              )}

              {pendingMethod === "BANK_TRANSFER" && !isPreVerifiedBankOrder && (
                <>
                  <div className="space-y-1.5">
                    <Label>Receiving Bank Account</Label>
                    <Select
                      value={bankAccountId}
                      onValueChange={(v) => setBankAccountId(v ?? "")}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select bank account" />
                      </SelectTrigger>
                      <SelectContent>
                        {bankAccounts.map((acc) => (
                          <SelectItem key={acc.id} value={acc.id}>
                            {(acc.bankName || acc.name) +
                              (acc.accountNumber ? ` (${acc.accountNumber})` : "")}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Transfer Reference (Optional)</Label>
                    <Input
                      value={bankReference}
                      onChange={(e) => setBankReference(e.target.value)}
                      placeholder="Reference / TT #"
                    />
                  </div>
                </>
              )}

              {isPreVerifiedBankOrder && (
                <div className="flex items-center pt-6 text-sm text-emerald-700 dark:text-emerald-400">
                  Bank transfer already verified on online order.
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-3">
              <Button
                type="button"
                disabled={pendingBusy || (pendingMethod === "CASH" && !codCollected)}
                onClick={handleCompletePendingSale}
              >
                <CheckCircle2 className="mr-1.5 h-4 w-4" />
                {pendingBusy ? "Completing..." : "Complete Sale"}
              </Button>

              <div className="flex flex-wrap items-center gap-2">
                <Input
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="Cancellation reason..."
                  className="h-9 w-56"
                />
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  disabled={pendingBusy}
                  onClick={handleCancelPendingSale}
                >
                  <XCircle className="mr-1.5 h-4 w-4" />
                  Cancel Sale
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Items Table */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold">
            {"Sold Items"} ({sale.items.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {/* Mobile Item Cards (sm:hidden) */}
          <div className="sm:hidden divide-y divide-border">
            {sale.items.map((item) => (
              <div key={item.id} className="p-3 space-y-1.5 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-semibold text-foreground">
                        {item.product.name}
                      </span>
                    </div>
                    {item.product.brandName && (
                      <div className="text-[11px] text-muted-foreground">
                        {item.product.brandName}
                      </div>
                    )}
                  </div>
                  <div className="text-right font-mono font-bold text-sm text-foreground">
                    ETB {typeof item.lineTotal === "number" ? item.lineTotal.toFixed(2) : item.lineTotal}
                  </div>
                </div>

                <div className="flex items-center justify-between text-[11px] text-muted-foreground pt-0.5">
                  <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                    <Badge variant="outline" className="px-1.5 py-0 text-[10px] font-mono bg-stone-50 dark:bg-zinc-800">
                      {item.batch.batchNumber}
                    </Badge>
                    <span>
                      {"Exp"}: {formatDateOnly(item.batch.expiryDate, { calendar: calendarPreference, locale, style: "short" })}
                    </span>
                  </div>
                  <Badge variant="secondary" className="text-[10px] px-1.5 py-0 h-5">
                    {item.quantity} {item.productUnit.name}
                  </Badge>
                </div>

                <div className="flex items-center justify-between text-[10px] text-muted-foreground border-t border-border/50 pt-1">
                  <span>
                    {"Unit Price"}: ETB {typeof item.unitPrice === "number" ? item.unitPrice.toFixed(2) : item.unitPrice}
                  </span>
                  <span>
                    {"VAT"}: ETB {typeof item.vatAmount === "number" ? item.vatAmount.toFixed(2) : item.vatAmount}
                  </span>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop/Tablet Table (hidden sm:block) */}
          <div className="hidden sm:block overflow-x-auto">
            <Table className="min-w-[560px]">
              <TableHeader>
                <TableRow>
                  <TableHead className="text-xs">{"Product"}</TableHead>
                  <TableHead className="text-xs">{"Batch"}</TableHead>
                  <TableHead className="text-center text-xs">
                    {"Quantity"}
                  </TableHead>
                  <TableHead className="text-right text-xs">
                    {"Unit Price"}
                  </TableHead>
                  {canViewCost && (
                    <TableHead className="text-right text-xs">
                      {"Unit Cost"}
                    </TableHead>
                  )}
                  <TableHead className="text-right text-xs">{"VAT"}</TableHead>
                  <TableHead className="text-right text-xs">
                    {"Total Amount"}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sale.items.map((item) => (
                  <TableRow key={item.id} className="text-xs">
                    <TableCell>
                      <div className="flex items-center gap-1.5">
                        <span className="font-medium text-foreground">
                          {item.product.name}
                        </span>
                      </div>
                      {item.product.brandName && (
                        <div className="text-muted-foreground text-[10px]">
                          {item.product.brandName}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      <div className="flex flex-col gap-0.5">
                        <Badge variant="outline" className="w-fit font-mono text-[10px] bg-stone-50 dark:bg-zinc-800/80 px-1.5 py-0 border-stone-200 dark:border-zinc-700">
                          {item.batch.batchNumber}
                        </Badge>
                        <span className="text-muted-foreground text-[10px]">
                          {"Exp"}:{" "}
                          {formatDateOnly(item.batch.expiryDate, {
                            calendar: calendarPreference,
                            locale,
                          })}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="text-center font-medium">
                      {item.quantity} {item.productUnit.name}
                    </TableCell>
                    <TableCell className="text-right font-mono">
                      ETB{" "}
                      {typeof item.unitPrice === "number"
                        ? item.unitPrice.toFixed(2)
                        : item.unitPrice}
                    </TableCell>
                    {canViewCost && (
                      <TableCell className="text-right font-mono text-muted-foreground text-[11px]">
                        ETB{" "}
                        {item.unitCostSnapshot
                          ? Number(item.unitCostSnapshot).toFixed(2)
                          : "0.00"}
                      </TableCell>
                    )}
                    <TableCell className="text-right font-mono">
                      ETB{" "}
                      {typeof item.vatAmount === "number"
                        ? item.vatAmount.toFixed(2)
                        : item.vatAmount}
                    </TableCell>
                    <TableCell className="text-right font-mono font-bold">
                      ETB{" "}
                      {typeof item.lineTotal === "number"
                        ? item.lineTotal.toFixed(2)
                        : item.lineTotal}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Financials & Payments Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* Payments breakdown */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-muted-foreground text-xs font-semibold uppercase">
              {"Payments Received"}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            {sale.payments.map((p) => {
              const info = resolvePaymentMethodInfo(p);
              const isDigitalPayment = p.method === "BANK_TRANSFER";

              return (
                <div
                  key={p.id}
                  className="space-y-2 border-b pb-2 last:border-b-0 last:pb-0"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Image
                        src={info.svg}
                        alt={info.name}
                        width={20}
                        height={20}
                        className="h-5 w-5 object-contain shrink-0"
                      />
                      <span className="font-semibold text-foreground">{info.name}</span>
                      {p.reference && (
                        <span className="text-muted-foreground font-mono text-[10px]">
                          (Ref: {p.reference})
                        </span>
                      )}
                    </div>
                    <span className="font-mono font-bold text-foreground">
                      ETB{" "}
                      {typeof p.amount === "number"
                        ? p.amount.toFixed(2)
                        : p.amount}
                    </span>
                  </div>

                  {/* Screenshot Preview for Digital Wallets & Bank Transfer */}
                  {isDigitalPayment && (
                    <div className="pl-8 pt-0.5">
                      {p.proofUrl ? (
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 rounded-lg border bg-muted/20 p-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <button
                              type="button"
                              onClick={() =>
                                setSelectedProof({
                                  url: p.proofUrl!,
                                  method: info.name,
                                  reference: p.reference,
                                  amount: p.amount,
                                })
                              }
                              className="group relative h-16 w-20 shrink-0 cursor-pointer overflow-hidden rounded-md border border-border bg-background shadow-2xs hover:opacity-95 focus:outline-hidden focus:ring-2 focus:ring-ring"
                              title={"Click thumbnail to view enlarged preview"}
                            >
                              <img
                                src={p.proofUrl}
                                alt={`${info.name} Proof`}
                                className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                              />
                              <div className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 transition-opacity group-hover:opacity-100">
                                <ZoomIn className="h-4 w-4 text-white" />
                              </div>
                            </button>
                            <div className="min-w-0 space-y-0.5">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-semibold text-xs text-foreground">
                                  {"Payment Screenshot"}
                                </span>
                                <Badge
                                  variant="outline"
                                  className="h-4 border-emerald-300 bg-emerald-50 px-1 text-[9px] font-medium text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400"
                                >
                                  {"Attached"}
                                </Badge>
                              </div>
                              <p className="font-mono text-[11px] text-muted-foreground truncate">
                                {p.reference ? `${"Reference"}: ${p.reference}` : "No reference ID"}
                              </p>
                              <p className="text-[10px] text-muted-foreground">
                                {"Click thumbnail to view enlarged preview"}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                            <Button
                              type="button"
                              variant="outline"
                              size="xs"
                              className="h-7 text-xs"
                              onClick={() =>
                                setSelectedProof({
                                  url: p.proofUrl!,
                                  method: info.name,
                                  reference: p.reference,
                                  amount: p.amount,
                                })
                              }
                            >
                              <Eye className="mr-1 h-3.5 w-3.5" />
                              {"Preview"}
                            </Button>
                            <a
                              href={p.proofUrl}
                              target="_blank"
                              rel="noreferrer"
                              className={cn(
                                buttonVariants({ variant: "ghost", size: "xs" }),
                                "h-7 text-xs"
                              )}
                            >
                              <ExternalLink className="mr-1 h-3.5 w-3.5" />
                              {"Full Size"}
                            </a>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 rounded-lg border border-dashed bg-muted/10 p-2 text-muted-foreground text-[11px]">
                          <ImageIcon className="h-4 w-4 shrink-0 text-muted-foreground" />
                          <span>{"No payment transfer screenshot attached for this transaction"}</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}

            {sale.creditAccount &&
              parseFloat(sale.amountDue.toString()) > 0 && (
                <div className="flex items-center justify-between rounded bg-amber-50/50 p-2 py-1.5 text-amber-700 dark:bg-amber-950/30 dark:text-amber-300">
                  <div className="flex items-center gap-1.5">
                    <CreditCard className="h-4 w-4" />
                    <span>
                      {"Sold on credit to"}:{" "}
                      <Link
                        href={`/customers/${sale.creditAccount.id}`}
                        className="font-semibold underline"
                      >
                        {sale.creditAccount.name}
                      </Link>
                    </span>
                  </div>
                  <span className="font-mono font-bold">
                    ETB{" "}
                    {typeof sale.amountDue === "number"
                      ? sale.amountDue.toFixed(2)
                      : sale.amountDue}
                  </span>
                </div>
              )}
          </CardContent>
        </Card>

        {/* Totals Summary */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-muted-foreground text-xs font-semibold uppercase">
              {"Sale Summary"}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1.5 text-xs">
            <div className="text-muted-foreground flex justify-between">
              <span>{"Subtotal"}</span>
              <span className="font-mono">
                ETB{" "}
                {typeof sale.subtotal === "number"
                  ? sale.subtotal.toFixed(2)
                  : sale.subtotal}
              </span>
            </div>
            <div className="text-muted-foreground flex justify-between">
              <span>{"VAT"} ({vatPercentage}%)</span>
              <span className="font-mono">
                ETB{" "}
                {typeof sale.vatAmount === "number"
                  ? sale.vatAmount.toFixed(2)
                  : sale.vatAmount}
              </span>
            </div>
            <div className="text-foreground flex justify-between border-t pt-2 text-sm font-bold">
              <span>{"Total Amount"}</span>
              <span className="text-primary font-mono text-base">
                ETB{" "}
                {typeof sale.total === "number"
                  ? sale.total.toFixed(2)
                  : sale.total}
              </span>
            </div>
            <div className="flex justify-between pt-1 font-medium text-emerald-600">
              <span>{"Amount Paid"}</span>
              <span className="font-mono">
                ETB{" "}
                {typeof sale.amountPaid === "number"
                  ? sale.amountPaid.toFixed(2)
                  : sale.amountPaid}
              </span>
            </div>
            {parseFloat(sale.amountDue.toString()) > 0 && (
              <div className="flex justify-between font-medium text-amber-600">
                <span>{"Balance Due"}</span>
                <span className="font-mono">
                  ETB{" "}
                  {typeof sale.amountDue === "number"
                    ? sale.amountDue.toFixed(2)
                    : sale.amountDue}
                </span>
              </div>
            )}

            {/* Profit & Margin for authorized roles (System Admin / Admin / Accountant) */}
            {canViewCost && (
              <div className="mt-3 border-t border-dashed pt-2 space-y-1 text-muted-foreground">
                <div className="flex justify-between">
                  <span>{"Cost of Goods (COGS)"}</span>
                  <span className="font-mono">ETB {totalCogs.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-foreground font-medium">
                  <span>{"Gross Margin"}</span>
                  <span className="font-mono">
                    ETB {grossProfit.toFixed(2)} ({grossMarginPercent.toFixed(1)}%)
                  </span>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Payment Proof Screenshot Preview Modal */}
      <Dialog
        open={Boolean(selectedProof)}
        onOpenChange={(isOpen) => !isOpen && setSelectedProof(null)}
      >
        <DialogContent className="sm:max-w-xl max-h-[90vh] flex flex-col p-4 overflow-hidden">
          <DialogHeader>
            <DialogTitle className="text-sm font-semibold flex items-center gap-2">
              <ImageIcon className="h-4 w-4 text-primary" />
              {`${selectedProof?.method || ""} Payment Transfer Screenshot`}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              {selectedProof?.reference ? (
                <span className="font-mono">
                  {"Reference"}: {selectedProof.reference} •{" "}
                </span>
              ) : null}
              {"Amount"}:{" "}
              <span className="font-semibold text-foreground">
                ETB {selectedProof?.amount}
              </span>
            </DialogDescription>
          </DialogHeader>

          <div className="flex-1 min-h-0 overflow-auto border rounded-md bg-zinc-950/5 dark:bg-zinc-950 flex items-center justify-center p-2">
            {selectedProof?.url && (
              <img
                src={selectedProof.url}
                alt="Payment transfer screenshot"
                className="max-h-[60vh] w-auto max-w-full object-contain rounded"
              />
            )}
          </div>

          <div className="flex items-center justify-between pt-2 border-t text-xs">
            {selectedProof?.url ? (
              <a
                href={selectedProof.url}
                target="_blank"
                rel="noreferrer"
                download={`payment-proof-${sale.receiptNo}.jpg`}
                className="inline-flex items-center gap-1.5 text-primary hover:underline font-medium"
              >
                <Download className="h-3.5 w-3.5" />
                {"Download Original Image"}
              </a>
            ) : <span />}
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="text-xs"
              onClick={() => setSelectedProof(null)}
            >
              {"Close"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
