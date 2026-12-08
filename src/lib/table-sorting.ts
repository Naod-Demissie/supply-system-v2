export type SortDirection = "asc" | "desc";

export function parseSortDirection(
  value: string | undefined,
  fallback: SortDirection = "desc"
): SortDirection {
  return value === "asc" || value === "desc" ? value : fallback;
}

export function parseSortField<const T extends readonly string[]>(
  value: string | undefined,
  allowed: T,
  fallback: T[number]
): T[number] {
  return allowed.find((field) => field === value) ?? fallback;
}
