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
import { sanitizePdfLogoUrl } from "@/lib/pdf/fonts";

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
    select: {
      companyName: true,
      logoDataUrl: true,
      tin: true,
      vatRegistrationNo: true,
      phone: true,
      address: true,
      receiptFooter: true,
    },
  });

  return {
    user,
    calendarPref,
    companyName: setting?.companyName ?? "Supply System",
    logoUrl: sanitizePdfLogoUrl(setting?.logoDataUrl),
    companyTin: setting?.tin,
    vatRegistrationNo: setting?.vatRegistrationNo,
    companyPhone: setting?.phone,
    companyAddress: setting?.address,
    footerText: setting?.receiptFooter,
  };
}

export function buildPdfHttpResponse(
  buffer: Uint8Array | Buffer,
  filename: string,
  request?: NextRequest
) {
  const isDownload = request?.nextUrl.searchParams.get("download") === "1";
  const disposition = isDownload ? "attachment" : "inline";
  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${disposition}; filename="${filename}"`,
    },
  });
}

export async function renderStandardPdfResponse(
  props: StandardDocumentPdfProps,
  filename: string,
  request?: NextRequest
) {
  let resolvedLogoUrl = sanitizePdfLogoUrl(props.logoUrl);
  if (props.logoUrl === undefined) {
    const setting = await db.setting.findUnique({
      where: { id: "singleton" },
      select: { logoDataUrl: true },
    });
    resolvedLogoUrl = sanitizePdfLogoUrl(setting?.logoDataUrl);
  }

  const buffer = await renderToBuffer(
    React.createElement(StandardDocumentPdf, {
      ...props,
      logoUrl: resolvedLogoUrl,
    }) as unknown as React.ReactElement<
      React.ComponentProps<typeof StandardDocumentPdf>
    >
  );
  return buildPdfHttpResponse(buffer, filename, request);
}
