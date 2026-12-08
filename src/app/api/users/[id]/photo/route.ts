import { get } from "@vercel/blob";
import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth/session";
import { getWarehouseScope } from "@/lib/rbac/guards";
import { can } from "@/lib/rbac/permissions";
import {
  isManagedProfilePhotoPath,
  PROFILE_PHOTO_MIME_TYPES,
} from "@/lib/staff/profile-photo";
import { env } from "@/lib/env";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const session = await getSession();
  if (!session?.user?.id) {
    return new NextResponse(null, { status: 401 });
  }

  const [caller, target] = await Promise.all([
    db.user.findUnique({
      where: { id: session.user.id },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        phone: true,
        locale: true,
        calendarPref: true,
      },
    }),
    db.user.findUnique({
      where: { id },
      select: {
        id: true,
        role: true,
        image: true,
        userWarehouses: { select: { warehouseId: true } },
        employeeProfile: { select: { warehouseId: true } },
      },
    }),
  ]);

  if (!caller?.isActive) {
    return new NextResponse(null, { status: 401 });
  }
  if (!target) {
    return new NextResponse(null, { status: 404 });
  }

  const isSelf = caller.id === target.id;
  if (!isSelf && !can(caller.role, "user:read")) {
    return new NextResponse(null, { status: 403 });
  }
  if (!isSelf && caller.role !== Role.SYSTEM_ADMIN && target.role === Role.SYSTEM_ADMIN) {
    return new NextResponse(null, { status: 404 });
  }

  if (!isSelf && caller.role !== Role.SYSTEM_ADMIN) {
    const branchScope = await getWarehouseScope(caller);
    if (
      !branchScope.all &&
      (!target.userWarehouses.some(({ warehouseId }) =>
        branchScope.warehouseIds.includes(warehouseId)
      ) ||
        (target.employeeProfile?.warehouseId &&
          !branchScope.warehouseIds.includes(target.employeeProfile.warehouseId)))
    ) {
      return new NextResponse(null, { status: 404 });
    }
  }

  if (!isManagedProfilePhotoPath(target.image, target.id)) {
    return new NextResponse(null, { status: 404 });
  }

  if (target.image.startsWith("data:image/")) {
    const [header, base64Data] = target.image.split(",");
    const mimeMatch = header.match(/^data:(image\/[a-zA-Z0-9.+_-]+);base64$/);
    const contentType = mimeMatch ? mimeMatch[1] : "image/webp";
    const buffer = Buffer.from(base64Data, "base64");
    return new Response(buffer, {
      headers: {
        "Cache-Control": "private, max-age=300",
        "Content-Length": String(buffer.length),
        "Content-Type": contentType,
        "X-Content-Type-Options": "nosniff",
      },
    });
  }

  const photo = await get(target.image, {
    access: "private",
    ...(env.BLOB_READ_WRITE_TOKEN
      ? { token: env.BLOB_READ_WRITE_TOKEN }
      : {}),
  });
  if (!photo || photo.statusCode !== 200) {
    return new NextResponse(null, { status: 404 });
  }
  if (
    !PROFILE_PHOTO_MIME_TYPES.some(
      (contentType) => contentType === photo.blob.contentType
    )
  ) {
    return new NextResponse(null, { status: 415 });
  }

  return new Response(photo.stream, {
    headers: {
      "Cache-Control": "private, max-age=300",
      "Content-Length": String(photo.blob.size),
      "Content-Type": photo.blob.contentType,
      "X-Content-Type-Options": "nosniff",
    },
  });
}
