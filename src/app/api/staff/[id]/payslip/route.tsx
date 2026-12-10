import { NextRequest, NextResponse } from "next/server";
import { renderToBuffer } from "@react-pdf/renderer";
import { SalarySlipPdfDocument } from "@/components/staff/SalarySlipPdfDocument";
import { requireActiveUser } from "@/lib/auth/session";
import { ForbiddenError, NotFoundError, requirePermission } from "@/lib/rbac/guards";
import { db } from "@/lib/db";
import { Role } from "@prisma/client";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await requireActiveUser();
  try {
    requirePermission(user, "payroll:read");
    if (
      user.role !== Role.SYSTEM_ADMIN &&
      user.role !== Role.ADMIN &&
      user.role !== Role.ACCOUNTANT &&
      user.role !== Role.SALES
    ) {
      throw new ForbiddenError("Payslips are restricted to Admin, System Admin, Accountant, or own payslip.");
    }
    const { id } = await params;
    const slip = await db.salarySlip.findUnique({
      where: { id },
      include: {
        employee: {
          include: {
            warehouse: { select: { name: true } },
            user: { select: { id: true, role: true } },
          },
        },
      },
    });
    if (!slip) throw new NotFoundError("Salary slip not found.");
    if (user.role === Role.SALES && slip.employee.user?.id !== user.id) {
      throw new ForbiddenError("Sales reps can only download their own payslip.");
    }
    if (slip.employee.user?.role === Role.SYSTEM_ADMIN) {
      throw new ForbiddenError("System Admin payroll is not permitted.");
    }
    const data = {
        employeeName: `${slip.employee.firstName} ${slip.employee.lastName}`,
        employeeNumber: slip.employee.employeeNumber,
        branchName: slip.employee.warehouse?.name ?? "HQ",
        periodStart: slip.periodStart,
        periodEnd: slip.periodEnd,
        calendar: user.calendarPref,
        basicSalary: slip.basicSalarySnapshot.toFixed(2),
        allowances: slip.allowancesSnapshot.toFixed(2),
        grossPay: slip.grossPay.toFixed(2),
        unpaidLeaveDays: slip.unpaidLeaveDays.toString(),
        absentDays: slip.absentDays.toString(),
        unpaidDayDeduction: slip.unpaidDayDeduction.toFixed(2),
        otherDeductions: slip.otherDeductions.toFixed(2),
        netPay: slip.netPay.toFixed(2),
        status: slip.status,
      };
    const labels = {
        title: "Salary slip",
        employee: "Employee",
        employeeNumber: "Employee number",
        warehouse: "Warehouse",
        period: "Pay period",
        basicSalary: "Basic salary",
        allowances: "Allowances",
        grossPay: "Gross pay",
        unpaidLeave: "Unpaid leave days",
        absentDays: "Absent days",
        unpaidDeduction: "Unpaid-day deduction",
        otherDeductions: "Other deductions",
        netPay: "Net pay",
        status: "Status",
      };
    const setting = await db.setting.findUnique({
      where: { id: "singleton" },
      select: { companyName: true, logoDataUrl: true },
    });
    const document = SalarySlipPdfDocument({
      data,
      labels,
      companyName: setting?.companyName,
      logoUrl: setting?.logoDataUrl,
    });
    const buffer = await renderToBuffer(document);
    const isDownload = request.nextUrl.searchParams.get("download") === "1";
    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `${isDownload ? "attachment" : "inline"}; filename="payslip-${slip.id}.pdf"`,
      },
    });
  } catch (error) {
    if (error instanceof ForbiddenError) {
      return new NextResponse(error.message, { status: 403 });
    }
    if (error instanceof NotFoundError) {
      return new NextResponse(error.message, { status: 404 });
    }
    throw error;
  }
}
