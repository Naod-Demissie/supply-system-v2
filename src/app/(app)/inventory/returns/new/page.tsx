
import { InventoryStockReturnFormClient } from "@/components/field-workflow/InventoryStockReturnFormClient";
import { RecordPageHeader } from "@/components/shared/RecordPageHeader";
import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import { getInventoryReturnFormOptions } from "@/features/field-workflow/queries";

export default async function NewInventoryStockReturnPage() {
  const user = await requireActiveUser();
  requirePermission(user, "return:create");
  const options = await getInventoryReturnFormOptions();

  return (
    <div className="space-y-6">
      <RecordPageHeader
        backHref="/inventory/issues?tab=returns"
        backLabel="Back to List"
      >
        <div>
          <h1 className="text-2xl font-bold">Record Van Stock Return</h1>
          <p className="text-muted-foreground text-sm">
            Receive and inspect stock returned from a sales van
          </p>
        </div>
      </RecordPageHeader>
      <InventoryStockReturnFormClient
        warehouses={options.warehouses}
        vans={options.vans.flatMap((van) =>
          van.ownerUser ? [{ ...van, ownerUser: van.ownerUser }] : []
        )}
      />
    </div>
  );
}
