"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { SalarySlipStatus } from "@prisma/client";
import { formatEnumValue } from "@/lib/format-enum";
import { toast } from "sonner";
import {
  Banknote,
  Building2,
  Calendar,
  CheckCircle2,
  FileText,
  Sparkles,
} from "lucide-react";
import {
  generatePayrollAction,
  markSalarySlipPaidAction,
  submitSalarySlipAction,
} from "@/features/staff/actions";
import { Button, buttonVariants } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { DateRangePicker } from "@/components/shared/DateRangePicker";
import { DateFilterDropdown } from "@/components/shared/DateFilterDropdown";
import { TableFilterToolbar } from "@/components/shared/TableFilterToolbar";
import { TableSelectFilter } from "@/components/shared/TableSelectFilter";
import { TablePagination } from "@/components/shared/TablePagination";
import { formatDateOnly } from "@/lib/calendar/date-utils";
import { useCalendarPreference } from "@/components/shared/useCalendarPreference";
import { formatETB } from "@/lib/money";
import { cn } from "@/lib/utils";

function getInitials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] ?? "")
    .join("")
    .toUpperCase();
}

type PayrollEmployee = {
  id: string;
  employeeNumber: string;
  firstName: string;
  lastName: string;
  basicSalary: string;
  allowances: string;
  warehouseId: string | null;
};
type SalarySlip = {
  id: string;
  employeeId: string;
  periodStart: Date | string;
  periodEnd: Date | string;
  basicSalarySnapshot: string;
  allowancesSnapshot: string;
  grossPay: string;
  payrollDaysBasis: string;
  unpaidLeaveDays: string;
  absentDays: string;
  absentDaysAffectPay: boolean;
  unpaidDayDeduction: string;
  otherDeductions: string;
  netPay: string;
  status: SalarySlipStatus;
  paidAt: Date | string | null;
  employee: {
    id: string;
    firstName: string;
    lastName: string;
    employeeNumber: string;
    jobTitle?: string;
    photoUrl?: string | null;
    warehouse: { id: string; name: string; code: string } | null;
  };
};

function toDateOnlyString(value: Date | string): string {
  if (typeof value === "string") return value.slice(0, 10);
  return value.toISOString().slice(0, 10);
}

