"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { formatEnumValue } from "@/lib/format-enum";
import { toast } from "sonner";
import { AttendanceStatus } from "@prisma/client";
import { MessageSquare } from "lucide-react";
import { markAttendanceAction } from "@/features/staff/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { formatDateOnly, getAddisAbabaTodayDateOnly } from "@/lib/calendar/date-utils";
import { toEthiopian, formatEthiopian } from "@/lib/calendar/ethiopian";
import { DatePicker } from "@/components/shared/DatePicker";
import { useCalendarPreference } from "@/components/shared/useCalendarPreference";
import { getAttendanceDayStatus } from "@/lib/staff/attendance";
import { getAttendanceDaysNewestFirst } from "@/features/staff/date-utils";

function getInitials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] ?? "")
    .join("")
    .toUpperCase();
}

type AttendanceEmployee = {
  id: string;
  employeeNumber: string;
  firstName: string;
  lastName: string;
  jobTitle: string;
  hireDate: string;
  terminationDate: string | null;
  photoUrl?: string | null;
};
type AttendanceRecord = {
  employeeId: string;
  date: string;
  status: "PRESENT" | "ABSENT" | "DAY_OFF";
  note?: string | null;
};
type ApprovedLeave = {
  employeeId: string;
  startDate: string;
  endDate: string;
  leaveType: { id: string; name: string; shortCode: string; color: string };
};
type LockedPeriod = { employeeId: string; startDate: string; endDate: string };

function dayKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

