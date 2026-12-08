import React from "react";
import { notFound } from "next/navigation";
import { requireActiveUser } from "@/lib/auth/session";
import { getPurchaseOrderById } from "@/features/purchasing/queries";
import { PurchaseOrderDetailView } from "@/components/purchasing/PurchaseOrderDetailView";
import { AccessRestricted } from "@/components/shared/AccessRestricted";
import { ForbiddenError } from "@/lib/rbac/guards";

export default async function PurchaseOrderDetailPage(props: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await props.params;
  const user = await requireActiveUser();
  let order;
  try {
    order = await getPurchaseOrderById(id);
  } catch (err) {
    if (err instanceof ForbiddenError) {
      return (
        <AccessRestricted
          title="Order Access Restricted"
          description="You do not have permission to view purchase orders for this warehouse."
          backHref="/purchasing/orders"
          backLabel="Back to Purchase Orders"
        />
      );
    }
    throw err;
  }

  if (!order) {
    notFound();
  }

  return (
    <PurchaseOrderDetailView
      userRole={user.role}
      order={{
        id: order.id,
        number: order.number,
        status: order.status,
        orderDate: order.orderDate,
        expectedDate: order.expectedDate,
        notes: order.notes,
        totalAmount: order.totalAmount.toString(),
        warehouse: order.warehouse,
        supplier: order.supplier,
        createdBy: order.createdBy,
        items: order.items.map((it) => ({
          id: it.id,
          quantityOrdered: it.quantityOrdered,
          quantityReceived: it.quantityReceived,
          unitCost: it.unitCost.toString(),
          totalCost: it.totalCost.toString(),
          product: it.product,
          productUnit: it.productUnit,
        })),
        goodsReceipts: order.goodsReceipts,
      }}
    />
  );
}
