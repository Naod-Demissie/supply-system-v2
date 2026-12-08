import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import { can } from "@/lib/rbac/permissions";
import { getActiveWarehouseId } from "@/features/inventory/warehouse-helper";
import { getWarehouseInventory } from "@/features/inventory/queries";
import { getCategories } from "@/features/products/queries";
import { InventoryListView } from "@/components/inventory/InventoryListView";
import { Role } from "@prisma/client";
import { serializeForClient } from "@/lib/serialize";
import { parseTablePagination } from "@/lib/table-pagination";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Inventory",
};

interface InventoryPageProps {
  searchParams: Promise<{
    search?: string;
    category?: string;
    status?: "inStock" | "lowStock" | "outOfStock";
    storage?: "AMBIENT" | "COOL_DRY" | "REFRIGERATED" | "FROZEN";
    page?: string;
    pageSize?: string;
    sortBy?: string;
    sortDirection?: "asc" | "desc";
  }>;
}

export default async function InventoryPage({
  searchParams,
}: InventoryPageProps) {
  const user = await requireActiveUser();
  requirePermission(user, "stock:read");

  const warehouseId = await getActiveWarehouseId(user);
  const resolvedParams = await searchParams;
  const { page, pageSize } = parseTablePagination(resolvedParams);
  const isCashier = user.role === Role.SALES;

  const [categories, inventoryData] = await Promise.all([
    getCategories(),
    warehouseId
      ? getWarehouseInventory(warehouseId, {
          search: resolvedParams.search,
          categoryId: resolvedParams.category,
          status: resolvedParams.status,
          storage:
            resolvedParams.storage === "AMBIENT" ||
            resolvedParams.storage === "COOL_DRY" ||
            resolvedParams.storage === "REFRIGERATED" ||
            resolvedParams.storage === "FROZEN"
              ? resolvedParams.storage
              : undefined,
          page,
          pageSize,
          isCashier,
          sortBy: resolvedParams.sortBy,
          sortDirection: resolvedParams.sortDirection,
        })
      : {
          items: [],
          total: 0,
          totalTracked: 0,
          page: 1,
          pageSize,
          totalPages: 1,
          branchTotalValuation: null,
          lowStockCount: 0,
          outOfStockCount: 0,
          expiringCount: 0,
        },
  ]);

  return (
    <InventoryListView
      items={serializeForClient(inventoryData.items) as never}
      total={inventoryData.total}
      totalTracked={inventoryData.totalTracked}
      page={inventoryData.page}
      pageSize={inventoryData.pageSize}
      categories={categories}
      branchTotalValuation={inventoryData.branchTotalValuation}
      lowStockCount={inventoryData.lowStockCount ?? 0}
      outOfStockCount={inventoryData.outOfStockCount ?? 0}
      expiringCount={inventoryData.expiringCount ?? 0}
      isCashier={isCashier}
      canManageStock={can(user.role, "stock:adjust")}
      warehouseAssigned={Boolean(warehouseId)}
    />
  );
}
