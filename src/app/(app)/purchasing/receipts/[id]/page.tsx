import React from "react";
import { notFound } from "next/navigation";
import { getGoodsReceiptById } from "@/features/purchasing/queries";
import { GoodsReceiptDetailView } from "@/components/purchasing/GoodsReceiptDetailView";
import { AccessRestricted } from "@/components/shared/AccessRestricted";
import { ForbiddenError } from "@/lib/rbac/guards";

export default async function GoodsReceiptDetailPage(props: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await props.params;
  let receipt;
  try {
    receipt = await getGoodsReceiptById(id);
  } catch (err) {
    if (err instanceof ForbiddenError) {
      return (
        <AccessRestricted
          title="Goods Receipt Access Restricted"
          description="You do not have permission to view goods receipts for this warehouse."
          backHref="/purchasing/receipts"
          backLabel="Back to Goods Receipts"
        />
      );
    }
    throw err;
  }

  if (!receipt) {
    notFound();
  }

  return (
    <GoodsReceiptDetailView
      receipt={{
        id: receipt.id,
        warehouseId: receipt.warehouseId,
        number: receipt.number,
        receivedDate: receipt.receivedDate,
        supplierInvoiceNo: receipt.supplierInvoiceNo,
        notes: receipt.notes,
        supplier: receipt.supplier,
        warehouse: receipt.warehouse,
        purchaseOrder: receipt.purchaseOrder,
        receivedBy: receipt.receivedBy,
        items: receipt.items.map((it) => ({
          id: it.id,
          quantityReceived: it.quantityReceived,
          batchNumber: it.batchNumber,
          expiryDate: it.expiryDate,
          unitCost: it.unitCost.toString(),
          product: it.product,
          productUnit: it.productUnit,
          batch: it.batch,
        })),
        invoices: receipt.invoices.map((inv) => ({
          id: inv.id,
          invoiceNo: inv.invoiceNo,
          status: inv.status,
          amount: inv.amount.toString(),
          paidAmount: inv.paidAmount.toString(),
        })),
      }}
    />
  );
}
