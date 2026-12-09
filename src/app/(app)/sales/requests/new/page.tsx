import { db } from "@/lib/db";
import { requireActiveUser } from "@/lib/auth/session";
import { ForbiddenError, requirePermission } from "@/lib/rbac/guards";
import { SalesStockRequestClient } from "@/components/sales/SalesStockRequestClient";
import { RecordPageHeader } from "@/components/shared/RecordPageHeader";
import { Role } from "@prisma/client";

export default async function SalesStockRequestNewPage() {
  const user = await requireActiveUser();
  requirePermission(user, "request:create");
  if (user.role !== Role.SALES) {
    throw new ForbiddenError("Only sales reps can request stock");
  }
  const products = await db.product.findMany({
    where: { isActive: true },
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      imageUrl: true,
      baseUnitName: true,
      units: {
        orderBy: { factor: "asc" },
        select: { id: true, name: true, factor: true, defaultPrice: true },
      },
    },
  });

  return (
    <div className="space-y-6">
      <RecordPageHeader
        backHref="/inventory/issues"
        backLabel="Back to Issues"
      >
        <div>
          <h1 className="text-2xl font-bold">Request Stock</h1>
          <p className="text-muted-foreground text-sm">
            Request one or more products for your assigned van. A storekeeper must issue the approved items.
          </p>
        </div>
      </RecordPageHeader>
      <SalesStockRequestClient
        products={products.map((product) => ({
          ...product,
          units: product.units.map((unit) => ({
            ...unit,
            defaultPrice: Number(unit.defaultPrice),
          })),
        }))}
      />
    </div>
  );
}
