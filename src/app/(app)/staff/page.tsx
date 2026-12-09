
import { Role } from "@prisma/client";
import { PageHeader } from "@/components/shared/PageHeader";
import { StaffNavigation } from "@/features/staff/components/staff-navigation";
import { StaffTableClient } from "@/features/staff/components/staff-table-client";
import { getUsers } from "@/features/users/queries";
import { getActiveWarehouseId } from "@/features/inventory/warehouse-helper";
import { requireActiveUser } from "@/lib/auth/session";
import { assertWarehouseAccess, ForbiddenError } from "@/lib/rbac/guards";
import { serializeForClient } from "@/lib/serialize";
import { parseTablePagination } from "@/lib/table-pagination";

import { AccessRestricted } from "@/components/shared/AccessRestricted";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Staff Directory",
};

export default async function StaffPage({ searchParams,
}: {
  searchParams: Promise<{
    warehouseId?: string;
    search?: string;
    role?: string;
    status?: string;
    page?: string;
    pageSize?: string;
    sortBy?: string;
    sortDirection?: string;
  }>;
}) {
  const user = await requireActiveUser();
  if (
    user.role !== Role.SYSTEM_ADMIN &&
    user.role !== Role.ADMIN &&
    user.role !== Role.ACCOUNTANT
  ) {
    return <AccessRestricted />;
  }

  const query = await searchParams;
  const { page, pageSize } = parseTablePagination(query);
  const requestedRole = Object.values(Role).find((role) => role === query.role);
  const role = requestedRole === Role.SYSTEM_ADMIN ? undefined : requestedRole;
  const isActive =
    query.status === "ACTIVE"
      ? true
      : query.status === "INACTIVE"
        ? false
        : undefined;
  const warehouseId = await getActiveWarehouseId(user);
  if (!warehouseId) throw new ForbiddenError("No accessible warehouse is selected.");
  await assertWarehouseAccess(user, warehouseId);

  const { users, total } = await getUsers({
    search: query.search,
    role,
    warehouseId,
    isActive,
    take: pageSize,
    skip: (page - 1) * pageSize,
    sortBy: query.sortBy,
    sortDirection: query.sortDirection,
    excludeSystemAdmin: true,
  });

  return (
    <div className="space-y-5">
      <PageHeader title={"Staff"} description={"Manage employee records, attendance, leave, and payroll."} />
      <StaffNavigation
        showPayroll={user.role === Role.SYSTEM_ADMIN || user.role === Role.ADMIN}
      />
      <StaffTableClient
        users={serializeForClient(users) as never}
        totalCount={total}
        page={page}
        pageSize={pageSize}
      />
    </div>
  );
}
