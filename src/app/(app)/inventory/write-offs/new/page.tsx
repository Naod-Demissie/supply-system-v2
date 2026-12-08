import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import { getActiveWarehouseId } from "@/features/inventory/warehouse-helper";
import { db } from "@/lib/db";
import { StockWriteOffForm } from "@/components/inventory/StockWriteOffForm";
import { Role } from "@prisma/client";

export const dynamic = "force-dynamic";

interface NewWriteOffPageProps {
  searchParams: Promise<{
    batchId?: string;
    productId?: string;
    warehouseId?: string;
  }>;
}

export default async function NewWriteOffPage({ searchParams }: NewWriteOffPageProps) {
  const user = await requireActiveUser();
  requirePermission(user, "stock:writeoff");

  const [allActiveWarehouses, userWarehouses] = await Promise.all([
    db.warehouse.findMany({
      where: { isActive: true },
      select: { id: true, name: true, code: true },
      orderBy: { name: "asc" },
    }),
    db.userWarehouse.findMany({
      where: { userId: user.id },
      include: {
        warehouse: {
          select: { id: true, name: true, code: true, isActive: true },
        },
      },
    }),
  ]);

  const warehouses =
    user.role === Role.SYSTEM_ADMIN || user.role === Role.ADMIN
      ? allActiveWarehouses
      : userWarehouses
          .filter((ub) => ub.warehouse.isActive)
          .map((ub) => ({
            id: ub.warehouse.id,
            name: ub.warehouse.name,
            code: ub.warehouse.code,
          }));

  const resolvedParams = await searchParams;
  const activeBranchId = await getActiveWarehouseId(user);
  const warehouseId =
    resolvedParams?.warehouseId && warehouses.some((b) => b.id === resolvedParams.warehouseId)
      ? resolvedParams.warehouseId
      : activeBranchId || warehouses[0]?.id || "";

  const [warehouse, products] = await Promise.all([
    db.warehouse.findUnique({
      where: { id: warehouseId },
      select: { id: true, name: true, code: true },
    }),
    db.product.findMany({
      where: { isActive: true },
      select: {
        id: true,
        name: true,
        brandName: true,
        size: true,
        baseUnitName: true,
        stockBatches: {
          where: { warehouseId, quantityOnHand: { gt: 0 } },
          select: {
            id: true,
            batchNumber: true,
            expiryDate: true,
            quantityOnHand: true,
          },
          orderBy: { expiryDate: "asc" },
        },
      },
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-stone-200/80 bg-white p-5 sm:p-8 shadow-xs dark:border-zinc-800 dark:bg-zinc-900 font-sans">
        <StockWriteOffForm
          warehouseId={warehouseId}
          warehouse={warehouse}
          warehouses={warehouses}
          products={products.map((p) => ({
            id: p.id,
            genericName: p.name,
            strength: p.size || null,
            baseUnitName: p.baseUnitName,
            stockBatches: p.stockBatches,
          }))}
          initialBatchId={resolvedParams.batchId}
          initialProductId={resolvedParams.productId}
        />
      </div>
    </div>
  );
}
