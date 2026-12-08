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
      baseUnitName: true,
      units: {
        orderBy: { factor: "asc" },
        select: { id: true, name: true, factor: true },
      },
    },
  });

  return (
    <div className="space-y-6">
      <RecordPageHeader
        backHref="/inventory/issues?tab=issues"
        backLabel="Back to List"
      >
        <div>
          <h1 className="text-2xl font-bold">Request Stock</h1>
          <p className="text-muted-foreground text-sm">
            Request inventory from a warehouse for your sales van
          </p>
        </div>
      </RecordPageHeader>
      <SalesStockRequestClient products={products} />
    </div>
  );
}
