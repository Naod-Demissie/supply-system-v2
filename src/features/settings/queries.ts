import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";

export async function getSettings() {
  const user = await requireUser();
  requirePermission(user, "settings:read");

  let setting = await db.setting.findUnique({
    where: { id: "singleton" },
  });

  if (!setting) {
    // If not found, fetch first row or create default singleton
    setting = await db.setting.findFirst();
  }

  return setting;
}
