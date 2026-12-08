import React from "react";
import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import { getActiveWarehouseId } from "@/features/purchasing/warehouse-helper";
import { getGoodsReceipts, getSuppliers } from "@/features/purchasing/queries";
import { GoodsReceiptListView } from "@/components/purchasing/GoodsReceiptListView";
import { parseTablePagination } from "@/lib/table-pagination";

interface GoodsReceiptsPageProps {
  searchParams: Promise<{
    search?: string;
    supplierId?: string;
    page?: string;
    pageSize?: string;
    sortBy?: string;
    sortDirection?: string;
  }>;
}

export default async function GoodsReceiptsPage({
  searchParams,
}: GoodsReceiptsPageProps) {
  const user = await requireActiveUser();
  requirePermission(user, "purchase:read");
  const warehouseId = await getActiveWarehouseId(user);

  if (!warehouseId) {
    return (
      <div className="border-border bg-card text-muted-foreground rounded-lg border p-6 text-center">
        No active warehouse assigned. Please select or assign a warehouse.
      </div>
    );
  }

  const query = await searchParams;
  const { page, pageSize } = parseTablePagination(query);
  const [{ receipts, total }, suppliers] = await Promise.all([
    getGoodsReceipts(warehouseId, {
      search: query.search,
      supplierId: query.supplierId,
      take: pageSize,
      skip: (page - 1) * pageSize,
      sortBy: query.sortBy,
      sortDirection: query.sortDirection,
    }),
    getSuppliers(),
  ]);

  return (
    <GoodsReceiptListView
      receipts={receipts}
      suppliers={suppliers.map((supplier) => ({
        id: supplier.id,
        name: supplier.name,
      }))}
      totalCount={total}
      page={page}
      pageSize={pageSize}
    />
  );
}
