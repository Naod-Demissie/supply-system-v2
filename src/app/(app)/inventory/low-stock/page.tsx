import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import { getActiveWarehouseId } from "@/features/inventory/warehouse-helper";
import {
  getWarehouseInventoryOverview,
  getLowStockProducts,
} from "@/features/inventory/queries";
import { LowStockMonitorView } from "@/components/inventory/LowStockMonitorView";
import { Role } from "@prisma/client";

export const dynamic = "force-dynamic";

export default async function LowStockPage() {
  const user = await requireActiveUser();
  requirePermission(user, "stock:read");

  const warehouseId = await getActiveWarehouseId(user);
  const isCashier = user.role === Role.SALES;
  const [lowStock, summary] = await Promise.all([
    getLowStockProducts(warehouseId),
    getWarehouseInventoryOverview(warehouseId, isCashier),
  ]);

  return (
    <LowStockMonitorView
      summary={summary}
      isCashier={isCashier}
      items={lowStock.map(({ product, ...item }) => ({
        ...item,
        product: {
          id: product.id,
          name: product.name,
          genericName: product.name,
          brandName: product.brandName,
          strength: product.size || null,
          baseUnitName: product.baseUnitName,
          imageUrl: product.imageUrl ?? null,
        },
      }))}
    />
  );
}
