import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireMobileSalesUser } from "@/lib/auth/mobile";

const checkInSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  notes: z.string().trim().optional(),
});

export async function POST(request: NextRequest) {
  const authResult = await requireMobileSalesUser("field:access");
  if (authResult.errorResponse) return authResult.errorResponse;
  const { user } = authResult;

  const body = await request.json().catch(() => null);
  const parsed = checkInSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid check-in payload" },
      { status: 400 }
    );
  }

  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  const existing = await db.fieldDay.findUnique({
    where: { userId_date: { userId: user.id, date: today } },
  });

  if (existing) {
    if (existing.status === "ACTIVE") {
      return NextResponse.json({
        id: existing.id,
        status: existing.status,
        checkInAt: existing.checkInAt.toISOString(),
      });
    }
    return NextResponse.json(
      { error: "Today's field day is already closed" },
      { status: 409 }
    );
  }

  const fieldDay = await db.fieldDay.create({
    data: {
      userId: user.id,
      date: today,
      checkInAt: new Date(),
      checkInLat: parsed.data.lat,
      checkInLng: parsed.data.lng,
      notes: parsed.data.notes || null,
      status: "ACTIVE",
    },
    select: { id: true, status: true, checkInAt: true },
  });

  return NextResponse.json(
    {
      id: fieldDay.id,
      status: fieldDay.status,
      checkInAt: fieldDay.checkInAt.toISOString(),
    },
    { status: 201 }
  );
}
