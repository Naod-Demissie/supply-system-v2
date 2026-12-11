import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import { Role } from "@prisma/client";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function ReportsPage() {
  const user = await requireActiveUser();

  requirePermission(user, "report:view");

  if (user.role === Role.STORE_KEEPER) {
    redirect("/reports/valuation");
  }

  redirect("/reports/sales");
}
