import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import { getFieldVanData } from "@/features/field/queries";
import { SalesStockReturnClient } from "@/components/sales/SalesStockReturnClient";
import { PageHeader } from "@/components/shared/PageHeader";

export default async function SalesReturnNewPage() {
  const user = await requireActiveUser();
  requirePermission(user, "return:create");
  const data = await getFieldVanData(user.id);

  return (
    <div className="space-y-6">
      <PageHeader
        title={"Return Title"}
        description={"Return Description"}
      />
      <SalesStockReturnClient
        warehouses={data.warehouses}
        batches={(data.van?.stockBatches ?? []).map((b) => ({
          id: b.id,
          productName: b.product.name,
          batchNumber: b.batchNumber,
          quantityOnHand: b.quantityOnHand,
        }))}
      />
    </div>
  );
}
