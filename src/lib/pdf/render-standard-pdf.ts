import { NextRequest, NextResponse } from "next/server";
import { getSession, AppUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import { Permission } from "@/lib/rbac/permissions";
import { db } from "@/lib/db";
import { Role } from "@prisma/client";
import { renderToBuffer } from "@react-pdf/renderer";
import React from "react";
import {
  StandardDocumentPdf,
  type StandardDocumentPdfProps,
} from "@/components/shared/StandardDocumentPdf";

export async function getPdfRequestContext(
  request: NextRequest,
  permission: Permission
) {
  const session = await getSession();
  if (!session?.user) {
    return { error: new NextResponse("Unauthorized", { status: 401 }) };
  }

  const rawUser = session.user as unknown as Record<string, unknown>;
  const user: AppUser = {
    id: session.user.id,
    name: session.user.name,
    email: session.user.email,
    role: (rawUser.role as Role) ?? Role.SALES,
    isActive: rawUser.isActive !== false,
    phone: rawUser.phone as string | null | undefined,
    locale: (rawUser.locale as string) ?? "en",
    calendarPref:
      (rawUser.calendarPref as "ETHIOPIAN" | "GREGORIAN") ?? "ETHIOPIAN",
  };

  requirePermission(user, permission);

  const calendarCookie = request.cookies.get("supply_calendar")?.value;
  const calendarPref =
    calendarCookie === "ETHIOPIAN" || calendarCookie === "GREGORIAN"
      ? calendarCookie
      : user.calendarPref;

  const setting = await db.setting.findUnique({
    where: { id: "singleton" },
    select: { companyName: true, tin: true, phone: true, receiptFooter: true },
  });

  return {
    user,
    calendarPref,
    companyName: setting?.companyName ?? "Supply System",
    companyTin: setting?.tin,
    companyPhone: setting?.phone,
    footerText: setting?.receiptFooter,
  };
}

export async function renderStandardPdfResponse(
  props: StandardDocumentPdfProps,
  filename: string
) {
  const buffer = await renderToBuffer(
    React.createElement(StandardDocumentPdf, props) as unknown as React.ReactElement<
      React.ComponentProps<typeof StandardDocumentPdf>
    >
  );
  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${filename}"`,
    },
  });
}
