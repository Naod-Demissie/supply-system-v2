"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Can } from "@/components/shared/Can";
import { CreateInvoiceDialog } from "./CreateInvoiceDialog";
import {
  PackageCheck,
  Building2,
  Calendar,
  FileText,
  Receipt,
  Boxes,
  Snowflake,
} from "lucide-react";
import { PdfActions } from "@/components/shared/PdfActions";
import { RecordPageHeader } from "@/components/shared/RecordPageHeader";
import { formatDateOnly } from "@/lib/calendar/date-utils";
import { useCalendarPreference } from "@/components/shared/useCalendarPreference";
import { formatETB } from "@/lib/money";

export interface GoodsReceiptDetailProps {
  receipt: {
    id: string;
    warehouseId: string;
    number: string;
    receivedDate: Date;
    supplierInvoiceNo: string | null;
    notes: string | null;
    supplier: {
      id: string;
      name: string;
      paymentTermsDays: number | null;
    };
    warehouse: {
      id: string;
      name: string;
      code: string;
    };
    purchaseOrder: {
      id: string;
      number: string;
    } | null;
    receivedBy: {
      id: string;
      name: string;
    };
    items: Array<{
      id: string;
      quantityReceived: number;
      batchNumber: string;
      expiryDate: Date;
      unitCost: string | number;
      product: {
        id: string;
        name?: string;
        genericName?: string;
        brandName: string | null;
        baseUnitName: string;
        strength?: string | null;
        size?: string | null;
        isColdChain?: boolean;
        medicineDetails?: {
          genericName: string;
          strength: string | null;
        } | null;
      };
      productUnit: {
        id: string;
        name: string;
        factor: number;
      };
      batch: {
        id: string;
        batchNumber: string;
        expiryDate: Date;
        quantityOnHand: number;
      } | null;
    }>;
    invoices: Array<{
      id: string;
      invoiceNo: string;
      status: string;
      amount: string | number;
      paidAmount: string | number;
    }>;
  };
}

