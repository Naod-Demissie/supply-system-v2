import "server-only";

import { db } from "@/lib/db";
import { requireActiveUser } from "@/lib/auth/session";
import {
  assertWarehouseAccess,
  ForbiddenError,
  requirePermission,
} from "@/lib/rbac/guards";
import { AttendanceStatus, LeaveStatus, Role, SalarySlipStatus } from "@prisma/client";
import { getAddisAbabaToday } from "@/lib/calendar/date-utils";
import { countScheduledLeaveDays } from "@/lib/staff/payroll";
import { dateOnlyString, parseDateOnly } from "./date-utils";
import { fromEthiopian } from "@/lib/calendar/ethiopian";
import { getProfilePhotoRouteUrl } from "@/lib/staff/profile-photo";

export async function getEmployeeById(id: string) {
  const user = await requireActiveUser();
  requirePermission(user, "employee:read");

  const employee = await db.employee.findUnique({
    where: { id },
    select: {
      id: true,
      warehouseId: true,
      employeeNumber: true,
      firstName: true,
      lastName: true,
      phone: true,
      email: true,
      jobTitle: true,
      hireDate: true,
      terminationDate: true,
      isActive: true,
      userId: true,
      warehouse: { select: { id: true, name: true, code: true } },
      user: { select: { id: true, name: true, role: true, image: true } },
      ...(user.role === Role.SYSTEM_ADMIN || user.role === Role.ADMIN
        ? { basicSalary: true, allowances: true }
        : {}),
    },
  });

  if (!employee || !employee.userId || employee.user?.role === Role.SYSTEM_ADMIN) return null;
  if (employee.warehouseId) await assertWarehouseAccess(user, employee.warehouseId);
  return {
    ...employee,
    user: employee.user
      ? {
          id: employee.user.id,
          name: employee.user.name,
          role: employee.user.role,
        }
      : null,
    photoUrl: getProfilePhotoRouteUrl(
      employee.userId,
      employee.user?.image
    ),
  };
}

export async function getEmployeePayrollDetail(employeeId: string) {
  const user = await requireActiveUser();
  requirePermission(user, "payroll:read");
  if (user.role !== Role.SYSTEM_ADMIN && user.role !== Role.ADMIN) {
    throw new ForbiddenError("Payroll details are restricted to Admin and System Admin.");
  }
  const employee = await db.employee.findUnique({
    where: { id: employeeId },
    select: {
      id: true,
    userId: true,
      salaryHistory: {
        orderBy: [{ effectiveDate: "desc" }, { createdAt: "desc" }],
        include: { changedBy: { select: { id: true, name: true } } },
      },
      salarySlips: { orderBy: { periodStart: "desc" } },
      user: { select: { role: true } },
    },
  });
  if (!employee || !employee.userId || employee.user?.role === Role.SYSTEM_ADMIN) return null;
  return employee;
}

