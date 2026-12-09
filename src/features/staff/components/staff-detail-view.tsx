"use client";

import React, { useState, useTransition } from "react";
import { useSearchParams } from "next/navigation";
import { useRouter } from "next/navigation";
import { LeaveStatus, Role } from "@prisma/client";
import { formatEnumValue } from "@/lib/format-enum";
import { toast } from "sonner";
import {
  User,
  CalendarCheck,
  CalendarDays,
  CreditCard,
  Receipt,
  History,
  FileText,
  Plus,
} from "lucide-react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { TableEmptyState } from "@/components/shared/TableEmptyState";
import { cn } from "@/lib/utils";
import {
  updateEmployeeAction,
  applyLeaveAction,
  reviewLeaveAction,
} from "@/features/staff/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DatePicker } from "@/components/shared/DatePicker";
import { formatDateOnly, getAddisAbabaTodayDateOnly } from "@/lib/calendar/date-utils";
import { formatEthiopianPhone } from "@/lib/constants/ethiopia";
import { formatETB } from "@/lib/money";
import { useCalendarPreference } from "@/components/shared/useCalendarPreference";
import { getLocalizedLeaveTypeName } from "@/lib/staff/leave-utils";
import type { AttendanceHeatmap } from "@/lib/staff/attendance";
import { StaffHeaderCard } from "./staff-header-card";
import { StaffAttendanceHeatmap } from "./staff-attendance-heatmap";

type EmployeeOverview = {
  id: string;
  userId: string;
  photoUrl: string | null;
  warehouseId: string | null;
  employeeNumber: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  email: string | null;
  jobTitle: string;
  hireDate: string;
  terminationDate: string | null;
  isActive: boolean;
  basicSalary?: string;
  allowances?: string;
  warehouse: { id: string; name: string; code: string } | null;
};

type LeaveTypeOption = {
  id: string;
  name: string;
  shortCode: string;
  color: string;
  isPaid: boolean;
  annualEntitlementDays: string | null;
  requiresApproval: boolean;
  isActive: boolean;
};

type LeaveRow = {
  id: string;
  startDate: string;
  endDate: string;
  requestedDays: string;
  reason: string | null;
  status: LeaveStatus;
  leaveTypeId: string;
  leaveType: LeaveTypeOption;
};

type TabKey = "overview" | "attendance" | "leave" | "payroll";

