import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import { getInventoryReturnFormOptions } from "@/features/field-workflow/queries";
import { InventoryStockReturnFormClient } from "@/components/field-workflow/InventoryStockReturnFormClient";
import { RecordPageHeader } from "@/components/shared/RecordPageHeader";

export default async function SalesReturnNewPage() {
  const user = await requireActiveUser();
  requirePermission(user, "return:create");
  const options = await getInventoryReturnFormOptions();

  return (
    <div className="space-y-6">
      <RecordPageHeader
        backHref="/dashboard"
        backLabel="Back to Dashboard"
      >
        <div>
          <h1 className="text-2xl font-bold">Return Unsold Van Stock</h1>
          <p className="text-muted-foreground text-sm">
            Submit unsold stock from your van for return to the warehouse.
          </p>
        </div>
      </RecordPageHeader>
      <InventoryStockReturnFormClient
        warehouses={options.warehouses}
        vans={options.vans.flatMap((van) =>
          van.ownerUser ? [{ ...van, ownerUser: van.ownerUser }] : []
        )}
        isAdmin={false}
        hideSalesRepSelector={true}
      />
    </div>
  );
}
