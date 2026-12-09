"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Can } from "@/components/shared/Can";
import {
  sendPurchaseOrderAction,
  cancelPurchaseOrderAction,
} from "@/features/purchasing/actions";
import { PurchaseOrderStatus, Role } from "@prisma/client";
import {
  Send,
  XCircle,
  PackageCheck,
  Building2,
  FileText,
  Calendar,
  CheckCircle2,
  Clock,
  AlertCircle,
  Edit2,
} from "lucide-react";
import { PdfActions } from "@/components/shared/PdfActions";
import { RecordPageHeader } from "@/components/shared/RecordPageHeader";
import { formatDateOnly } from "@/lib/calendar/date-utils";
import { useCalendarPreference } from "@/components/shared/useCalendarPreference";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { formatETB } from "@/lib/money";

export interface PurchaseOrderDetailViewProps {
  order: {
    id: string;
    number: string;
    status: PurchaseOrderStatus;
    orderDate: Date;
    expectedDate: Date | null;
    notes: string | null;
    totalAmount: string | number;
    warehouse: {
      id: string;
      name: string;
      code: string;
      phone: string | null;
      region: string;
      streetAddress: string | null;
    };
    supplier: {
      id: string;
      name: string;
      contactPerson: string | null;
      phone: string | null;
      email: string | null;
      tin: string | null;
      address: string | null;
      paymentTermsDays: number | null;
    };
    createdBy: {
      id: string;
      name: string;
      email: string;
    };
    items: Array<{
      id: string;
      quantityOrdered: number;
      quantityReceived: number;
      unitCost: string | number;
      totalCost: string | number;
      product: {
        id: string;
        name?: string;
        genericName?: string;
        brandName: string | null;
        baseUnitName: string;
        strength?: string | null;
        size?: string | null;
        medicineDetails?: {
          genericName: string;
          strength: string | null;
          dosageForm?: { name: string } | null;
        } | null;
      };
      productUnit: {
        id: string;
        name: string;
        factor: number;
      };
    }>;
    goodsReceipts: Array<{
      id: string;
      number: string;
      receivedDate: Date;
      receivedBy: {
        name: string;
      };
    }>;
  };
  userRole?: Role | string | null;
}

