import React from "react";
import { notFound, redirect } from "next/navigation";
import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission, ForbiddenError } from "@/lib/rbac/guards";
import { getPurchaseOrderById, getSuppliers } from "@/features/purchasing/queries";
import { db } from "@/lib/db";
import { PurchaseOrderForm } from "@/components/purchasing/PurchaseOrderForm";
import { PurchaseOrderStatus } from "@prisma/client";
import { AccessRestricted } from "@/components/shared/AccessRestricted";

export default async function EditPurchaseOrderPage(props: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireActiveUser();
  requirePermission(user, "purchase:update");

  const { id } = await props.params;
  let order;
  try {
    order = await getPurchaseOrderById(id);
  } catch (err) {
    if (err instanceof ForbiddenError) {
      return (
        <AccessRestricted
          title="Order Access Restricted"
          description="You do not have permission to edit purchase orders for this warehouse."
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

  if (order.status !== PurchaseOrderStatus.DRAFT) {
    redirect(`/purchasing/orders/${order.id}`);
  }

  const [suppliers, products] = await Promise.all([
    getSuppliers({ isActive: true }),
    db.product.findMany({
      where: { isActive: true },
      select: {
        id: true,
        name: true,
        brandName: true,
        baseUnitName: true,
        units: {
          select: {
            id: true,
            name: true,
            factor: true,
          },
        },
      },
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <div className="space-y-4">
      <PurchaseOrderForm
        warehouseId={order.warehouseId}
        warehouses={[{ id: order.warehouse.id, name: order.warehouse.name, code: order.warehouse.code }]}
        suppliers={suppliers.map((s) => ({
          id: s.id,
          name: s.name,
          paymentTermsDays: s.paymentTermsDays,
        }))}
        products={products}
        initialOrder={{
          id: order.id,
          supplierId: order.supplierId,
          expectedDate: order.expectedDate,
          notes: order.notes,
          items: order.items.map((it) => ({
            productId: it.productId,
            productUnitId: it.productUnitId,
            quantityOrdered: it.quantityOrdered,
            unitCost: it.unitCost.toString(),
          })),
        }}
      />
    </div>
  );
}