export function GoodsReceiptDetailView({ receipt }: GoodsReceiptDetailProps) {
  const router = useRouter();
  const calendarPreference = useCalendarPreference();

  const [invoiceDialogOpen, setInvoiceDialogOpen] = useState(false);

  // Compute total valuation of the goods receipt
  const totalAmount = receipt.items.reduce(
    (sum, it) => sum + it.quantityReceived * Number(it.unitCost),
    0
  );

  return (
    <div className="space-y-6">
      <RecordPageHeader
        backHref="/purchasing/receipts"
        backLabel={`${"Back"} to Receipts`}
        actions={
          <>
            <PdfActions pdfHref={`/api/purchasing/receipts/${receipt.id}/pdf`} />

            {/* Offer "Create supplier invoice" prefilled with amount = Σ(qty × cost) */}
            <Can permission="supplierInvoice:manage">
              <Button
                size="sm"
                onClick={() => setInvoiceDialogOpen(true)}
                className="bg-primary text-primary-foreground w-full gap-1.5 sm:w-auto"
              >
                <Receipt className="h-4 w-4" />
                <span>{"Create Supplier Invoice"}</span>
              </Button>
            </Can>
          </>
        }
      />

      {/* Header Info Banner */}
      <div className="border-border bg-card space-y-4 rounded-lg border p-4 shadow-xs sm:p-6">
        <div className="border-border flex flex-col justify-between gap-4 border-b pb-4 sm:flex-row sm:items-center">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <PackageCheck className="h-6 w-6 shrink-0 text-emerald-600" />
              <h1 className="text-foreground text-xl font-bold">
                {receipt.number}
              </h1>
            </div>
            <div className="text-muted-foreground text-xs">
              Received by{" "}
              <span className="text-foreground font-medium">
                {receipt.receivedBy.name}
              </span>{" "}
              at warehouse{" "}
              <span className="text-foreground font-medium">
                {receipt.warehouse.name} ({receipt.warehouse.code})
              </span>
            </div>
          </div>

          <div className="text-left sm:text-right">
            <div className="text-muted-foreground text-xs">
              Received Valuation
            </div>
            <div className="text-2xl font-bold">
              {formatETB(totalAmount)}
            </div>
          </div>
        </div>

        {/* Info Grid */}
        <div className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-3">
          <div className="space-y-1">
            <div className="text-muted-foreground flex items-center gap-1.5 text-xs font-semibold uppercase">
              <Building2 className="h-3.5 w-3.5" />
              <span>{"Supplier"}</span>
            </div>
            <Link
              href={`/purchasing/suppliers/${receipt.supplier.id}`}
              className="text-foreground font-medium hover:underline hover:text-primary transition-colors block"
            >
              {receipt.supplier.name}
            </Link>
            {receipt.supplierInvoiceNo && (
              <div className="text-muted-foreground text-xs">
                Invoice #:{" "}
                <strong className="text-foreground">
                  {receipt.supplierInvoiceNo}
                </strong>
              </div>
            )}
          </div>

          <div className="space-y-1">
            <div className="text-muted-foreground flex items-center gap-1.5 text-xs font-semibold uppercase">
              <Calendar className="h-3.5 w-3.5" />
              <span>Date & Reference</span>
            </div>
            <div className="text-xs">
              Received:{" "}
              <span className="text-foreground font-medium">
                {formatDateOnly(receipt.receivedDate, {
                  calendar: calendarPreference,
                })}
              </span>
            </div>
            {receipt.purchaseOrder && (
              <div className="mt-0.5 flex items-center gap-1 text-xs">
                <span>{"Linked Purchase Order"}:</span>
                <Link
                  href={`/purchasing/orders/${receipt.purchaseOrder.id}`}
                  className="text-primary flex items-center gap-0.5 font-medium hover:underline"
                >
                  <FileText className="h-3 w-3" />
                  <span>{receipt.purchaseOrder.number}</span>
                </Link>
              </div>
            )}
          </div>

          <div className="space-y-1">
            <div className="text-muted-foreground text-xs font-semibold uppercase">
              {"Notes"}
            </div>
            <div className="text-muted-foreground text-xs italic">
              {receipt.notes || "No notes"}
            </div>
          </div>
        </div>
      </div>

      {/* Received Batches Table */}
      <div className="space-y-2">
        <h2 className="text-foreground flex items-center gap-2 text-base font-semibold">
          <Boxes className="text-primary h-4 w-4" />
          <span>
            {"Received Batches"} ({receipt.items.length})
          </span>
        </h2>

        {/* Desktop Table */}
        <div className="border-border bg-card hidden overflow-hidden rounded-lg border sm:block">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 border-border text-muted-foreground border-b text-left font-medium">
              <tr>
                <th className="p-3 pl-4">#</th>
                <th className="p-3">{"Product"}</th>
                <th className="p-3">{"Batch Number"}</th>
                <th className="p-3">{"Expiry Date"}</th>
                <th className="p-3 text-right">{"Received Qty"}</th>
                <th className="p-3 text-right">{"Base Units"}</th>
                <th className="p-3 pr-4 text-right">{"Cost (ETB)"}</th>
              </tr>
            </thead>
            <tbody className="divide-border divide-y">
              {receipt.items.map((item, idx) => (
                <tr key={item.id} className="hover:bg-muted/30">
                  <td className="text-muted-foreground p-3 pl-4 text-xs">
                    {idx + 1}
                  </td>
                  <td className="p-3">
                    <Link
                      href={`/inventory/${item.product.id}`}
                      className="text-foreground font-medium hover:underline hover:text-primary transition-colors block"
                    >
                      {item.product.name || item.product.genericName}
                      {item.product.brandName
                        ? ` (${item.product.brandName})`
                        : ""}
                    </Link>
                    {(item.product.medicineDetails?.strength || item.product.strength || item.product.size) && (
                      <div className="text-muted-foreground text-xs">
                        {item.product.medicineDetails?.strength || item.product.strength || item.product.size}
                      </div>
                    )}
                    {item.product.isColdChain && (
                      <span className="mt-1 inline-flex items-center gap-1 rounded bg-cyan-100 px-1.5 py-0.5 text-[11px] font-medium text-cyan-800 dark:bg-cyan-900/40 dark:text-cyan-300">
                        <Snowflake className="h-3 w-3" />
                        {"Cold Chain (2–8°C)"}
                      </span>
                    )}
                  </td>
                  <td className="text-foreground p-3 font-mono font-medium">
                    {item.batchNumber}
                  </td>
                  <td className="text-muted-foreground p-3">
                    {formatDateOnly(item.expiryDate, {
                      calendar: calendarPreference,
                    })}
                  </td>
                  <td className="text-foreground p-3 text-right font-medium">
                    {item.quantityReceived} {item.productUnit.name}
                  </td>
                  <td className="text-muted-foreground p-3 text-right">
                    {item.quantityReceived * item.productUnit.factor}{" "}
                    {item.product.baseUnitName}s
                  </td>
                  <td className="text-foreground p-3 pr-4 text-right font-semibold">
                    {formatETB(item.quantityReceived * Number(item.unitCost))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Mobile Cards (360px) */}
        <div className="grid grid-cols-1 gap-3 sm:hidden">
          {receipt.items.map((item, idx) => (
            <div
              key={item.id}
              className="border-border bg-card space-y-2 rounded-lg border p-3 text-xs"
            >
              <div className="flex items-start justify-between">
                <div>
                  <Link
                    href={`/inventory/${item.product.id}`}
                    className="text-foreground font-semibold hover:underline hover:text-primary transition-colors block"
                  >
                    {idx + 1}. {item.product.name || item.product.genericName}
                  </Link>
                  {item.product.isColdChain && (
                    <div className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium text-cyan-700 dark:text-cyan-300">
                      <Snowflake className="h-3 w-3" />
                      <span>{"Cold Chain (2–8°C)"}</span>
                    </div>
                  )}
                  <div className="text-muted-foreground">
                    Batch:{" "}
                    <span className="text-foreground font-mono font-medium">
                      {item.batchNumber}
                    </span>
                  </div>
                </div>
                <div className="text-foreground font-bold">
                  {formatETB(item.quantityReceived * Number(item.unitCost))}
                </div>
              </div>

              <div className="text-muted-foreground border-border flex items-center justify-between border-t pt-1.5">
                <span>
                  Exp:{" "}
                  {formatDateOnly(item.expiryDate, {
                    calendar: calendarPreference,
                  })}
                </span>
                <span>
                  {item.quantityReceived} {item.productUnit.name} (
                  {item.quantityReceived * item.productUnit.factor} base)
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Linked Invoices Section */}
      {receipt.invoices.length > 0 && (
        <div className="border-border space-y-2 border-t pt-4">
          <h2 className="text-foreground text-base font-semibold">
            Linked Supplier Invoices ({receipt.invoices.length})
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
            {receipt.invoices.map((inv) => (
              <Link
                key={inv.id}
                href={`/purchasing/invoices/${inv.id}`}
                className="border-border bg-card hover:border-primary/50 flex items-center justify-between rounded-md border p-3 transition-colors"
              >
                <div>
                  <div className="text-primary text-sm font-semibold">
                    {inv.invoiceNo}
                  </div>
                  <div className="text-muted-foreground text-xs">
                    Amount: {formatETB(inv.amount)} ({inv.status})
                  </div>
                </div>
                <Receipt className="text-muted-foreground h-4 w-4" />
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Invoice Creation Dialog */}
      <CreateInvoiceDialog
        open={invoiceDialogOpen}
        onOpenChange={setInvoiceDialogOpen}
        warehouseId={receipt.warehouseId}
        supplierId={receipt.supplier.id}
        supplierInvoiceNo={receipt.supplierInvoiceNo || ""}
        goodsReceiptId={receipt.id}
        prefilledAmount={totalAmount}
        paymentTermsDays={receipt.supplier.paymentTermsDays ?? 30}
        onSuccess={() => router.refresh()}
      />
    </div>
  );
}
