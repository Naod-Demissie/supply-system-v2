import React from "react";
import { Role } from "@prisma/client";
import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import { getActiveWarehouseId } from "@/features/purchasing/warehouse-helper";
import { getSuppliers } from "@/features/purchasing/queries";
import { db } from "@/lib/db";
import { PurchaseOrderForm } from "@/components/purchasing/PurchaseOrderForm";

export default async function NewPurchaseOrderPage() {
  const user = await requireActiveUser();
  requirePermission(user, "purchase:create");
  const warehouseId = await getActiveWarehouseId(user);

  if (!warehouseId) {
    return (
      <div className="rounded-lg border border-border bg-card p-6 text-center text-muted-foreground">
        No active warehouse assigned. Please select or assign a warehouse.
      </div>
    );
  }

  // Fetch warehouses the user is authorized to create POs for
  const warehouses =
    user.role === Role.SYSTEM_ADMIN || user.role === Role.ADMIN
      ? await db.warehouse.findMany({
          where: { isActive: true },
          select: { id: true, name: true, code: true },
          orderBy: { name: "asc" },
        })
      : (
          await db.userWarehouse.findMany({
            where: { userId: user.id, warehouse: { isActive: true } },
            select: {
              warehouse: { select: { id: true, name: true, code: true } },
            },
            orderBy: { warehouse: { name: "asc" } },
          })
        ).map((ub) => ub.warehouse);

  // Load suppliers and products with units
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
        warehouseId={warehouseId}
        warehouses={warehouses}
        suppliers={suppliers.map((s) => ({
          id: s.id,
          name: s.name,
          paymentTermsDays: s.paymentTermsDays,
        }))}
        products={products}
      />
    </div>
  );
}
