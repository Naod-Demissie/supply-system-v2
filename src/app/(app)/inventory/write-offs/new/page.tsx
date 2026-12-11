import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import { getActiveWarehouseId } from "@/features/inventory/warehouse-helper";
import { db } from "@/lib/db";
import { StockWriteOffForm } from "@/components/inventory/StockWriteOffForm";
import { RecordPageHeader } from "@/components/shared/RecordPageHeader";

export const dynamic = "force-dynamic";

interface NewWriteOffPageProps {
  searchParams: Promise<{
    batchId?: string;
    productId?: string;
  }>;
}

export default async function NewWriteOffPage({
  searchParams,
}: NewWriteOffPageProps) {
  const user = await requireActiveUser();
  requirePermission(user, "stock:writeoff");

  const resolvedParams = await searchParams;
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

  const backHref = resolvedParams.productId
    ? `/inventory/${resolvedParams.productId}`
    : "/inventory";
  const backLabel = resolvedParams.productId
    ? "Back to Product"
    : "Back to Inventory";

  return (
    <div className="space-y-6">
      <RecordPageHeader backHref={backHref} backLabel={backLabel}>
        <div>
          <h1 className="text-2xl font-bold">Stock Write-Off</h1>
          <p className="text-muted-foreground text-sm">
            Permanently remove expired, damaged, or unsellable batch stock.
          </p>
        </div>
      </RecordPageHeader>
      <StockWriteOffForm
        warehouseId={warehouseId}
        products={products.map((p) => ({
          id: p.id,
          genericName: p.name,
          brandName: p.brandName,
          imageUrl: p.imageUrl,
          strength: p.size || null,
          baseUnitName: p.baseUnitName,
          stockBatches: p.stockBatches,
        }))}
        initialBatchId={resolvedParams.batchId}
        initialProductId={resolvedParams.productId}
      />
    </div>
  );
}
