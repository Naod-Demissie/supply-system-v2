import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import { can } from "@/lib/rbac/permissions";
import { getActiveWarehouseId } from "@/features/inventory/warehouse-helper";
import {
  getWarehouseInventoryOverview,
  getStockCounts,
} from "@/features/inventory/queries";
import { getCategories } from "@/features/products/queries";
import { StockCountsView } from "@/components/inventory/StockCountsView";
import { Role } from "@prisma/client";

export const dynamic = "force-dynamic";

export default async function StockCountsPage() {
  const user = await requireActiveUser();
  requirePermission(user, "stock:count");

  const warehouseId = await getActiveWarehouseId(user);
  const isCashier = user.role === Role.SALES;
  const [counts, categories, summary] = await Promise.all([
    getStockCounts(warehouseId),
    getCategories(),
    getWarehouseInventoryOverview(warehouseId, isCashier),
  ]);

  return (
    <StockCountsView
      counts={counts}
      categories={categories}
      warehouseId={warehouseId}
      canCount={can(user.role, "stock:count")}
      summary={summary}
      isCashier={isCashier}
    />
  );
}
