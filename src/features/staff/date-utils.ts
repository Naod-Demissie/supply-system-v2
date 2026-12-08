import { fromEthiopian, isEthiopianLeapYear, toEthiopian } from "@/lib/calendar/ethiopian";

export function parseDateOnly(value: string): Date {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

export function dateOnlyString(value: Date): string {
  return value.toISOString().slice(0, 10);
}

export function addDateOnlyDays(value: Date, count: number): Date {
  const date = new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate()));
  date.setUTCDate(date.getUTCDate() + count);
  return date;
}

export function getAttendanceMonthRange(
  selectedDate: string,
  calendar: "ETHIOPIAN" | "GREGORIAN" = "GREGORIAN"
): { startDate: Date; endDate: Date } {
  const date = parseDateOnly(selectedDate);
  if (calendar === "ETHIOPIAN") {
    const eth = toEthiopian(date);
    const daysInMonth = eth.month === 13 ? (isEthiopianLeapYear(eth.year) ? 6 : 5) : 30;
    return {
      startDate: fromEthiopian({ year: eth.year, month: eth.month, day: 1 }),
      endDate: fromEthiopian({ year: eth.year, month: eth.month, day: daysInMonth }),
    };
  }
  return {
    startDate: new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1)),
    endDate: new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)),
  };
}

export function getAttendanceDaysNewestFirst(
  selectedDate: string,
  calendar: "ETHIOPIAN" | "GREGORIAN" = "GREGORIAN"
): Date[] {
  const date = parseDateOnly(selectedDate);
  const { startDate } = getAttendanceMonthRange(selectedDate, calendar);
  const dayCount = Math.max(
    1,
    Math.floor((date.getTime() - startDate.getTime()) / 86_400_000) + 1
  );
  return Array.from({ length: dayCount }, (_, index) =>
    addDateOnlyDays(date, -index)
  );
}

export function datesOverlap(
  firstStart: Date,
  firstEnd: Date,
  secondStart: Date,
  secondEnd: Date
): boolean {
  return firstStart <= secondEnd && secondStart <= firstEnd;
}

export function overlapsAnyDateRange(
  startDate: Date,
  endDate: Date,
  periods: readonly { startDate: Date; endDate: Date }[]
): boolean {
  return periods.some((period) =>
    datesOverlap(startDate, endDate, period.startDate, period.endDate)
  );
}

export function getWeekdayName(date: Date): string {
  return [
    "SUNDAY",
    "MONDAY",
    "TUESDAY",
    "WEDNESDAY",
    "THURSDAY",
    "FRIDAY",
    "SATURDAY",
  ][date.getUTCDay()];
}
