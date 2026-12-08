import { NextRequest, NextResponse } from "next/server";
import { LeaveStatus, Prisma, SalarySlipStatus } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireMobileSalesUser } from "@/lib/auth/mobile";
import { countScheduledLeaveDays } from "@/lib/staff/payroll";
import { parseDateOnly } from "@/features/staff/date-utils";

export async function GET() {
  const authResult = await requireMobileSalesUser("leave:read");
  if (authResult.errorResponse) return authResult.errorResponse;
  const { user } = authResult;

  const employee = await db.employee.findUnique({
    where: { userId: user.id },
    select: { id: true },
  });

  if (!employee) {
    return NextResponse.json({
      employee: null,
      leaveTypes: [],
      applications: [],
    });
  }

  const [leaveTypes, applications] = await Promise.all([
    db.leaveType.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true, isPaid: true },
    }),
    db.leaveApplication.findMany({
      where: { employeeId: employee.id },
      orderBy: { createdAt: "desc" },
      take: 25,
      include: {
        leaveType: { select: { name: true, isPaid: true } },
      },
    }),
  ]);

  return NextResponse.json({
    employee: { id: employee.id, fullName: user.name },
    leaveTypes,
    applications: applications.map((a) => ({
      id: a.id,
      leaveTypeName: a.leaveType.name,
      startDate: a.startDate.toISOString(),
      endDate: a.endDate.toISOString(),
      days: a.requestedDays.toString(),
      status: a.status,
      reason: a.reason,
      reviewNote: a.reviewNote,
      createdAt: a.createdAt.toISOString(),
    })),
  });
}

const applyLeaveSchema = z.object({
  leaveTypeId: z.string().min(1),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startHalfDay: z.boolean().default(false),
  endHalfDay: z.boolean().default(false),
  reason: z.string().trim().min(2),
});

export async function POST(request: NextRequest) {
  const authResult = await requireMobileSalesUser("leave:apply");
  if (authResult.errorResponse) return authResult.errorResponse;
  const { user } = authResult;

  const body = await request.json().catch(() => null);
  const parsed = applyLeaveSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid leave application" },
      { status: 400 }
    );
  }

  const [employee, leaveType, weeklyOffDays] = await Promise.all([
    db.employee.findUnique({
      where: { userId: user.id },
      select: { id: true, hireDate: true, terminationDate: true },
    }),
    db.leaveType.findUnique({ where: { id: parsed.data.leaveTypeId } }),
    db.setting.findUnique({
      where: { id: "singleton" },
      select: { weeklyOffDays: true },
    }),
  ]);

  if (!employee) {
    return NextResponse.json(
      { error: "Employee profile not linked to your account" },
      { status: 404 }
    );
  }
  if (!leaveType || !leaveType.isActive) {
    return NextResponse.json(
      { error: "Active leave type not found" },
      { status: 404 }
    );
  }

  const startDate = parseDateOnly(parsed.data.startDate);
  const endDate = parseDateOnly(parsed.data.endDate);
  if (endDate < startDate) {
    return NextResponse.json(
      { error: "End date cannot be before start date" },
      { status: 400 }
    );
  }

  const requestedDays = countScheduledLeaveDays({
    startDate,
    endDate,
    startHalfDay: parsed.data.startHalfDay,
    endHalfDay: parsed.data.endHalfDay,
    weeklyOffDays: weeklyOffDays?.weeklyOffDays ?? ["SUNDAY"],
  });
  if (requestedDays <= 0) {
    return NextResponse.json(
      { error: "Leave must include at least one scheduled workday" },
      { status: 400 }
    );
  }

  const status = leaveType.requiresApproval
    ? LeaveStatus.PENDING
    : LeaveStatus.APPROVED;

  try {
    const created = await db.$transaction(async (tx) => {
      const overlap = await tx.leaveApplication.findFirst({
        where: {
          employeeId: employee.id,
          status: LeaveStatus.APPROVED,
          startDate: { lte: endDate },
          endDate: { gte: startDate },
        },
        select: { id: true },
      });
      if (overlap) {
        throw new Error("Approved leave already covers part of this period.");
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
          throw new Error(
            "Leave cannot be approved within a submitted payroll period."
          );
        }
      }

      return tx.leaveApplication.create({
        data: {
          employeeId: employee.id,
          leaveTypeId: leaveType.id,
          startDate,
          endDate,
          startHalfDay: parsed.data.startHalfDay,
          endHalfDay: parsed.data.endHalfDay,
          requestedDays: new Prisma.Decimal(requestedDays),
          reason: parsed.data.reason,
          status,
          appliedById: user.id,
        },
        select: { id: true, status: true },
      });
    });

    return NextResponse.json({ success: true, ...created }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Leave request failed" },
      { status: 409 }
    );
  }
}
