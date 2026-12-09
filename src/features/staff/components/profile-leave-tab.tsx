"use client";

import { useState, useTransition, type FormEvent } from "react";
import type { LeaveStatus } from "@prisma/client";
import { toast } from "sonner";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { DatePicker } from "@/components/shared/DatePicker";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { TableEmptyState } from "@/components/shared/TableEmptyState";
import { formatDateOnly } from "@/lib/calendar/date-utils";
import { getLocalizedLeaveTypeName } from "@/lib/staff/leave-utils";
import { useCalendarPreference } from "@/components/shared/useCalendarPreference";
import { cn } from "@/lib/utils";
import { applyLeaveAction } from "@/features/staff/actions";
import { useRouter } from "next/navigation";

export interface ProfileLeaveData {
  employeeId: string;
  leaveTypes: Array<{
    id: string;
    name: string;
    shortCode: string;
    color: string;
    isPaid: boolean;
    annualEntitlementDays: string | null;
    requiresApproval: boolean;
    isActive: boolean;
  }>;
  applications: Array<{
    id: string;
    startDate: string;
    endDate: string;
    requestedDays: string;
    reason: string | null;
    status: LeaveStatus;
    leaveTypeId: string;
    leaveType: ProfileLeaveData["leaveTypes"][number];
  }>;
  balances: Array<{
    leaveTypeId: string;
    entitlement: string | null;
    used: string;
    remaining: string | null;
  }>;
}

