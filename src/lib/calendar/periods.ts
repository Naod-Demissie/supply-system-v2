export function getDecadeStart(year: number): number {
  return Math.max(1, Math.floor(year / 10) * 10);
}

export function getDecadeYears(year: number): number[] {
  const start = getDecadeStart(year);
  return Array.from({ length: 10 }, (_, index) => start + index);
}