export function AttendancePageClient({
  date,
  calendar: calendarPreference,
  employees,
  records,
  approvedLeaves,
  weeklyOffDays,
  lockedPeriods,
}: {
  date: string;
  calendar: "ETHIOPIAN" | "GREGORIAN";
  employees: AttendanceEmployee[];
  records: AttendanceRecord[];
  approvedLeaves: ApprovedLeave[];
  weeklyOffDays: string[];
  lockedPeriods: LockedPeriod[];
}) {
const tMessages: Record<string, string> = {"title":"Staff","subtitle":"Manage employee records, attendance, leave, and payroll.","areaNavigation":"Staff sections","staffTab":"Staff","newStaffTitle":"Create staff member","newStaffDescription":"Create the login account and staff profile together.","employmentDetails":"Employment details","staffBranch":"Primary staff warehouse","editStaff":"Edit staff member","editStaffDescription":"Update account access and warehouse assignments.","inviteStaff":"Create staff and send invitation","updateStaff":"Update staff","attendanceTab":"Attendance","leaveTab":"Leave","payrollTab":"Payroll","overviewTab":"Overview","salaryHistoryTab":"Payroll history","backToStaff":"Back to Staff list","previewProfilePhoto":"Profile Photo Preview","copiedEmail":"Email copied to clipboard","copiedPhone":"Phone number copied to clipboard","attendanceTitle":"Staff Attendance","attendanceDescription":"Mark daily attendance and review the monthly grid.","leaveTitle":"Staff Leave","leaveDescription":"Apply for leave, review requests, and manage leave types.","payrollTitle":"Payroll","payrollDescription":"Prepare salary drafts, review deductions, submit slips, and record payment.","warehouse":"Warehouse","selectBranch":"Select warehouse","name":"Name","employeeNumber":"Employee number","jobTitle":"Job title","status":"Status","notes":"Notes","active":"Active","inactive":"Inactive","salary":"Basic salary","noStaff":"No staff records found for this warehouse.","newStaff":"New staff member","phone":"Phone","email":"Email","licenseNo":"Business / Trade License No.","hireDate":"Hire date","terminationDate":"Termination date","basicSalary":"Basic salary (ETB)","allowances":"Allowances (ETB)","created":"Staff member created.","createdInviteFailed":"Staff member created, but the invitation email failed. Use Resend Invite from the staff list.","saving":"Saving...","profilePhoto":"Profile photo","previewPhoto":"Preview profile photo","changePhoto":"Change photo","uploadingPhoto":"Uploading photo...","photoUploaded":"Profile photo updated.","photoUploadFailed":"Could not update profile photo.","photoProcessingFailed":"Could not process this image.","photoInvalidType":"Choose a valid JPEG, PNG, or WebP image.","photoSourceTooLarge":"Choose an image smaller than 10 MB.","photoTooLarge":"The compressed photo must be under 1 MB.","attendanceDate":"Attendance date","markAllPresent":"Mark all present","attendanceLockedByLeave":"Locked: on approved leave","attendanceLockedByPayroll":"Locked by submitted payroll","attendanceSaveFailed":"Could not save attendance.","attendanceSaved":"Attendance saved.","monthGrid":"Monthly attendance grid","calendarPreference":"Calendar preference","onLeave":"On leave","attendanceStatus.PRESENT":"Present","attendanceStatus.ABSENT":"Absent","attendanceStatus.DAY_OFF":"Day off","attendanceStatus.NO_RECORD":"No record","weekdayShort.SUN":"Su","weekdayShort.MON":"Mo","weekdayShort.TUE":"Tu","weekdayShort.WED":"We","weekdayShort.THU":"Th","weekdayShort.FRI":"Fr","weekdayShort.SAT":"Sa","pendingRequests":"Pending requests","onLeaveToday":"On leave today","approvedThisMonth":"Approved this month","staffLeaveTab":"Staff Leave","leaveTypesTab":"Leave Types","applyForLeave":"Apply for leave","leaveType":"Leave type","startDate":"Start date","endDate":"End date","startHalfDay":"Start with a half day","endHalfDay":"End with a half day","reason":"Reason","applyLeave":"Apply","leaveSaveFailed":"Could not apply for leave.","leaveApplied":"Leave application submitted.","leaveReviewFailed":"Could not review the leave request.","leaveApproved":"Leave approved.","leaveRejected":"Leave rejected.","leaveBalances":"Leave balances","leaveBalancesSubtitle":"Current allowances and leave balances","leaveTrackSubtitle":"Track staff leave allowances and apply for time off","leaveTypesSubtitle":"Configure leave categories and entitlement rules","entitlement":"Annual entitlement","used":"Used","remaining":"Remaining","unlimited":"No limit","leaveHistory":"Leave history","leaveSearchPlaceholder":"Search by staff, leave type, or reason...","clearFilters":"Clear filters","allStaff":"All staff","allLeaveTypes":"All leave types","allStatuses":"All statuses","dateFrom":"Date from","dateTo":"Date to","leaveStatus.PENDING":"Pending","leaveStatus.APPROVED":"Approved","leaveStatus.REJECTED":"Rejected","leaveTypeNames.Annual":"Annual","leaveTypeNames.Sick":"Sick","leaveTypeNames.Unpaid":"Unpaid","leaveTypeNames.Maternity":"Maternity","leaveTypeNames.Paternity":"Paternity","leaveTypeNames.Compassionate":"Compassionate","leaveTypeNames.ANNUAL":"Annual","leaveTypeNames.SICK":"Sick","leaveTypeNames.UNPAID":"Unpaid","leaveTypeNames.MATERNITY":"Maternity","leaveTypeNames.PATERNITY":"Paternity","leaveTypeNames.COMPASSIONATE":"Compassionate","leaveTypeNames.A":"Annual","leaveTypeNames.S":"Sick","leaveTypeNames.U":"Unpaid","days":"days","balanceExceededWarning":"This request exceeds the remaining annual balance. Review before approval.","approve":"Approve","reject":"Reject","noLeaveRequests":"No leave requests match these filters.","paidLeave":"Paid","unpaidLeave":"Unpaid","editLeaveType":"Edit leave type","newLeaveType":"New leave type","typeName":"Name","shortCode":"Short code","typeColor":"Color","annualEntitlement":"Annual entitlement days","requiresApproval":"Requires approval","deactivateLeaveType":"Deactivate","deactivateLeaveTypeDescription":"Are you sure you want to deactivate \"{name}\"? Staff will not be able to select it for new leave applications.","activateLeaveType":"Activate","leaveTypeActivated":"Leave type activated.","leaveTypeDeactivated":"Leave type deactivated.","saveLeaveType":"Save leave type","leaveTypeSaveFailed":"Could not save leave type.","leaveTypeSaved":"Leave type saved.","cancel":"Cancel","calendarYear":"Calendar year","attendancePercent":"Attendance","monthCalendar":"Month calendar","changeSalary":"Record salary change","effectiveDate":"Effective date","salarySaveFailed":"Could not save salary change.","salarySaved":"Salary history updated.","saveSalary":"Save salary change","salarySlips":"Salary slips","salaryChangeHistory":"Salary change history","grossPay":"Gross pay","unpaidLeaveDays":"Unpaid leave days","absentDays":"Absent days","unpaidDeduction":"Unpaid-day deduction","otherDeductions":"Other deductions","netPay":"Net pay","periodStart":"Period start","periodEnd":"Period end","generatingPayroll":"Generating drafts...","generatePayroll":"Generate payroll drafts","payrollGenerateFailed":"Could not generate payroll drafts.","payrollGenerated":"Generated {count} salary slips.","payrollSubmitFailed":"Could not submit salary slip.","draftRefreshed":"Attendance or payroll inputs changed. Review the refreshed draft before submitting.","payrollSubmitted":"Salary slip submitted.","payrollPaymentFailed":"Could not mark salary slip paid.","payrollPaid":"Salary slip marked paid.","reviewAndSubmit":"Review and submit","markPaid":"Mark paid","payslipPdf":"Payslip PDF","noSalarySlips":"No salary slips found.","payrollPeriod":"Payroll period","payrollSearchPlaceholder":"Search by staff, employee #, or warehouse...","paid":"Paid","weeklyOffDays":"Weekly off days","absentDaysAffectPay":"Absent days reduce pay","enabled":"On","disabled":"Off","payrollPolicyWarning":"Confirm the absence deduction policy before using production payroll.","salarySlipStatus.DRAFT":"Draft","salarySlipStatus.SUBMITTED":"Submitted","salarySlipStatus.PAID":"Paid","pdf.title":"Salary slip","pdf.employee":"Employee","pdf.employeeNumber":"Employee number","pdf.warehouse":"Warehouse","pdf.period":"Pay period","pdf.basicSalary":"Basic salary","pdf.allowances":"Allowances","pdf.grossPay":"Gross pay","pdf.unpaidLeave":"Unpaid leave days","pdf.absentDays":"Absent days","pdf.unpaidDeduction":"Unpaid-day deduction","pdf.otherDeductions":"Other deductions","pdf.netPay":"Net pay","pdf.status":"Status","noneAssigned":"None assigned","periodCol":"Period","statusCol":"Status","payslipCol":"Payslip","effectiveDateCol":"Effective Date","recordedByCol":"Recorded By","manageCompSubtitle":"Manage compensation, salary slips, and rate adjustments","copyEmailTooltip":"Click to copy email","copyPhoneTooltip":"Click to copy phone","noPhotoAvailable":"No photo available","periodEndAfterStart":"Period end must be on or after Period start.","leaveBalancesDescription":"Track staff leave allowances and apply for time off","leaveTypesDescription":"Configure leave categories and entitlement rules","calendarColumnNoteEC":"Day columns match Ethiopian Calendar (EC)","calendarColumnNoteGC":"Day columns match Gregorian Calendar (GC)","noEmployeesAttendance":"No employees found for attendance tracking.","attendanceLegend":"Legend","calendarEthiopian":"Ethiopian Calendar","calendarGregorian":"Gregorian Calendar","presentDaysInYear":"{count} present days in {year}","unmarkedOnly":"Unmarked only","attendanceBeforeHireDate":"Before hire date","attendanceAfterTerminationDate":"After termination date","attendanceNote":"Attendance note","attendanceNotePlaceholder":"Add a note (e.g. half-day, late)...","saveNote":"Save note","selectEmployee":"Select staff member","noStaffFound":"No staff members found","noLeaveApplicationsRecorded":"No leave applications recorded.","leaveProfileUnavailable":"No staff profile is linked to your account.","copyEmailFailed":"Failed to copy email","copyPhoneFailed":"Failed to copy phone","allWarehouses":"All Warehouses"};
const t = (key: string) => tMessages[key] ?? key;
  const router = useRouter();
  const calendar = useCalendarPreference(calendarPreference);
  const [bulkPending, startBulkTransition] = useTransition();
  const [localRecords, setLocalRecords] = useState<AttendanceRecord[]>(records);
  const [unmarkedOnly, setUnmarkedOnly] = useState(false);

  useEffect(() => {
    setLocalRecords(records);
  }, [records]);

  const today = getAddisAbabaTodayDateOnly();
  const days = getAttendanceDaysNewestFirst(date, calendar);

  const recordsByEmployee = useMemo(() => {
    const result = new Map<string, Map<string, "PRESENT" | "ABSENT" | "DAY_OFF">>();
    for (const record of localRecords) {
      const byDate = result.get(record.employeeId) ?? new Map();
      byDate.set(record.date.slice(0, 10), record.status);
      result.set(record.employeeId, byDate);
    }
    return result;
  }, [localRecords]);

  const notesByEmployeeDate = useMemo(() => {
    const result = new Map<string, string>();
    for (const record of localRecords) {
      if (record.note) {
        result.set(`${record.employeeId}:${record.date.slice(0, 10)}`, record.note);
      }
    }
    return result;
  }, [localRecords]);

  const leavesByEmployee = useMemo(() => {
    const result = new Map<string, ApprovedLeave[]>();
    for (const leave of approvedLeaves) {
      const byDate = result.get(leave.employeeId) ?? [];
      byDate.push(leave);
      result.set(leave.employeeId, byDate);
    }
    return result;
  }, [approvedLeaves]);

  function getStatus(employeeId: string, dateKey: string) {
    const leaveList = leavesByEmployee.get(employeeId) ?? [];
    const status = getAttendanceDayStatus(
      dateKey,
      recordsByEmployee.get(employeeId) ?? new Map(),
      leaveList,
      weeklyOffDays
    );
    if (dateKey > today) return { status: "NO_RECORD" as const, leaveType: null };
    return status;
  }

  function isLocked(employeeId: string, dateKey: string) {
    return lockedPeriods.some(
      (period) =>
        period.employeeId === employeeId &&
        dateKey >= period.startDate &&
        dateKey <= period.endDate
    );
  }

  const dailySummary = useMemo(() => {
    let present = 0;
    let absent = 0;
    let onLeave = 0;
    let dayOff = 0;
    let unmarked = 0;
    for (const employee of employees) {
      const s = getStatus(employee.id, date).status;
      if (s === "PRESENT") present += 1;
      else if (s === "ABSENT") absent += 1;
      else if (s === "ON_LEAVE") onLeave += 1;
      else if (s === "DAY_OFF") dayOff += 1;
      else unmarked += 1;
    }
    return { present, absent, onLeave, dayOff, unmarked };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [employees, date, localRecords, approvedLeaves, weeklyOffDays, today]);

  const visibleEmployees = useMemo(() => {
    if (!unmarkedOnly) return employees;
    return employees.filter((employee) => getStatus(employee.id, date).status === "NO_RECORD");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [employees, date, unmarkedOnly, localRecords, approvedLeaves, weeklyOffDays, today]);

  async function mark(
    employeeId: string,
    dateKey: string,
    status: AttendanceStatus,
    note?: string
  ) {
    const previous = localRecords;
    const cleanNote = note?.trim() ? note.trim() : undefined;
    setLocalRecords((prev) => {
      const idx = prev.findIndex(
        (r) => r.employeeId === employeeId && r.date.slice(0, 10) === dateKey
      );
      const nextItem: AttendanceRecord = {
        employeeId,
        date: dateKey,
        status,
        note: cleanNote ?? (idx >= 0 ? prev[idx].note : null),
      };
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = nextItem;
        return copy;
      }
      return [...prev, nextItem];
    });

    const result = await markAttendanceAction({
      records: [
        {
          employeeId,
          date: dateKey,
          status,
          note: cleanNote ?? notesByEmployeeDate.get(`${employeeId}:${dateKey}`),
        },
      ],
    });
    if (!result?.data?.success) {
      setLocalRecords(previous);
      toast.error(result?.serverError || "Could not save attendance.");
      return;
    }
    toast.success("Attendance saved.");
    router.refresh();
  }

  function markAllPresent() {
    const eligible = employees.filter((employee) => {
      const state = getStatus(employee.id, date);
      return (
        state.status !== "ON_LEAVE" &&
        date <= today &&
        date >= employee.hireDate.slice(0, 10) &&
        (!employee.terminationDate || date <= employee.terminationDate.slice(0, 10)) &&
        !isLocked(employee.id, date)
      );
    });
    if (eligible.length === 0) return;

    const previous = localRecords;
    const eligibleIds = new Set(eligible.map((e) => e.id));
    setLocalRecords((prev) => {
      const filtered = prev.filter(
        (r) => !(r.date.slice(0, 10) === date && eligibleIds.has(r.employeeId))
      );
      const added: AttendanceRecord[] = eligible.map((e) => ({
        employeeId: e.id,
        date,
        status: "PRESENT",
        note: notesByEmployeeDate.get(`${e.id}:${date}`) ?? null,
      }));
      return [...filtered, ...added];
    });

    startBulkTransition(async () => {
      for (let offset = 0; offset < eligible.length; offset += 100) {
        const batch = eligible.slice(offset, offset + 100);
        const result = await markAttendanceAction({
          records: batch.map((employee) => ({
            employeeId: employee.id,
            date,
            status: "PRESENT" as const,
          })),
        });
        if (!result?.data?.success) {
          setLocalRecords(previous);
          toast.error(result?.serverError || "Could not save attendance.");
          return;
        }
      }
      toast.success("Attendance saved.");
      router.refresh();
    });
  }

  const statusLabel = (status: string, leaveType?: ApprovedLeave["leaveType"] | null) =>
    status === "ON_LEAVE"
      ? `${"On leave"}: ${leaveType?.name ?? ""}`
      : t(`attendanceStatus.${status}`);

  function markSymbol(status: string, leaveType?: ApprovedLeave["leaveType"] | null) {
    switch (status) {
      case "PRESENT":
        return <span aria-hidden="true" className="flex size-6 items-center justify-center rounded-full bg-green-600 text-xs font-bold text-white">✓</span>;
      case "ABSENT":
        return <span aria-hidden="true" className="flex size-6 items-center justify-center rounded-full bg-red-600 text-xs font-bold text-white">X</span>;
      case "ON_LEAVE":
        return <span aria-hidden="true" className="flex size-6 items-center justify-center rounded-full text-[9px] font-bold text-white" style={{ backgroundColor: leaveType?.color }}>{leaveType?.shortCode}</span>;
      case "DAY_OFF":
        return <span aria-hidden="true" className="text-muted-foreground text-lg leading-none">·</span>;
      default:
        return <span aria-hidden="true" className="border-muted-foreground/50 size-5 rounded-full border" />;
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <label htmlFor="attendance-date" className="text-sm font-medium">{"Attendance date"}</label>
          <DatePicker
            id="attendance-date"
            ariaLabel={"Attendance date"}
            value={date}
            maxDate={today}
            onChange={(value) => {
              if (value) {
                router.push(`/staff/attendance?date=${value}`);
              } else {
                router.push("/staff/attendance");
              }
            }}
            className="w-48"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <Button
            type="button"
            variant={unmarkedOnly ? "secondary" : "outline"}
            onClick={() => setUnmarkedOnly((v) => !v)}
            className="flex-1 sm:flex-none"
          >
            {"Unmarked only"} ({dailySummary.unmarked})
          </Button>
          <Button
            type="button"
            disabled={bulkPending || date > today}
            onClick={markAllPresent}
            className="flex-1 sm:flex-none"
          >
            {"Mark all present"}
          </Button>
        </div>
      </div>

      {/* Daily summary strip */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="rounded-md border bg-card px-2.5 py-1 font-medium">
          {"Present"}: <span className="text-green-600 dark:text-green-400 font-semibold">{dailySummary.present}</span>
        </span>
        <span className="rounded-md border bg-card px-2.5 py-1 font-medium">
          {"Absent"}: <span className="text-red-600 dark:text-red-400 font-semibold">{dailySummary.absent}</span>
        </span>
        <span className="rounded-md border bg-card px-2.5 py-1 font-medium">
          {"On leave"}: <span className="font-semibold">{dailySummary.onLeave}</span>
        </span>
        <span className="rounded-md border bg-card px-2.5 py-1 font-medium">
          {"Day off"}: <span className="font-semibold">{dailySummary.dayOff}</span>
        </span>
        <span className="rounded-md border bg-card px-2.5 py-1 font-medium">
          {"No record"}: <span className="font-semibold">{dailySummary.unmarked}</span>
        </span>
      </div>

      <div className="space-y-3">
        {visibleEmployees.map((employee) => {
          const current = getStatus(employee.id, date);
          const beforeHire = date < employee.hireDate.slice(0, 10);
          const afterTerm =
            employee.terminationDate !== null &&
            date > employee.terminationDate.slice(0, 10);
          const locked = isLocked(employee.id, date);
          const existingNote = notesByEmployeeDate.get(`${employee.id}:${date}`) ?? "";
          const disabled =
            bulkPending ||
            date > today ||
            current.status === "ON_LEAVE" ||
            locked ||
            beforeHire ||
            afterTerm;

          return (
            <section key={employee.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-4">
              <div className="flex min-w-0 items-center gap-3">
                {markSymbol(current.status, current.leaveType)}
                <Avatar className="size-9 shrink-0">
                  <AvatarImage
                    src={employee.photoUrl ?? undefined}
                    alt={`${employee.firstName} ${employee.lastName}`}
                  />
                  <AvatarFallback className="bg-stone-100 text-xs font-semibold text-stone-700 dark:bg-zinc-800 dark:text-zinc-200">
                    {getInitials(`${employee.firstName} ${employee.lastName}`)}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <p className="truncate font-medium">{employee.firstName} {employee.lastName}</p>
                  <p className="text-muted-foreground text-xs">
                    {formatEnumValue(employee.jobTitle)}
                  </p>
                  {existingNote && (
                    <p className="text-muted-foreground text-xs italic truncate max-w-xs">
                      {existingNote}
                    </p>
                  )}
                </div>
                <span className="text-muted-foreground text-xs">{statusLabel(current.status, current.leaveType)}</span>
              </div>
              {current.status === "ON_LEAVE" ? (
                <span className="text-muted-foreground text-sm">{"Locked: on approved leave"}</span>
              ) : locked ? (
                <span className="text-muted-foreground text-sm">{"Locked by submitted payroll"}</span>
              ) : beforeHire ? (
                <span className="text-muted-foreground text-sm">{"Before hire date"}</span>
              ) : afterTerm ? (
                <span className="text-muted-foreground text-sm">{"After termination date"}</span>
              ) : (
                <div className="flex flex-wrap items-center gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant={current.status === "PRESENT" ? "default" : "outline"}
                    disabled={disabled}
                    onClick={() => mark(employee.id, date, "PRESENT")}
                    aria-label={`${employee.firstName} ${employee.lastName}: ${"Present"}`}
                  >
                    ✓ {"Present"}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={current.status === "ABSENT" ? "destructive" : "outline"}
                    disabled={disabled}
                    onClick={() => mark(employee.id, date, "ABSENT")}
                    aria-label={`${employee.firstName} ${employee.lastName}: ${"Absent"}`}
                  >
                    X {"Absent"}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={current.status === "DAY_OFF" ? "secondary" : "outline"}
                    disabled={disabled}
                    onClick={() => mark(employee.id, date, "DAY_OFF")}
                    aria-label={`${employee.firstName} ${employee.lastName}: ${"Day off"}`}
                  >
                    · {"Day off"}
                  </Button>
                  <NotePopover
                    employeeName={`${employee.firstName} ${employee.lastName}`}
                    initialNote={existingNote}
                    disabled={disabled || current.status === "NO_RECORD"}
                    onSave={(note) => {
                      const statusToSave: AttendanceStatus =
                        current.status === "PRESENT" ||
                        current.status === "ABSENT" ||
                        current.status === "DAY_OFF"
                          ? current.status
                          : "PRESENT";
                      return mark(employee.id, date, statusToSave, note);
                    }}
                    label={"Attendance note"}
                    placeholder={"Add a note (e.g. half-day, late)..."}
                    saveLabel={"Save note"}
                  />
                </div>
              )}
            </section>
          );
        })}
      </div>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">{"Monthly attendance grid"}</h2>
          <span className="text-xs text-muted-foreground font-medium">
            {calendar === "ETHIOPIAN"
              ? "Day columns match Ethiopian Calendar (EC)"
              : "Day columns match Gregorian Calendar (GC)"}
          </span>
        </div>
        {employees.length === 0 ? (
          <p className="rounded-xl border bg-card p-6 text-center text-sm text-muted-foreground">
            {"No employees found for attendance tracking."}
          </p>
        ) : (
        <div className="overflow-auto rounded-xl border bg-card">
          <table className="w-full min-w-max border-collapse text-center text-xs">
            <thead>
              <tr className="border-b">
                <th className="sticky left-0 z-10 min-w-40 bg-card p-2 text-left">{"Name"}</th>
                {days.map((day) => {
                  const eth = toEthiopian(day);
                  const displayDay = calendar === "ETHIOPIAN" ? eth.day : day.getUTCDate();
                  const fullEth = formatEthiopian(day);
                  const fullGreg = formatDateOnly(day, { calendar: "GREGORIAN" });
                  return (
                    <th
                      key={day.toISOString()}
                      className="min-w-8 p-1 font-medium"
                      title={`${calendar === "ETHIOPIAN" ? fullEth : fullGreg} (${calendar === "ETHIOPIAN" ? `GC: ${day.getUTCDate()}` : `EC: ${eth.day}`})`}
                    >
                      <span>{displayDay}</span>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {employees.map((employee) => (
                <tr key={employee.id} className="border-b last:border-0">
                  <th className="sticky left-0 z-10 bg-card p-2 text-left font-medium">
                    <div className="flex items-center gap-2">
                      <Avatar className="size-6 shrink-0">
                        <AvatarImage
                          src={employee.photoUrl ?? undefined}
                          alt={`${employee.firstName} ${employee.lastName}`}
                        />
                        <AvatarFallback className="bg-stone-100 text-[10px] font-semibold text-stone-700 dark:bg-zinc-800 dark:text-zinc-200">
                          {getInitials(`${employee.firstName} ${employee.lastName}`)}
                        </AvatarFallback>
                      </Avatar>
                      <span className="truncate">{employee.firstName} {employee.lastName}</span>
                    </div>
                  </th>
                  {days.map((day) => {
                    const key = dayKey(day);
                    const current = getStatus(employee.id, key);
                    const ariaDate = `${formatDateOnly(key, { calendar: "GREGORIAN" })} / ${formatDateOnly(key, { calendar: "ETHIOPIAN" })}`;
                    const displayDate = formatDateOnly(key, { calendar });
                    const existingNote = notesByEmployeeDate.get(`${employee.id}:${key}`) ?? "";
                    const disabled =
                      bulkPending ||
                      key > today ||
                      current.status === "ON_LEAVE" ||
                      isLocked(employee.id, key) ||
                      key < employee.hireDate.slice(0, 10) ||
                      (employee.terminationDate !== null &&
                        key > employee.terminationDate.slice(0, 10));

                    return (
                      <td key={key} className="p-1">
                        <GridCellPopover
                          employeeName={`${employee.firstName} ${employee.lastName}`}
                          displayDate={displayDate}
                          ariaLabel={`${employee.firstName} ${employee.lastName}, ${ariaDate}: ${statusLabel(current.status, current.leaveType)}`}
                          title={`${ariaDate} · ${statusLabel(current.status, current.leaveType)}${existingNote ? ` · ${existingNote}` : ""}`}
                          currentStatus={current.status}
                          initialNote={existingNote}
                          disabled={disabled}
                          leaveColor={current.leaveType?.color}
                          onSelect={(nextStatus, noteText) =>
                            mark(employee.id, key, nextStatus, noteText)
                          }
                          presentLabel={"Present"}
                          absentLabel={"Absent"}
                          dayOffLabel={"Day off"}
                          notePlaceholder={"Add a note (e.g. half-day, late)..."}
                        >
                          {markSymbol(current.status, current.leaveType)}
                        </GridCellPopover>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        )}
        {/* Legend */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground pt-1">
          <span className="font-medium text-foreground">{"Legend"}:</span>
          <span className="flex items-center gap-1.5">
            <span className="flex size-5 items-center justify-center rounded-full bg-green-600 text-[10px] font-bold text-white">✓</span>
            {"Present"}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="flex size-5 items-center justify-center rounded-full bg-red-600 text-[10px] font-bold text-white">X</span>
            {"Absent"}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="text-muted-foreground text-base leading-none">·</span>
            {"Day off"}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="border-muted-foreground/50 size-4 rounded-full border" />
            {"No record"}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="flex size-5 items-center justify-center rounded-full text-[9px] font-bold text-white bg-blue-400">AL</span>
            {"On leave"}
          </span>
        </div>
        <p className="text-muted-foreground text-xs">
          {"Calendar preference"}: {calendar === "ETHIOPIAN" ? "Ethiopian Calendar" : "Gregorian Calendar"}
        </p>
      </section>
    </div>
  );
}

function NotePopover({
  employeeName,
  initialNote,
  disabled,
  onSave,
  label,
  placeholder,
  saveLabel,
}: {
  employeeName: string;
  initialNote: string;
  disabled: boolean;
  onSave: (note: string) => Promise<void> | void;
  label: string;
  placeholder: string;
  saveLabel: string;
}) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState(initialNote);

  return (
    <Popover
      open={open}
      onOpenChange={(nextOpen) => {
        if (nextOpen) setNote(initialNote);
        setOpen(nextOpen);
      }}
    >
      <PopoverTrigger
        type="button"
        disabled={disabled}
        aria-label={`${employeeName}: ${label}`}
        title={initialNote || label}
        className={`inline-flex size-8 items-center justify-center rounded-md border text-xs transition-colors hover:bg-accent disabled:pointer-events-none disabled:opacity-50 ${
          initialNote ? "border-primary/50 text-primary" : "border-input text-muted-foreground"
        }`}
      >
        <MessageSquare className="size-3.5" />
      </PopoverTrigger>
      <PopoverContent align="end" className="w-64 space-y-2 p-3">
        <p className="text-xs font-medium truncate">{employeeName}</p>
        <Input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder={placeholder}
          maxLength={500}
          className="h-8 text-xs"
        />
        <div className="flex justify-end">
          <Button
            type="button"
            size="sm"
            onClick={() => {
              onSave(note);
              setOpen(false);
            }}
          >
            {saveLabel}
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

function GridCellPopover({
  employeeName,
  displayDate,
  ariaLabel,
  title,
  currentStatus,
  initialNote,
  disabled,
  leaveColor,
  onSelect,
  presentLabel,
  absentLabel,
  dayOffLabel,
  notePlaceholder,
  children,
}: {
  employeeName: string;
  displayDate: string;
  ariaLabel: string;
  title: string;
  currentStatus: string;
  initialNote: string;
  disabled: boolean;
  leaveColor?: string;
  onSelect: (status: AttendanceStatus, note: string) => Promise<void> | void;
  presentLabel: string;
  absentLabel: string;
  dayOffLabel: string;
  notePlaceholder: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState(initialNote);

  return (
    <Popover
      open={open}
      onOpenChange={(nextOpen) => {
        if (nextOpen) setNote(initialNote);
        setOpen(nextOpen);
      }}
    >
      <PopoverTrigger
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        title={title}
        style={leaveColor ? { color: leaveColor } : undefined}
        className="inline-flex size-8 items-center justify-center rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed"
      >
        {children}
      </PopoverTrigger>
      <PopoverContent align="center" className="w-60 space-y-2 p-3">
        <div className="text-xs">
          <p className="font-medium truncate">{employeeName}</p>
          <p className="text-muted-foreground">{displayDate}</p>
        </div>
        <Input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder={notePlaceholder}
          maxLength={500}
          className="h-8 text-xs"
        />
        <div className="grid grid-cols-3 gap-1">
          <Button
            type="button"
            size="sm"
            variant={currentStatus === "PRESENT" ? "default" : "outline"}
            className="h-7 px-1.5 text-[11px]"
            onClick={() => {
              onSelect("PRESENT", note);
              setOpen(false);
            }}
          >
            ✓ {presentLabel}
          </Button>
          <Button
            type="button"
            size="sm"
            variant={currentStatus === "ABSENT" ? "destructive" : "outline"}
            className="h-7 px-1.5 text-[11px]"
            onClick={() => {
              onSelect("ABSENT", note);
              setOpen(false);
            }}
          >
            X {absentLabel}
          </Button>
          <Button
            type="button"
            size="sm"
            variant={currentStatus === "DAY_OFF" ? "secondary" : "outline"}
            className="h-7 px-1.5 text-[11px]"
            onClick={() => {
              onSelect("DAY_OFF", note);
              setOpen(false);
            }}
          >
            · {dayOffLabel}
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
