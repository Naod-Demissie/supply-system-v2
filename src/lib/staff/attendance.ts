import { ETHIOPIAN_MONTHS, fromEthiopian, toEthiopian } from "@/lib/calendar/ethiopian";
import { getAddisAbabaToday } from "@/lib/calendar/date-utils";

export type AttendanceMark = "PRESENT" | "ABSENT" | "DAY_OFF";
export type AttendanceDayStatus = AttendanceMark | "ON_LEAVE" | "NO_RECORD";

export interface AttendanceRecordInput {
  date: Date | string;
  status: AttendanceMark;
}

export interface ApprovedLeaveInput {
  startDate: Date | string;
  endDate: Date | string;
  leaveType: {
    id: string;
    name: string;
    shortCode: string;
    color: string;
  };
}

export interface HeatmapCell {
  date: string;
  day: number;
  status: AttendanceDayStatus;
  leaveType: ApprovedLeaveInput["leaveType"] | null;
  weekIndex: number;
  weekdayIndex: number;
}

export interface AttendanceSummary {
  present: number;
  absent: number;
  leave: number;
  dayOff: number;
  attendancePercent: number;
  attendanceDenominator: number;
}

export interface AttendanceHeatmap {
  year: number;
  startDate: string;
  endDate: string;
  weekdays: number[];
  weeks: Array<Array<HeatmapCell | null>>;
  months: Array<{ label: string; weekIndex: number }>;
  summary: AttendanceSummary;
}

export function isAttendanceDateLocked(
  date: Date | string,
  submittedPeriods: readonly {
    periodStart: Date | string;
    periodEnd: Date | string;
  }[]
): boolean {
  const key = toDateKey(date);
  return submittedPeriods.some(
    (period) =>
      toDateKey(period.periodStart) <= key &&
      toDateKey(period.periodEnd) >= key
  );
}

function toDateKey(value: Date | string): string {
  if (typeof value === "string") {
    return value.slice(0, 10);
  }
  return value.toISOString().slice(0, 10);
}