export function PayrollPageClient({
  employees,
  slips,
  settings,
  locale,
  calendar: calendarPreference,
}: {
  employees: PayrollEmployee[];
  slips: SalarySlip[];
  settings: { weeklyOffDays: string[]; absentDaysAffectPay: boolean };
  locale: "en" | "am";
  calendar: "ETHIOPIAN" | "GREGORIAN";
}) {
const tMessages: Record<string, string> = {"title":"Staff","subtitle":"Manage employee records, attendance, leave, and payroll.","areaNavigation":"Staff sections","staffTab":"Staff","newStaffTitle":"Create staff member","newStaffDescription":"Create the login account and staff profile together.","employmentDetails":"Employment details","staffBranch":"Primary staff warehouse","editStaff":"Edit staff member","editStaffDescription":"Update account access and warehouse assignments.","inviteStaff":"Create staff and send invitation","updateStaff":"Update staff","attendanceTab":"Attendance","leaveTab":"Leave","payrollTab":"Payroll","overviewTab":"Overview","salaryHistoryTab":"Payroll history","backToStaff":"Back to Staff list","previewProfilePhoto":"Profile Photo Preview","copiedEmail":"Email copied to clipboard","copiedPhone":"Phone number copied to clipboard","attendanceTitle":"Staff Attendance","attendanceDescription":"Mark daily attendance and review the monthly grid.","leaveTitle":"Staff Leave","leaveDescription":"Apply for leave, review requests, and manage leave types.","payrollTitle":"Payroll","payrollDescription":"Prepare salary drafts, review deductions, submit slips, and record payment.","warehouse":"Warehouse","selectBranch":"Select warehouse","name":"Name","employeeNumber":"Employee number","jobTitle":"Job title","status":"Status","notes":"Notes","active":"Active","inactive":"Inactive","salary":"Basic salary","noStaff":"No staff records found for this warehouse.","newStaff":"New staff member","phone":"Phone","email":"Email","licenseNo":"Business / Trade License No.","hireDate":"Hire date","terminationDate":"Termination date","basicSalary":"Basic salary (ETB)","allowances":"Allowances (ETB)","created":"Staff member created.","createdInviteFailed":"Staff member created, but the invitation email failed. Use Resend Invite from the staff list.","saving":"Saving...","profilePhoto":"Profile photo","previewPhoto":"Preview profile photo","changePhoto":"Change photo","uploadingPhoto":"Uploading photo...","photoUploaded":"Profile photo updated.","photoUploadFailed":"Could not update profile photo.","photoProcessingFailed":"Could not process this image.","photoInvalidType":"Choose a valid JPEG, PNG, or WebP image.","photoSourceTooLarge":"Choose an image smaller than 10 MB.","photoTooLarge":"The compressed photo must be under 1 MB.","attendanceDate":"Attendance date","markAllPresent":"Mark all present","attendanceLockedByLeave":"Locked: on approved leave","attendanceLockedByPayroll":"Locked by submitted payroll","attendanceSaveFailed":"Could not save attendance.","attendanceSaved":"Attendance saved.","monthGrid":"Monthly attendance grid","calendarPreference":"Calendar preference","onLeave":"On leave","attendanceStatus.PRESENT":"Present","attendanceStatus.ABSENT":"Absent","attendanceStatus.DAY_OFF":"Day off","attendanceStatus.NO_RECORD":"No record","weekdayShort.SUN":"Su","weekdayShort.MON":"Mo","weekdayShort.TUE":"Tu","weekdayShort.WED":"We","weekdayShort.THU":"Th","weekdayShort.FRI":"Fr","weekdayShort.SAT":"Sa","pendingRequests":"Pending requests","onLeaveToday":"On leave today","approvedThisMonth":"Approved this month","staffLeaveTab":"Staff Leave","leaveTypesTab":"Leave Types","applyForLeave":"Apply for leave","leaveType":"Leave type","startDate":"Start date","endDate":"End date","startHalfDay":"Start with a half day","endHalfDay":"End with a half day","reason":"Reason","applyLeave":"Apply","leaveSaveFailed":"Could not apply for leave.","leaveApplied":"Leave application submitted.","leaveReviewFailed":"Could not review the leave request.","leaveApproved":"Leave approved.","leaveRejected":"Leave rejected.","leaveBalances":"Leave balances","leaveBalancesSubtitle":"Current allowances and leave balances","leaveTrackSubtitle":"Track staff leave allowances and apply for time off","leaveTypesSubtitle":"Configure leave categories and entitlement rules","entitlement":"Annual entitlement","used":"Used","remaining":"Remaining","unlimited":"No limit","leaveHistory":"Leave history","leaveSearchPlaceholder":"Search by staff, leave type, or reason...","clearFilters":"Clear filters","allStaff":"All staff","allLeaveTypes":"All leave types","allStatuses":"All statuses","dateFrom":"Date from","dateTo":"Date to","leaveStatus.PENDING":"Pending","leaveStatus.APPROVED":"Approved","leaveStatus.REJECTED":"Rejected","leaveTypeNames.Annual":"Annual","leaveTypeNames.Sick":"Sick","leaveTypeNames.Unpaid":"Unpaid","leaveTypeNames.Maternity":"Maternity","leaveTypeNames.Paternity":"Paternity","leaveTypeNames.Compassionate":"Compassionate","leaveTypeNames.ANNUAL":"Annual","leaveTypeNames.SICK":"Sick","leaveTypeNames.UNPAID":"Unpaid","leaveTypeNames.MATERNITY":"Maternity","leaveTypeNames.PATERNITY":"Paternity","leaveTypeNames.COMPASSIONATE":"Compassionate","leaveTypeNames.A":"Annual","leaveTypeNames.S":"Sick","leaveTypeNames.U":"Unpaid","days":"days","balanceExceededWarning":"This request exceeds the remaining annual balance. Review before approval.","approve":"Approve","reject":"Reject","noLeaveRequests":"No leave requests match these filters.","paidLeave":"Paid","unpaidLeave":"Unpaid","editLeaveType":"Edit leave type","newLeaveType":"New leave type","typeName":"Name","shortCode":"Short code","typeColor":"Color","annualEntitlement":"Annual entitlement days","requiresApproval":"Requires approval","deactivateLeaveType":"Deactivate","deactivateLeaveTypeDescription":"Are you sure you want to deactivate \"{name}\"? Staff will not be able to select it for new leave applications.","activateLeaveType":"Activate","leaveTypeActivated":"Leave type activated.","leaveTypeDeactivated":"Leave type deactivated.","saveLeaveType":"Save leave type","leaveTypeSaveFailed":"Could not save leave type.","leaveTypeSaved":"Leave type saved.","cancel":"Cancel","calendarYear":"Calendar year","attendancePercent":"Attendance","monthCalendar":"Month calendar","changeSalary":"Record salary change","effectiveDate":"Effective date","salarySaveFailed":"Could not save salary change.","salarySaved":"Salary history updated.","saveSalary":"Save salary change","salarySlips":"Salary slips","salaryChangeHistory":"Salary change history","grossPay":"Gross pay","unpaidLeaveDays":"Unpaid leave days","absentDays":"Absent days","unpaidDeduction":"Unpaid-day deduction","otherDeductions":"Other deductions","netPay":"Net pay","periodStart":"Period start","periodEnd":"Period end","generatingPayroll":"Generating drafts...","generatePayroll":"Generate payroll drafts","payrollGenerateFailed":"Could not generate payroll drafts.","payrollGenerated":"Generated {count} salary slips.","payrollSubmitFailed":"Could not submit salary slip.","draftRefreshed":"Attendance or payroll inputs changed. Review the refreshed draft before submitting.","payrollSubmitted":"Salary slip submitted.","payrollPaymentFailed":"Could not mark salary slip paid.","payrollPaid":"Salary slip marked paid.","reviewAndSubmit":"Review and submit","markPaid":"Mark paid","payslipPdf":"Payslip PDF","noSalarySlips":"No salary slips found.","payrollPeriod":"Payroll period","payrollSearchPlaceholder":"Search by staff, employee #, or warehouse...","paid":"Paid","weeklyOffDays":"Weekly off days","absentDaysAffectPay":"Absent days reduce pay","enabled":"On","disabled":"Off","payrollPolicyWarning":"Confirm the absence deduction policy before using production payroll.","salarySlipStatus.DRAFT":"Draft","salarySlipStatus.SUBMITTED":"Submitted","salarySlipStatus.PAID":"Paid","pdf.title":"Salary slip","pdf.employee":"Employee","pdf.employeeNumber":"Employee number","pdf.warehouse":"Warehouse","pdf.period":"Pay period","pdf.basicSalary":"Basic salary","pdf.allowances":"Allowances","pdf.grossPay":"Gross pay","pdf.unpaidLeave":"Unpaid leave days","pdf.absentDays":"Absent days","pdf.unpaidDeduction":"Unpaid-day deduction","pdf.otherDeductions":"Other deductions","pdf.netPay":"Net pay","pdf.status":"Status","noneAssigned":"None assigned","periodCol":"Period","statusCol":"Status","payslipCol":"Payslip","effectiveDateCol":"Effective Date","recordedByCol":"Recorded By","manageCompSubtitle":"Manage compensation, salary slips, and rate adjustments","copyEmailTooltip":"Click to copy email","copyPhoneTooltip":"Click to copy phone","noPhotoAvailable":"No photo available","periodEndAfterStart":"Period end must be on or after Period start.","leaveBalancesDescription":"Track staff leave allowances and apply for time off","leaveTypesDescription":"Configure leave categories and entitlement rules","calendarColumnNoteEC":"Day columns match Ethiopian Calendar (EC)","calendarColumnNoteGC":"Day columns match Gregorian Calendar (GC)","noEmployeesAttendance":"No employees found for attendance tracking.","attendanceLegend":"Legend","calendarEthiopian":"Ethiopian Calendar","calendarGregorian":"Gregorian Calendar","presentDaysInYear":"{count} present days in {year}","unmarkedOnly":"Unmarked only","attendanceBeforeHireDate":"Before hire date","attendanceAfterTerminationDate":"After termination date","attendanceNote":"Attendance note","attendanceNotePlaceholder":"Add a note (e.g. half-day, late)...","saveNote":"Save note","selectEmployee":"Select staff member","noStaffFound":"No staff members found","noLeaveApplicationsRecorded":"No leave applications recorded.","leaveProfileUnavailable":"No staff profile is linked to your account.","copyEmailFailed":"Failed to copy email","copyPhoneFailed":"Failed to copy phone","allWarehouses":"All Warehouses"};
const t = (key: string) => tMessages[key] ?? key;
  const router = useRouter();
  const calendar = useCalendarPreference(calendarPreference);
  const [pending, startTransition] = useTransition();
  const [periodStart, setPeriodStart] = useState("");
  const [periodEnd, setPeriodEnd] = useState("");
  const [dateError, setDateError] = useState<string | null>(null);

  // Card filters & pagination
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [warehouseFilter, setBranchFilter] = useState("ALL");
  const [dateFilter, setDateFilter] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const warehouses = useMemo(() => {
    const map = new Map<string, { id: string; name: string; code: string }>();
    for (const slip of slips) {
      if (slip.employee.warehouse) {
        map.set(slip.employee.warehouse.id, slip.employee.warehouse);
      }
    }
    return Array.from(map.values());
  }, [slips]);

  const filteredSlips = useMemo(() => {
    const query = search.trim().toLowerCase();
    return slips.filter((slip) => {
      const fullName = `${slip.employee.firstName} ${slip.employee.lastName}`.toLowerCase();
      const matchesSearch =
        !query ||
        fullName.includes(query) ||
        slip.employee.employeeNumber.toLowerCase().includes(query) ||
        (slip.employee.warehouse?.name.toLowerCase().includes(query) ?? false) ||
        (slip.employee.warehouse?.code.toLowerCase().includes(query) ?? false);

      const start = toDateOnlyString(slip.periodStart);
      const end = toDateOnlyString(slip.periodEnd);
      const matchesDate = dateFilter
        ? start <= dateFilter && end >= dateFilter
        : (!dateFrom || end >= dateFrom) && (!dateTo || start <= dateTo);

      return (
        matchesSearch &&
        (statusFilter === "ALL" || slip.status === statusFilter) &&
        (warehouseFilter === "ALL" || slip.employee.warehouse?.id === warehouseFilter) &&
        matchesDate
      );
    });
  }, [warehouseFilter, dateFilter, dateFrom, dateTo, search, slips, statusFilter]);

  const isFiltered = Boolean(
    search ||
      statusFilter !== "ALL" ||
      warehouseFilter !== "ALL" ||
      dateFilter ||
      dateFrom ||
      dateTo
  );

  const totalPages = Math.max(1, Math.ceil(filteredSlips.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const paginatedSlips = useMemo(
    () =>
      filteredSlips.slice(
        (currentPage - 1) * pageSize,
        currentPage * pageSize
      ),
    [currentPage, filteredSlips, pageSize]
  );

  function resetFilters() {
    setSearch("");
    setStatusFilter("ALL");
    setBranchFilter("ALL");
    setDateFilter("");
    setDateFrom("");
    setDateTo("");
    setPage(1);
  }

  function generate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!periodStart || !periodEnd) {
      setDateError("Period end must be on or after Period start.");
      toast.error("Period end must be on or after Period start.");
      return;
    }
    if (periodEnd < periodStart) {
      setDateError("Period end must be on or after Period start.");
      toast.error("Period end must be on or after Period start.");
      return;
    }
    setDateError(null);
    startTransition(async () => {
      const result = await generatePayrollAction({ periodStart, periodEnd });
      if (!result?.data?.success) {
        const validationErrors = result?.validationErrors as
          | { periodEnd?: { _errors?: string[] } }
          | undefined;
        const validationMsg = validationErrors?.periodEnd?._errors?.[0];
        const errorMsg =
          validationMsg || result?.serverError || "Could not generate payroll drafts.";
        if (validationMsg) {
          setDateError(validationMsg);
        }
        toast.error(errorMsg);
        return;
      }
      toast.success(`Generated ${result.data.count} salary slips.`);
      router.refresh();
    });
  }

  function submitSlip(id: string) {
    startTransition(async () => {
      const result = await submitSalarySlipAction({ id });
      if (!result?.data?.success) {
        toast.error(result?.serverError || "Could not submit salary slip.");
        return;
      }
      if (result.data.refreshed) {
        toast.info("Attendance or payroll inputs changed. Review the refreshed draft before submitting.");
      } else {
        toast.success("Salary slip submitted.");
      }
      router.refresh();
    });
  }

  function markPaid(id: string) {
    startTransition(async () => {
      const result = await markSalarySlipPaidAction({ id });
      if (!result?.data?.success) {
        toast.error(result?.serverError || "Could not mark salary slip paid.");
        return;
      }
      toast.success("Salary slip marked paid.");
      router.refresh();
    });
  }

  return (
    <div className="space-y-5">
      <section className="rounded-xl border bg-card p-4 shadow-2xs">
        <form
          onSubmit={generate}
          className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end"
        >
          <div className="space-y-1.5">
            <Label htmlFor="payroll-period" required>
              {"Payroll period"}
            </Label>
            <DateRangePicker
              id="payroll-period"
              ariaLabel={"Payroll period"}
              value={{ from: periodStart, to: periodEnd }}
              onChange={(range) => {
                setPeriodStart(range?.from ?? "");
                setPeriodEnd(range?.to ?? "");
                if (dateError) setDateError(null);
              }}
              required
              triggerClassName="h-10 w-full justify-between"
            />
            {dateError && (
              <p className="text-xs text-destructive font-medium mt-1">
                {dateError}
              </p>
            )}
          </div>
          <Button
            type="submit"
            disabled={pending || employees.length === 0 || !periodStart || !periodEnd}
            className="w-full sm:w-auto h-10 gap-1.5"
          >
            <Sparkles className="size-4" />
            {pending ? "Generating drafts..." : "Generate payroll drafts"}
          </Button>
        </form>
        <p className="text-muted-foreground mt-3 text-xs">
          {"Weekly off days"}: {settings.weeklyOffDays.join(", ")} ·{" "}
          {"Absent days reduce pay"}:{" "}
          {settings.absentDaysAffectPay ? "On" : "Off"}
        </p>
        <p className="mt-1 text-xs font-medium text-amber-700 dark:text-amber-400">
          {"Confirm the absence deduction policy before using production payroll."}
        </p>
      </section>

      <TableFilterToolbar
        search={search}
        onSearchChange={(value) => {
          setSearch(value);
          setPage(1);
        }}
        searchPlaceholder={"Search by staff, employee #, or warehouse..."}
        isFiltered={isFiltered}
        resetLabel={"Clear filters"}
        onReset={resetFilters}
        isLoading={pending}
      >
        {warehouses.length > 1 && (
          <TableSelectFilter
            label={"Warehouse"}
            value={warehouseFilter}
            options={[
              { value: "ALL", label: "Select warehouse" },
              ...warehouses.map((warehouse) => ({
                value: warehouse.id,
                label: `${warehouse.name} (${warehouse.code})`,
              })),
            ]}
            onValueChange={(value) => {
              setBranchFilter(value);
              setPage(1);
            }}
          />
        )}

        <TableSelectFilter
          label={"Status"}
          value={statusFilter}
          options={[
            { value: "ALL", label: "All statuses" },
            ...(["DRAFT", "SUBMITTED", "PAID"] as const).map((status) => ({
              value: status,
              label: t(`salarySlipStatus.${status}`),
            })),
          ]}
          onValueChange={(value) => {
            setStatusFilter(value);
            setPage(1);
          }}
        />

        <DateFilterDropdown
          date={dateFilter}
          dateFrom={dateFrom}
          dateTo={dateTo}
          onChange={({ date, dateFrom: nextFrom, dateTo: nextTo }) => {
            setDateFilter(date ?? "");
            setDateFrom(nextFrom ?? "");
            setDateTo(nextTo ?? "");
            setPage(1);
          }}
        />
      </TableFilterToolbar>

      <div className="space-y-3">
        {paginatedSlips.map((slip) => {
          const start = new Date(slip.periodStart);
          const end = new Date(slip.periodEnd);
          const fullName = `${slip.employee.firstName} ${slip.employee.lastName}`;
          const secondaryCalendar =
            calendar === "ETHIOPIAN" ? "GREGORIAN" : "ETHIOPIAN";
          const hasUnpaidDeduction = Number(slip.unpaidDayDeduction) > 0;
          const hasOtherDeductions = Number(slip.otherDeductions) > 0;

          return (
            <article
              key={slip.id}
              className="rounded-xl border bg-card p-4 shadow-2xs space-y-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <Avatar className="size-10 shrink-0">
                    <AvatarImage
                      src={slip.employee.photoUrl ?? undefined}
                      alt={fullName}
                    />
                    <AvatarFallback className="bg-stone-100 text-xs font-semibold text-stone-700 dark:bg-zinc-800 dark:text-zinc-200">
                      {getInitials(fullName)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-semibold text-sm truncate">
                        {fullName}
                      </h2>
                      <Badge variant="outline" className="text-[11px] font-normal gap-1">
                        <Building2 className="size-3 text-muted-foreground" />
                        {slip.employee.warehouse?.name ?? "HQ"}
                      </Badge>
                      <span
                        className={cn(
                          "rounded-full border px-2.5 py-0.5 text-[11px] font-semibold",
                          slip.status === "PAID" &&
                            "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800",
                          slip.status === "SUBMITTED" &&
                            "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/40 dark:text-sky-400 dark:border-sky-800",
                          slip.status === "DRAFT" &&
                            "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-800"
                        )}
                      >
                        {t(`salarySlipStatus.${slip.status}`)}
                      </span>
                    </div>
                    {slip.employee.jobTitle && (
                      <p className="text-xs text-muted-foreground truncate">
                        {formatEnumValue(slip.employee.jobTitle)}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1 font-medium text-foreground">
                        <Calendar className="size-3.5 text-muted-foreground shrink-0" />
                        {formatDateOnly(start, { calendar, locale })} –{" "}
                        {formatDateOnly(end, { calendar, locale })}
                      </span>
                      <span className="text-muted-foreground/80">
                        ({formatDateOnly(start, { calendar: secondaryCalendar, locale })} –{" "}
                        {formatDateOnly(end, { calendar: secondaryCalendar, locale })})
                      </span>
                    </div>
                  </div>
                </div>

                <div className="hidden sm:flex items-center gap-2 shrink-0">
                  {slip.status === "DRAFT" && (
                    <Button
                      type="button"
                      size="sm"
                      className="gap-1.5"
                      disabled={pending}
                      onClick={() => submitSlip(slip.id)}
                    >
                      <CheckCircle2 className="size-3.5" />
                      {"Review and submit"}
                    </Button>
                  )}
                  {slip.status === "SUBMITTED" && (
                    <Button
                      type="button"
                      size="sm"
                      className="gap-1.5"
                      disabled={pending}
                      onClick={() => markPaid(slip.id)}
                    >
                      <Banknote className="size-3.5" />
                      {"Mark paid"}
                    </Button>
                  )}
                  <a
                    href={`/api/staff/${slip.id}/payslip`}
                    target="_blank"
                    rel="noreferrer"
                    className={cn(
                      buttonVariants({ variant: "outline", size: "sm" }),
                      "gap-1.5"
                    )}
                  >
                    <FileText className="size-3.5 text-primary" />
                    {"Payslip PDF"}
                  </a>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 rounded-lg bg-muted/30 p-3 text-sm sm:grid-cols-3 lg:grid-cols-6">
                <Money label={"Gross pay"} value={formatETB(slip.grossPay, locale)} />
                <Money
                  label={"Unpaid leave days"}
                  value={slip.unpaidLeaveDays}
                  suffix={` ${"days"}`}
                />
                <Money
                  label={"Absent days"}
                  value={slip.absentDays}
                  suffix={` ${"days"}`}
                />
                <Money
                  label={"Unpaid-day deduction"}
                  value={formatETB(slip.unpaidDayDeduction, locale)}
                  valueClassName={hasUnpaidDeduction ? "text-rose-600 dark:text-rose-400" : undefined}
                />
                <Money
                  label={"Other deductions"}
                  value={formatETB(slip.otherDeductions, locale)}
                  valueClassName={hasOtherDeductions ? "text-rose-600 dark:text-rose-400" : undefined}
                />
                <Money
                  label={"Net pay"}
                  value={formatETB(slip.netPay, locale)}
                  valueClassName="text-emerald-700 dark:text-emerald-400 font-bold"
                />
              </div>

              <div className="flex sm:hidden items-center gap-2 pt-3 border-t border-border/50">
                <a
                  href={`/api/staff/${slip.id}/payslip`}
                  target="_blank"
                  rel="noreferrer"
                  className={cn(
                    buttonVariants({ variant: "outline", size: "sm" }),
                    "flex-1 gap-1.5"
                  )}
                >
                  <FileText className="size-3.5 text-primary" />
                  {"Payslip PDF"}
                </a>
                {slip.status === "DRAFT" && (
                  <Button
                    type="button"
                    size="sm"
                    className="flex-1 gap-1.5"
                    disabled={pending}
                    onClick={() => submitSlip(slip.id)}
                  >
                    <CheckCircle2 className="size-4" />
                    {"Review and submit"}
                  </Button>
                )}
                {slip.status === "SUBMITTED" && (
                  <Button
                    type="button"
                    size="sm"
                    className="flex-1 gap-1.5"
                    disabled={pending}
                    onClick={() => markPaid(slip.id)}
                  >
                    <Banknote className="size-4" />
                    {"Mark paid"}
                  </Button>
                )}
              </div>
            </article>
          );
        })}
        {filteredSlips.length === 0 && (
          <p className="rounded-xl border bg-card p-6 text-center text-muted-foreground">
            {"No salary slips found."}
          </p>
        )}
      </div>

      <TablePagination
        page={currentPage}
        pageSize={pageSize}
        totalCount={filteredSlips.length}
        isLoading={pending}
        onPageChange={setPage}
        onPageSizeChange={(nextSize) => {
          setPageSize(nextSize);
          setPage(1);
        }}
      />
    </div>
  );
}

function Money({
  label,
  value,
  suffix,
  valueClassName,
}: {
  label: string;
  value: string;
  suffix?: string;
  valueClassName?: string;
}) {
  return (
    <div>
      <p className="text-muted-foreground text-[11px]">{label}</p>
      <p className={cn("font-mono text-sm font-medium mt-0.5", valueClassName)}>
        {value}
        {suffix}
      </p>
    </div>
  );
}
