import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import { can } from "@/lib/rbac/permissions";
import { getActiveWarehouseId } from "@/features/inventory/warehouse-helper";
import { cookies } from "next/headers";
import { getProductStockDetails } from "@/features/inventory/queries";
import { ProductStockDetailView } from "@/components/inventory/ProductStockDetailView";
import { notFound } from "next/navigation";
import { Role } from "@prisma/client";
import { serializeForClient } from "@/lib/serialize";

export const dynamic = "force-dynamic";

interface ProductStockPageProps {
  params: Promise<{
    productId: string;
  }>;
}

export default async function ProductStockPage({ params }: ProductStockPageProps) {
  const user = await requireActiveUser();
  requirePermission(user, "stock:read");

  const warehouseId = await getActiveWarehouseId(user);
  const cookieStore = await cookies();
  const calendarPref = (cookieStore.get("supply_calendar")?.value as "ETHIOPIAN" | "GREGORIAN" | undefined) || user.calendarPref || "ETHIOPIAN";
  const { productId } = await params;
  const isSales = user.role === Role.SALES;

  const data = await getProductStockDetails(productId, warehouseId, isSales);

  if (!data.product) {
    notFound();
  }

  return (
    <div className="w-full">
      <ProductStockDetailView
        calendarPref={calendarPref}
        product={serializeForClient(data.product) as never}
        batches={serializeForClient(data.batches) as never}
        movements={serializeForClient(data.movements) as never}
        isSales={isSales}
        canManageStock={can(user.role, "stock:adjust")}
      />
    </div>
  );
}