export function ProfileLeaveTab({
  leaveData,
  canApply,
  calendar,
  locale,
}: {
  leaveData: ProfileLeaveData | null;
  canApply: boolean;
  calendar: "ETHIOPIAN" | "GREGORIAN";
  locale: "en" | "am";
}) {
const tMessages: Record<string, string> = {"title":"Staff","subtitle":"Manage employee records, attendance, leave, and payroll.","areaNavigation":"Staff sections","staffTab":"Staff","newStaffTitle":"Create staff member","newStaffDescription":"Create the login account and staff profile together.","employmentDetails":"Employment details","staffBranch":"Primary staff warehouse","editStaff":"Edit staff member","editStaffDescription":"Update account access and warehouse assignments.","inviteStaff":"Create staff and send invitation","updateStaff":"Update staff","attendanceTab":"Attendance","leaveTab":"Leave","payrollTab":"Payroll","overviewTab":"Overview","salaryHistoryTab":"Payroll history","backToStaff":"Back to Staff list","previewProfilePhoto":"Profile Photo Preview","copiedEmail":"Email copied to clipboard","copiedPhone":"Phone number copied to clipboard","attendanceTitle":"Staff Attendance","attendanceDescription":"Mark daily attendance and review the monthly grid.","leaveTitle":"Staff Leave","leaveDescription":"Apply for leave, review requests, and manage leave types.","payrollTitle":"Payroll","payrollDescription":"Prepare salary drafts, review deductions, submit slips, and record payment.","warehouse":"Warehouse","selectBranch":"Select warehouse","name":"Name","employeeNumber":"Employee number","jobTitle":"Job title","status":"Status","notes":"Notes","active":"Active","inactive":"Inactive","salary":"Basic salary","noStaff":"No staff records found for this warehouse.","newStaff":"New staff member","phone":"Phone","email":"Email","licenseNo":"Business / Trade License No.","hireDate":"Hire date","terminationDate":"Termination date","basicSalary":"Basic salary (ETB)","allowances":"Allowances (ETB)","created":"Staff member created.","createdInviteFailed":"Staff member created, but the invitation email failed. Use Resend Invite from the staff list.","saving":"Saving...","profilePhoto":"Profile photo","previewPhoto":"Preview profile photo","changePhoto":"Change photo","uploadingPhoto":"Uploading photo...","photoUploaded":"Profile photo updated.","photoUploadFailed":"Could not update profile photo.","photoProcessingFailed":"Could not process this image.","photoInvalidType":"Choose a valid JPEG, PNG, or WebP image.","photoSourceTooLarge":"Choose an image smaller than 10 MB.","photoTooLarge":"The compressed photo must be under 1 MB.","attendanceDate":"Attendance date","markAllPresent":"Mark all present","attendanceLockedByLeave":"Locked: on approved leave","attendanceLockedByPayroll":"Locked by submitted payroll","attendanceSaveFailed":"Could not save attendance.","attendanceSaved":"Attendance saved.","monthGrid":"Monthly attendance grid","calendarPreference":"Calendar preference","onLeave":"On leave","attendanceStatus.PRESENT":"Present","attendanceStatus.ABSENT":"Absent","attendanceStatus.DAY_OFF":"Day off","attendanceStatus.NO_RECORD":"No record","weekdayShort.SUN":"Su","weekdayShort.MON":"Mo","weekdayShort.TUE":"Tu","weekdayShort.WED":"We","weekdayShort.THU":"Th","weekdayShort.FRI":"Fr","weekdayShort.SAT":"Sa","pendingRequests":"Pending requests","onLeaveToday":"On leave today","approvedThisMonth":"Approved this month","staffLeaveTab":"Staff Leave","leaveTypesTab":"Leave Types","applyForLeave":"Apply for leave","leaveType":"Leave type","startDate":"Start date","endDate":"End date","startHalfDay":"Start with a half day","endHalfDay":"End with a half day","reason":"Reason","applyLeave":"Apply","leaveSaveFailed":"Could not apply for leave.","leaveApplied":"Leave application submitted.","leaveReviewFailed":"Could not review the leave request.","leaveApproved":"Leave approved.","leaveRejected":"Leave rejected.","leaveBalances":"Leave balances","leaveBalancesSubtitle":"Current allowances and leave balances","leaveTrackSubtitle":"Track staff leave allowances and apply for time off","leaveTypesSubtitle":"Configure leave categories and entitlement rules","entitlement":"Annual entitlement","used":"Used","remaining":"Remaining","unlimited":"No limit","leaveHistory":"Leave history","leaveSearchPlaceholder":"Search by staff, leave type, or reason...","clearFilters":"Clear filters","allStaff":"All staff","allLeaveTypes":"All leave types","allStatuses":"All statuses","dateFrom":"Date from","dateTo":"Date to","leaveStatus.PENDING":"Pending","leaveStatus.APPROVED":"Approved","leaveStatus.REJECTED":"Rejected","leaveTypeNames.Annual":"Annual","leaveTypeNames.Sick":"Sick","leaveTypeNames.Unpaid":"Unpaid","leaveTypeNames.Maternity":"Maternity","leaveTypeNames.Paternity":"Paternity","leaveTypeNames.Compassionate":"Compassionate","leaveTypeNames.ANNUAL":"Annual","leaveTypeNames.SICK":"Sick","leaveTypeNames.UNPAID":"Unpaid","leaveTypeNames.MATERNITY":"Maternity","leaveTypeNames.PATERNITY":"Paternity","leaveTypeNames.COMPASSIONATE":"Compassionate","leaveTypeNames.A":"Annual","leaveTypeNames.S":"Sick","leaveTypeNames.U":"Unpaid","days":"days","balanceExceededWarning":"This request exceeds the remaining annual balance. Review before approval.","approve":"Approve","reject":"Reject","noLeaveRequests":"No leave requests match these filters.","paidLeave":"Paid","unpaidLeave":"Unpaid","editLeaveType":"Edit leave type","newLeaveType":"New leave type","typeName":"Name","shortCode":"Short code","typeColor":"Color","annualEntitlement":"Annual entitlement days","requiresApproval":"Requires approval","deactivateLeaveType":"Deactivate","deactivateLeaveTypeDescription":"Are you sure you want to deactivate \"{name}\"? Staff will not be able to select it for new leave applications.","activateLeaveType":"Activate","leaveTypeActivated":"Leave type activated.","leaveTypeDeactivated":"Leave type deactivated.","saveLeaveType":"Save leave type","leaveTypeSaveFailed":"Could not save leave type.","leaveTypeSaved":"Leave type saved.","cancel":"Cancel","calendarYear":"Calendar year","attendancePercent":"Attendance","monthCalendar":"Month calendar","changeSalary":"Record salary change","effectiveDate":"Effective date","salarySaveFailed":"Could not save salary change.","salarySaved":"Salary history updated.","saveSalary":"Save salary change","salarySlips":"Salary slips","salaryChangeHistory":"Salary change history","grossPay":"Gross pay","unpaidLeaveDays":"Unpaid leave days","absentDays":"Absent days","unpaidDeduction":"Unpaid-day deduction","otherDeductions":"Other deductions","netPay":"Net pay","periodStart":"Period start","periodEnd":"Period end","generatingPayroll":"Generating drafts...","generatePayroll":"Generate payroll drafts","payrollGenerateFailed":"Could not generate payroll drafts.","payrollGenerated":"Generated {count} salary slips.","payrollSubmitFailed":"Could not submit salary slip.","draftRefreshed":"Attendance or payroll inputs changed. Review the refreshed draft before submitting.","payrollSubmitted":"Salary slip submitted.","payrollPaymentFailed":"Could not mark salary slip paid.","payrollPaid":"Salary slip marked paid.","reviewAndSubmit":"Review and submit","markPaid":"Mark paid","payslipPdf":"Payslip PDF","noSalarySlips":"No salary slips found.","payrollPeriod":"Payroll period","payrollSearchPlaceholder":"Search by staff, employee #, or warehouse...","paid":"Paid","weeklyOffDays":"Weekly off days","absentDaysAffectPay":"Absent days reduce pay","enabled":"On","disabled":"Off","payrollPolicyWarning":"Confirm the absence deduction policy before using production payroll.","salarySlipStatus.DRAFT":"Draft","salarySlipStatus.SUBMITTED":"Submitted","salarySlipStatus.PAID":"Paid","pdf.title":"Salary slip","pdf.employee":"Employee","pdf.employeeNumber":"Employee number","pdf.warehouse":"Warehouse","pdf.period":"Pay period","pdf.basicSalary":"Basic salary","pdf.allowances":"Allowances","pdf.grossPay":"Gross pay","pdf.unpaidLeave":"Unpaid leave days","pdf.absentDays":"Absent days","pdf.unpaidDeduction":"Unpaid-day deduction","pdf.otherDeductions":"Other deductions","pdf.netPay":"Net pay","pdf.status":"Status","noneAssigned":"None assigned","periodCol":"Period","statusCol":"Status","payslipCol":"Payslip","effectiveDateCol":"Effective Date","recordedByCol":"Recorded By","manageCompSubtitle":"Manage compensation, salary slips, and rate adjustments","copyEmailTooltip":"Click to copy email","copyPhoneTooltip":"Click to copy phone","noPhotoAvailable":"No photo available","periodEndAfterStart":"Period end must be on or after Period start.","leaveBalancesDescription":"Track staff leave allowances and apply for time off","leaveTypesDescription":"Configure leave categories and entitlement rules","calendarColumnNoteEC":"Day columns match Ethiopian Calendar (EC)","calendarColumnNoteGC":"Day columns match Gregorian Calendar (GC)","noEmployeesAttendance":"No employees found for attendance tracking.","attendanceLegend":"Legend","calendarEthiopian":"Ethiopian Calendar","calendarGregorian":"Gregorian Calendar","presentDaysInYear":"{count} present days in {year}","unmarkedOnly":"Unmarked only","attendanceBeforeHireDate":"Before hire date","attendanceAfterTerminationDate":"After termination date","attendanceNote":"Attendance note","attendanceNotePlaceholder":"Add a note (e.g. half-day, late)...","saveNote":"Save note","selectEmployee":"Select staff member","noStaffFound":"No staff members found","noLeaveApplicationsRecorded":"No leave applications recorded.","leaveProfileUnavailable":"No staff profile is linked to your account.","copyEmailFailed":"Failed to copy email","copyPhoneFailed":"Failed to copy phone","allWarehouses":"All Warehouses"};
const t = (key: string) => tMessages[key] ?? key;
  const router = useRouter();
  const preference = useCalendarPreference(calendar);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [leaveTypeId, setLeaveTypeId] = useState(
    leaveData?.leaveTypes.find((type) => type.isActive)?.id ?? ""
  );
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [reason, setReason] = useState("");
  const [startHalfDay, setStartHalfDay] = useState(false);
  const [endHalfDay, setEndHalfDay] = useState(false);
  const [pending, startTransition] = useTransition();

  function submitLeave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!leaveData) return;

    startTransition(async () => {
      try {
        const result = await applyLeaveAction({
          employeeId: leaveData.employeeId,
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
        setIsDialogOpen(false);
        setStartDate("");
        setEndDate("");
        setReason("");
        setStartHalfDay(false);
        setEndHalfDay(false);
        router.refresh();
      } catch (error) {
        console.error("Could not submit leave application.", error);
        toast.error("Could not apply for leave.");
      }
    });
  }

  if (!leaveData) {
    return (
      <Card>
        <CardContent className="pt-6">
          <TableEmptyState title={"No staff profile is linked to your account."} />
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold">{"Leave balances"}</h2>
            <p className="text-xs text-muted-foreground">
              {"Current allowances and leave balances"}
            </p>
          </div>
          {canApply && (
            <Button
              size="sm"
              onClick={() => setIsDialogOpen(true)}
              className="w-full gap-1.5 sm:w-auto"
            >
              <Plus className="size-4" />
              {"Apply for leave"}
            </Button>
          )}
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {leaveData.balances.map((balance) => {
            const type = leaveData.leaveTypes.find(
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
                  <span className="text-sm font-semibold">
                    {getLocalizedLeaveTypeName(type, t)}
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-1 text-xs text-muted-foreground">
                  <span>
                    {"Annual entitlement"}:{" "}
                    <strong className="text-foreground">
                      {balance.entitlement ?? "No limit"}
                    </strong>
                  </span>
                  <span>
                    {"Used"}:{" "}
                    <strong className="text-foreground">{balance.used}</strong>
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

      {canApply && (
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>{"Apply for leave"}</DialogTitle>
            </DialogHeader>
            <form onSubmit={submitLeave} className="space-y-4 pt-2">
              <div className="space-y-1">
                <Label required>{"Leave type"}</Label>
                <Select value={leaveTypeId} onValueChange={(value) => value && setLeaveTypeId(value)}>
                  <SelectTrigger className="h-10 w-full text-sm">
                    <SelectValue placeholder={"Leave type"}>
                      {getLocalizedLeaveTypeName(
                        leaveData.leaveTypes.find((type) => type.id === leaveTypeId),
                        t
                      )}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent className="max-h-60">
                    {leaveData.leaveTypes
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
                <Button type="submit" disabled={pending || !leaveTypeId}>
                  {pending ? "Saving..." : "Apply"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsDialogOpen(false)}
                >
                  {"Cancel"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      )}

      <section className="space-y-3">
        <h2 className="text-base font-semibold">{"Leave history"}</h2>
        <div className="space-y-3">
          {leaveData.applications.length === 0 ? (
            <TableEmptyState title={"No leave applications recorded."} />
          ) : (
            leaveData.applications.map((application) => {
              const remaining = leaveData.balances.find(
                (balance) => balance.leaveTypeId === application.leaveTypeId
              )?.remaining;
              const exceedsBalance =
                application.status === "PENDING" &&
                remaining !== null &&
                remaining !== undefined &&
                Number(application.requestedDays) > Number(remaining);

              return (
                <article
                  key={application.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-200/80 bg-white p-4 shadow-xs dark:border-zinc-800 dark:bg-zinc-900"
                >
                  {exceedsBalance && (
                    <p className="w-full text-sm font-medium text-amber-700">
                      {"This request exceeds the remaining annual balance. Review before approval."}
                    </p>
                  )}
                  <div>
                    <p className="text-sm font-semibold">
                      {getLocalizedLeaveTypeName(application.leaveType, t)} ·{" "}
                      {application.requestedDays} {"days"}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {formatDateOnly(application.startDate, {
                        calendar: preference,
                        locale,
                      })}{" "}
                      –{" "}
                      {formatDateOnly(application.endDate, {
                        calendar: preference,
                        locale,
                      })}
                    </p>
                    {application.reason && (
                      <p className="mt-1 text-xs text-stone-600 dark:text-zinc-400">
                        {application.reason}
                      </p>
                    )}
                  </div>
                  <span
                    className={cn(
                      "self-start rounded-full border px-2.5 py-0.5 text-center text-xs font-semibold sm:self-auto",
                      application.status === "APPROVED" &&
                        "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400",
                      application.status === "PENDING" &&
                        "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-400",
                      application.status === "REJECTED" &&
                        "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-400"
                    )}
                  >
                    {t(`leaveStatus.${application.status}`)}
                  </span>
                </article>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}
