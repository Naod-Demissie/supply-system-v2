
import { Role } from "@prisma/client";
import { PageHeader } from "@/components/shared/PageHeader";
import { StaffNavigation } from "@/features/staff/components/staff-navigation";
import { AttendancePageClient } from "@/features/staff/components/attendance-page-client";
import { getAttendanceData } from "@/features/staff/queries";
import { getActiveWarehouseId } from "@/features/inventory/warehouse-helper";
import { requireActiveUser } from "@/lib/auth/session";
import { assertWarehouseAccess, ForbiddenError } from "@/lib/rbac/guards";
import { getAddisAbabaTodayDateOnly } from "@/lib/calendar/date-utils";
import {
  dateOnlyString,
  getAttendanceMonthRange,
  parseDateOnly,
} from "@/features/staff/date-utils";

import { AccessRestricted } from "@/components/shared/AccessRestricted";

export const dynamic = "force-dynamic";

export default async function AttendancePage({ searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  const user = await requireActiveUser();
  if (user.role !== Role.SYSTEM_ADMIN && user.role !== Role.ADMIN) {
    return <AccessRestricted />;
  }
  const query = await searchParams;
  const warehouseId = await getActiveWarehouseId(user);
  if (!warehouseId) throw new ForbiddenError("No accessible warehouse is selected.");
  await assertWarehouseAccess(user, warehouseId);
  const today = getAddisAbabaTodayDateOnly();
  const requestedDateValue = query.date ?? "";
  const requestedDate =
    /^\d{4}-\d{2}-\d{2}$/.test(requestedDateValue)
      ? parseDateOnly(requestedDateValue)
      : null;
  const date =
    requestedDate &&
    dateOnlyString(requestedDate) === requestedDateValue &&
    requestedDateValue <= today
      ? requestedDateValue
      : today;
  const { startDate: monthStart, endDate: monthEnd } = getAttendanceMonthRange(
    date,
    user.calendarPref
  );
  const attendance = await getAttendanceData({
    warehouseId,
    startDate: monthStart,
    endDate: monthEnd,
  });

  return (
    <div className="space-y-5">
      <PageHeader title={"Staff Attendance"} description={"Mark daily attendance and review the monthly grid."} />
      <StaffNavigation
        showPayroll={user.role === Role.SYSTEM_ADMIN || user.role === Role.ADMIN}
      />
      <AttendancePageClient
        date={date}
        calendar={user.calendarPref}
        employees={attendance.employees.map((employee) => ({
          ...employee,
          hireDate: employee.hireDate.toISOString().slice(0, 10),
          terminationDate: employee.terminationDate?.toISOString().slice(0, 10) ?? null,
        }))}
        records={attendance.records.map((record) => ({
          employeeId: record.employeeId,
          date: record.date.toISOString().slice(0, 10),
          status: record.status,
          note: record.note ?? null,
        }))}
        approvedLeaves={attendance.approvedLeaves.map((leave) => ({
          employeeId: leave.employeeId,
          startDate: leave.startDate.toISOString().slice(0, 10),
          endDate: leave.endDate.toISOString().slice(0, 10),
          leaveType: leave.leaveType,
        }))}
        weeklyOffDays={attendance.weeklyOffDays}
        lockedPeriods={attendance.lockedPeriods}
      />
    </div>
  );
}
