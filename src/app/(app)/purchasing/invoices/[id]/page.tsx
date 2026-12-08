import React from "react";
import { notFound } from "next/navigation";
import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import { getSupplierInvoiceById } from "@/features/purchasing/queries";
import { SupplierInvoiceDetailView } from "@/components/purchasing/SupplierInvoiceDetailView";

export default async function SupplierInvoiceDetailPage(props: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireActiveUser();
  requirePermission(user, "supplierInvoice:read");

  const { id } = await props.params;
  const invoice = await getSupplierInvoiceById(id);

  if (!invoice) {
    notFound();
  }

  return (
    <SupplierInvoiceDetailView
      invoice={{
        id: invoice.id,
        invoiceNo: invoice.invoiceNo,
        invoiceDate: invoice.invoiceDate,
        dueDate: invoice.dueDate,
        amount: invoice.amount.toString(),
        paidAmount: invoice.paidAmount.toString(),
        status: invoice.status,
        notes: invoice.notes,
        supplier: invoice.supplier,
        warehouse: invoice.warehouse,
        goodsReceipt: invoice.goodsReceipt,
        createdBy: invoice.createdBy,
        payments: invoice.payments.map((p) => ({
          id: p.id,
          amount: p.amount.toString(),
          method: p.method,
          reference: p.reference,
          paidAt: p.paidAt,
          notes: p.notes,
          createdBy: p.createdBy,
        })),
      }}
    />
  );
}