export async function getAttendanceData(input: {
  warehouseId: string;
  startDate: Date;
  endDate: Date;
}) {
  const user = await requireActiveUser();
  requirePermission(user, "attendance:read");
  await assertWarehouseAccess(user, input.warehouseId);

  const [employees, records, leaveApplications, setting, lockedSlips] = await Promise.all([
    db.employee.findMany({
      where: {
        warehouseId: input.warehouseId,
        isActive: true,
        userId: { not: null },
        hireDate: { lte: input.endDate },
        OR: [{ terminationDate: null }, { terminationDate: { gte: input.startDate } }],
        user: { is: { role: { not: Role.SYSTEM_ADMIN } } },
      },
      select: {
        id: true,
        userId: true,
        employeeNumber: true,
        firstName: true,
        lastName: true,
        jobTitle: true,
        hireDate: true,
        terminationDate: true,
        user: { select: { image: true } },
      },
      orderBy: [{ firstName: "asc" }, { lastName: "asc" }],
    }),
    db.attendanceRecord.findMany({
      where: {
        employee: {
          warehouseId: input.warehouseId,
          userId: { not: null },
          user: { is: { role: { not: Role.SYSTEM_ADMIN } } },
        },
        date: { gte: input.startDate, lte: input.endDate },
      },
      select: {
        id: true,
        employeeId: true,
        date: true,
        status: true,
        note: true,
      },
    }),
    db.leaveApplication.findMany({
      where: {
        employee: {
          warehouseId: input.warehouseId,
          userId: { not: null },
          user: { is: { role: { not: Role.SYSTEM_ADMIN } } },
        },
        status: LeaveStatus.APPROVED,
        startDate: { lte: input.endDate },
        endDate: { gte: input.startDate },
      },
      include: {
        leaveType: {
          select: { id: true, name: true, shortCode: true, color: true },
        },
      },
    }),
    db.setting.findUnique({
      where: { id: "singleton" },
      select: { weeklyOffDays: true },
    }),
    db.salarySlip.findMany({
      where: {
        employee: {
          warehouseId: input.warehouseId,
          userId: { not: null },
          user: { is: { role: { not: Role.SYSTEM_ADMIN } } },
        },
        status: { in: [SalarySlipStatus.SUBMITTED, SalarySlipStatus.PAID] },
        periodStart: { lte: input.endDate },
        periodEnd: { gte: input.startDate },
      },
      select: { employeeId: true, periodStart: true, periodEnd: true },
    }),
  ]);

  return {
    employees: employees.map((employee) => ({
      ...employee,
      photoUrl: employee.userId
        ? getProfilePhotoRouteUrl(employee.userId, employee.user?.image)
        : null,
    })),
    records: records.map((record) => ({
      ...record,
      status: record.status as AttendanceStatus,
    })),
    approvedLeaves: leaveApplications,
    weeklyOffDays: setting?.weeklyOffDays ?? ["SUNDAY"],
    lockedPeriods: lockedSlips.map((slip) => ({
      employeeId: slip.employeeId,
      startDate: dateOnlyString(slip.periodStart),
      endDate: dateOnlyString(slip.periodEnd),
    })),
  };
}

export async function getLeavePageData(warehouseId: string) {
  const user = await requireActiveUser();
  requirePermission(user, "leave:read");
  await assertWarehouseAccess(user, warehouseId);

  const today = getAddisAbabaToday();
  const yearStart = new Date(Date.UTC(today.getUTCFullYear(), 0, 1));
  const yearEnd = new Date(Date.UTC(today.getUTCFullYear(), 11, 31));
  const monthStart = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1));
  const nextMonthStart = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + 1, 1));
  const [employees, leaveTypes, applications, weeklyOffDays] = await Promise.all([
    db.employee.findMany({
      where: {
        warehouseId,
        userId: { not: null },
        user: { is: { role: { not: Role.SYSTEM_ADMIN } } },
      },
      select: {
        id: true,
        userId: true,
        employeeNumber: true,
        firstName: true,
        lastName: true,
        jobTitle: true,
        isActive: true,
        user: { select: { image: true } },
      },
      orderBy: [{ firstName: "asc" }, { lastName: "asc" }],
    }),
    db.leaveType.findMany({
      orderBy: { name: "asc" },
    }),
    db.leaveApplication.findMany({
      where: {
        employee: {
          warehouseId,
          userId: { not: null },
          user: { is: { role: { not: Role.SYSTEM_ADMIN } } },
        },
      },
      include: {
        employee: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            employeeNumber: true,
            warehouseId: true,
          },
        },
        leaveType: true,
        appliedBy: { select: { id: true, name: true } },
        reviewedBy: { select: { id: true, name: true } },
      },
      orderBy: [{ status: "asc" }, { startDate: "asc" }],
    }),
    db.setting.findUnique({
      where: { id: "singleton" },
      select: { weeklyOffDays: true },
    }),
  ]);

  const approvedThisMonth = applications.filter(
    (application) =>
      application.status === LeaveStatus.APPROVED &&
      application.reviewedAt !== null &&
      application.reviewedAt >= monthStart &&
      application.reviewedAt < nextMonthStart
  ).length;
  const onLeaveToday = applications.filter(
    (application) =>
      application.status === LeaveStatus.APPROVED &&
      application.startDate <= today &&
      application.endDate >= today
  ).length;
  const balances = employees.flatMap((employee) =>
    leaveTypes.map((leaveType) => {
      const entitlement = leaveType.annualEntitlementDays;
      const used = applications
        .filter(
          (application) =>
            application.employeeId === employee.id &&
            application.leaveTypeId === leaveType.id &&
            application.status === LeaveStatus.APPROVED &&
            application.startDate <= yearEnd &&
            application.endDate >= yearStart
        )
        .reduce((total, application) => {
          const clippedStart =
            application.startDate < yearStart ? yearStart : application.startDate;
          const clippedEnd =
            application.endDate > yearEnd ? yearEnd : application.endDate;
          return (
            total +
            countScheduledLeaveDays({
              startDate: clippedStart,
              endDate: clippedEnd,
              startHalfDay:
                application.startDate.getTime() === clippedStart.getTime() &&
                application.startHalfDay,
              endHalfDay:
                application.endDate.getTime() === clippedEnd.getTime() &&
                application.endHalfDay,
              weeklyOffDays: weeklyOffDays?.weeklyOffDays ?? ["SUNDAY"],
            })
          );
        }, 0);

      return {
        employeeId: employee.id,
        leaveTypeId: leaveType.id,
        entitlement: entitlement?.toString() ?? null,
        used: used.toFixed(1),
        remaining: entitlement ? Math.max(0, Number(entitlement) - used).toFixed(1) : null,
      };
    })
  );

  return {
    employees: employees.map((employee) => ({
      ...employee,
      photoUrl: employee.userId
        ? getProfilePhotoRouteUrl(employee.userId, employee.user?.image)
        : null,
    })),
    leaveTypes,
    applications: applications.map((application) => ({
      ...application,
      requestedDays: application.requestedDays.toString(),
    })),
    balances,
    summary: {
      pending: applications.filter((item) => item.status === LeaveStatus.PENDING).length,
      onLeaveToday,
      approvedThisMonth,
    },
    currentYear: today.getUTCFullYear(),
  };
}

