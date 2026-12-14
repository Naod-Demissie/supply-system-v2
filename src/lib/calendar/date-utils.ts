import { formatEthiopian } from "./ethiopian";

export interface FormatDateOnlyOptions {
  calendar?: "ETHIOPIAN" | "GREGORIAN";
  locale?: "en" | "am";
  style?: "short" | "medium" | "long";
  includeCalendarLabel?: boolean;
}

export interface FormatEatDateTimeOptions {
  calendar?: "ETHIOPIAN" | "GREGORIAN";
  locale?: "en" | "am";
}

export function getAddisAbabaDateOnly(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Addis_Ababa",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const value = (type: "year" | "month" | "day") =>
    parts.find((part) => part.type === type)?.value;

  return `${value("year")}-${value("month")}-${value("day")}`;
}

export function getAddisAbabaToday(): Date {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Addis_Ababa",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const value = (type: "year" | "month" | "day") =>
    Number(parts.find((part) => part.type === type)?.value);

  return new Date(
    Date.UTC(value("year"), value("month") - 1, value("day"))
  );
}

export function getAddisAbabaTodayDateOnly(): string {
  return getAddisAbabaDateOnly(new Date());
}

export function getAddisAbabaTodayRange(): { start: Date; end: Date } {
  const todayStr = getAddisAbabaTodayDateOnly();
  const start = new Date(`${todayStr}T00:00:00+03:00`);
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
  return { start, end };
}

/**
 * Formats a date-only field (e.g. expiryDate, expenseDate, prescriptionDate)
 * using its UTC date parts to strictly prevent timezone boundary shifts
 * (e.g., preventing 2027-12-31 from becoming 12/30/2027 in timezones west of UTC).
 */
export function formatDateOnly(
  date: Date | string | null | undefined,
  options: FormatDateOnlyOptions = {}
): string {
  if (!date) return "—";

  const d = typeof date === "string" ? new Date(date) : date;
  if (isNaN(d.getTime())) return "—";

  const {
    calendar = "GREGORIAN",
    locale = "en",
    style = "medium",
    includeCalendarLabel = false,
  } = options;

  if (calendar === "ETHIOPIAN") {
    const formatted = formatEthiopian(d, locale, style);
    return includeCalendarLabel ? `${formatted} (E.C.)` : formatted;
  }

  // Stable Gregorian date formatting using UTC parts
  const year = d.getUTCFullYear();
  const month = d.getUTCMonth(); // 0-indexed
  const day = d.getUTCDate();

  const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);

  if (style === "short") {
    const formatted = `${year}-${pad(month + 1)}-${pad(day)}`;
    return includeCalendarLabel ? `${formatted} (G.C.)` : formatted;
  }

  const localeTag =
    locale === "am" ? "am-ET" : "en-US";
  const formatted = new Intl.DateTimeFormat(localeTag, {
    year: "numeric",
    month: "short",
    day: "numeric",
    numberingSystem: "latn",
    timeZone: "UTC",
  }).format(d);
  return includeCalendarLabel ? `${formatted} (G.C.)` : formatted;
}

/**
 * Formats a transaction instant (sale, payment, shift, receipt) consistently
 * in East Africa Time (EAT / UTC+03:00) with explicit timezone annotation.
 * Guarantees that thermal receipts, A4 PDFs, and detail views show the exact same instant.
 */
export function formatEatDateTime(
  date: Date | string | null | undefined,
  includeTimezone = true,
  options: FormatEatDateTimeOptions = {}
): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  if (isNaN(d.getTime())) return "—";

  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Addis_Ababa",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });

  const parts = formatter.formatToParts(d);
  const find = (type: string) => parts.find((p) => p.type === type)?.value || "";
  const dateText = formatDateOnly(
    new Date(
      Date.UTC(
        Number(find("year")),
        Number(find("month")) - 1,
        Number(find("day"))
      )
    ),
    { ...options, style: "short" }
  );
  const str = `${dateText} ${find("hour")}:${find("minute")}:${find("second")}`;
  return includeTimezone ? `${str} EAT` : str;
}

/**
 * Parses report query date strings (YYYY-MM-DD) making the dateTo inclusive of the entire day (23:59:59.999Z)
 * and detecting reversed date ranges.
 */
export function parseReportDateRange(
  dateFromStr?: string | null,
  dateToStr?: string | null
): {
  dateFrom?: Date;
  dateTo?: Date;
  isReversed: boolean;
} {
  let dateFrom: Date | undefined;
  let dateTo: Date | undefined;

  if (dateFromStr && dateFromStr.trim()) {
    dateFrom = new Date(
      dateFromStr.includes("T") ? dateFromStr : `${dateFromStr.trim()}T00:00:00.000Z`
    );
  }

  if (dateToStr && dateToStr.trim()) {
    dateTo = new Date(
      dateToStr.includes("T") ? dateToStr : `${dateToStr.trim()}T23:59:59.999Z`
    );
  }

  const isReversed = !!(dateFrom && dateTo && dateFrom.getTime() > dateTo.getTime());

  return { dateFrom, dateTo, isReversed };
}
