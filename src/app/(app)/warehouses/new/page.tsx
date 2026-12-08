import React from "react";
import { RecordPageHeader } from "@/components/shared/RecordPageHeader";
import { WarehouseForm } from "@/features/warehouses/components/warehouse-form";
import { requireUser } from "@/lib/auth/session";
import { requirePermission, ForbiddenError } from "@/lib/rbac/guards";
import { AccessRestricted } from "@/components/shared/AccessRestricted";

export const dynamic = "force-dynamic";

export default async function NewBranchPage() {
  const user = await requireUser();
  try {
    requirePermission(user, "warehouse:create");
  } catch (err) {
    if (err instanceof ForbiddenError) {
      return (
        <AccessRestricted
          title="Warehouse Access Restricted"
          description="You do not have permission to create new warehouses."
          backHref="/settings?tab=warehouses"
          backLabel="Back to Branches"
        />
      );
    }
    throw err;
  }

  return (
    <div className="space-y-6">
      <RecordPageHeader
        backHref="/settings?tab=warehouses"
        backLabel="Back to Warehouses"
      >
        <div>
          <h1 className="text-xl font-bold tracking-tight">Create Warehouse</h1>
          <p className="text-sm text-muted-foreground">
            Add a new warehouse to your distribution network.
          </p>
        </div>
      </RecordPageHeader>
      <WarehouseForm />
    </div>
  );
}