export async function getLeaveTypeManagementData() {
  const user = await requireActiveUser();
  requirePermission(user, "leave:manageTypes");
  const types = await db.leaveType.findMany({
    include: { _count: { select: { applications: true } } },
    orderBy: { name: "asc" },
  });
  return types.map((type) => ({
    ...type,
    annualEntitlementDays: type.annualEntitlementDays?.toString() ?? null,
  }));
}

export async function getPayrollPageData() {
  const user = await requireActiveUser();
  requirePermission(user, "payroll:read");
  if (
    user.role !== Role.SYSTEM_ADMIN &&
    user.role !== Role.ADMIN &&
    user.role !== Role.ACCOUNTANT &&
    user.role !== Role.SALES
  ) {
    throw new ForbiddenError("Payroll access is restricted to Admin, System Admin, Accountant, or own payslip.");
  }
  const ownOnly = user.role === Role.SALES;

  const [employees, slips, setting] = await Promise.all([
    db.employee.findMany({
      where: {
        isActive: true,
        ...(ownOnly
          ? { userId: user.id }
          : {
              userId: { not: null },
              user: { is: { role: { not: Role.SYSTEM_ADMIN } } },
            }),
      },
      include: {
        user: { select: { role: true } },
        salaryHistory: {
          orderBy: [{ effectiveDate: "desc" }, { createdAt: "desc" }],
          take: 1,
        },
      },
      orderBy: [{ firstName: "asc" }, { lastName: "asc" }],
    }),
    db.salarySlip.findMany({
      where: {
        employee: ownOnly
          ? { userId: user.id }
          : {
              userId: { not: null },
              user: { is: { role: { not: Role.SYSTEM_ADMIN } } },
            },
      },
      include: {
        employee: {
          select: {
            id: true,
            userId: true,
            firstName: true,
            lastName: true,
            employeeNumber: true,
            jobTitle: true,
            user: { select: { image: true } },
            warehouse: { select: { id: true, name: true, code: true } },
          },
        },
      },
      orderBy: [{ periodStart: "desc" }, { employee: { firstName: "asc" } }],
      take: 200,
    }),
    db.setting.findUnique({
      where: { id: "singleton" },
      select: { weeklyOffDays: true, absentDaysAffectPay: true },
    }),
  ]);

  return {
    calendar: user.calendarPref,
    employees: employees.map((employee) => ({
        id: employee.id,
        employeeNumber: employee.employeeNumber,
        firstName: employee.firstName,
        lastName: employee.lastName,
        warehouseId: employee.warehouseId,
        basicSalary: employee.basicSalary.toString(),
        allowances: employee.allowances.toString(),
      })),
    slips: slips.map((slip) => ({
      ...slip,
      employee: {
        id: slip.employee.id,
        firstName: slip.employee.firstName,
        lastName: slip.employee.lastName,
        employeeNumber: slip.employee.employeeNumber,
        jobTitle: slip.employee.jobTitle,
        photoUrl: slip.employee.userId
          ? getProfilePhotoRouteUrl(slip.employee.userId, slip.employee.user?.image)
          : null,
        warehouse: slip.employee.warehouse,
      },
      basicSalarySnapshot: slip.basicSalarySnapshot.toString(),
      allowancesSnapshot: slip.allowancesSnapshot.toString(),
      grossPay: slip.grossPay.toString(),
      payrollDaysBasis: slip.payrollDaysBasis.toString(),
      unpaidLeaveDays: slip.unpaidLeaveDays.toString(),
      absentDays: slip.absentDays.toString(),
      unpaidDayDeduction: slip.unpaidDayDeduction.toString(),
      otherDeductions: slip.otherDeductions.toString(),
      netPay: slip.netPay.toString(),
    })),
    settings: {
      weeklyOffDays: setting?.weeklyOffDays ?? ["SUNDAY"],
      absentDaysAffectPay: setting?.absentDaysAffectPay ?? true,
    },
  };
}

