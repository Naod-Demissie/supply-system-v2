
import { Role } from "@prisma/client";
import { PageHeader } from "@/components/shared/PageHeader";
import { LeavePageClient } from "@/features/staff/components/leave-page-client";
import { StaffNavigation } from "@/features/staff/components/staff-navigation";
import {
  getLeavePageData,
  getLeaveTypeManagementData,
} from "@/features/staff/queries";
import { getActiveWarehouseId } from "@/features/inventory/warehouse-helper";
import { requireActiveUser } from "@/lib/auth/session";
import { assertWarehouseAccess, ForbiddenError } from "@/lib/rbac/guards";

import { AccessRestricted } from "@/components/shared/AccessRestricted";

export const dynamic = "force-dynamic";

export default async function LeavePage() {
  const user = await requireActiveUser();
  if (user.role !== Role.SYSTEM_ADMIN && user.role !== Role.ADMIN) {
    return <AccessRestricted />;
  }
  const warehouseId = await getActiveWarehouseId(user);
  if (!warehouseId) throw new ForbiddenError("No accessible warehouse is selected.");
  await assertWarehouseAccess(user, warehouseId);
  const [data, managedTypes] = await Promise.all([
    getLeavePageData(warehouseId),
    user.role === Role.SYSTEM_ADMIN || user.role === Role.ADMIN
      ? getLeaveTypeManagementData()
      : Promise.resolve([]),
  ]);
  const types = data.leaveTypes.map((type) => ({
    ...type,
    annualEntitlementDays: type.annualEntitlementDays?.toString() ?? null,
  }));
  const applications = data.applications.map((application) => ({
    ...application,
    startDate: application.startDate.toISOString().slice(0, 10),
    endDate: application.endDate.toISOString().slice(0, 10),
    leaveType: {
      ...application.leaveType,
      annualEntitlementDays:
        application.leaveType.annualEntitlementDays?.toString() ?? null,
    },
  }));

  return (
    <div className="space-y-5">
      <PageHeader title={"Staff Leave"} description={"Apply for leave, review requests, and manage leave types."} />
      <StaffNavigation
        showPayroll={user.role === Role.SYSTEM_ADMIN || user.role === Role.ADMIN}
      />
      <LeavePageClient
        employees={data.employees}
        leaveTypes={types}
        calendar={user.calendarPref}
        applications={applications}
        balances={data.balances}
        summary={data.summary}
        canManageTypes={user.role === Role.SYSTEM_ADMIN || user.role === Role.ADMIN}
        managedTypes={managedTypes}
      />
    </div>
  );
}
