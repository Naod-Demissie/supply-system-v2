import { Role } from "@prisma/client";
import { InventoryStockReturnFormClient } from "@/components/field-workflow/InventoryStockReturnFormClient";
import { RecordPageHeader } from "@/components/shared/RecordPageHeader";
import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import { getInventoryReturnFormOptions } from "@/features/field-workflow/queries";

export default async function NewInventoryStockReturnPage() {
  const user = await requireActiveUser();
  requirePermission(user, "return:create");
  const options = await getInventoryReturnFormOptions();
  const isAdmin =
    user.role === Role.ADMIN || user.role === Role.SYSTEM_ADMIN;

  return (
    <div className="space-y-6">
      <RecordPageHeader
        backHref="/inventory/returns"
        backLabel="Back to Returns"
      >
        <div>
          <h1 className="text-2xl font-bold">Return Unsold Van Stock</h1>
          <p className="text-muted-foreground text-sm">
            Select a sales rep. Their unsold van-stock items are listed automatically.
          </p>
        </div>
      </RecordPageHeader>
      <InventoryStockReturnFormClient
        warehouses={options.warehouses}
        vans={options.vans.flatMap((van) =>
          van.ownerUser ? [{ ...van, ownerUser: van.ownerUser }] : []
        )}
        isAdmin={isAdmin}
      />
    </div>
  );
}
