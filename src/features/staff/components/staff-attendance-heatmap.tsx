"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatDateOnly } from "@/lib/calendar/date-utils";
import { getLocalizedLeaveTypeName } from "@/lib/staff/leave-utils";
import type { AttendanceHeatmap, HeatmapCell } from "@/lib/staff/attendance";

interface StaffAttendanceHeatmapProps {
  employeeId: string;
  year: number;
  calendar: "ETHIOPIAN" | "GREGORIAN";
  locale: "en" | "am";
  heatmap: AttendanceHeatmap;
  leaveTypes: Array<{
    id: string;
    name: string;
    shortCode: string;
    color: string;
  }>;
}

const DAYS_ORDER = [
  { key: "SUN", label: "Sun", visible: false },
  { key: "MON", label: "Mon", visible: true },
  { key: "TUE", label: "Tue", visible: false },
  { key: "WED", label: "Wed", visible: true },
  { key: "THU", label: "Thu", visible: false },
  { key: "FRI", label: "Fri", visible: true },
  { key: "SAT", label: "Sat", visible: false },
] as const;

export function StaffAttendanceHeatmap({
  employeeId,
  year,
  calendar,
  locale,
  heatmap,
  leaveTypes,
}: StaffAttendanceHeatmapProps) {
const tMessages: Record<string, string> = {"title":"Staff","subtitle":"Manage employee records, attendance, leave, and payroll.","areaNavigation":"Staff sections","staffTab":"Staff","newStaffTitle":"Create staff member","newStaffDescription":"Create the login account and staff profile together.","employmentDetails":"Employment details","staffBranch":"Primary staff warehouse","editStaff":"Edit staff member","editStaffDescription":"Update account access and warehouse assignments.","inviteStaff":"Create staff and send invitation","updateStaff":"Update staff","attendanceTab":"Attendance","leaveTab":"Leave","payrollTab":"Payroll","overviewTab":"Overview","salaryHistoryTab":"Payroll history","backToStaff":"Back to Staff list","previewProfilePhoto":"Profile Photo Preview","copiedEmail":"Email copied to clipboard","copiedPhone":"Phone number copied to clipboard","attendanceTitle":"Staff Attendance","attendanceDescription":"Mark daily attendance and review the monthly grid.","leaveTitle":"Staff Leave","leaveDescription":"Apply for leave, review requests, and manage leave types.","payrollTitle":"Payroll","payrollDescription":"Prepare salary drafts, review deductions, submit slips, and record payment.","warehouse":"Warehouse","selectBranch":"Select warehouse","name":"Name","employeeNumber":"Employee number","jobTitle":"Job title","status":"Status","notes":"Notes","active":"Active","inactive":"Inactive","salary":"Basic salary","noStaff":"No staff records found for this warehouse.","newStaff":"New staff member","phone":"Phone","email":"Email","licenseNo":"Business / Trade License No.","hireDate":"Hire date","terminationDate":"Termination date","basicSalary":"Basic salary (ETB)","allowances":"Allowances (ETB)","created":"Staff member created.","createdInviteFailed":"Staff member created, but the invitation email failed. Use Resend Invite from the staff list.","saving":"Saving...","profilePhoto":"Profile photo","previewPhoto":"Preview profile photo","changePhoto":"Change photo","uploadingPhoto":"Uploading photo...","photoUploaded":"Profile photo updated.","photoUploadFailed":"Could not update profile photo.","photoProcessingFailed":"Could not process this image.","photoInvalidType":"Choose a valid JPEG, PNG, or WebP image.","photoSourceTooLarge":"Choose an image smaller than 10 MB.","photoTooLarge":"The compressed photo must be under 1 MB.","attendanceDate":"Attendance date","markAllPresent":"Mark all present","attendanceLockedByLeave":"Locked: on approved leave","attendanceLockedByPayroll":"Locked by submitted payroll","attendanceSaveFailed":"Could not save attendance.","attendanceSaved":"Attendance saved.","monthGrid":"Monthly attendance grid","calendarPreference":"Calendar preference","onLeave":"On leave","attendanceStatus.PRESENT":"Present","attendanceStatus.ABSENT":"Absent","attendanceStatus.DAY_OFF":"Day off","attendanceStatus.NO_RECORD":"No record","weekdayShort.SUN":"Su","weekdayShort.MON":"Mo","weekdayShort.TUE":"Tu","weekdayShort.WED":"We","weekdayShort.THU":"Th","weekdayShort.FRI":"Fr","weekdayShort.SAT":"Sa","pendingRequests":"Pending requests","onLeaveToday":"On leave today","approvedThisMonth":"Approved this month","staffLeaveTab":"Staff Leave","leaveTypesTab":"Leave Types","applyForLeave":"Apply for leave","leaveType":"Leave type","startDate":"Start date","endDate":"End date","startHalfDay":"Start with a half day","endHalfDay":"End with a half day","reason":"Reason","applyLeave":"Apply","leaveSaveFailed":"Could not apply for leave.","leaveApplied":"Leave application submitted.","leaveReviewFailed":"Could not review the leave request.","leaveApproved":"Leave approved.","leaveRejected":"Leave rejected.","leaveBalances":"Leave balances","leaveBalancesSubtitle":"Current allowances and leave balances","leaveTrackSubtitle":"Track staff leave allowances and apply for time off","leaveTypesSubtitle":"Configure leave categories and entitlement rules","entitlement":"Annual entitlement","used":"Used","remaining":"Remaining","unlimited":"No limit","leaveHistory":"Leave history","leaveSearchPlaceholder":"Search by staff, leave type, or reason...","clearFilters":"Clear filters","allStaff":"All staff","allLeaveTypes":"All leave types","allStatuses":"All statuses","dateFrom":"Date from","dateTo":"Date to","leaveStatus.PENDING":"Pending","leaveStatus.APPROVED":"Approved","leaveStatus.REJECTED":"Rejected","leaveTypeNames.Annual":"Annual","leaveTypeNames.Sick":"Sick","leaveTypeNames.Unpaid":"Unpaid","leaveTypeNames.Maternity":"Maternity","leaveTypeNames.Paternity":"Paternity","leaveTypeNames.Compassionate":"Compassionate","leaveTypeNames.ANNUAL":"Annual","leaveTypeNames.SICK":"Sick","leaveTypeNames.UNPAID":"Unpaid","leaveTypeNames.MATERNITY":"Maternity","leaveTypeNames.PATERNITY":"Paternity","leaveTypeNames.COMPASSIONATE":"Compassionate","leaveTypeNames.A":"Annual","leaveTypeNames.S":"Sick","leaveTypeNames.U":"Unpaid","days":"days","balanceExceededWarning":"This request exceeds the remaining annual balance. Review before approval.","approve":"Approve","reject":"Reject","noLeaveRequests":"No leave requests match these filters.","paidLeave":"Paid","unpaidLeave":"Unpaid","editLeaveType":"Edit leave type","newLeaveType":"New leave type","typeName":"Name","shortCode":"Short code","typeColor":"Color","annualEntitlement":"Annual entitlement days","requiresApproval":"Requires approval","deactivateLeaveType":"Deactivate","deactivateLeaveTypeDescription":"Are you sure you want to deactivate \"{name}\"? Staff will not be able to select it for new leave applications.","activateLeaveType":"Activate","leaveTypeActivated":"Leave type activated.","leaveTypeDeactivated":"Leave type deactivated.","saveLeaveType":"Save leave type","leaveTypeSaveFailed":"Could not save leave type.","leaveTypeSaved":"Leave type saved.","cancel":"Cancel","calendarYear":"Calendar year","attendancePercent":"Attendance","monthCalendar":"Month calendar","changeSalary":"Record salary change","effectiveDate":"Effective date","salarySaveFailed":"Could not save salary change.","salarySaved":"Salary history updated.","saveSalary":"Save salary change","salarySlips":"Salary slips","salaryChangeHistory":"Salary change history","grossPay":"Gross pay","unpaidLeaveDays":"Unpaid leave days","absentDays":"Absent days","unpaidDeduction":"Unpaid-day deduction","otherDeductions":"Other deductions","netPay":"Net pay","periodStart":"Period start","periodEnd":"Period end","generatingPayroll":"Generating drafts...","generatePayroll":"Generate payroll drafts","payrollGenerateFailed":"Could not generate payroll drafts.","payrollGenerated":"Generated {count} salary slips.","payrollSubmitFailed":"Could not submit salary slip.","draftRefreshed":"Attendance or payroll inputs changed. Review the refreshed draft before submitting.","payrollSubmitted":"Salary slip submitted.","payrollPaymentFailed":"Could not mark salary slip paid.","payrollPaid":"Salary slip marked paid.","reviewAndSubmit":"Review and submit","markPaid":"Mark paid","payslipPdf":"Payslip PDF","noSalarySlips":"No salary slips found.","payrollPeriod":"Payroll period","payrollSearchPlaceholder":"Search by staff, employee #, or warehouse...","paid":"Paid","weeklyOffDays":"Weekly off days","absentDaysAffectPay":"Absent days reduce pay","enabled":"On","disabled":"Off","payrollPolicyWarning":"Confirm the absence deduction policy before using production payroll.","salarySlipStatus.DRAFT":"Draft","salarySlipStatus.SUBMITTED":"Submitted","salarySlipStatus.PAID":"Paid","pdf.title":"Salary slip","pdf.employee":"Employee","pdf.employeeNumber":"Employee number","pdf.warehouse":"Warehouse","pdf.period":"Pay period","pdf.basicSalary":"Basic salary","pdf.allowances":"Allowances","pdf.grossPay":"Gross pay","pdf.unpaidLeave":"Unpaid leave days","pdf.absentDays":"Absent days","pdf.unpaidDeduction":"Unpaid-day deduction","pdf.otherDeductions":"Other deductions","pdf.netPay":"Net pay","pdf.status":"Status","noneAssigned":"None assigned","periodCol":"Period","statusCol":"Status","payslipCol":"Payslip","effectiveDateCol":"Effective Date","recordedByCol":"Recorded By","manageCompSubtitle":"Manage compensation, salary slips, and rate adjustments","copyEmailTooltip":"Click to copy email","copyPhoneTooltip":"Click to copy phone","noPhotoAvailable":"No photo available","periodEndAfterStart":"Period end must be on or after Period start.","leaveBalancesDescription":"Track staff leave allowances and apply for time off","leaveTypesDescription":"Configure leave categories and entitlement rules","calendarColumnNoteEC":"Day columns match Ethiopian Calendar (EC)","calendarColumnNoteGC":"Day columns match Gregorian Calendar (GC)","noEmployeesAttendance":"No employees found for attendance tracking.","attendanceLegend":"Legend","calendarEthiopian":"Ethiopian Calendar","calendarGregorian":"Gregorian Calendar","presentDaysInYear":"{count} present days in {year}","unmarkedOnly":"Unmarked only","attendanceBeforeHireDate":"Before hire date","attendanceAfterTerminationDate":"After termination date","attendanceNote":"Attendance note","attendanceNotePlaceholder":"Add a note (e.g. half-day, late)...","saveNote":"Save note","selectEmployee":"Select staff member","noStaffFound":"No staff members found","noLeaveApplicationsRecorded":"No leave applications recorded.","leaveProfileUnavailable":"No staff profile is linked to your account.","copyEmailFailed":"Failed to copy email","copyPhoneFailed":"Failed to copy phone","allWarehouses":"All Warehouses"};
const t = (key: string) => tMessages[key] ?? key;
  const router = useRouter();
  const [tip, setTip] = useState<{ x: number; y: number; text: string } | null>(null);

  function chooseYear(value: string) {
    router.push(`/staff/${employeeId}?year=${value}&tab=attendance`);
  }

  const show = (el: HTMLElement, text: string) => {
    const r = el.getBoundingClientRect();
    setTip({ x: r.left + r.width / 2, y: r.top - 6, text });
  };

  const describeCell = (cell: HeatmapCell) => {
    const greg = formatDateOnly(cell.date, { calendar: "GREGORIAN" });
    const eth = formatDateOnly(cell.date, { calendar: "ETHIOPIAN" });

    if (cell.status === "ON_LEAVE") {
      const typeName = cell.leaveType
        ? getLocalizedLeaveTypeName(cell.leaveType, t)
        : "Leave";
      return `${greg} (${eth}) · ${"On leave"}: ${typeName}`;
    }

    return `${greg} (${eth}) · ${t(`attendanceStatus.${cell.status}`)}`;
  };

  // Total number of weeks in the heatmap grid
  const totalWeeks = Math.max(1, heatmap.weeks.length);

  // Month headers with horizontal percentage offset to scale with full card width
  const monthLabels = useMemo(() => {
    return heatmap.months.map((m) => {
      const raw = m.label;
      const short = raw.length > 4 ? raw.slice(0, 3) : raw;
      return {
        label: short,
        weekIndex: m.weekIndex,
        leftPct: (m.weekIndex / totalWeeks) * 100,
      };
    });
  }, [heatmap.months, totalWeeks]);

  return (
    <div className="space-y-5 font-sans">
      {/* Top Bar: Year selector and quick metric status dots */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <Label htmlFor="attendance-year" className="text-xs font-medium text-muted-foreground">
            {"Calendar year"}
          </Label>
          <Select
            value={String(year)}
            onValueChange={(val) => {
              if (val) chooseYear(val);
            }}
          >
            <SelectTrigger
              id="attendance-year"
              className="h-9 min-w-[120px] text-xs font-medium"
            >
              <SelectValue>{year}</SelectValue>
            </SelectTrigger>
            <SelectContent className="max-h-60">
              {Array.from({ length: 8 }, (_, index) => year - index).map(
                (value) => (
                  <SelectItem key={value} value={String(value)} className="text-xs">
                    {value}
                  </SelectItem>
                )
              )}
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
          <LegendDot color="#39d353" label={"Present"} />
          <LegendDot color="#f85149" label={"Absent"} />
          {leaveTypes.map((type) => (
            <LegendDot
              key={type.id}
              color={type.color || "#38bdf8"}
              label={getLocalizedLeaveTypeName(type, t)}
            />
          ))}
          <LegendDot color="#484f58" label={"Day off"} />
          <LegendDot color="#21262d" border label={"No record"} />
        </div>
      </div>

      {/* Summary Metrics */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <MetricCard
          label={"Present"}
          value={heatmap.summary.present}
        />
        <MetricCard
          label={"Absent"}
          value={heatmap.summary.absent}
        />
        <MetricCard
          label={"Leave"}
          value={heatmap.summary.leave}
        />
        <MetricCard
          label={"Day off"}
          value={heatmap.summary.dayOff}
        />
        <MetricCard
          label={"Attendance"}
          value={`${heatmap.summary.attendancePercent}%`}
        />
      </div>

      {/* GitHub-style Contribution Graph Card */}
      <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-[#30363d] dark:bg-[#0d1117]">
        {/* Graph Heading */}
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-base font-normal tracking-tight text-zinc-900 dark:text-[#e6edf3]">
            {`${heatmap.summary.present} present days in ${year}`}
          </h2>
          <span className="text-xs text-zinc-500 dark:text-[#7d8590]">
            {heatmap.startDate} – {heatmap.endDate}
          </span>
        </div>

        {/* Responsive Full-Width Graph Area */}
        <div className="w-full overflow-x-auto pb-3 pt-1">
          <div className="w-full min-w-[700px] flex flex-col select-none">
            {/* Month Headers Row (aligned with weeks grid) */}
            <div
              className="grid gap-[2px] sm:gap-[3px] mb-1.5 items-end"
              style={{
                gridTemplateColumns: `28px repeat(${totalWeeks}, minmax(0, 1fr))`,
              }}
            >
              <div />
              <div
                className="relative h-4 text-[10px] font-normal text-zinc-500 dark:text-[#7d8590]"
                style={{ gridColumn: `2 / span ${totalWeeks}` }}
              >
                {monthLabels.map((m, idx) => (
                  <span
                    key={idx}
                    className="absolute top-0 whitespace-nowrap"
                    style={{ left: `${m.leftPct}%` }}
                  >
                    {m.label}
                  </span>
                ))}
              </div>
            </div>

            {/* Main Heatmap Grid: Day labels (col 1) + Week Columns (cols 2..totalWeeks+1) sharing the exact same 7 row tracks */}
            <div
              className="grid grid-flow-col grid-rows-7 gap-[2px] sm:gap-[3px] w-full items-center"
              style={{
                gridTemplateColumns: `28px repeat(${totalWeeks}, minmax(0, 1fr))`,
              }}
              role="grid"
              aria-readonly="true"
            >
              {/* Column 1: Day of Week Labels */}
              {DAYS_ORDER.map((d) => (
                <div
                  key={d.key}
                  className="flex items-center justify-start pr-1 text-[10px] leading-none text-zinc-500 dark:text-[#7d8590]"
                  style={{ visibility: d.visible ? "visible" : "hidden" }}
                >
                  {t(`weekdayShort.${d.key}`)}
                </div>
              ))}

              {/* Columns 2..totalWeeks+1: Week Cells */}
              {heatmap.weeks.map((week, wIdx) =>
                week.map((cell, dIdx) => {
                  if (!cell) {
                    return (
                      <div
                        key={`empty-${wIdx}-${dIdx}`}
                        className="w-full aspect-square rounded-[2px] opacity-0 pointer-events-none"
                        aria-hidden="true"
                      />
                    );
                  }

                  const text = describeCell(cell);
                  const isLeave = cell.status === "ON_LEAVE";
                  const customBg = isLeave && cell.leaveType?.color ? cell.leaveType.color : undefined;

                  // Visual styling matching GitHub contribution graph
                  let cellBgClass =
                    "bg-[#ebedf0] border border-black/5 dark:bg-[#161b22] dark:border-[#30363d]/60";
                  if (cell.status === "PRESENT") {
                    cellBgClass =
                      "bg-[#2da44e] border border-[#2da44e] dark:bg-[#39d353] dark:border-[#39d353]";
                  } else if (cell.status === "ABSENT") {
                    cellBgClass =
                      "bg-[#cf222e] border border-[#cf222e] dark:bg-[#f85149] dark:border-[#f85149]";
                  } else if (cell.status === "DAY_OFF") {
                    cellBgClass =
                      "bg-[#d0d7de] border border-black/5 dark:bg-[#21262d] dark:border-[#30363d]/40";
                  } else if (cell.status === "ON_LEAVE") {
                    cellBgClass =
                      "bg-[#0969da] border border-[#0969da] dark:bg-[#38bdf8] dark:border-[#38bdf8]";
                  }

                  return (
                    <div
                      key={cell.date}
                      role="gridcell"
                      tabIndex={0}
                      aria-label={text}
                      style={customBg ? { backgroundColor: customBg, borderColor: customBg } : undefined}
                      className={`w-full aspect-square rounded-[2px] cursor-pointer transition-transform duration-75 hover:scale-125 hover:z-20 ${cellBgClass}`}
                      onMouseEnter={(e) => show(e.currentTarget, text)}
                      onMouseLeave={() => setTip(null)}
                      onFocus={(e) => show(e.currentTarget, text)}
                      onBlur={() => setTip(null)}
                    />
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Footer: Learn more / details & status legend */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-3 text-xs text-zinc-500 dark:border-[#21262d] dark:text-[#7d8590]">
          <div className="flex items-center gap-2">
            <span>{"Attendance"}:</span>
            <span className="font-medium text-zinc-900 dark:text-[#e6edf3]">
              {heatmap.summary.attendancePercent}%
            </span>
            <span className="text-zinc-300 dark:text-[#30363d]">·</span>
            <span>
              {heatmap.summary.present + heatmap.summary.absent} {"days"}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-[11px]">Less</span>
            <div className="flex items-center gap-1">
              <span
                className="size-[10px] rounded-[2px] bg-[#ebedf0] border border-black/5 dark:bg-[#161b22] dark:border-[#30363d]/60"
                title={"No record"}
              />
              <span
                className="size-[10px] rounded-[2px] bg-[#d0d7de] border border-black/5 dark:bg-[#21262d] dark:border-[#30363d]/40"
                title={"Day off"}
              />
              <span
                className="size-[10px] rounded-[2px] bg-[#0969da] border border-[#0969da] dark:bg-[#38bdf8] dark:border-[#38bdf8]"
                title={"Leave"}
              />
              <span
                className="size-[10px] rounded-[2px] bg-[#cf222e] border border-[#cf222e] dark:bg-[#f85149] dark:border-[#f85149]"
                title={"Absent"}
              />
              <span
                className="size-[10px] rounded-[2px] bg-[#2da44e] border border-[#2da44e] dark:bg-[#39d353] dark:border-[#39d353]"
                title={"Present"}
              />
            </div>
            <span className="text-[11px]">More</span>
          </div>
        </div>
      </div>

      {/* Floating Tooltip */}
      {tip && (
        <div
          className="fixed z-50 pointer-events-none -translate-x-1/2 -translate-y-full rounded-md bg-[#1f2328] px-2.5 py-1.5 text-[11px] font-medium text-white shadow-xl whitespace-nowrap dark:bg-[#6e7681]"
          style={{ left: tip.x, top: tip.y }}
          role="tooltip"
        >
          {tip.text}
          <div className="absolute left-1/2 top-full -ml-1 border-4 border-transparent border-t-[#1f2328] dark:border-t-[#6e7681]" />
        </div>
      )}
    </div>
  );
}

function MetricCard({
  label,
  value,
}: {
  label: string;
  value: number | string;
}) {
  return (
    <div className="rounded-xl border border-zinc-200 bg-card p-4 shadow-2xs dark:border-[#30363d]">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="mt-1 text-xl font-bold tracking-tight text-foreground">{value}</p>
    </div>
  );
}

function LegendDot({
  color,
  label,
  border = false,
}: {
  color: string;
  label: string;
  border?: boolean;
}) {
  return (
    <span className="inline-flex items-center gap-1.5 font-medium">
      <span
        className={`size-2.5 rounded-[2px] shrink-0 ${
          border ? "border border-zinc-300 dark:border-zinc-600" : ""
        }`}
        style={{ backgroundColor: color }}
        aria-hidden="true"
      />
      <span>{label}</span>
    </span>
  );
}
