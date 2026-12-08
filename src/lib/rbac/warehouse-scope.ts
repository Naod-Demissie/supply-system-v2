export function getEffectiveWarehouseIds(
  assignedWarehouseIds: readonly string[],
  employeeWarehouseId?: string | null
): string[] {
  return Array.from(
    new Set([
      ...assignedWarehouseIds,
      ...(employeeWarehouseId ? [employeeWarehouseId] : []),
    ])
  );
}

export function canAccessWarehouseScope(
  scope: { all: true } | { all: false; warehouseIds: readonly string[] },
  targetWarehouseIds: readonly string[]
): boolean {
  return (
    scope.all ||
    targetWarehouseIds.some((warehouseId) => scope.warehouseIds.includes(warehouseId))
  );
}
