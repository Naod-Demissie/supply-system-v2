import React from "react";
import { Role } from "@prisma/client";
import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import { getActiveWarehouseId } from "@/features/purchasing/warehouse-helper";
import { getSuppliers, getPurchaseOrderById } from "@/features/purchasing/queries";
import { db } from "@/lib/db";
import { GoodsReceiptForm } from "@/components/purchasing/GoodsReceiptForm";

export default async function NewGoodsReceiptPage(props: {
  searchParams: Promise<{ poId?: string }>;
}) {
  const user = await requireActiveUser();
  requirePermission(user, "purchase:receive");
  const warehouseId = await getActiveWarehouseId(user);

  if (!warehouseId) {
    return (
      <div className="rounded-lg border border-border bg-card p-6 text-center text-muted-foreground">
        No active warehouse assigned. Please select or assign a warehouse.
      </div>
    );
  }

  const { poId } = await props.searchParams;

  // Fetch warehouses the user is authorized to receive for
  const warehousesPromise =
    user.role === Role.SYSTEM_ADMIN || user.role === Role.ADMIN
      ? db.warehouse.findMany({
          where: { isActive: true },
          select: { id: true, name: true, code: true },
          orderBy: { name: "asc" },
        })
      : db.userWarehouse
          .findMany({
            where: { userId: user.id, warehouse: { isActive: true } },
            select: {
              warehouse: { select: { id: true, name: true, code: true } },
            },
            orderBy: { warehouse: { name: "asc" } },
          })
          .then((rows) => rows.map((ub) => ub.warehouse));

  const [suppliers, products, linkedPo, warehouses] = await Promise.all([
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
    poId ? getPurchaseOrderById(poId) : null,
    warehousesPromise,
  ]);

  const effectiveBranchId = linkedPo ? linkedPo.warehouseId : warehouseId;

  return (
    <div className="space-y-4">
      <GoodsReceiptForm
        warehouseId={effectiveBranchId}
        warehouses={warehouses}
        suppliers={suppliers.map((s) => ({
          id: s.id,
          name: s.name,
          paymentTermsDays: s.paymentTermsDays,
        }))}
        products={products}
        initialPo={
          linkedPo
            ? {
                id: linkedPo.id,
                number: linkedPo.number,
                supplierId: linkedPo.supplierId,
                items: linkedPo.items.map((it) => ({
                  id: it.id,
                  productId: it.productId,
                  productUnitId: it.productUnitId,
                  quantityOrdered: it.quantityOrdered,
                  quantityReceived: it.quantityReceived,
                  unitCost: it.unitCost.toString(),
                })),
              }
            : null
        }
      />
    </div>
  );
}