function parseDateKey(value: string): Date {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

function addDays(date: Date, count: number): Date {
  return new Date(date.getTime() + count * 86_400_000);
}

function getYearBounds(
  year: number,
  calendar: "ETHIOPIAN" | "GREGORIAN"
): { start: Date; end: Date } {
  if (calendar === "ETHIOPIAN") {
    return {
      start: fromEthiopian({ year, month: 1, day: 1 }),
      end: fromEthiopian({ year: year + 1, month: 1, day: 1 }),
    };
  }
  return {
    start: new Date(Date.UTC(year, 0, 1)),
    end: new Date(Date.UTC(year + 1, 0, 1)),
  };
}

function getMonthLabels(
  start: Date,
  year: number,
  calendar: "ETHIOPIAN" | "GREGORIAN",
  locale: "en" | "am"
): Array<{ label: string; weekIndex: number }> {
  if (calendar === "ETHIOPIAN") {
    return ETHIOPIAN_MONTHS[locale].map((label, index) => {
      const monthStart = fromEthiopian({
        year,
        month: index + 1,
        day: 1,
      });
      const daysSinceStart = Math.floor(
        (monthStart.getTime() - start.getTime()) / 86_400_000
      );
      return {
        label,
        weekIndex: Math.floor((start.getUTCDay() + daysSinceStart) / 7),
      };
    });
  }

  const localeTag =
    locale === "am" ? "am-ET" : "en-US";
  return Array.from({ length: 12 }, (_, month) => {
    const monthStart = new Date(Date.UTC(year, month, 1));
    const daysSinceStart = Math.floor(
      (monthStart.getTime() - start.getTime()) / 86_400_000
    );
    return {
      label: new Intl.DateTimeFormat(localeTag, {
        month: "short",
        timeZone: "UTC",
      }).format(monthStart),
      weekIndex: Math.floor((start.getUTCDay() + daysSinceStart) / 7),
    };
  });
}

export function getAttendanceDayStatus(
  date: Date | string,
  records: ReadonlyMap<string, AttendanceMark>,
  approvedLeaves: readonly ApprovedLeaveInput[],
  weeklyOffDays: readonly string[]
): {
  status: AttendanceDayStatus;
  leaveType: ApprovedLeaveInput["leaveType"] | null;
} {
  const key = toDateKey(date);
  const dateValue = parseDateKey(key);
  const leave = approvedLeaves.find(
    (item) =>
      toDateKey(item.startDate) <= key && toDateKey(item.endDate) >= key
  );
  if (leave) {
    return { status: "ON_LEAVE", leaveType: leave.leaveType };
  }

  const record = records.get(key);
  if (record) {
    return { status: record, leaveType: null };
  }

  const dayName = [
    "SUNDAY",
    "MONDAY",
    "TUESDAY",
    "WEDNESDAY",
    "THURSDAY",
    "FRIDAY",
    "SATURDAY",
  ][dateValue.getUTCDay()];

  return {
    status: weeklyOffDays.includes(dayName) ? "DAY_OFF" : "NO_RECORD",
    leaveType: null,
  };
}

export function summarizeAttendance(
  statuses: readonly AttendanceDayStatus[]
): AttendanceSummary {
  const present = statuses.filter((status) => status === "PRESENT").length;
  const absent = statuses.filter((status) => status === "ABSENT").length;
  const leave = statuses.filter((status) => status === "ON_LEAVE").length;
  const dayOff = statuses.filter((status) => status === "DAY_OFF").length;
  const attendanceDenominator = present + absent;

  return {
    present,
    absent,
    leave,
    dayOff,
    attendancePercent:
      attendanceDenominator === 0
        ? 0
        : Math.round((present / attendanceDenominator) * 1000) / 10,
    attendanceDenominator,
  };
}

export function buildAttendanceHeatmap(input: {
  year: number;
  calendar: "ETHIOPIAN" | "GREGORIAN";
  locale: "en" | "am";
  records: readonly AttendanceRecordInput[];
  approvedLeaves: readonly ApprovedLeaveInput[];
  weeklyOffDays: readonly string[];
  today?: Date;
}): AttendanceHeatmap {
  const { start, end } = getYearBounds(input.year, input.calendar);
  const startKey = toDateKey(start);
  const endKey = toDateKey(addDays(end, -1));
  const recordMap = new Map(
    input.records.map((record) => [toDateKey(record.date), record.status])
  );
  const todayKey = toDateKey(input.today ?? getAddisAbabaToday());
  const dayCount = Math.round((end.getTime() - start.getTime()) / 86_400_000);
  const firstWeekday = start.getUTCDay();
  const weekCount = Math.ceil((firstWeekday + dayCount) / 7);
  const weeks: Array<Array<HeatmapCell | null>> = Array.from(
    { length: weekCount },
    () => Array<HeatmapCell | null>(7).fill(null)
  );
  const statuses: AttendanceDayStatus[] = [];

  for (let offset = 0; offset < dayCount; offset += 1) {
    const date = addDays(start, offset);
    const dateKey = toDateKey(date);
    const weekdayIndex = date.getUTCDay();
    const weekIndex = Math.floor((firstWeekday + offset) / 7);
    const { status, leaveType } = getAttendanceDayStatus(
      dateKey,
      recordMap,
      input.approvedLeaves,
      input.weeklyOffDays
    );
    const effectiveStatus =
      dateKey > todayKey ? "NO_RECORD" : status;
    statuses.push(effectiveStatus);
    weeks[weekIndex][weekdayIndex] = {
      date: dateKey,
      day: date.getUTCDate(),
      status: effectiveStatus,
      leaveType: effectiveStatus === "ON_LEAVE" ? leaveType : null,
      weekIndex,
      weekdayIndex,
    };
  }

  return {
    year: input.year,
    startDate: startKey,
    endDate: endKey,
    weekdays: [0, 1, 2, 3, 4, 5, 6],
    weeks,
    months: getMonthLabels(start, input.year, input.calendar, input.locale),
    summary: summarizeAttendance(statuses),
  };
}

export function getCalendarYear(date: Date, calendar: "ETHIOPIAN" | "GREGORIAN"): number {
  return calendar === "ETHIOPIAN"
    ? toEthiopian(date).year
    : date.getUTCFullYear();
}