export function StaffDetailView({
  employee,
  role,
  calendar,
  locale,
  year,
  canEditPhoto,
  heatmap,
  leaveTypes,
  leaveRows,
  balances,
  salaryHistory,
  salarySlips,
}: {
  employee: EmployeeOverview;
  role: Role;
  calendar: "ETHIOPIAN" | "GREGORIAN";
  locale: "en" | "am";
  year: number;
  canEditPhoto: boolean;
  heatmap: AttendanceHeatmap;
  leaveTypes: LeaveTypeOption[];
  leaveRows: LeaveRow[];
  balances: {
    leaveTypeId: string;
    entitlement: string | null;
    used: string;
    remaining: string | null;
  }[];
  salaryHistory: {
    id: string;
    effectiveDate: string;
    oldBasicSalary: string | null;
    newBasicSalary: string;
    oldAllowances: string | null;
    newAllowances: string;
    changedBy: { name: string };
  }[];
  salarySlips: {
    id: string;
    periodStart: string;
    periodEnd: string;
    grossPay: string;
    unpaidDayDeduction: string;
    netPay: string;
    status: string;
    paidAt: string | null;
  }[];
}) {
const tMessages: Record<string, string> = {"title":"Staff","subtitle":"Manage employee records, attendance, leave, and payroll.","areaNavigation":"Staff sections","staffTab":"Staff","newStaffTitle":"Create staff member","newStaffDescription":"Create the login account and staff profile together.","employmentDetails":"Employment details","staffBranch":"Primary staff warehouse","editStaff":"Edit staff member","editStaffDescription":"Update account access and warehouse assignments.","inviteStaff":"Create staff and send invitation","updateStaff":"Update staff","attendanceTab":"Attendance","leaveTab":"Leave","payrollTab":"Payroll","overviewTab":"Overview","salaryHistoryTab":"Payroll history","backToStaff":"Back to Staff list","previewProfilePhoto":"Profile Photo Preview","copiedEmail":"Email copied to clipboard","copiedPhone":"Phone number copied to clipboard","attendanceTitle":"Staff Attendance","attendanceDescription":"Mark daily attendance and review the monthly grid.","leaveTitle":"Staff Leave","leaveDescription":"Apply for leave, review requests, and manage leave types.","payrollTitle":"Payroll","payrollDescription":"Prepare salary drafts, review deductions, submit slips, and record payment.","warehouse":"Warehouse","selectBranch":"Select warehouse","name":"Name","employeeNumber":"Employee number","jobTitle":"Job title","status":"Status","notes":"Notes","active":"Active","inactive":"Inactive","salary":"Basic salary","noStaff":"No staff records found for this warehouse.","newStaff":"New staff member","phone":"Phone","email":"Email","licenseNo":"Business / Trade License No.","hireDate":"Hire date","terminationDate":"Termination date","basicSalary":"Basic salary (ETB)","allowances":"Allowances (ETB)","created":"Staff member created.","createdInviteFailed":"Staff member created, but the invitation email failed. Use Resend Invite from the staff list.","saving":"Saving...","profilePhoto":"Profile photo","previewPhoto":"Preview profile photo","changePhoto":"Change photo","uploadingPhoto":"Uploading photo...","photoUploaded":"Profile photo updated.","photoUploadFailed":"Could not update profile photo.","photoProcessingFailed":"Could not process this image.","photoInvalidType":"Choose a valid JPEG, PNG, or WebP image.","photoSourceTooLarge":"Choose an image smaller than 10 MB.","photoTooLarge":"The compressed photo must be under 1 MB.","attendanceDate":"Attendance date","markAllPresent":"Mark all present","attendanceLockedByLeave":"Locked: on approved leave","attendanceLockedByPayroll":"Locked by submitted payroll","attendanceSaveFailed":"Could not save attendance.","attendanceSaved":"Attendance saved.","monthGrid":"Monthly attendance grid","calendarPreference":"Calendar preference","onLeave":"On leave","attendanceStatus.PRESENT":"Present","attendanceStatus.ABSENT":"Absent","attendanceStatus.DAY_OFF":"Day off","attendanceStatus.NO_RECORD":"No record","weekdayShort.SUN":"Su","weekdayShort.MON":"Mo","weekdayShort.TUE":"Tu","weekdayShort.WED":"We","weekdayShort.THU":"Th","weekdayShort.FRI":"Fr","weekdayShort.SAT":"Sa","pendingRequests":"Pending requests","onLeaveToday":"On leave today","approvedThisMonth":"Approved this month","staffLeaveTab":"Staff Leave","leaveTypesTab":"Leave Types","applyForLeave":"Apply for leave","leaveType":"Leave type","startDate":"Start date","endDate":"End date","startHalfDay":"Start with a half day","endHalfDay":"End with a half day","reason":"Reason","applyLeave":"Apply","leaveSaveFailed":"Could not apply for leave.","leaveApplied":"Leave application submitted.","leaveReviewFailed":"Could not review the leave request.","leaveApproved":"Leave approved.","leaveRejected":"Leave rejected.","leaveBalances":"Leave balances","leaveBalancesSubtitle":"Current allowances and leave balances","leaveTrackSubtitle":"Track staff leave allowances and apply for time off","leaveTypesSubtitle":"Configure leave categories and entitlement rules","entitlement":"Annual entitlement","used":"Used","remaining":"Remaining","unlimited":"No limit","leaveHistory":"Leave history","leaveSearchPlaceholder":"Search by staff, leave type, or reason...","clearFilters":"Clear filters","allStaff":"All staff","allLeaveTypes":"All leave types","allStatuses":"All statuses","dateFrom":"Date from","dateTo":"Date to","leaveStatus.PENDING":"Pending","leaveStatus.APPROVED":"Approved","leaveStatus.REJECTED":"Rejected","leaveTypeNames.Annual":"Annual","leaveTypeNames.Sick":"Sick","leaveTypeNames.Unpaid":"Unpaid","leaveTypeNames.Maternity":"Maternity","leaveTypeNames.Paternity":"Paternity","leaveTypeNames.Compassionate":"Compassionate","leaveTypeNames.ANNUAL":"Annual","leaveTypeNames.SICK":"Sick","leaveTypeNames.UNPAID":"Unpaid","leaveTypeNames.MATERNITY":"Maternity","leaveTypeNames.PATERNITY":"Paternity","leaveTypeNames.COMPASSIONATE":"Compassionate","leaveTypeNames.A":"Annual","leaveTypeNames.S":"Sick","leaveTypeNames.U":"Unpaid","days":"days","balanceExceededWarning":"This request exceeds the remaining annual balance. Review before approval.","approve":"Approve","reject":"Reject","noLeaveRequests":"No leave requests match these filters.","paidLeave":"Paid","unpaidLeave":"Unpaid","editLeaveType":"Edit leave type","newLeaveType":"New leave type","typeName":"Name","shortCode":"Short code","typeColor":"Color","annualEntitlement":"Annual entitlement days","requiresApproval":"Requires approval","deactivateLeaveType":"Deactivate","deactivateLeaveTypeDescription":"Are you sure you want to deactivate \"{name}\"? Staff will not be able to select it for new leave applications.","activateLeaveType":"Activate","leaveTypeActivated":"Leave type activated.","leaveTypeDeactivated":"Leave type deactivated.","saveLeaveType":"Save leave type","leaveTypeSaveFailed":"Could not save leave type.","leaveTypeSaved":"Leave type saved.","cancel":"Cancel","calendarYear":"Calendar year","attendancePercent":"Attendance","monthCalendar":"Month calendar","changeSalary":"Record salary change","effectiveDate":"Effective date","salarySaveFailed":"Could not save salary change.","salarySaved":"Salary history updated.","saveSalary":"Save salary change","salarySlips":"Salary slips","salaryChangeHistory":"Salary change history","grossPay":"Gross pay","unpaidLeaveDays":"Unpaid leave days","absentDays":"Absent days","unpaidDeduction":"Unpaid-day deduction","otherDeductions":"Other deductions","netPay":"Net pay","periodStart":"Period start","periodEnd":"Period end","generatingPayroll":"Generating drafts...","generatePayroll":"Generate payroll drafts","payrollGenerateFailed":"Could not generate payroll drafts.","payrollGenerated":"Generated {count} salary slips.","payrollSubmitFailed":"Could not submit salary slip.","draftRefreshed":"Attendance or payroll inputs changed. Review the refreshed draft before submitting.","payrollSubmitted":"Salary slip submitted.","payrollPaymentFailed":"Could not mark salary slip paid.","payrollPaid":"Salary slip marked paid.","reviewAndSubmit":"Review and submit","markPaid":"Mark paid","payslipPdf":"Payslip PDF","noSalarySlips":"No salary slips found.","payrollPeriod":"Payroll period","payrollSearchPlaceholder":"Search by staff, employee #, or warehouse...","paid":"Paid","weeklyOffDays":"Weekly off days","absentDaysAffectPay":"Absent days reduce pay","enabled":"On","disabled":"Off","payrollPolicyWarning":"Confirm the absence deduction policy before using production payroll.","salarySlipStatus.DRAFT":"Draft","salarySlipStatus.SUBMITTED":"Submitted","salarySlipStatus.PAID":"Paid","pdf.title":"Salary slip","pdf.employee":"Employee","pdf.employeeNumber":"Employee number","pdf.warehouse":"Warehouse","pdf.period":"Pay period","pdf.basicSalary":"Basic salary","pdf.allowances":"Allowances","pdf.grossPay":"Gross pay","pdf.unpaidLeave":"Unpaid leave days","pdf.absentDays":"Absent days","pdf.unpaidDeduction":"Unpaid-day deduction","pdf.otherDeductions":"Other deductions","pdf.netPay":"Net pay","pdf.status":"Status","noneAssigned":"None assigned","periodCol":"Period","statusCol":"Status","payslipCol":"Payslip","effectiveDateCol":"Effective Date","recordedByCol":"Recorded By","manageCompSubtitle":"Manage compensation, salary slips, and rate adjustments","copyEmailTooltip":"Click to copy email","copyPhoneTooltip":"Click to copy phone","noPhotoAvailable":"No photo available","periodEndAfterStart":"Period end must be on or after Period start.","leaveBalancesDescription":"Track staff leave allowances and apply for time off","leaveTypesDescription":"Configure leave categories and entitlement rules","calendarColumnNoteEC":"Day columns match Ethiopian Calendar (EC)","calendarColumnNoteGC":"Day columns match Gregorian Calendar (GC)","noEmployeesAttendance":"No employees found for attendance tracking.","attendanceLegend":"Legend","calendarEthiopian":"Ethiopian Calendar","calendarGregorian":"Gregorian Calendar","presentDaysInYear":"{count} present days in {year}","unmarkedOnly":"Unmarked only","attendanceBeforeHireDate":"Before hire date","attendanceAfterTerminationDate":"After termination date","attendanceNote":"Attendance note","attendanceNotePlaceholder":"Add a note (e.g. half-day, late)...","saveNote":"Save note","selectEmployee":"Select staff member","noStaffFound":"No staff members found","noLeaveApplicationsRecorded":"No leave applications recorded.","leaveProfileUnavailable":"No staff profile is linked to your account.","copyEmailFailed":"Failed to copy email","copyPhoneFailed":"Failed to copy phone","allWarehouses":"All Warehouses"};
const t = (key: string) => tMessages[key] ?? key;
  const router = useRouter();
  const preference = useCalendarPreference(calendar);
  const canManagePayroll = role === Role.SYSTEM_ADMIN || role === Role.ADMIN;

  const searchParams = useSearchParams();
  const urlTab = searchParams.get("tab") as TabKey | null;
  const validTab =
    urlTab && (["overview", "attendance", "leave", "payroll"] as TabKey[]).includes(urlTab)
      ? urlTab
      : null;
  const [internalTab, setInternalTab] = useState<TabKey>("overview");
  const activeTab = validTab || internalTab;

  function handleTabChange(key: TabKey) {
    setInternalTab(key);
    const params = new URLSearchParams(searchParams.toString());
    params.set("tab", key);
    router.replace(`/staff/${employee.id}?${params.toString()}`);
  }
  const [isLeaveDialogOpen, setIsLeaveDialogOpen] = useState(false);
  const [isSalaryDialogOpen, setIsSalaryDialogOpen] = useState(false);

  const [leaveTypeId, setLeaveTypeId] = useState(
    leaveTypes.find((type) => type.isActive)?.id ?? ""
  );
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [reason, setReason] = useState("");
  const [startHalfDay, setStartHalfDay] = useState(false);
  const [endHalfDay, setEndHalfDay] = useState(false);
  const [basicSalary, setBasicSalary] = useState(
    employee.basicSalary && Number(employee.basicSalary) > 0 ? String(employee.basicSalary) : ""
  );
  const [allowances, setAllowances] = useState(
    employee.allowances && Number(employee.allowances) > 0 ? String(employee.allowances) : ""
  );
  const [effectiveDate, setEffectiveDate] = useState(
    getAddisAbabaTodayDateOnly()
  );
  const [pending, startTransition] = useTransition();

  const tabs: Array<{
    key: TabKey;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { key: "overview", label: "Overview", icon: User },
    { key: "attendance", label: "Attendance", icon: CalendarCheck },
    { key: "leave", label: "Leave", icon: CalendarDays },
    ...(canManagePayroll
      ? [
          {
            key: "payroll" as const,
            label: "Payroll history", // Payroll history
            icon: CreditCard,
          },
        ]
      : []),
  ];

  function submitLeave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    startTransition(async () => {
      const result = await applyLeaveAction({
        employeeId: employee.id,
        leaveTypeId,
        startDate,
        endDate,
        startHalfDay,
        endHalfDay,
        reason,
      });
      if (!result?.data?.success) {
        toast.error(result?.serverError || "Could not apply for leave.");
        return;
      }
      toast.success("Leave application submitted.");
      setIsLeaveDialogOpen(false);
      router.refresh();
    });
  }

  function review(id: string, decision: "APPROVED" | "REJECTED") {
    startTransition(async () => {
      const result = await reviewLeaveAction({ id, decision });
      if (!result?.data?.success) {
        toast.error(result?.serverError || "Could not review the leave request.");
        return;
      }
      toast.success(
        (decision === "APPROVED" ? "Leave approved." : "Leave rejected.")
      );
      router.refresh();
    });
  }

  function saveSalary(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    startTransition(async () => {
      const result = await updateEmployeeAction({
        id: employee.id,
        warehouseId: employee.warehouseId ?? "",
        employeeNumber: employee.employeeNumber,
        firstName: employee.firstName,
        lastName: employee.lastName,
        phone: employee.phone,
        email: employee.email,
        jobTitle: employee.jobTitle,
        hireDate: employee.hireDate.slice(0, 10),
        terminationDate: employee.terminationDate?.slice(0, 10) ?? null,
        isActive: employee.isActive,
        basicSalary,
        allowances,
        effectiveDate,
      });
      if (!result?.data?.success) {
        toast.error(result?.serverError || "Could not save salary change.");
        return;
      }
      toast.success("Salary history updated.");
      setIsSalaryDialogOpen(false);
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      {/* Back button card with divider and staff info below divider */}
      <StaffHeaderCard
        employee={employee}
        canEditPhoto={canEditPhoto}
        preference={preference}
      />

      {/* Purchasing-style Tab switcher (icons with labels, underline active indicator) */}
      <div className="overflow-x-auto overflow-y-hidden border-b border-stone-200 dark:border-zinc-800">
        <nav
          aria-label={"Staff"}
          className="flex min-w-max gap-3 px-1 sm:gap-8"
        >
          {tabs.map((tab) => {
            const isActive = activeTab === tab.key;
            const Icon = tab.icon;

            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => handleTabChange(tab.key)}
                className={cn(
                  "relative inline-flex shrink-0 items-center gap-2 whitespace-nowrap px-2 pb-3 text-xs font-medium transition-colors after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:bg-stone-900 after:opacity-0 after:transition-opacity hover:text-stone-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 dark:after:bg-stone-100 sm:text-sm",
                  isActive
                    ? "font-semibold text-stone-900 after:opacity-100 dark:text-zinc-100"
                    : "text-stone-500 dark:text-zinc-400 dark:hover:text-zinc-200"
                )}
              >
                <Icon className="h-4 w-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Overview Tab Content */}
      {activeTab === "overview" && (
        <div className="space-y-6">
          <section className="grid gap-4 rounded-2xl border border-stone-200/80 bg-white p-5 shadow-xs dark:border-zinc-800 dark:bg-zinc-900 sm:grid-cols-2 lg:grid-cols-3">
            <Detail label={"Employee number"} value={employee.employeeNumber || "—"} />
            <Detail
              label={"Job title"}
              value={formatEnumValue(employee.jobTitle)}
            />
            <Detail label={"Warehouse"} value={employee.warehouse?.name ?? "HQ"} />
            <Detail label={"Phone"} value={employee.phone ? formatEthiopianPhone(employee.phone) : "—"} />
            <Detail label={"Email"} value={employee.email || "—"} />
            <Detail
              label={"Hire date"}
              value={formatDateOnly(employee.hireDate, {
                calendar: preference,
                locale,
              })}
            />
            <Detail
              label={"Termination date"}
              value={
                employee.terminationDate
                  ? formatDateOnly(employee.terminationDate, {
                      calendar: preference,
                      locale,
                    })
                  : "—"
              }
            />
            <Detail
              label={"Status"}
              value={employee.isActive ? "Active" : "Inactive"}
            />
            {canManagePayroll && (
              <>
                <Detail
                  label={"Basic salary (ETB)"}
                  value={employee.basicSalary ? formatETB(employee.basicSalary, locale) : "—"}
                />
                <Detail
                  label={"Allowances (ETB)"}
                  value={employee.allowances ? formatETB(employee.allowances, locale) : "—"}
                />
              </>
            )}
          </section>
        </div>
      )}

      {/* Attendance Tab Content (CalHeatmap, no Month Calendar) */}
      {activeTab === "attendance" && (
        <StaffAttendanceHeatmap
          employeeId={employee.id}
          year={year}
          calendar={calendar}
          locale={locale}
          heatmap={heatmap}
          leaveTypes={leaveTypes}
        />
      )}

      {/* Leave Tab Content */}
      {activeTab === "leave" && (
        <div className="space-y-6">
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-stone-900 dark:text-zinc-100">
                  {"Leave balances"}
                </h2>
                <p className="text-xs text-muted-foreground">
                  {"Current allowances and leave balances"}
                </p>
              </div>
              {(role === Role.SYSTEM_ADMIN || role === Role.ADMIN) && (
                <Button
                  size="sm"
                  onClick={() => setIsLeaveDialogOpen(true)}
                  className="w-full sm:w-auto flex items-center justify-center gap-1.5"
                >
                  <Plus className="size-4" />
                  {"Apply for leave"}
                </Button>
              )}
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {balances.map((balance) => {
                const type = leaveTypes.find(
                  (item) => item.id === balance.leaveTypeId
                );
                if (!type) return null;
                return (
                  <div
                    key={type.id}
                    className="flex flex-col justify-between rounded-xl border border-stone-200/80 bg-white p-4 shadow-xs dark:border-zinc-800 dark:bg-zinc-900"
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="size-2.5 rounded-full"
                        style={{ backgroundColor: type.color }}
                      />
                      <span className="font-semibold text-sm">
                        {getLocalizedLeaveTypeName(type, t)}
                      </span>
                    </div>
                    <div className="mt-3 text-xs text-muted-foreground flex items-center justify-between gap-1 flex-wrap">
                      <span>
                        {"Annual entitlement"}: <strong className="text-foreground">{balance.entitlement ?? "No limit"}</strong>
                      </span>
                      <span>
                        {"Used"}: <strong className="text-foreground">{balance.used}</strong>
                      </span>
                      <span>
                        {"Remaining"}:{" "}
                        <strong className="text-foreground">
                          {balance.remaining ?? "No limit"}
                        </strong>
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {(role === Role.SYSTEM_ADMIN || role === Role.ADMIN) && (
            <Dialog open={isLeaveDialogOpen} onOpenChange={setIsLeaveDialogOpen}>
              <DialogContent className="max-w-md">
                <DialogHeader>
                  <DialogTitle>{"Apply for leave"}</DialogTitle>
                </DialogHeader>
                <form onSubmit={submitLeave} className="space-y-4 pt-2">
                  <div className="space-y-1">
                    <Label required>{"Leave type"}</Label>
                    <Select
                      value={leaveTypeId}
                      onValueChange={(val) => {
                        if (val) setLeaveTypeId(val);
                      }}
                    >
                      <SelectTrigger className="h-10 w-full text-sm">
                        <SelectValue placeholder={"Leave type"}>
                          {(() => {
                            const selectedType = leaveTypes.find(
                              (type) => type.id === leaveTypeId
                            );
                            return selectedType
                              ? getLocalizedLeaveTypeName(selectedType, t)
                              : undefined;
                          })()}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent className="max-h-60">
                        {leaveTypes
                          .filter((type) => type.isActive)
                          .map((type) => (
                            <SelectItem key={type.id} value={type.id}>
                              {getLocalizedLeaveTypeName(type, t)}
                            </SelectItem>
                          ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label required>{"Start date"}</Label>
                      <DatePicker
                        ariaLabel={"Start date"}
                        value={startDate}
                        onChange={setStartDate}
                        required
                      />
                    </div>
                    <div className="space-y-1">
                      <Label required>{"End date"}</Label>
                      <DatePicker
                        ariaLabel={"End date"}
                        value={endDate}
                        onChange={setEndDate}
                        required
                      />
                    </div>
                  </div>
                  <div className="flex items-center gap-4 text-sm">
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={startHalfDay}
                        onChange={(event) => setStartHalfDay(event.target.checked)}
                      />
                      {"Start with a half day"}
                    </label>
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={endHalfDay}
                        onChange={(event) => setEndHalfDay(event.target.checked)}
                      />
                      {"End with a half day"}
                    </label>
                  </div>
                  <div className="space-y-1">
                    <Label>{"Reason"}</Label>
                    <Input
                      value={reason}
                      onChange={(event) => setReason(event.target.value)}
                      maxLength={500}
                    />
                  </div>
                  <DialogFooter className="pt-2">
                    <Button
                      type="submit"
                      disabled={pending || !leaveTypeId}
                    >
                      {pending ? "Saving..." : "Apply"}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setIsLeaveDialogOpen(false)}
                    >
                      {"Cancel"}
                    </Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          )}

          <section className="space-y-3">
            <h2 className="text-base font-semibold text-stone-900 dark:text-zinc-100">
              {"Leave history"}
            </h2>
            <div className="space-y-3">
              {leaveRows.map((item) => {
                const remaining = balances.find(
                  (balance) => balance.leaveTypeId === item.leaveTypeId
                )?.remaining;
                const exceedsBalance =
                  item.status === "PENDING" &&
                  remaining !== null &&
                  remaining !== undefined &&
                  Number(item.requestedDays) > Number(remaining);

                return (
                  <article
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-200/80 bg-white p-4 shadow-xs dark:border-zinc-800 dark:bg-zinc-900"
                  >
                    {exceedsBalance && (
                      <p className="w-full text-sm font-medium text-amber-700">
                        {"This request exceeds the remaining annual balance. Review before approval."}
                      </p>
                    )}
                    <div>
                      <p className="font-semibold text-sm">
                        {getLocalizedLeaveTypeName(item.leaveType, t)} · {item.requestedDays} {"days"}
                      </p>
                      <p className="text-muted-foreground text-xs mt-0.5">
                        {formatDateOnly(item.startDate, { calendar: preference })}{" "}
                        –{" "}
                        {formatDateOnly(item.endDate, { calendar: preference })}
                      </p>
                      {item.reason && (
                        <p className="text-xs text-stone-600 dark:text-zinc-400 mt-1">
                          {item.reason}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                      <span
                        className={cn(
                          "rounded-full border px-2.5 py-0.5 text-xs font-semibold text-center sm:text-left self-start sm:self-auto",
                          item.status === "APPROVED" &&
                            "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800",
                          item.status === "PENDING" &&
                            "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-800",
                          item.status === "REJECTED" &&
                            "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-400 dark:border-rose-800"
                        )}
                      >
                        {t(`leaveStatus.${item.status}`)}
                      </span>
                      {item.status === "PENDING" &&
                        (role === Role.SYSTEM_ADMIN ||
                          role === Role.ADMIN) && (
                          <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
                            <Button
                              type="button"
                              size="sm"
                              disabled={pending}
                              onClick={() => review(item.id, "APPROVED")}
                              className="w-full sm:w-auto"
                            >
                              {"Approve"}
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={pending}
                              onClick={() => review(item.id, "REJECTED")}
                              className="w-full sm:w-auto"
                            >
                              {"Reject"}
                            </Button>
                          </div>
                        )}
                    </div>
                  </article>
                );
              })}
              {leaveRows.length === 0 && (
                <TableEmptyState title={"No leave applications recorded."} />
              )}
            </div>
          </section>
        </div>
      )}

      {/* Payroll / Salary History Tab Content */}
      {activeTab === "payroll" && canManagePayroll && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-stone-900 dark:text-zinc-100">
                {"Payroll history"}
              </h2>
              <p className="text-xs text-muted-foreground">
                {"Manage compensation, salary slips, and rate adjustments"}
              </p>
            </div>
            <Button
              size="sm"
              onClick={() => setIsSalaryDialogOpen(true)}
              className="w-full sm:w-auto flex items-center justify-center gap-1.5"
            >
              <Plus className="size-4" />
              {"Record salary change"}
            </Button>
          </div>

          <Dialog open={isSalaryDialogOpen} onOpenChange={setIsSalaryDialogOpen}>
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle>{"Record salary change"}</DialogTitle>
              </DialogHeader>
              <form onSubmit={saveSalary} className="space-y-4 pt-2">
                <div className="space-y-1">
                  <Label htmlFor="salary-basic-input" required>{"Basic salary (ETB)"}</Label>
                  <Input
                    id="salary-basic-input"
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="0.00"
                    value={basicSalary}
                    onChange={(event) => setBasicSalary(event.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="salary-allowances-input" required>{"Allowances (ETB)"}</Label>
                  <Input
                    id="salary-allowances-input"
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="0.00"
                    value={allowances}
                    onChange={(event) => setAllowances(event.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="salary-effective-date" required>{"Effective date"}</Label>
                  <DatePicker
                    id="salary-effective-date"
                    ariaLabel={"Effective date"}
                    value={effectiveDate}
                    onChange={setEffectiveDate}
                    required
                  />
                </div>
                <DialogFooter className="pt-2">
                  <Button type="submit" disabled={pending}>
                    {pending ? "Saving..." : "Save salary change"}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setIsSalaryDialogOpen(false)}
                  >
                    {"Cancel"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>

          {/* Tab Switcher for Salary Slips & Salary Change History */}
          <Tabs defaultValue="slips" className="w-full space-y-4">
            <div className="max-w-full overflow-x-auto overflow-y-hidden">
              <TabsList className="w-max">
                <TabsTrigger
                  value="slips"
                  className="flex shrink-0 items-center gap-2"
                >
                  <Receipt className="size-4" />
                  <span>{"Salary slips"}</span>
                  <span className="ml-1 rounded-full bg-stone-200/80 px-2 py-0.5 text-xs font-semibold text-stone-700 dark:bg-zinc-800 dark:text-zinc-300">
                    {salarySlips.length}
                  </span>
                </TabsTrigger>
                <TabsTrigger
                  value="history"
                  className="flex shrink-0 items-center gap-2"
                >
                  <History className="size-4" />
                  <span>{"Salary change history"}</span>
                  <span className="ml-1 rounded-full bg-stone-200/80 px-2 py-0.5 text-xs font-semibold text-stone-700 dark:bg-zinc-800 dark:text-zinc-300">
                    {salaryHistory.length}
                  </span>
                </TabsTrigger>
              </TabsList>
            </div>

            {/* Salary Slips Table */}
            <TabsContent value="slips" className="space-y-3 mt-0">
              <div className="bg-card overflow-x-auto rounded-xl border shadow-xs">
                {salarySlips.length === 0 ? (
                  <TableEmptyState />
                ) : (
                  <table className="w-full min-w-[650px] text-sm">
                    <thead className="bg-muted/40 text-muted-foreground border-b text-xs font-semibold">
                      <tr>
                        <th className="px-4 py-3 text-left">{"Period"}</th>
                        <th className="px-4 py-3 text-right">{"Gross pay"}</th>
                        <th className="px-4 py-3 text-right">{"Unpaid-day deduction"}</th>
                        <th className="px-4 py-3 text-right">{"Net pay"}</th>
                        <th className="px-4 py-3 text-left">{"Status"}</th>
                        <th className="px-4 py-3 text-right">{"Payslip"}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-border divide-y">
                      {salarySlips.map((slip) => (
                        <tr key={slip.id} className="hover:bg-muted/20">
                          <td className="px-4 py-3">
                            <div className="font-semibold text-xs">
                              {formatDateOnly(slip.periodStart, {
                                calendar: preference,
                                locale,
                              })}{" "}
                              –{" "}
                              {formatDateOnly(slip.periodEnd, {
                                calendar: preference,
                                locale,
                              })}
                            </div>
                            <div className="text-muted-foreground font-mono text-[11px]">
                              {formatDateOnly(slip.periodStart, {
                                calendar:
                                  preference === "ETHIOPIAN"
                                    ? "GREGORIAN"
                                    : "ETHIOPIAN",
                                locale,
                              })}{" "}
                              –{" "}
                              {formatDateOnly(slip.periodEnd, {
                                calendar:
                                  preference === "ETHIOPIAN"
                                    ? "GREGORIAN"
                                    : "ETHIOPIAN",
                                locale,
                              })}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-right font-mono">
                            {formatETB(slip.grossPay, locale)}
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-destructive">
                            {formatETB(slip.unpaidDayDeduction, locale)}
                          </td>
                          <td className="px-4 py-3 text-right font-mono font-bold text-foreground">
                            {formatETB(slip.netPay, locale)}
                          </td>
                          <td className="px-4 py-3">
                            <span className="inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ring-inset bg-stone-100 text-stone-700 ring-stone-400/20 dark:bg-zinc-800 dark:text-zinc-300">
                              {t(`salarySlipStatus.${slip.status}`)}
                              {slip.status !== "PAID" && slip.paidAt ? ` · ${"Paid"}` : ""}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <a
                              className="text-primary hover:underline text-xs font-semibold inline-flex items-center gap-1"
                              href={`/api/staff/${slip.id}/payslip`}
                              target="_blank"
                              rel="noreferrer"
                            >
                              <FileText className="size-3.5" />
                              {"Payslip PDF"}
                            </a>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </TabsContent>

            {/* Salary Change History Table */}
            <TabsContent value="history" className="space-y-3 mt-0">
              <div className="bg-card overflow-x-auto rounded-xl border shadow-xs">
                {salaryHistory.length === 0 ? (
                  <TableEmptyState />
                ) : (
                  <table className="w-full min-w-[550px] text-sm">
                    <thead className="bg-muted/40 text-muted-foreground border-b text-xs font-semibold">
                      <tr>
                        <th className="px-4 py-3 text-left">{"Effective Date"}</th>
                        <th className="px-4 py-3 text-left">{"Basic salary (ETB)"}</th>
                        <th className="px-4 py-3 text-left">{"Allowances (ETB)"}</th>
                        <th className="px-4 py-3 text-left">{"Recorded By"}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-border divide-y">
                      {salaryHistory.map((item) => (
                        <tr key={item.id} className="hover:bg-muted/20">
                          <td className="px-4 py-3 font-mono text-xs font-semibold">
                            {formatDateOnly(item.effectiveDate, {
                              calendar: preference,
                              locale,
                            })}
                          </td>
                          <td className="px-4 py-3 text-xs">
                            <span className="text-muted-foreground">
                              {item.oldBasicSalary ? formatETB(item.oldBasicSalary, locale) : "—"}
                            </span>
                            <span className="mx-1 text-muted-foreground">→</span>
                            <strong className="text-foreground">{formatETB(item.newBasicSalary, locale)}</strong>
                          </td>
                          <td className="px-4 py-3 text-xs">
                            <span className="text-muted-foreground">
                              {item.oldAllowances ? formatETB(item.oldAllowances, locale) : "—"}
                            </span>
                            <span className="mx-1 text-muted-foreground">→</span>
                            <strong className="text-foreground">{formatETB(item.newAllowances, locale)}</strong>
                          </td>
                          <td className="px-4 py-3 text-xs text-muted-foreground">
                            {item.changedBy.name}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </TabsContent>
          </Tabs>
        </div>
      )}
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-muted-foreground text-xs">{label}</p>
      <p className="font-semibold text-sm mt-0.5 text-stone-900 dark:text-zinc-100">{value}</p>
    </div>
  );
}
