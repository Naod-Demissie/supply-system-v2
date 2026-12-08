import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import { getActiveWarehouseId } from "@/features/inventory/warehouse-helper";
import { db } from "@/lib/db";
import { OpeningStockForm } from "@/components/inventory/OpeningStockForm";
import { Role } from "@prisma/client";

export const dynamic = "force-dynamic";

interface OpeningStockPageProps {
  searchParams?: Promise<{
    productId?: string;
  }>;
}

export default async function OpeningStockPage({ searchParams }: OpeningStockPageProps) {
  const user = await requireActiveUser();
  requirePermission(user, "stock:receive");

  const warehouseId = await getActiveWarehouseId(user);
  const search = searchParams ? await searchParams : {};

  const [warehouses, products] = await Promise.all([
    user.role === Role.SYSTEM_ADMIN || user.role === Role.ADMIN
      ? db.warehouse.findMany({
          where: { isActive: true },
          select: { id: true, name: true, code: true },
          orderBy: { name: "asc" },
        })
      : db.userWarehouse
          .findMany({
            where: { userId: user.id, warehouse: { isActive: true } },
            select: {
              warehouse: { select: { id: true, name: true, code: true } },
            },
            orderBy: { warehouse: { name: "asc" } },
          })
          .then((ubs) => ubs.map((ub) => ub.warehouse)),
    db.product.findMany({
      where: { isActive: true },
      select: {
        id: true,
        name: true,
        brandName: true,
        size: true,
        baseUnitName: true,
        units: {
          orderBy: { factor: "asc" },
          select: { id: true, name: true, factor: true },
        },
      },
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-stone-200/80 bg-white p-5 sm:p-8 shadow-xs dark:border-zinc-800 dark:bg-zinc-900 font-sans">
        <OpeningStockForm
          warehouseId={warehouseId}
          warehouses={warehouses}
          products={products.map((p) => ({
            id: p.id,
            name: p.name,
            genericName: p.name,
            brandName: p.brandName,
            size: p.size,
            strength: p.size || null,
            baseUnitName: p.baseUnitName,
            units: p.units,
          }))}
          initialProductId={search?.productId}
        />
      </div>
    </div>
  );
}
