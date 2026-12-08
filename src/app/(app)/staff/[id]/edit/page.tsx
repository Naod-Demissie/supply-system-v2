import { notFound } from "next/navigation";
import { UserForm } from "@/features/users/components/user-form";
import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission, getWarehouseScope } from "@/lib/rbac/guards";
import { db } from "@/lib/db";
import { Role } from "@prisma/client";
import { getEffectiveWarehouseIds } from "@/lib/rbac/warehouse-scope";

export const dynamic = "force-dynamic";

interface EditStaffPageProps {
  params: Promise<{
    locale: string;
    id: string;
  }>;
}

export default async function EditStaffPage({ params }: EditStaffPageProps) {
  const user = await requireActiveUser();
  requirePermission(user, "user:update");

  const { id } = await params;

  // Find user by either User.id or Employee.id
  const targetUser = await db.user.findFirst({
    where: {
      OR: [
        { id },
        { employeeProfile: { id } },
      ],
    },
    include: {
      userWarehouses: {
        select: { warehouseId: true },
      },
      employeeProfile: true,
    },
  });

  if (!targetUser) {
    notFound();
  }
  if (targetUser.role === Role.SYSTEM_ADMIN && user.role !== Role.SYSTEM_ADMIN) {
    notFound();
  }

  // Warehouse managers can only edit staff in their own warehouse
  if (user.role === Role.ADMIN) {
    const callerScope = await getWarehouseScope(user);
    if (!callerScope.all) {
      const targetBranchIds = [
        ...targetUser.userWarehouses.map((ub) => ub.warehouseId),
        targetUser.employeeProfile?.warehouseId,
      ].filter((bId): bId is string => Boolean(bId));
      const hasCommonBranch = targetBranchIds.some((bId) =>
        callerScope.warehouseIds.includes(bId)
      );
      if (!hasCommonBranch) {
        notFound();
      }
    }
  }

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

  const canManagePayroll = user.role === Role.SYSTEM_ADMIN || user.role === Role.ADMIN;
  const emp = targetUser.employeeProfile;
  const assignedWarehouseIds = getEffectiveWarehouseIds(
    targetUser.userWarehouses.map((warehouse) => warehouse.warehouseId),
    emp?.warehouseId && warehouses.some((warehouse) => warehouse.id === emp.warehouseId)
      ? emp.warehouseId
      : null
  );

  const initialData = {
    id: targetUser.id,
    name: targetUser.name,
    email: targetUser.email,
    phone: targetUser.phone || "",
    role: targetUser.role,
    warehouseIds: assignedWarehouseIds,
    isActive: targetUser.isActive,
    locale: (["en", "am"].includes(targetUser.locale)
      ? targetUser.locale
      : "en") as "en" | "am",
    calendarPref: targetUser.calendarPref,
    employeeNumber: emp?.employeeNumber ?? "",
    jobTitle: emp?.jobTitle ?? "",
    staffWarehouseId:
      emp?.warehouseId && assignedWarehouseIds.includes(emp.warehouseId)
        ? emp.warehouseId
        : assignedWarehouseIds[0] ?? "",
    vanWarehouseId: vans.find((v) => v.ownerUserId === targetUser.id)?.id ?? "__none__",
    hireDate: emp?.hireDate ? emp.hireDate.toISOString().slice(0, 10) : "",
    basicSalary: canManagePayroll && emp ? emp.basicSalary.toFixed(2) : undefined,
    allowances: canManagePayroll && emp ? emp.allowances.toFixed(2) : undefined,
    photoUrl: targetUser.image ?? null,
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-stone-200/80 bg-white p-5 sm:p-8 shadow-xs dark:border-zinc-800 dark:bg-zinc-900 font-sans">
        <UserForm
          initialData={initialData}
          warehouses={warehouses}
          vans={vans}
          callerRole={user.role}
          isEdit
          isStandalone
        />
      </div>
    </div>
  );
}
