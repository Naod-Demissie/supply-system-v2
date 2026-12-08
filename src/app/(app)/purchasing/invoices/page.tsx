import React from "react";
import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import { getActiveWarehouseId } from "@/features/purchasing/warehouse-helper";
import {
  getSupplierInvoices,
  getSuppliers,
} from "@/features/purchasing/queries";
import { SupplierInvoiceListView } from "@/components/purchasing/SupplierInvoiceListView";
import { parseTablePagination } from "@/lib/table-pagination";
import { SupplierInvoiceStatus } from "@prisma/client";

interface SupplierInvoicesPageProps {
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

export default async function SupplierInvoicesPage({
  searchParams,
}: SupplierInvoicesPageProps) {
  const user = await requireActiveUser();
  requirePermission(user, "supplierInvoice:read");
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
  const status = Object.values(SupplierInvoiceStatus).find(
    (value) => value === query.status
  );
  const [{ invoices, total }, suppliers] = await Promise.all([
    getSupplierInvoices(warehouseId, {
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
    <SupplierInvoiceListView
      totalCount={total}
      page={page}
      pageSize={pageSize}
      suppliersForFilter={suppliers.map((s) => ({
        id: s.id,
        name: s.name,
      }))}
      invoices={invoices.map((inv) => ({
        id: inv.id,
        invoiceNo: inv.invoiceNo,
        invoiceDate: inv.invoiceDate,
        dueDate: inv.dueDate,
        amount: inv.amount.toString(),
        paidAmount: inv.paidAmount.toString(),
        status: inv.status,
        supplier: inv.supplier,
        goodsReceipt: inv.goodsReceipt,
        _count: inv._count,
      }))}
      suppliers={suppliers
        .filter((s) => s.isActive)
        .map((s) => ({
          id: s.id,
          name: s.name,
          paymentTermsDays: s.paymentTermsDays,
        }))}
      warehouseId={warehouseId}
    />
  );
}
