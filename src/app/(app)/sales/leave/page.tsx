import { redirect } from "next/navigation";
import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";

export default async function SalesLeavePage({ }: {
  params: Promise<{ locale: "en" | "am" }>;
}) {
  const user = await requireActiveUser();
  requirePermission(user, "leave:read");
  redirect("/profile?tab=leave");
}
