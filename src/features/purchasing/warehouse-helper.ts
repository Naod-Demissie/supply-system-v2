import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { AppUser } from "@/lib/auth/session";
import { Role } from "@prisma/client";

export async function getActiveWarehouseId(user: AppUser): Promise<string> {
  const cookieStore = await cookies();
  const warehouseCookie = cookieStore.get("active_warehouse")?.value;

  if (user.role === Role.SYSTEM_ADMIN || user.role === Role.ADMIN || user.role === Role.ACCOUNTANT) {
    if (warehouseCookie) {
      const exists = await db.warehouse.findUnique({
        where: { id: warehouseCookie, isActive: true },
        select: { id: true },
      });
      if (exists) return exists.id;
    }
    const firstBranch = await db.warehouse.findFirst({
      where: { isActive: true },
      orderBy: { name: "asc" },
      select: { id: true },
    });
    return firstBranch?.id || "";
  } else {
    const userWarehouses = await db.userWarehouse.findMany({
      where: { userId: user.id },
      include: { warehouse: { select: { id: true, isActive: true } } },
    });
    const activeAssigned = userWarehouses.filter((ub) => ub.warehouse.isActive);
    if (warehouseCookie && activeAssigned.some((ub) => ub.warehouse.id === warehouseCookie)) {
      return warehouseCookie;
    }
    return activeAssigned[0]?.warehouse.id || "";
  }
}
