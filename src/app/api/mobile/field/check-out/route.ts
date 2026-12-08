import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireMobileSalesUser } from "@/lib/auth/mobile";

const checkOutSchema = z.object({
  fieldDayId: z.string().min(1),
  lat: z.number().min(-90).max(90).optional().nullable(),
  lng: z.number().min(-180).max(180).optional().nullable(),
});

export async function POST(request: NextRequest) {
  const authResult = await requireMobileSalesUser("field:access");
  if (authResult.errorResponse) return authResult.errorResponse;
  const { user } = authResult;

  const body = await request.json().catch(() => null);
  const parsed = checkOutSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid check-out payload" },
      { status: 400 }
    );
  }

  const fieldDay = await db.fieldDay.findFirst({
    where: {
      id: parsed.data.fieldDayId,
      userId: user.id,
      status: "ACTIVE",
    },
  });

  if (!fieldDay) {
    return NextResponse.json(
      { error: "No active field day found" },
      { status: 404 }
    );
  }

  const updated = await db.fieldDay.update({
    where: { id: fieldDay.id },
    data: {
      status: "CLOSED",
      checkOutAt: new Date(),
      checkOutLat: parsed.data.lat ?? null,
      checkOutLng: parsed.data.lng ?? null,
    },
    select: {
      id: true,
      status: true,
      checkOutAt: true,
      distanceMeters: true,
    },
  });

  return NextResponse.json({
    id: updated.id,
    status: updated.status,
    checkOutAt: updated.checkOutAt?.toISOString() ?? null,
    distanceMeters: updated.distanceMeters,
  });
}