export async function getEmployeeAttendanceDetail(input: {
  employeeId: string;
  year: number;
  calendar: "ETHIOPIAN" | "GREGORIAN";
}) {
  const user = await requireActiveUser();
  requirePermission(user, "attendance:read");
  const employee = await db.employee.findUnique({
    where: { id: input.employeeId },
    select: {
      id: true,
      warehouseId: true,
      hireDate: true,
      terminationDate: true,
      user: { select: { role: true } },
      userId: true,
    },
  });
  if (!employee || !employee.userId || employee.user?.role === Role.SYSTEM_ADMIN) return null;
  if (employee.warehouseId) await assertWarehouseAccess(user, employee.warehouseId);

  const yearStart =
    input.calendar === "ETHIOPIAN"
      ? fromEthiopian({ year: input.year, month: 1, day: 1 })
      : new Date(Date.UTC(input.year, 0, 1));
  const nextYearStart =
    input.calendar === "ETHIOPIAN"
      ? fromEthiopian({ year: input.year + 1, month: 1, day: 1 })
      : new Date(Date.UTC(input.year + 1, 0, 1));
  const yearEnd = new Date(nextYearStart.getTime() - 86_400_000);
  const [records, approvedLeaves, setting] = await Promise.all([
    db.attendanceRecord.findMany({
      where: {
        employeeId: employee.id,
        date: { gte: yearStart, lte: yearEnd },
      },
      select: { date: true, status: true },
    }),
    db.leaveApplication.findMany({
      where: {
        employeeId: employee.id,
        status: LeaveStatus.APPROVED,
        startDate: { lte: yearEnd },
        endDate: { gte: yearStart },
      },
      include: {
        leaveType: {
          select: { id: true, name: true, shortCode: true, color: true },
        },
      },
    }),
    db.setting.findUnique({
      where: { id: "singleton" },
      select: { weeklyOffDays: true },
    }),
  ]);

  return {
    employee,
    records,
    approvedLeaves,
    weeklyOffDays: setting?.weeklyOffDays ?? ["SUNDAY"],
  };
}

