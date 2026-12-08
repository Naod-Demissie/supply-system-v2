import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { getSession, type AppUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import type { Permission } from "@/lib/rbac/permissions";

export type MobileAuthResult =
  | { user: AppUser; errorResponse?: never }
  | { user?: never; errorResponse: NextResponse };

export async function requireMobileSalesUser(
  permission: Permission = "field:access"
): Promise<MobileAuthResult> {
  const session = await getSession();
  if (!session?.user) {
    return {
      errorResponse: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  const rawUser = session.user as unknown as Record<string, unknown>;
  const user: AppUser = {
    id: session.user.id,
    name: session.user.name,
    email: session.user.email,
    role: (rawUser.role as Role) ?? Role.SALES,
    isActive: rawUser.isActive !== false,
    phone: (rawUser.phone as string | null | undefined) ?? null,
    locale: (rawUser.locale as string) ?? "en",
    calendarPref: (rawUser.calendarPref as "ETHIOPIAN" | "GREGORIAN") ?? "ETHIOPIAN",
    image: (rawUser.image as string | null | undefined) ?? null,
  };

  if (!user.isActive) {
    return {
      errorResponse: NextResponse.json({ error: "Account is inactive" }, { status: 403 }),
    };
  }

  if (user.role !== Role.SALES) {
    return {
      errorResponse: NextResponse.json(
        { error: "Only sales representatives can access mobile field APIs" },
        { status: 403 }
      ),
    };
  }

  try {
    requirePermission(user, permission);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Forbidden";
    return {
      errorResponse: NextResponse.json({ error: message }, { status: 403 }),
    };
  }

  return { user };
}
