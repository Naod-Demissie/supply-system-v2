import { notFound } from "next/navigation";
import { StaffDetailView } from "@/features/staff/components/staff-detail-view";
import {
  getEmployeeAttendanceDetail,
  getEmployeeById,
  getEmployeeLeaveDetail,
  getEmployeePayrollDetail,
} from "@/features/staff/queries";
import { buildAttendanceHeatmap, getCalendarYear } from "@/lib/staff/attendance";
import { getAddisAbabaToday } from "@/lib/calendar/date-utils";
import { requireActiveUser } from "@/lib/auth/session";
import { can } from "@/lib/rbac/permissions";
import { Role } from "@prisma/client";

import { AccessRestricted } from "@/components/shared/AccessRestricted";

export const dynamic = "force-dynamic";

export default async function StaffDetailPage({ params, searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ year?: string }>;
}) {
  const user = await requireActiveUser();
  if (user.role !== Role.SYSTEM_ADMIN && user.role !== Role.ADMIN) {
    return <AccessRestricted />;
  }
  const { id } = await params;
  const query = await searchParams;
  const preference = user.calendarPref;
  const currentYear = getCalendarYear(getAddisAbabaToday(), preference);
  const requestedYear = Number(query.year);
  const year =
    Number.isInteger(requestedYear) && requestedYear >= 1 && requestedYear <= 9999
      ? requestedYear
      : currentYear;
  const [employee, attendance, leaveData, payrollData] = await Promise.all([
    getEmployeeById(id),
    getEmployeeAttendanceDetail({
      employeeId: id,
      year,
      calendar: preference,
    }),
    getEmployeeLeaveDetail(id),
    user.role === Role.SYSTEM_ADMIN || user.role === Role.ADMIN
      ? getEmployeePayrollDetail(id)
      : Promise.resolve(null),
  ]);
  if (!employee || !employee.userId || !attendance || !leaveData) notFound();

  const heatmap = buildAttendanceHeatmap({
    year,
    calendar: preference,
    locale: "en",
    records: attendance.records.map((record) => ({
      date: record.date,
      status: record.status,
    })),
    approvedLeaves: attendance.approvedLeaves.map((application) => ({
      startDate: application.startDate,
      endDate: application.endDate,
      leaveType: application.leaveType,
    })),
    weeklyOffDays: attendance.weeklyOffDays,
    today: getAddisAbabaToday(),
  });
  const canViewPay =
    (user.role === Role.SYSTEM_ADMIN || user.role === Role.ADMIN) &&
    payrollData !== null;
  const employeeView = {
    id: employee.id,
    warehouseId: employee.warehouseId,
    userId: employee.userId,
    photoUrl: employee.photoUrl,
    employeeNumber: employee.employeeNumber,
    firstName: employee.firstName,
    lastName: employee.lastName,
    phone: employee.phone,
    email: employee.email,
    jobTitle: employee.jobTitle,
    hireDate: employee.hireDate.toISOString().slice(0, 10),
    terminationDate: employee.terminationDate?.toISOString().slice(0, 10) ?? null,
    isActive: employee.isActive,
    warehouse: employee.warehouse,
    ...(canViewPay
      ? {
          basicSalary: employee.basicSalary.toFixed(2),
          allowances: employee.allowances.toFixed(2),
        }
      : {}),
  };
  const salaryHistory =
    canViewPay && payrollData
      ? payrollData.salaryHistory.map((item) => ({
          id: item.id,
          effectiveDate: item.effectiveDate.toISOString().slice(0, 10),
          oldBasicSalary: item.oldBasicSalary?.toFixed(2) ?? null,
          newBasicSalary: item.newBasicSalary.toFixed(2),
          oldAllowances: item.oldAllowances?.toFixed(2) ?? null,
          newAllowances: item.newAllowances.toFixed(2),
          changedBy: item.changedBy,
        }))
      : [];
  const salarySlips =
    canViewPay && payrollData
      ? payrollData.salarySlips.map((slip) => ({
          id: slip.id,
          periodStart: slip.periodStart.toISOString().slice(0, 10),
          periodEnd: slip.periodEnd.toISOString().slice(0, 10),
          grossPay: slip.grossPay.toFixed(2),
          unpaidDayDeduction: slip.unpaidDayDeduction.toFixed(2),
          netPay: slip.netPay.toFixed(2),
          status: slip.status,
          paidAt: slip.paidAt?.toISOString() ?? null,
        }))
      : [];
  const history = leaveData.applications.map((application) => ({
    ...application,
    startDate: application.startDate.toISOString().slice(0, 10),
    endDate: application.endDate.toISOString().slice(0, 10),
  }));
  const typeOptions = leaveData.leaveTypes.map((type) => ({
    ...type,
    annualEntitlementDays: type.annualEntitlementDays?.toString() ?? null,
  }));

  return (
    <StaffDetailView
      employee={employeeView}
      role={user.role}
      calendar={preference}
      locale="en"
      year={year}
      canEditPhoto={can(user.role, "user:update")}
      heatmap={heatmap}
      leaveTypes={typeOptions}
      leaveRows={history}
      balances={leaveData.balances}
      salaryHistory={salaryHistory}
      salarySlips={salarySlips}
    />
  );
}
