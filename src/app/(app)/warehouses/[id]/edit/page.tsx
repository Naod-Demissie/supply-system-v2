import React from "react";
import { RecordPageHeader } from "@/components/shared/RecordPageHeader";
import { WarehouseForm } from "@/features/warehouses/components/warehouse-form";
import { getBranchById } from "@/features/warehouses/queries";
import { requireUser } from "@/lib/auth/session";
import { requirePermission, ForbiddenError } from "@/lib/rbac/guards";
import { AccessRestricted } from "@/components/shared/AccessRestricted";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";

interface EditBranchPageProps {
  params: Promise<{ id: string }>;
}

export default async function EditBranchPage({ params }: EditBranchPageProps) {
  const { id } = await params;
  const user = await requireUser();
  try {
    requirePermission(user, "warehouse:update");
  } catch (err) {
    if (err instanceof ForbiddenError) {
      return (
        <AccessRestricted
          title="Warehouse Access Restricted"
          description="You do not have permission to modify warehouses."
          backHref="/settings?tab=warehouses"
          backLabel="Back to Branches"
        />
      );
    }
    throw err;
  }

  const warehouse = await getBranchById(id);
  if (!warehouse) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <RecordPageHeader
        backHref="/settings?tab=warehouses"
        backLabel="Back to Warehouses"
      >
        <div>
          <h1 className="text-xl font-bold tracking-tight">
            Edit Warehouse: {warehouse.name}
          </h1>
          <p className="text-sm text-muted-foreground">
            Manage settings and location details for {warehouse.code}.
          </p>
        </div>
      </RecordPageHeader>
      <WarehouseForm
        isEdit
        initialData={{
          id: warehouse.id,
          name: warehouse.name,
          code: warehouse.code,
          phone: warehouse.phone || "",
          email: warehouse.email || "",
          licenseNo: warehouse.licenseNo || "",
          region: warehouse.region,
          zone: warehouse.zone || "",
          woreda: warehouse.woreda || "",
          kebele: warehouse.kebele || "",
          streetAddress: warehouse.streetAddress || "",
          isActive: warehouse.isActive,
        }}
      />
    </div>
  );
}
