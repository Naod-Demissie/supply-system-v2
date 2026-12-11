import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import { getActiveWarehouseId } from "@/features/inventory/warehouse-helper";
import { db } from "@/lib/db";
import { StockAdjustmentForm } from "@/components/inventory/StockAdjustmentForm";
import { RecordPageHeader } from "@/components/shared/RecordPageHeader";

export const dynamic = "force-dynamic";

interface NewStockAdjustmentPageProps {
  searchParams?: Promise<{
    productId?: string;
    batchId?: string;
  }>;
}

export default async function NewStockAdjustmentPage({
  searchParams,
}: NewStockAdjustmentPageProps) {
  const user = await requireActiveUser();
  requirePermission(user, "stock:adjust");

  const search = searchParams ? await searchParams : {};
  const [activeBranchId, primaryWarehouse] = await Promise.all([
    getActiveWarehouseId(user),
    db.warehouse.findFirst({
      where: { kind: "WAREHOUSE", isActive: true },
      select: { id: true, name: true, code: true },
      orderBy: { name: "asc" },
    }),
  ]);
  const warehouseId = activeBranchId || primaryWarehouse?.id || "";

  const products = await db.product.findMany({
    where: { isActive: true },
    select: {
      id: true,
      name: true,
      brandName: true,
      imageUrl: true,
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
  });

  const backHref = search?.productId
    ? `/inventory/${search.productId}`
    : "/inventory";
  const backLabel = search?.productId ? "Back to Product" : "Back to Inventory";

  return (
    <div className="space-y-6">
      <RecordPageHeader backHref={backHref} backLabel={backLabel}>
        <div>
          <h1 className="text-2xl font-bold">Stock Adjustment</h1>
          <p className="text-muted-foreground text-sm">
            Adjust batch quantities up or down after a physical count or discrepancy.
          </p>
        </div>
      </RecordPageHeader>
      <StockAdjustmentForm
        warehouseId={warehouseId}
        products={products.map((p) => ({
          id: p.id,
          name: p.name,
          brandName: p.brandName,
          imageUrl: p.imageUrl,
          size: p.size || null,
          baseUnitName: p.baseUnitName,
          stockBatches: p.stockBatches,
        }))}
        initialProductId={search?.productId}
        initialBatchId={search?.batchId}
      />
    </div>
  );
}
