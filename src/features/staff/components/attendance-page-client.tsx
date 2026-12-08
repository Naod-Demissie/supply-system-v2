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
const t = (key: string) => key.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/^./, (c) => c.toUpperCase());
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
      toast.error(result?.serverError || "Attendance Save Failed");
      return;
    }
    toast.success("Attendance Saved");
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
          toast.error(result?.serverError || "Attendance Save Failed");
          return;
        }
      }
      toast.success("Attendance Saved");
      router.refresh();
    });
  }

  const statusLabel = (status: string, leaveType?: ApprovedLeave["leaveType"] | null) =>
    status === "ON_LEAVE"
      ? `${"On Leave"}: ${leaveType?.name ?? ""}`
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
          <label htmlFor="attendance-date" className="text-sm font-medium">{"Attendance Date"}</label>
          <DatePicker
            id="attendance-date"
            ariaLabel={"Attendance Date"}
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
            {"Unmarked Only"} ({dailySummary.unmarked})
          </Button>
          <Button
            type="button"
            disabled={bulkPending || date > today}
            onClick={markAllPresent}
            className="flex-1 sm:flex-none"
          >
            {"Mark All Present"}
          </Button>
        </div>
      </div>

      {/* Daily summary strip */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="rounded-md border bg-card px-2.5 py-1 font-medium">
          {"PRESENT"}: <span className="text-green-600 dark:text-green-400 font-semibold">{dailySummary.present}</span>
        </span>
        <span className="rounded-md border bg-card px-2.5 py-1 font-medium">
          {"ABSENT"}: <span className="text-red-600 dark:text-red-400 font-semibold">{dailySummary.absent}</span>
        </span>
        <span className="rounded-md border bg-card px-2.5 py-1 font-medium">
          {"On Leave"}: <span className="font-semibold">{dailySummary.onLeave}</span>
        </span>
        <span className="rounded-md border bg-card px-2.5 py-1 font-medium">
          {"DAY OFF"}: <span className="font-semibold">{dailySummary.dayOff}</span>
        </span>
        <span className="rounded-md border bg-card px-2.5 py-1 font-medium">
          {"NO RECORD"}: <span className="font-semibold">{dailySummary.unmarked}</span>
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
                <span className="text-muted-foreground text-sm">{"Attendance Locked By Leave"}</span>
              ) : locked ? (
                <span className="text-muted-foreground text-sm">{"Attendance Locked By Payroll"}</span>
              ) : beforeHire ? (
                <span className="text-muted-foreground text-sm">{"Attendance Before Hire Date"}</span>
              ) : afterTerm ? (
                <span className="text-muted-foreground text-sm">{"Attendance After Termination Date"}</span>
              ) : (
                <div className="flex flex-wrap items-center gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant={current.status === "PRESENT" ? "default" : "outline"}
                    disabled={disabled}
                    onClick={() => mark(employee.id, date, "PRESENT")}
                    aria-label={`${employee.firstName} ${employee.lastName}: ${"PRESENT"}`}
                  >
                    ✓ {"PRESENT"}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={current.status === "ABSENT" ? "destructive" : "outline"}
                    disabled={disabled}
                    onClick={() => mark(employee.id, date, "ABSENT")}
                    aria-label={`${employee.firstName} ${employee.lastName}: ${"ABSENT"}`}
                  >
                    X {"ABSENT"}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={current.status === "DAY_OFF" ? "secondary" : "outline"}
                    disabled={disabled}
                    onClick={() => mark(employee.id, date, "DAY_OFF")}
                    aria-label={`${employee.firstName} ${employee.lastName}: ${"DAY OFF"}`}
                  >
                    · {"DAY OFF"}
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
                    label={"Attendance Note"}
                    placeholder={"Attendance Note Placeholder"}
                    saveLabel={"Save Note"}
                  />
                </div>
              )}
            </section>
          );
        })}
      </div>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">{"Month Grid"}</h2>
          <span className="text-xs text-muted-foreground font-medium">
            {calendar === "ETHIOPIAN"
              ? "Calendar Column Note EC"
              : "Calendar Column Note GC"}
          </span>
        </div>
        {employees.length === 0 ? (
          <p className="rounded-xl border bg-card p-6 text-center text-sm text-muted-foreground">
            {"No Employees Attendance"}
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
                          presentLabel={"PRESENT"}
                          absentLabel={"ABSENT"}
                          dayOffLabel={"DAY OFF"}
                          notePlaceholder={"Attendance Note Placeholder"}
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
          <span className="font-medium text-foreground">{"Attendance Legend"}:</span>
          <span className="flex items-center gap-1.5">
            <span className="flex size-5 items-center justify-center rounded-full bg-green-600 text-[10px] font-bold text-white">✓</span>
            {"PRESENT"}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="flex size-5 items-center justify-center rounded-full bg-red-600 text-[10px] font-bold text-white">X</span>
            {"ABSENT"}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="text-muted-foreground text-base leading-none">·</span>
            {"DAY OFF"}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="border-muted-foreground/50 size-4 rounded-full border" />
            {"NO RECORD"}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="flex size-5 items-center justify-center rounded-full text-[9px] font-bold text-white bg-blue-400">AL</span>
            {"On Leave"}
          </span>
        </div>
        <p className="text-muted-foreground text-xs">
          {"Calendar Preference"}: {calendar === "ETHIOPIAN" ? "Calendar Ethiopian" : "Calendar Gregorian"}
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
