import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import { Role } from "@prisma/client";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

interface ReportsIndexProps {
  params: Promise<{
    locale: "en" | "am";
  }>;
}

export default async function ReportsPage({ params }: ReportsIndexProps) {
  const user = await requireActiveUser();
  const { locale } = await params;

  requirePermission(user, "report:view");

  if (user.role === Role.STORE_KEEPER) {
    redirect(`/${locale}/reports/valuation`);
  }

  redirect(`/${locale}/reports/sales`);
}
