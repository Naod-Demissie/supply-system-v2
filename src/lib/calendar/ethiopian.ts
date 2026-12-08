/**
 * Pure Julian Day Number (JDN) based Ethiopian Calendar Utilities
 * Reference Epoch: Meskerem 1, 1 EC corresponds to JDN 1724221
 * Ethiopian calendar has 12 months of 30 days each, plus a 13th month (Pagume) of 5 days (6 in leap years).
 * Leap years occur every 4 years when year % 4 === 3.
 */

export interface EthiopianDate {
  year: number;
  month: number; // 1 to 13
  day: number; // 1 to 30 (1 to 5 or 6 for Pagume)
}

const ETHIOPIC_EPOCH = 1724221;

export const ETHIOPIAN_MONTHS = {
  en: [
    "Meskerem",
    "Tikimt",
    "Hidar",
    "Tahsas",
    "Tir",
    "Yakatit",
    "Magabit",
    "Miyazya",
    "Ginbot",
    "Sene",
    "Hamle",
    "Nehase",
    "Pagume",
  ],
  am: [
    "መስከረም",
    "ጥቅምት",
    "ኅዳር",
    "ታኅሣሥ",
    "ጥር",
    "የካቲት",
    "መጋቢት",
    "ሚያዝያ",
    "ግንቦት",
    "ሰኔ",
    "ሐምሌ",
    "ነሐሴ",
    "ጳጉሜ",
  ],
} as const;

export function isEthiopianLeapYear(year: number): boolean {
  return (year % 4 + 4) % 4 === 3;
}

export function gregorianToJDN(year: number, month: number, day: number): number {
  const a = Math.floor((14 - month) / 12);
  const y = year + 4800 - a;
  const m = month + 12 * a - 3;
  return (
    day +
    Math.floor((153 * m + 2) / 5) +
    365 * y +
    Math.floor(y / 4) -
    Math.floor(y / 100) +
    Math.floor(y / 400) -
    32045
  );
}

export function jdnToGregorian(jdn: number): { year: number; month: number; day: number } {
  const a = jdn + 32044;
  const b = Math.floor((4 * a + 3) / 146097);
  const c = a - Math.floor((146097 * b) / 4);
  const d = Math.floor((4 * c + 3) / 1461);
  const e = c - Math.floor((1461 * d) / 4);
  const m = Math.floor((5 * e + 2) / 153);
  const day = e - Math.floor((153 * m + 2) / 5) + 1;
  const month = m + 3 - 12 * Math.floor(m / 10);
  const year = 100 * b + d - 4800 + Math.floor(m / 10);
  return { year, month, day };
}

export function ethiopianToJDN(year: number, month: number, day: number): number {
  return (
    ETHIOPIC_EPOCH +
    365 * (year - 1) +
    Math.floor(year / 4) +
    30 * (month - 1) +
    day -
    1
  );
}

export function jdnToEthiopian(jdn: number): EthiopianDate {
  const days = jdn - ETHIOPIC_EPOCH;
  const cycle4 = Math.floor(days / 1461);
  const remDays = days - cycle4 * 1461;

  let yearIndex: number;
  let dayInYear: number;

  if (remDays < 365) {
    yearIndex = 0;
    dayInYear = remDays;
  } else if (remDays < 730) {
    yearIndex = 1;
    dayInYear = remDays - 365;
  } else if (remDays < 1096) {
    yearIndex = 2;
    dayInYear = remDays - 730;
  } else {
    yearIndex = 3;
    dayInYear = remDays - 1096;
  }

  const year = cycle4 * 4 + yearIndex + 1;
  const month = Math.floor(dayInYear / 30) + 1;
  const day = (dayInYear % 30) + 1;

  return { year, month, day };
}

export function toEthiopian(date: Date): EthiopianDate {
  if (!Number.isFinite(date.getTime())) {
    throw new RangeError("Cannot convert an invalid Gregorian date.");
  }

  // Use UTC date parts for stable conversion
  const gy = date.getUTCFullYear();
  const gm = date.getUTCMonth() + 1;
  const gd = date.getUTCDate();
  const jdn = gregorianToJDN(gy, gm, gd);
  return jdnToEthiopian(jdn);
}

export function fromEthiopian({ year, month, day }: EthiopianDate): Date {
  if (
    !Number.isInteger(year) ||
    year < 1 ||
    !Number.isInteger(month) ||
    month < 1 ||
    month > 13 ||
    !Number.isInteger(day) ||
    day < 1 ||
    day > (month === 13 ? (isEthiopianLeapYear(year) ? 6 : 5) : 30)
  ) {
    throw new RangeError("Invalid Ethiopian calendar date.");
  }

  const jdn = ethiopianToJDN(year, month, day);
  const { year: gy, month: gm, day: gd } = jdnToGregorian(jdn);
  return new Date(Date.UTC(gy, gm - 1, gd, 0, 0, 0, 0));
}

export function formatEthiopian(
  date: Date,
  locale: "en" | "am" = "en",
  style: "short" | "medium" | "long" = "medium"
): string {
  const eth = toEthiopian(date);
  const monthNames = ETHIOPIAN_MONTHS[locale] || ETHIOPIAN_MONTHS.en;
  const monthName = monthNames[eth.month - 1] || `Month ${eth.month}`;

  if (style === "short") {
    const d = eth.day < 10 ? `0${eth.day}` : `${eth.day}`;
    const m = eth.month < 10 ? `0${eth.month}` : `${eth.month}`;
    return `${d}/${m}/${eth.year}`;
  }

  if (style === "long") {
    const d = eth.day < 10 ? `0${eth.day}` : `${eth.day}`;
    return `${d} ${monthName} ${eth.year} EC`;
  }

  return `${eth.day} ${monthName} ${eth.year}`;
}
