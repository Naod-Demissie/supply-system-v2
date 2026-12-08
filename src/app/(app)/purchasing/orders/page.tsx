import React from "react";
import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import { getActiveWarehouseId } from "@/features/purchasing/warehouse-helper";
import { getPurchaseOrders, getSuppliers } from "@/features/purchasing/queries";
import { PurchaseOrderListView } from "@/components/purchasing/PurchaseOrderListView";
import { parseTablePagination } from "@/lib/table-pagination";
import { PurchaseOrderStatus } from "@prisma/client";

export const metadata = {
  title: "Purchase Orders",
};

interface PurchaseOrdersPageProps {
  searchParams: Promise<{
    search?: string;
    status?: string;
    supplierId?: string;
    page?: string;
    pageSize?: string;
    sortBy?: string;
    sortDirection?: string;
  }>;
}

export default async function PurchaseOrdersPage({
  searchParams,
}: PurchaseOrdersPageProps) {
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
  const status = Object.values(PurchaseOrderStatus).find(
    (value) => value === query.status
  );
  const [{ orders, total }, suppliers] = await Promise.all([
    getPurchaseOrders(warehouseId, {
      search: query.search,
      status,
      supplierId: query.supplierId,
      take: pageSize,
      skip: (page - 1) * pageSize,
      sortBy: query.sortBy,
      sortDirection: query.sortDirection,
    }),
    getSuppliers(),
  ]);

  return (
    <PurchaseOrderListView
      totalCount={total}
      page={page}
      pageSize={pageSize}
      suppliers={suppliers.map((supplier) => ({
        id: supplier.id,
        name: supplier.name,
      }))}
      orders={orders.map((o) => ({
        id: o.id,
        number: o.number,
        status: o.status,
        orderDate: o.orderDate,
        expectedDate: o.expectedDate,
        totalAmount: o.totalAmount.toString(),
        supplier: o.supplier,
        createdBy: o.createdBy,
        _count: o._count,
      }))}
    />
  );
}
