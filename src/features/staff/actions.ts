"use server";

import { revalidatePath } from "next/cache";
import {
  AttendanceStatus,
  LeaveStatus,
  Prisma,
  Role,
  SalarySlipStatus,
} from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { permissionAction } from "@/lib/safe-action";
import {
  assertWarehouseAccess,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "@/lib/rbac/guards";
import { getAddisAbabaToday } from "@/lib/calendar/date-utils";
import {
  calculatePayroll,
  countScheduledLeaveDays,
  countScheduledWorkdays,
} from "@/lib/staff/payroll";
import { isAttendanceDateLocked } from "@/lib/staff/attendance";
import { canDeleteExpenseType } from "@/lib/expenses/rules";
import {
  addDateOnlyDays,
  dateOnlyString,
  overlapsAnyDateRange,
  parseDateOnly,
} from "./date-utils";
import {
  applyLeaveSchema,
  expenseTypeSchema,
  expenseTypeIdSchema,
  leaveTypeSchema,
  leaveTypeIdSchema,
  markAttendanceSchema,
  payrollPeriodSchema,
  payrollSettingsSchema,
  reviewLeaveSchema,
  salarySlipIdSchema,
  updateEmployeeSchema,
} from "./schemas";

type TransactionClient = Prisma.TransactionClient;
const zString = z.string().min(1);

function assertAdmin(role: Role): void {
  if (role !== Role.SYSTEM_ADMIN && role !== Role.ADMIN) {
    throw new ForbiddenError("This action is restricted to Admin and System Admin.");
  }
}

function assertPayrollManager(role: Role): void {
  if (
    role !== Role.SYSTEM_ADMIN &&
    role !== Role.ADMIN &&
    role !== Role.ACCOUNTANT
  ) {
    throw new ForbiddenError("This action is restricted to Admin, System Admin, and Accountant.");
  }
}

function assertEmploymentDate(
  date: Date,
  hireDate: Date,
  terminationDate: Date | null
): void {
  if (date < hireDate || (terminationDate && date > terminationDate)) {
    throw new ValidationError("Date falls outside the employee's employment period.");
  }
}

async function findOverlappingApprovedLeave(
  tx: TransactionClient,
  input: {
    employeeId: string;
    startDate: Date;
    endDate: Date;
    excludeId?: string;
  }
): Promise<boolean> {
  const existing = await tx.leaveApplication.findMany({
    where: {
      employeeId: input.employeeId,
      status: LeaveStatus.APPROVED,
      startDate: { lte: input.endDate },
      endDate: { gte: input.startDate },
      ...(input.excludeId ? { id: { not: input.excludeId } } : {}),
    },
    select: { startDate: true, endDate: true },
  });
  return overlapsAnyDateRange(input.startDate, input.endDate, existing);
}

async function calculateSlipForEmployee(
  tx: TransactionClient,
  input: {
    employee: {
      id: string;
      basicSalary: Prisma.Decimal;
      allowances: Prisma.Decimal;
      hireDate: Date;
      terminationDate: Date | null;
      userId: string | null;
    };
    periodStart: Date;
    periodEnd: Date;
    weeklyOffDays: string[];
    absentDaysAffectPay: boolean;
  }
) {
  const history = await tx.salaryHistory.findFirst({
    where: {
      employeeId: input.employee.id,
      effectiveDate: { lte: input.periodStart },
    },
    orderBy: [{ effectiveDate: "desc" }, { createdAt: "desc" }],
    select: { newBasicSalary: true, newAllowances: true },
  });
  const basicSalary = history?.newBasicSalary ?? input.employee.basicSalary;
  const allowances = history?.newAllowances ?? input.employee.allowances;
  const payrollDaysBasis = countScheduledWorkdays({
    startDate: input.periodStart,
    endDate: input.periodEnd,
    hireDate: input.employee.hireDate,
    terminationDate: input.employee.terminationDate,
    weeklyOffDays: input.weeklyOffDays,
  });
  if (payrollDaysBasis === 0) {
    throw new ValidationError(
      "The payroll period has no scheduled workdays for this employee."
    );
  }

  const leaves = await tx.leaveApplication.findMany({
    where: {
      employeeId: input.employee.id,
      status: LeaveStatus.APPROVED,
      leaveType: { isPaid: false },
      startDate: { lte: input.periodEnd },
      endDate: { gte: input.periodStart },
    },
    select: {
      startDate: true,
      endDate: true,
      startHalfDay: true,
      endHalfDay: true,
    },
  });
  const unpaidLeaveDays = leaves.reduce((total, leave) => {
    const clippedStart =
      leave.startDate < input.periodStart ? input.periodStart : leave.startDate;
    const clippedEnd =
      leave.endDate > input.periodEnd ? input.periodEnd : leave.endDate;
    return (
      total +
      countScheduledLeaveDays({
        startDate: clippedStart,
        endDate: clippedEnd,
        startHalfDay:
          leave.startDate.getTime() === clippedStart.getTime() &&
          leave.startHalfDay,
        endHalfDay:
          leave.endDate.getTime() === clippedEnd.getTime() && leave.endHalfDay,
        weeklyOffDays: input.weeklyOffDays,
      })
    );
  }, 0);

  const attendance = await tx.attendanceRecord.findMany({
    where: {
      employeeId: input.employee.id,
      status: AttendanceStatus.ABSENT,
      date: { gte: input.periodStart, lte: input.periodEnd },
    },
    select: { date: true },
  });
  const absentLeaveDateKeys = new Set<string>();
  for (const leave of await tx.leaveApplication.findMany({
    where: {
      employeeId: input.employee.id,
      status: LeaveStatus.APPROVED,
      startDate: { lte: input.periodEnd },
      endDate: { gte: input.periodStart },
    },
    select: { startDate: true, endDate: true },
  })) {
    for (
      let date = leave.startDate;
      date <= leave.endDate;
      date = addDateOnlyDays(date, 1)
    ) {
      absentLeaveDateKeys.add(dateOnlyString(date));
    }
  }
  const absentDays = attendance.filter(
    (record) => !absentLeaveDateKeys.has(dateOnlyString(record.date))
  ).length;

  return {
    salary: calculatePayroll({
      basicSalary,
      allowances,
      payrollDaysBasis: String(payrollDaysBasis),
      unpaidLeaveDays: String(unpaidLeaveDays),
      absentDays: String(absentDays),
      absentDaysAffectPay: input.absentDaysAffectPay,
    }),
    basicSalary,
    allowances,
    unpaidLeaveDays: new Prisma.Decimal(unpaidLeaveDays),
    absentDays: new Prisma.Decimal(absentDays),
  };
}

export const updateEmployeeAction = permissionAction("employee:manage")
  .schema(updateEmployeeSchema)
  .action(async ({ parsedInput, ctx }) => {
    assertAdmin(ctx.user.role);
    const existing = await db.employee.findUnique({
      where: { id: parsedInput.id },
    });
    if (!existing || !existing.userId) throw new NotFoundError("Staff member not found.");
    if (existing.warehouseId) await assertWarehouseAccess(ctx.user, existing.warehouseId);
    await assertWarehouseAccess(ctx.user, parsedInput.warehouseId);
    if (parsedInput.terminationDate && parsedInput.terminationDate < parsedInput.hireDate) {
      throw new ValidationError("Termination date cannot be before hire date.");
    }
    assertEmploymentDate(
      parseDateOnly(parsedInput.effectiveDate),
      parseDateOnly(parsedInput.hireDate),
      parsedInput.terminationDate
        ? parseDateOnly(parsedInput.terminationDate)
        : null
    );

    const nextBasic = new Prisma.Decimal(parsedInput.basicSalary);
    const nextAllowances = new Prisma.Decimal(parsedInput.allowances);
    const salaryChanged =
      !existing.basicSalary.equals(nextBasic) ||
      !existing.allowances.equals(nextAllowances);

    await db.$transaction(async (tx) => {
      await tx.employee.update({
        where: { id: existing.id },
        data: {
          warehouseId: parsedInput.warehouseId,
          employeeNumber: parsedInput.employeeNumber,
          firstName: parsedInput.firstName,
          lastName: parsedInput.lastName,
          phone: parsedInput.phone || null,
          email: parsedInput.email || null,
          jobTitle: parsedInput.jobTitle,
          hireDate: parseDateOnly(parsedInput.hireDate),
          terminationDate: parsedInput.terminationDate
            ? parseDateOnly(parsedInput.terminationDate)
            : null,
          isActive: parsedInput.isActive,
          basicSalary: nextBasic,
          allowances: nextAllowances,
        },
      });
      if (salaryChanged) {
        await tx.salaryHistory.create({
          data: {
            employeeId: existing.id,
            effectiveDate: parseDateOnly(parsedInput.effectiveDate),
            oldBasicSalary: existing.basicSalary,
            newBasicSalary: nextBasic,
            oldAllowances: existing.allowances,
            newAllowances: nextAllowances,
            changedById: ctx.user.id,
          },
        });
      }
    });

    revalidatePath("/staff");
    revalidatePath(`/staff/${existing.id}`);
    return { success: true };
  });

export const createLeaveTypeAction = permissionAction("leave:manageTypes")
  .schema(leaveTypeSchema.omit({ id: true }))
  .action(async ({ parsedInput, ctx }) => {
    assertAdmin(ctx.user.role);
    const leaveType = await db.leaveType.create({
      data: {
        ...parsedInput,
        annualEntitlementDays:
          parsedInput.annualEntitlementDays === null
            ? null
            : new Prisma.Decimal(parsedInput.annualEntitlementDays),
      },
    });
    revalidatePath("/staff/leave");
    return { success: true, leaveTypeId: leaveType.id };
  });

export const updateLeaveTypeAction = permissionAction("leave:manageTypes")
  .schema(leaveTypeSchema.extend({ id: zString }))
  .action(async ({ parsedInput, ctx }) => {
    assertAdmin(ctx.user.role);
    const existing = await db.leaveType.findUnique({
      where: { id: parsedInput.id },
    });
    if (!existing) throw new NotFoundError("Leave type not found.");
    const usedCount = await db.leaveApplication.count({
      where: { leaveTypeId: existing.id },
    });
    const nextEntitlement =
      parsedInput.annualEntitlementDays === null
        ? null
        : new Prisma.Decimal(parsedInput.annualEntitlementDays);
    const entitlementChanged =
      existing.annualEntitlementDays === null
        ? nextEntitlement !== null
        : nextEntitlement === null ||
          !existing.annualEntitlementDays.equals(nextEntitlement);
    const metadataChanged =
      existing.name !== parsedInput.name ||
      existing.shortCode !== parsedInput.shortCode ||
      existing.color !== parsedInput.color ||
      existing.isPaid !== parsedInput.isPaid ||
      entitlementChanged ||
      existing.requiresApproval !== parsedInput.requiresApproval;
    if (usedCount > 0 && metadataChanged) {
      throw new ConflictError("Leave types in use can only be activated or deactivated.");
    }
    await db.leaveType.update({
      where: { id: parsedInput.id },
      data: {
        name: parsedInput.name,
        shortCode: parsedInput.shortCode,
        color: parsedInput.color,
        isPaid: parsedInput.isPaid,
        annualEntitlementDays: nextEntitlement,
        requiresApproval: parsedInput.requiresApproval,
        isActive: parsedInput.isActive,
      },
    });
    revalidatePath("/staff/leave");
    return { success: true };
  });

export const deactivateLeaveTypeAction = permissionAction("leave:manageTypes")
  .schema(leaveTypeIdSchema)
  .action(async ({ parsedInput, ctx }) => {
    assertAdmin(ctx.user.role);
    const type = await db.leaveType.findUnique({
      where: { id: parsedInput.id },
      select: { id: true },
    });
    if (!type) throw new NotFoundError("Leave type not found.");
    await db.leaveType.update({
      where: { id: type.id },
      data: { isActive: false },
    });
    revalidatePath("/staff/leave");
    revalidatePath("/staff/attendance");
    return { success: true };
  });

export const applyLeaveAction = permissionAction("leave:apply")
  .schema(applyLeaveSchema)
  .action(async ({ parsedInput, ctx }) => {
    const [employee, leaveType, weeklyOffDays] = await Promise.all([
      db.employee.findUnique({
        where: { id: parsedInput.employeeId },
        include: { user: { select: { role: true } } },
      }),
      db.leaveType.findUnique({ where: { id: parsedInput.leaveTypeId } }),
      db.setting.findUnique({
        where: { id: "singleton" },
        select: { weeklyOffDays: true },
      }),
    ]);
    if (!employee || !employee.userId) throw new NotFoundError("Staff member not found.");
    if (employee.user?.role === Role.SYSTEM_ADMIN) {
      throw new ForbiddenError("System Admin cannot have leave applications.");
    }
    if (ctx.user.role === Role.SALES && employee.userId !== ctx.user.id) {
      throw new ForbiddenError("Sales representatives can only apply for their own leave.");
    }
    if (!leaveType || !leaveType.isActive) {
      throw new NotFoundError("Active leave type not found.");
    }
    if (employee.userId !== ctx.user.id && employee.warehouseId) {
      await assertWarehouseAccess(ctx.user, employee.warehouseId);
    }

    const startDate = parseDateOnly(parsedInput.startDate);
    const endDate = parseDateOnly(parsedInput.endDate);
    if (endDate < startDate) {
      throw new ValidationError("Leave end date cannot be before start date.");
    }
    assertEmploymentDate(startDate, employee.hireDate, employee.terminationDate);
    assertEmploymentDate(endDate, employee.hireDate, employee.terminationDate);
    const requestedDays = countScheduledLeaveDays({
      startDate,
      endDate,
      startHalfDay: parsedInput.startHalfDay,
      endHalfDay: parsedInput.endHalfDay,
      weeklyOffDays: weeklyOffDays?.weeklyOffDays ?? ["SUNDAY"],
    });
    if (requestedDays <= 0) {
      throw new ValidationError("Leave must include at least one scheduled workday.");
    }

    const status = leaveType.requiresApproval
      ? LeaveStatus.PENDING
      : LeaveStatus.APPROVED;
    await db.$transaction(
      async (tx) => {
        if (
          await findOverlappingApprovedLeave(tx, {
            employeeId: employee.id,
            startDate,
            endDate,
          })
        ) {
          throw new ConflictError("Approved leave already covers part of this period.");
        }
        if (status === LeaveStatus.APPROVED) {
          const lockedSlip = await tx.salarySlip.findFirst({
            where: {
              employeeId: employee.id,
              status: { in: [SalarySlipStatus.SUBMITTED, SalarySlipStatus.PAID] },
              periodStart: { lte: endDate },
              periodEnd: { gte: startDate },
            },
            select: { id: true },
          });
          if (lockedSlip) {
            throw new ConflictError(
              "Leave cannot be approved within a submitted payroll period."
            );
          }
        }
        await tx.leaveApplication.create({
          data: {
            employeeId: employee.id,
            leaveTypeId: leaveType.id,
            startDate,
            endDate,
            startHalfDay: parsedInput.startHalfDay,
            endHalfDay: parsedInput.endHalfDay,
            requestedDays: new Prisma.Decimal(requestedDays),
            reason: parsedInput.reason || null,
            status,
            appliedById: ctx.user.id,
            ...(status === LeaveStatus.APPROVED
              ? { reviewedById: ctx.user.id, reviewedAt: new Date() }
              : {}),
          },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    );

    revalidatePath("/staff/leave");
    revalidatePath("/staff/attendance");
    revalidatePath("/profile");
    return { success: true, status };
  });

export const reviewLeaveAction = permissionAction("leave:approve")
  .schema(reviewLeaveSchema)
  .action(async ({ parsedInput, ctx }) => {
    const application = await db.leaveApplication.findUnique({
      where: { id: parsedInput.id },
      include: {
        employee: {
          select: {
            id: true,
            warehouseId: true,
            userId: true,
            user: { select: { role: true } },
          },
        },
      },
    });
    if (!application) throw new NotFoundError("Leave request not found.");
    if (!application.employee.userId || application.employee.user?.role === Role.SYSTEM_ADMIN) {
      throw new NotFoundError("Staff member not found.");
    }
    if (application.employee.warehouseId) {
      await assertWarehouseAccess(ctx.user, application.employee.warehouseId);
    }
    if (application.status !== LeaveStatus.PENDING) {
      throw new ConflictError("Only pending leave requests can be reviewed.");
    }

    await db.$transaction(
      async (tx) => {
        if (
          parsedInput.decision === LeaveStatus.APPROVED &&
          (await findOverlappingApprovedLeave(tx, {
            employeeId: application.employeeId,
            startDate: application.startDate,
            endDate: application.endDate,
            excludeId: application.id,
          }))
        ) {
          throw new ConflictError("Approved leave already covers part of this period.");
        }
        if (parsedInput.decision === LeaveStatus.APPROVED) {
          const lockedSlip = await tx.salarySlip.findFirst({
            where: {
              employeeId: application.employeeId,
              status: { in: [SalarySlipStatus.SUBMITTED, SalarySlipStatus.PAID] },
              periodStart: { lte: application.endDate },
              periodEnd: { gte: application.startDate },
            },
            select: { id: true },
          });
          if (lockedSlip) {
            throw new ConflictError(
              "Leave cannot be approved within a submitted payroll period."
            );
          }
        }
        await tx.leaveApplication.update({
          where: { id: application.id },
          data: {
            status: parsedInput.decision,
            reviewedById: ctx.user.id,
            reviewedAt: new Date(),
            reviewNote: parsedInput.reviewNote || null,
          },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    );

    revalidatePath("/staff/leave");
    revalidatePath("/staff/attendance");
    revalidatePath(`/staff/${application.employeeId}`);
    return { success: true };
  });

export const markAttendanceAction = permissionAction("attendance:mark")
  .schema(markAttendanceSchema)
  .action(async ({ parsedInput, ctx }) => {
    const today = getAddisAbabaToday();
    const dates = parsedInput.records.map((record) => parseDateOnly(record.date));
    const employees = await db.employee.findMany({
      where: {
        id: { in: parsedInput.records.map((record) => record.employeeId) },
        userId: { not: null },
        user: { is: { role: { not: Role.SYSTEM_ADMIN } } },
      },
      select: {
        id: true,
        warehouseId: true,
        userId: true,
        hireDate: true,
        terminationDate: true,
        isActive: true,
        user: { select: { role: true } },
      },
    });
    const employeeMap = new Map(employees.map((employee) => [employee.id, employee]));
    for (const [index, record] of parsedInput.records.entries()) {
      const employee = employeeMap.get(record.employeeId);
      if (!employee || !employee.userId || !employee.isActive) {
        throw new NotFoundError("Active employee not found.");
      }
      if (employee.warehouseId) await assertWarehouseAccess(ctx.user, employee.warehouseId);
      if (dates[index] > today) {
        throw new ValidationError("Attendance cannot be marked for a future date.");
      }
      assertEmploymentDate(dates[index], employee.hireDate, employee.terminationDate);
    }

    await db.$transaction(
      async (tx) => {
        for (const [index, record] of parsedInput.records.entries()) {
          const date = dates[index];
          const submittedPeriods = await tx.salarySlip.findMany({
              where: {
                employeeId: record.employeeId,
                status: { in: [SalarySlipStatus.SUBMITTED, SalarySlipStatus.PAID] },
                periodStart: { lte: date },
                periodEnd: { gte: date },
              },
              select: { periodStart: true, periodEnd: true },
            });
          if (isAttendanceDateLocked(date, submittedPeriods)) {
            throw new ConflictError("Attendance is locked by a submitted salary slip.");
          }
          if (
            await tx.leaveApplication.findFirst({
              where: {
                employeeId: record.employeeId,
                status: LeaveStatus.APPROVED,
                startDate: { lte: date },
                endDate: { gte: date },
              },
              select: { id: true },
            })
          ) {
            throw new ConflictError("Attendance cannot be marked on approved leave.");
          }
          await tx.attendanceRecord.upsert({
            where: {
              employeeId_date: { employeeId: record.employeeId, date },
            },
            create: {
              employeeId: record.employeeId,
              date,
              status: record.status,
              note: record.note || null,
              markedById: ctx.user.id,
            },
            update: {
              status: record.status,
              note: record.note || null,
              markedById: ctx.user.id,
            },
          });
        }
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    );

    revalidatePath("/staff/attendance");
    revalidatePath("/staff");
    return { success: true, count: parsedInput.records.length };
  });

export const updatePayrollSettingsAction = permissionAction("settings:update")
  .schema(payrollSettingsSchema)
  .action(async ({ parsedInput, ctx }) => {
    assertAdmin(ctx.user.role);
    await db.setting.update({
      where: { id: "singleton" },
      data: {
        weeklyOffDays: [...new Set(parsedInput.weeklyOffDays)],
        absentDaysAffectPay: parsedInput.absentDaysAffectPay,
      },
    });
    revalidatePath("/settings");
    revalidatePath("/staff/attendance");
    revalidatePath("/staff/payroll");
    return { success: true };
  });

export const generatePayrollAction = permissionAction("payroll:manage")
  .schema(payrollPeriodSchema)
  .action(async ({ parsedInput, ctx }) => {
    assertPayrollManager(ctx.user.role);
    const periodStart = parseDateOnly(parsedInput.periodStart);
    const periodEnd = parseDateOnly(parsedInput.periodEnd);
    const setting = await db.setting.findUnique({
      where: { id: "singleton" },
      select: { weeklyOffDays: true, absentDaysAffectPay: true },
    });
    const weeklyOffDays = setting?.weeklyOffDays ?? ["SUNDAY"];
    const absentDaysAffectPay = setting?.absentDaysAffectPay ?? true;

    const created = await db.$transaction(
      async (tx) => {
        const allEmployees = await tx.employee.findMany({
          where: {
            isActive: true,
            userId: { not: null },
            user: { is: { role: { not: Role.SYSTEM_ADMIN } } },
            hireDate: { lte: periodEnd },
            OR: [
              { terminationDate: null },
              { terminationDate: { gte: periodStart } },
            ],
          },
          include: { user: { select: { role: true } } },
        });
        if (allEmployees.length === 0) {
          throw new ValidationError("No active staff are eligible for this period.");
        }

        const slips = [];
        for (const employee of allEmployees) {
          const overlappingSlip = await tx.salarySlip.findFirst({
            where: {
              employeeId: employee.id,
              periodStart: { lte: periodEnd },
              periodEnd: { gte: periodStart },
            },
            select: { id: true },
          });
          if (overlappingSlip) {
            throw new ConflictError(
              "A salary slip already exists for an overlapping period."
            );
          }

          const calculated = await calculateSlipForEmployee(tx, {
            employee,
            periodStart,
            periodEnd,
            weeklyOffDays,
            absentDaysAffectPay,
          });
          const salary = calculated.salary;
          slips.push(
            await tx.salarySlip.create({
              data: {
                employeeId: employee.id,
                periodStart,
                periodEnd,
                basicSalarySnapshot: calculated.basicSalary,
                allowancesSnapshot: calculated.allowances,
                grossPay: new Prisma.Decimal(salary.grossPay),
                payrollDaysBasis: new Prisma.Decimal(salary.payrollDaysBasis),
                unpaidLeaveDays: calculated.unpaidLeaveDays,
                absentDays: calculated.absentDays,
                absentDaysAffectPay,
                unpaidDayDeduction: new Prisma.Decimal(
                  salary.unpaidDayDeduction
                ),
                otherDeductions: new Prisma.Decimal(0),
                netPay: new Prisma.Decimal(salary.netPay),
              },
              select: { id: true, employeeId: true, status: true },
            })
          );
        }
        return slips;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    );

    revalidatePath("/staff/payroll");
    revalidatePath("/staff");
    return { success: true, count: created.length };
  });

export const submitSalarySlipAction = permissionAction("payroll:manage")
  .schema(salarySlipIdSchema)
  .action(async ({ parsedInput, ctx }) => {
    assertPayrollManager(ctx.user.role);
    const result = await db.$transaction(
      async (tx) => {
        const slip = await tx.salarySlip.findUnique({
          where: { id: parsedInput.id },
          include: {
            employee: {
              select: {
                id: true,
                basicSalary: true,
                allowances: true,
                hireDate: true,
                terminationDate: true,
                userId: true,
                user: { select: { role: true } },
              },
            },
          },
        });
        if (!slip) throw new NotFoundError("Salary slip not found.");
        if (slip.status !== SalarySlipStatus.DRAFT) {
          throw new ConflictError("Only draft salary slips can be submitted.");
        }
        if (!slip.employee.userId) {
          throw new NotFoundError("Staff member not found.");
        }
        if (slip.employee.user?.role === Role.SYSTEM_ADMIN) {
          throw new ForbiddenError("System Admin payroll is not permitted.");
        }

        const setting = await tx.setting.findUnique({
          where: { id: "singleton" },
          select: { weeklyOffDays: true, absentDaysAffectPay: true },
        });
        const absentDaysAffectPay = setting?.absentDaysAffectPay ?? true;
        const calculated = await calculateSlipForEmployee(tx, {
          employee: slip.employee,
          periodStart: slip.periodStart,
          periodEnd: slip.periodEnd,
          weeklyOffDays: setting?.weeklyOffDays ?? ["SUNDAY"],
          absentDaysAffectPay,
        });
        const current = {
          grossPay: new Prisma.Decimal(calculated.salary.grossPay),
          payrollDaysBasis: new Prisma.Decimal(calculated.salary.payrollDaysBasis),
          unpaidLeaveDays: calculated.unpaidLeaveDays,
          absentDays: calculated.absentDays,
          unpaidDayDeduction: new Prisma.Decimal(
            calculated.salary.unpaidDayDeduction
          ),
          netPay: new Prisma.Decimal(calculated.salary.netPay),
          basicSalarySnapshot: calculated.basicSalary,
          allowancesSnapshot: calculated.allowances,
          absentDaysAffectPay,
        };
        const changed =
          !slip.grossPay.equals(current.grossPay) ||
          !slip.payrollDaysBasis.equals(current.payrollDaysBasis) ||
          !slip.unpaidLeaveDays.equals(current.unpaidLeaveDays) ||
          !slip.absentDays.equals(current.absentDays) ||
          !slip.unpaidDayDeduction.equals(current.unpaidDayDeduction) ||
          !slip.netPay.equals(current.netPay) ||
          !slip.basicSalarySnapshot.equals(current.basicSalarySnapshot) ||
          !slip.allowancesSnapshot.equals(current.allowancesSnapshot) ||
          slip.absentDaysAffectPay !== current.absentDaysAffectPay;

        if (changed) {
          await tx.salarySlip.update({
            where: { id: slip.id },
            data: current,
          });
          return "refreshed" as const;
        }

        const conflicting = await tx.salarySlip.findFirst({
          where: {
            employeeId: slip.employeeId,
            id: { not: slip.id },
            status: { in: [SalarySlipStatus.SUBMITTED, SalarySlipStatus.PAID] },
            periodStart: { lte: slip.periodEnd },
            periodEnd: { gte: slip.periodStart },
          },
          select: { id: true },
        });
        if (conflicting) {
          throw new ConflictError(
            "Another submitted salary slip overlaps this period."
          );
        }
        await tx.salarySlip.update({
          where: { id: slip.id },
          data: { status: SalarySlipStatus.SUBMITTED, submittedAt: new Date() },
        });
        return "submitted" as const;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    );

    revalidatePath("/staff/payroll");
    if (result === "submitted") revalidatePath("/staff/attendance");
    return { success: true, refreshed: result === "refreshed" };
  });

export const markSalarySlipPaidAction = permissionAction("payroll:manage")
  .schema(salarySlipIdSchema)
  .action(async ({ parsedInput, ctx }) => {
    assertPayrollManager(ctx.user.role);
    const slip = await db.salarySlip.findUnique({
      where: { id: parsedInput.id },
      select: {
        employee: {
          select: {
            userId: true,
            user: { select: { role: true } },
          },
        },
      },
    });
    if (!slip || !slip.employee.userId) {
      throw new NotFoundError("Staff member not found.");
    }
    if (slip.employee.user?.role === Role.SYSTEM_ADMIN) {
      throw new ForbiddenError("System Admin payroll is not permitted.");
    }
    const result = await db.salarySlip.updateMany({
      where: { id: parsedInput.id, status: SalarySlipStatus.SUBMITTED },
      data: { status: SalarySlipStatus.PAID, paidAt: new Date() },
    });
    if (result.count !== 1) {
      throw new ConflictError("Only submitted salary slips can be marked paid.");
    }
    revalidatePath("/staff/payroll");
    return { success: true };
  });

export const createExpenseTypeAction = permissionAction("expenseType:manage")
  .schema(expenseTypeSchema)
  .action(async ({ parsedInput, ctx }) => {
    assertPayrollManager(ctx.user.role);
    const duplicate = await db.expenseType.findFirst({
      where: { name: { equals: parsedInput.name, mode: "insensitive" } },
      select: { id: true },
    });
    if (duplicate) {
      throw new ConflictError(`Expense type '${parsedInput.name}' already exists.`);
    }
    const created = await db.expenseType.create({
      data: { name: parsedInput.name },
    });
    revalidatePath("/expenses");
    return { success: true, expenseTypeId: created.id };
  });

export const updateExpenseTypeAction = permissionAction("expenseType:manage")
  .schema(expenseTypeSchema.extend({ id: zString }))
  .action(async ({ parsedInput, ctx }) => {
    assertPayrollManager(ctx.user.role);
    const existing = await db.expenseType.findUnique({
      where: { id: parsedInput.id },
      select: { id: true },
    });
    if (!existing) throw new NotFoundError("Expense type not found.");
    const duplicate = await db.expenseType.findFirst({
      where: {
        name: { equals: parsedInput.name, mode: "insensitive" },
        id: { not: existing.id },
      },
      select: { id: true },
    });
    if (duplicate) {
      throw new ConflictError(`Expense type '${parsedInput.name}' already exists.`);
    }
    await db.expenseType.update({
      where: { id: existing.id },
      data: { name: parsedInput.name },
    });
    revalidatePath("/expenses");
    return { success: true };
  });

export const deleteExpenseTypeAction = permissionAction("expenseType:manage")
  .schema(expenseTypeIdSchema)
  .action(async ({ parsedInput, ctx }) => {
    assertPayrollManager(ctx.user.role);
    await db.$transaction(async (tx) => {
      const type = await tx.expenseType.findUnique({
        where: { id: parsedInput.id },
        select: { id: true },
      });
      if (!type) throw new NotFoundError("Expense type not found.");

      const expenseCount = await tx.expense.count({
        where: { expenseTypeId: type.id },
      });
      if (!canDeleteExpenseType(expenseCount)) {
        throw new ConflictError("Expense types with recorded expenses cannot be deleted.");
      }

      await tx.expenseType.delete({ where: { id: type.id } });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    revalidatePath("/expenses");
    return { success: true };
  });
