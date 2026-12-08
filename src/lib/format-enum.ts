export const ENUM_LABELS: Record<string, string> = {
  // Locales / Languages
  en: "English",
  am: "አማርኛ (Amharic)",
  // Calendar Preferences
  ETHIOPIAN: "Ethiopian (EC)",
  GREGORIAN: "Gregorian (GC)",

  // User Roles
  SYSTEM_ADMIN: "System Admin",
  ADMIN: "Admin",
  ACCOUNTANT: "Accountant",
  STORE_KEEPER: "Store Keeper",
  SALES: "Sales Rep",
  CUSTOMER: "Customer",

  // Payment Methods
  CASH: "Cash",
  BANK_TRANSFER: "Bank Transfer",
  CREDIT: "Credit",
  OTHER: "Other",

  // Sales channels
  ONLINE: "Online",
  FIELD: "Field",
  OFFICE: "Office",

  // General Statuses
  ACTIVE: "Active",
  INACTIVE: "Inactive",
  PENDING: "Pending",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
  DRAFT: "Draft",
  SUBMITTED: "Submitted",
  PAID: "Paid",
  PARTIAL: "Partially Paid",
  OVERDUE: "Overdue",
  CLOSED: "Closed",
  SUSPENDED: "Suspended",
  VOIDED: "Voided",

  // Purchasing Statuses
  ORDERED: "Ordered",
  RECEIVED: "Received",
  PARTIALLY_RECEIVED: "Partially Received",

  // Attendance Statuses
  PRESENT: "Present",
  ABSENT: "Absent",
  ON_LEAVE: "On Leave",
  DAY_OFF: "Day Off",
  NO_RECORD: "No Record",

  // Days of Week
  MONDAY: "Monday",
  TUESDAY: "Tuesday",
  WEDNESDAY: "Wednesday",
  THURSDAY: "Thursday",
  FRIDAY: "Friday",
  SATURDAY: "Saturday",
  SUNDAY: "Sunday",

};

export function formatEnumValue(value: unknown): string {
  if (value === null || value === undefined || value === "") return "";
  if (typeof value === "string") {
    if (ENUM_LABELS[value]) return ENUM_LABELS[value];
    // Convert SNAKE_CASE or camelCase to Capitalized Words if not directly mapped
    return value
      .replace(/[_-]/g, " ")
      .toLowerCase()
      .replace(/\b\w/g, (char) => char.toUpperCase());
  }
  return String(value);
}