export function PurchaseOrderDetailView({
  order,
  userRole,
}: PurchaseOrderDetailViewProps) {
  const role = (userRole as Role) || undefined;
const tMessages: Record<string, string> = {"warehouse":"Destination Warehouse","title":"Purchase Orders","supplier":"Supplier","newOrder":"New Purchase Order","editOrder":"Edit Purchase Order","orderNumber":"PO Number","orderDate":"Order Date","expectedDate":"Expected Delivery","notes":"Notes & Terms","items":"Ordered Items","addItem":"Add Item","product":"Product","unit":"Purchase Unit","quantity":"Quantity","received":"Received","unitCost":"Unit Cost (ETB)","lineTotal":"Line Total","totalAmount":"Total Amount","send":"Send Order","cancel":"Cancel Order","downloadPdf":"Download PDF","print":"Print PO","receiveGoods":"Receive Goods","supplierInfo":"Supplier Information","datesAndTerms":"Dates & Terms","notesAndDelivery":"Notes & Delivery Instructions","status.DRAFT":"Draft","status.SENT":"Sent","status.PARTIALLY_RECEIVED":"Partially Received","status.RECEIVED":"Received","status.CANCELLED":"Cancelled","statusHeader":"Status","statusLabel":"Status"};
const t = (key: string) => tMessages[key] ?? key;
  const router = useRouter();
  const pdfHref = `/api/purchasing/orders/${order.id}/pdf`;
  const [loading, setLoading] = useState(false);
  const [showCancelDialog, setShowCancelDialog] = useState(false);
  const calendarPreference = useCalendarPreference();

  const getStatusBadge = (status: PurchaseOrderStatus) => {
    switch (status) {
      case PurchaseOrderStatus.DRAFT:
        return (
          <Badge variant="secondary" className="gap-1">
            <Clock className="h-3 w-3" />
            <span>{t(`status.${status}`)}</span>
          </Badge>
        );
      case PurchaseOrderStatus.SENT:
        return (
          <Badge
            variant="outline"
            className="gap-1 border-blue-500 bg-blue-50/50 text-blue-600"
          >
            <Send className="h-3 w-3" />
            <span>{t(`status.${status}`)}</span>
          </Badge>
        );
      case PurchaseOrderStatus.PARTIALLY_RECEIVED:
        return (
          <Badge
            variant="outline"
            className="gap-1 border-amber-500 bg-amber-50/50 text-amber-600"
          >
            <AlertCircle className="h-3 w-3" />
            <span>{t(`status.${status}`)}</span>
          </Badge>
        );
      case PurchaseOrderStatus.RECEIVED:
        return (
          <Badge
            variant="outline"
            className="gap-1 border-transparent bg-emerald-500/15 text-emerald-800 dark:bg-emerald-500/25 dark:text-emerald-300"
          >
            <CheckCircle2 className="h-3 w-3" />
            <span>{t(`status.${status}`)}</span>
          </Badge>
        );
      case PurchaseOrderStatus.CANCELLED:
        return (
          <Badge variant="destructive" className="gap-1">
            <XCircle className="h-3 w-3" />
            <span>{t(`status.${status}`)}</span>
          </Badge>
        );
    }
  };

  const handleSendOrder = async () => {
    setLoading(true);
    try {
      await sendPurchaseOrderAction({ id: order.id });
      toast.success("Purchase order marked as SENT");
      router.refresh();
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : "Failed to update order"
      );
    } finally {
      setLoading(false);
    }
  };

  const handleCancelOrder = async () => {
    setLoading(true);
    try {
      await cancelPurchaseOrderAction({ id: order.id });
      toast.success("Purchase order cancelled");
      router.refresh();
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : "Failed to cancel order"
      );
    } finally {
      setLoading(false);
      setShowCancelDialog(false);
    }
  };

  return (
    <div className="space-y-6">
      <RecordPageHeader
        backHref="/purchasing/orders"
        backLabel={`${"Back"} to Orders`}
        actions={
          <>
            <PdfActions
              pdfHref={pdfHref}
              downloadLabel={"Download PDF"}
              printLabel={"Print PO"}
            />

            {/* DRAFT Actions */}
            {order.status === PurchaseOrderStatus.DRAFT && (
              <div className="grid w-full grid-cols-1 gap-2 sm:contents sm:flex sm:w-auto">
                <Can permission="purchase:update" role={role}>
                  <Link
                    href={`/purchasing/orders/${order.id}/edit`}
                    className="w-full sm:w-auto"
                  >
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full gap-1.5 sm:w-auto"
                    >
                      <Edit2 className="h-4 w-4" />
                      <span>{"Edit"}</span>
                    </Button>
                  </Link>
                  <Button
                    size="sm"
                    onClick={handleSendOrder}
                    disabled={loading}
                    className="w-full gap-1.5 sm:w-auto"
                  >
                    <Send className="h-4 w-4" />
                    <span>{"Send Order"}</span>
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowCancelDialog(true)}
                    disabled={loading}
                    className="text-destructive hover:bg-destructive/10 col-span-2 w-full gap-1.5 sm:col-auto sm:w-auto"
                  >
                    <XCircle className="h-4 w-4" />
                    <span>{"Cancel Order"}</span>
                  </Button>
                </Can>
              </div>
            )}

            {/* SENT or PARTIALLY_RECEIVED Actions */}
            {(order.status === PurchaseOrderStatus.SENT ||
              order.status === PurchaseOrderStatus.PARTIALLY_RECEIVED) && (
              <div className="col-span-2 w-full sm:contents sm:w-auto">
                <Can permission="purchase:receive" role={role}>
                  <Link
                    href={`/purchasing/receipts/new?poId=${order.id}`}
                    className="w-full sm:w-auto"
                  >
                    <Button
                      size="sm"
                      className="w-full gap-1.5 sm:w-auto"
                    >
                      <PackageCheck className="h-4 w-4" />
                      <span>{"Receive Goods"}</span>
                    </Button>
                  </Link>
                </Can>
              </div>
            )}

            {/* Cancel button if SENT and 0 receipts recorded */}
            {order.status === PurchaseOrderStatus.SENT &&
              order.goodsReceipts.length === 0 && (
                <div className="col-span-2 w-full sm:contents sm:w-auto">
                  <Can permission="purchase:update" role={role}>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setShowCancelDialog(true)}
                      disabled={loading}
                      className="text-destructive hover:bg-destructive/10 w-full gap-1.5 sm:w-auto"
                    >
                      <XCircle className="h-4 w-4" />
                      <span>{"Cancel Order"}</span>
                    </Button>
                  </Can>
                </div>
              )}
          </>
        }
      />

      {/* Header Info Banner */}
      <div className="border-border bg-card rounded-lg border p-4 shadow-xs sm:p-6">
        <div className="border-border flex flex-col justify-between gap-4 border-b pb-4 sm:flex-row sm:items-center">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <FileText className="text-primary h-6 w-6 shrink-0" />
              <h1 className="text-foreground text-xl font-bold">
                {order.number}
              </h1>
              {getStatusBadge(order.status)}
            </div>
            <div className="text-muted-foreground text-xs">
              Created by{" "}
              <span className="text-foreground font-medium">
                {order.createdBy.name}
              </span>{" "}
              for warehouse{" "}
              <span className="text-foreground font-medium">
                {order.warehouse.name} ({order.warehouse.code})
              </span>
            </div>
          </div>

          <div className="text-left sm:text-right">
            <div className="text-muted-foreground text-xs">
              {"Total Amount"}
            </div>
            <div className="font-mono text-2xl font-bold">
              {formatETB(
                order.items.reduce(
                  (sum, it) =>
                    sum +
                    (Number(it.totalCost) ||
                      Number(it.unitCost) * it.quantityOrdered),
                  0
                ) || Number(order.totalAmount)
              )}
            </div>
          </div>
        </div>

        {/* Info Grid */}
        <div className="grid grid-cols-1 gap-4 pt-4 text-sm sm:grid-cols-3">
          <div className="space-y-1.5">
            <div className="text-muted-foreground flex items-center gap-1.5 text-xs font-semibold uppercase">
              <Building2 className="h-3.5 w-3.5" />
              <span>{"Supplier Information"}</span>
            </div>
            <Link
              href={`/purchasing/suppliers/${order.supplier.id}`}
              className="text-foreground font-medium hover:underline hover:text-primary transition-colors block"
            >
              {order.supplier.name}
            </Link>
            {order.supplier.contactPerson && (
              <div className="text-muted-foreground text-xs">
                Contact: {order.supplier.contactPerson}
              </div>
            )}
            {order.supplier.phone && (
              <div className="text-muted-foreground text-xs">
                Phone: {order.supplier.phone}
              </div>
            )}
            {order.supplier.tin && (
              <div className="text-muted-foreground text-xs">
                TIN: {order.supplier.tin}
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <div className="text-muted-foreground flex items-center gap-1.5 text-xs font-semibold uppercase">
              <Calendar className="h-3.5 w-3.5" />
              <span>{"Dates & Terms"}</span>
            </div>
            <div className="text-xs">
              <span className="text-muted-foreground">Order Date:</span>{" "}
              <span className="text-foreground font-medium">
                {formatDateOnly(order.orderDate, {
                  calendar: calendarPreference,
                })}
              </span>
            </div>
            {order.expectedDate && (
              <div className="text-xs">
                <span className="text-muted-foreground">Expected:</span>{" "}
                <span className="text-foreground font-medium">
                  {formatDateOnly(order.expectedDate, {
                    calendar: calendarPreference,
                  })}
                </span>
              </div>
            )}
            <div className="text-xs">
              <span className="text-muted-foreground">Payment Terms:</span>{" "}
              <span className="text-foreground font-medium">
                {order.supplier.paymentTermsDays ?? 30} days
              </span>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-muted-foreground text-xs font-semibold uppercase">
              {"Notes & Delivery Instructions"}
            </div>
            <div className="text-muted-foreground text-xs italic">
              {order.notes || "None provided"}
            </div>
          </div>
        </div>
      </div>

      {/* Ordered Items Table */}
      <div className="space-y-2">
        <h2 className="text-foreground text-base font-semibold">
          {"Ordered Items"} ({order.items.length})
        </h2>

        {/* Desktop Table */}
        <div className="border-border bg-card hidden overflow-hidden rounded-lg border sm:block">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 border-border text-muted-foreground border-b text-left font-medium">
              <tr>
                <th className="p-3 pl-4">#</th>
                <th className="p-3">{"Product"}</th>
                <th className="p-3">{"Purchase Unit"}</th>
                <th className="p-3 text-right">{"Quantity"}</th>
                <th className="p-3 text-right">{"Received"}</th>
                <th className="p-3 text-right">{"Unit Cost (ETB)"}</th>
                <th className="p-3 pr-4 text-right">{"Line Total"}</th>
              </tr>
            </thead>
            <tbody className="divide-border divide-y">
              {order.items.map((item, idx) => (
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
                  </td>
                  <td className="text-muted-foreground p-3">
                    {item.productUnit.name} (x{item.productUnit.factor})
                  </td>
                  <td className="text-foreground p-3 text-right font-medium">
                    {item.quantityOrdered}
                  </td>
                  <td className="p-3 text-right">
                    <span
                      className={
                        item.quantityReceived >= item.quantityOrdered
                          ? "font-semibold text-emerald-600"
                          : item.quantityReceived > 0
                            ? "font-semibold text-amber-600"
                            : "text-muted-foreground"
                      }
                    >
                      {item.quantityReceived}
                    </span>
                  </td>
                  <td className="text-muted-foreground p-3 text-right">
                    {formatETB(item.unitCost)}
                  </td>
                  <td className="text-foreground p-3 pr-4 text-right font-semibold">
                    {formatETB(item.totalCost)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Mobile Cards (360px) */}
        <div className="grid grid-cols-1 gap-3 sm:hidden">
          {order.items.map((item, idx) => (
            <div
              key={item.id}
              className="border-border bg-card space-y-2 rounded-lg border p-3 text-xs"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <Link
                    href={`/inventory/${item.product.id}`}
                    className="text-foreground font-semibold hover:underline hover:text-primary transition-colors block"
                  >
                    {idx + 1}. {item.product.name || item.product.genericName}
                    {item.product.brandName
                      ? ` (${item.product.brandName})`
                      : ""}
                  </Link>
                  <div className="text-muted-foreground">
                    Unit: {item.productUnit.name} (x{item.productUnit.factor})
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-foreground font-bold">
                    {formatETB(item.totalCost)}
                  </div>
                  <div className="text-muted-foreground">
                    @{formatETB(item.unitCost)}
                  </div>
                </div>
              </div>

              <div className="border-border flex items-center justify-between border-t pt-2">
                <span className="text-muted-foreground">
                  Ordered: {item.quantityOrdered}
                </span>
                <span>
                  Received:{" "}
                  <strong
                    className={
                      item.quantityReceived >= item.quantityOrdered
                        ? "text-emerald-600"
                        : item.quantityReceived > 0
                          ? "text-amber-600"
                          : "text-muted-foreground"
                    }
                  >
                    {item.quantityReceived}
                  </strong>
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Linked Goods Receipts */}
      {order.goodsReceipts.length > 0 && (
        <div className="border-border space-y-2 border-t pt-4">
          <h2 className="text-foreground text-base font-semibold">
            Recorded Goods Receipts ({order.goodsReceipts.length})
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
            {order.goodsReceipts.map((grn) => (
              <Link
                key={grn.id}
                href={`/purchasing/receipts/${grn.id}`}
                className="border-border bg-card hover:border-primary/50 flex items-center justify-between rounded-md border p-3 transition-colors"
              >
                <div>
                  <div className="text-primary text-sm font-semibold">
                    {grn.number}
                  </div>
                  <div className="text-muted-foreground text-xs">
                    {formatDateOnly(grn.receivedDate, {
                      calendar: calendarPreference,
                    })}{" "}
                    •
                    By {grn.receivedBy.name}
                  </div>
                </div>
                <PackageCheck className="h-4 w-4 text-emerald-600" />
              </Link>
            ))}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={showCancelDialog}
        onOpenChange={setShowCancelDialog}
        title={"Cancel Order"}
        description={"Are you sure you want to proceed?"}
        confirmText={"Cancel Order"}
        cancelText={"Cancel"}
        variant="destructive"
        isLoading={loading}
        onConfirm={handleCancelOrder}
      />
    </div>
  );
}
