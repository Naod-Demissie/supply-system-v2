import React from "react";
import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import { getActiveWarehouseId } from "@/features/purchasing/warehouse-helper";
import { getPayablesSummary } from "@/features/purchasing/queries";
import { PayablesSummaryView } from "@/components/purchasing/PayablesSummaryView";

export default async function PayablesPage() {
  const user = await requireActiveUser();
  requirePermission(user, "supplierInvoice:read");
  const warehouseId = await getActiveWarehouseId(user);

  if (!warehouseId) {
    return (
      <div className="rounded-lg border border-border bg-card p-6 text-center text-muted-foreground">
        No active warehouse assigned. Please select or assign a warehouse.
      </div>
    );
  }

  const payables = await getPayablesSummary(warehouseId);

  return <PayablesSummaryView payables={payables} />;
}
