import { UserForm } from "@/features/users/components/user-form";
import { requireUser } from "@/lib/auth/session";
import { requirePermission, getWarehouseScope } from "@/lib/rbac/guards";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function NewStaffPage() {
  const user = await requireUser();
  requirePermission(user, "user:create");

  const branchScope = await getWarehouseScope(user);
  const [warehouses, vans] = await Promise.all([
    db.warehouse.findMany({
      where: {
        kind: "WAREHOUSE",
        isActive: true,
        ...(!branchScope.all ? { id: { in: branchScope.warehouseIds } } : {}),
      },
      select: { id: true, name: true, code: true },
      orderBy: { name: "asc" },
    }),
    db.warehouse.findMany({
      where: {
        kind: "VAN",
        isActive: true,
      },
      select: {
        id: true,
        name: true,
        code: true,
        ownerUserId: true,
        ownerUser: { select: { name: true } },
      },
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <div className="rounded-2xl border border-stone-200/80 bg-white p-5 shadow-xs dark:border-zinc-800 dark:bg-zinc-900 sm:p-8 font-sans">
      <UserForm warehouses={warehouses} vans={vans} callerRole={user.role} isStandalone />
    </div>
  );
}
