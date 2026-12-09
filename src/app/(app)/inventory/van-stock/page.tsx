import { redirect } from "next/navigation";
import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import { getFieldVanData } from "@/features/field/queries";
import { InventoryNavTabs } from "@/components/inventory/InventoryNavTabs";
import { SalesVanStock } from "@/components/sales/SalesVanStock";
import { PageHeader } from "@/components/shared/PageHeader";
import { Role } from "@prisma/client";

export default async function VanStockPage() {
  const user = await requireActiveUser();
  if (user.role !== Role.SALES) {
    redirect("/inventory");
  }

  requirePermission(user, "field:access");
  const data = await getFieldVanData(user.id);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Van Stock"
        description="Review your van stock, stock issues, and returns."
      />
      <InventoryNavTabs />
      <SalesVanStock van={data.van} />
    </div>
  );
}
