const KNOWN_LEAVE_TYPES = new Set([
  "Annual",
  "Sick",
  "Unpaid",
  "Maternity",
  "Paternity",
  "Compassionate",
]);

export function getLocalizedLeaveTypeName(
  type: { name: string; shortCode?: string } | null | undefined,
  t: (key: string) => string
): string {
  if (!type?.name) return "";
  const matchedKey = Array.from(KNOWN_LEAVE_TYPES).find(
    (k) => k.toLowerCase() === type.name.trim().toLowerCase()
  );
  if (matchedKey) {
    try {
      const byName = t(`leaveTypeNames.${matchedKey}`);
      if (byName && !byName.includes("leaveTypeNames.")) return byName;
    } catch {
      // fallback to original name
    }
  }
  return type.name;
}
