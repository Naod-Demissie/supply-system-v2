import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "./auth";
import { Role } from "@prisma/client";

export interface AppUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  isActive: boolean;
  phone?: string | null;
  locale: string;
  calendarPref: "ETHIOPIAN" | "GREGORIAN";
  image?: string | null;
}

export const getSession = cache(async () => {
  try {
    const reqHeaders = await headers();
    return await auth.api.getSession({
      headers: reqHeaders,
    });
  } catch {
    return null;
  }
});

export async function requireUser(): Promise<AppUser> {
  const session = await getSession();
  if (!session || !session.user) {
    redirect("/login");
  }

  const user = session.user as unknown as Record<string, unknown>;

  return {
    id: user.id as string,
    name: user.name as string,
    email: user.email as string,
    role: (user.role as Role) ?? Role.SALES,
    isActive: user.isActive !== false,
    phone: user.phone as string | null | undefined,
    locale: (user.locale as string) ?? "en",
    calendarPref: (user.calendarPref as "ETHIOPIAN" | "GREGORIAN") ?? "ETHIOPIAN",
    image: (user.image as string | null | undefined) ?? null,
  };
}

export async function requireActiveUser(): Promise<AppUser> {
  const user = await requireUser();
  if (!user.isActive) {
    redirect("/en/login?error=inactive");
  }
  if (user.role === Role.CUSTOMER) {
    redirect("/en/account");
  }
  return user;
}