export async function getEmployeeLeaveDetail(employeeId: string) {
  const user = await requireActiveUser();
  requirePermission(user, "leave:read");
  const employee = await db.employee.findUnique({
    where: { id: employeeId },
    select: {
      id: true,
      warehouseId: true,
      userId: true,
      user: { select: { role: true } },
    },
  });
  if (!employee || !employee.userId || employee.user?.role === Role.SYSTEM_ADMIN) return null;
  if (user.role === Role.SALES && employee.userId !== user.id) {
    throw new ForbiddenError("Sales representatives can only view their own leave.");
  }
  if (employee.userId !== user.id && employee.warehouseId) {
    await assertWarehouseAccess(user, employee.warehouseId);
  }

  const today = getAddisAbabaToday();
  const yearStart = new Date(Date.UTC(today.getUTCFullYear(), 0, 1));
  const yearEnd = new Date(Date.UTC(today.getUTCFullYear(), 11, 31));
  const [data, leaveTypes, setting] = await Promise.all([
    db.leaveApplication.findMany({
    where: { employeeId },
    include: {
      leaveType: true,
      reviewedBy: { select: { id: true, name: true } },
    },
    orderBy: { startDate: "desc" },
    }),
    db.leaveType.findMany({ orderBy: { name: "asc" } }),
    db.setting.findUnique({
      where: { id: "singleton" },
      select: { weeklyOffDays: true },
    }),
  ]);
  const weeklyOffDays = setting?.weeklyOffDays ?? ["SUNDAY"];
  const balances = leaveTypes.map((leaveType) => {
    const used = data
      .filter(
        (application) =>
          application.leaveTypeId === leaveType.id &&
          application.status === LeaveStatus.APPROVED &&
          application.startDate <= yearEnd &&
          application.endDate >= yearStart
      )
      .reduce((total, application) => {
        const startDate =
          application.startDate < yearStart ? yearStart : application.startDate;
        const endDate =
          application.endDate > yearEnd ? yearEnd : application.endDate;
        return total + countScheduledLeaveDays({
          startDate,
          endDate,
          startHalfDay:
            application.startDate.getTime() === startDate.getTime() &&
            application.startHalfDay,
          endHalfDay:
            application.endDate.getTime() === endDate.getTime() &&
            application.endHalfDay,
          weeklyOffDays,
        });
      }, 0);
    return {
      leaveTypeId: leaveType.id,
      entitlement: leaveType.annualEntitlementDays?.toString() ?? null,
      used: used.toFixed(1),
      remaining: leaveType.annualEntitlementDays
        ? Math.max(0, Number(leaveType.annualEntitlementDays) - used).toFixed(1)
        : null,
    };
  });
  return {
    applications: data.map((application) => ({
      ...application,
      requestedDays: application.requestedDays.toString(),
      leaveType: {
        ...application.leaveType,
        annualEntitlementDays:
          application.leaveType.annualEntitlementDays?.toString() ?? null,
      },
    })),
    leaveTypes: leaveTypes.map((leaveType) => ({
      ...leaveType,
      annualEntitlementDays:
        leaveType.annualEntitlementDays?.toString() ?? null,
    })),
    balances,
    year: today.getUTCFullYear(),
  };
}

export async function getOwnEmployeeLeaveDetail() {
  const user = await requireActiveUser();
  requirePermission(user, "leave:read");
  if (user.role === Role.SYSTEM_ADMIN) return null;

  const employee = await db.employee.findUnique({
    where: { userId: user.id },
    select: { id: true },
  });
  if (!employee) return null;

  const leaveDetail = await getEmployeeLeaveDetail(employee.id);
  return leaveDetail ? { employeeId: employee.id, ...leaveDetail } : null;
}

export async function getActiveLeaveTypes() {
  const user = await requireActiveUser();
  requirePermission(user, "leave:read");
  return db.leaveType.findMany({
    where: { isActive: true },
    orderBy: { name: "asc" },
  });
}

export function getLeavePeriodBounds(year: number) {
  return {
    start: parseDateOnly(`${year}-01-01`),
    end: parseDateOnly(`${year}-12-31`),
    startText: `${year}-01-01`,
    endText: `${year}-12-31`,
  };
}

export function serializeDateOnly(date: Date): string {
  return dateOnlyString(date);
}
