import React from "react";
import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import { getSuppliersPage } from "@/features/purchasing/queries";
import { SupplierListView } from "@/components/purchasing/SupplierListView";
import { parseTablePagination } from "@/lib/table-pagination";

interface SuppliersPageProps {
  searchParams: Promise<{
    search?: string;
    status?: string;
    page?: string;
    pageSize?: string;
    sortBy?: string;
    sortDirection?: string;
  }>;
}

export default async function SuppliersPage({
  searchParams,
}: SuppliersPageProps) {
  const user = await requireActiveUser();
  requirePermission(user, "supplier:read");

  const query = await searchParams;
  const { page, pageSize } = parseTablePagination(query);
  const status =
    query.status === "ACTIVE" || query.status === "INACTIVE"
      ? query.status
      : "ALL";
  const { suppliers, total } = await getSuppliersPage({
    search: query.search,
    isActive: status === "ALL" ? undefined : status === "ACTIVE",
    take: pageSize,
    skip: (page - 1) * pageSize,
    sortBy: query.sortBy,
    sortDirection: query.sortDirection,
  });

  return (
    <div className="space-y-4">
      <h1 className="text-foreground text-xl font-bold">Supplier Directory</h1>
      <SupplierListView
        totalCount={total}
        page={page}
        pageSize={pageSize}
        suppliers={suppliers.map((s) => ({
          id: s.id,
          name: s.name,
          contactPerson: s.contactPerson,
          phone: s.phone,
          email: s.email,
          tin: s.tin,
          address: s.address,
          paymentTermsDays: s.paymentTermsDays,
          isActive: s.isActive,
        }))}
      />
    </div>
  );
}
