import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import { getActiveWarehouseId } from "@/features/inventory/warehouse-helper";
import { db } from "@/lib/db";
import { OpeningStockForm } from "@/components/inventory/OpeningStockForm";
import { RecordPageHeader } from "@/components/shared/RecordPageHeader";

export const dynamic = "force-dynamic";

interface OpeningStockPageProps {
  searchParams?: Promise<{
    productId?: string;
  }>;
}

export default async function OpeningStockPage({
  searchParams,
}: OpeningStockPageProps) {
  const user = await requireActiveUser();
  requirePermission(user, "stock:receive");

  const search = searchParams ? await searchParams : {};
  const [defaultWarehouseId, primaryWarehouse, products] = await Promise.all([
    getActiveWarehouseId(user),
    db.warehouse.findFirst({
      where: { kind: "WAREHOUSE", isActive: true },
      select: { id: true, name: true, code: true },
      orderBy: { name: "asc" },
    }),
    db.product.findMany({
      where: { isActive: true },
      select: {
        id: true,
        name: true,
        brandName: true,
        imageUrl: true,
        size: true,
        baseUnitName: true,
        units: {
          orderBy: { factor: "asc" },
          select: { id: true, name: true, factor: true },
        },
      },
      orderBy: { name: "asc" },
    }),
  ]);

  const warehouseId = defaultWarehouseId || primaryWarehouse?.id || "";
  const backHref = search?.productId
    ? `/inventory/${search.productId}`
    : "/inventory";
  const backLabel = search?.productId ? "Back to Product" : "Back to Inventory";

  return (
    <div className="space-y-6">
      <RecordPageHeader backHref={backHref} backLabel={backLabel}>
        <div>
          <h1 className="text-2xl font-bold">Receive Opening Stock</h1>
          <p className="text-muted-foreground text-sm">
            Record initial or opening batch inventory into the warehouse.
          </p>
        </div>
      </RecordPageHeader>
      <OpeningStockForm
        warehouseId={warehouseId}
        products={products.map((p) => ({
          id: p.id,
          name: p.name,
          genericName: p.name,
          brandName: p.brandName,
          imageUrl: p.imageUrl,
          size: p.size,
          strength: p.size || null,
          baseUnitName: p.baseUnitName,
          units: p.units,
        }))}
        initialProductId={search?.productId}
      />
    </div>
  );
}
