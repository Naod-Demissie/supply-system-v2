import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireMobileSalesUser } from "@/lib/auth/mobile";

export async function GET() {
  const authResult = await requireMobileSalesUser("field:access");
  if (authResult.errorResponse) return authResult.errorResponse;
  const { user } = authResult;

  const profile = await db.user.findUnique({
    where: { id: user.id },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      locale: true,
      calendarPref: true,
      image: true,
    },
  });

  return NextResponse.json({ profile });
}

const updateProfileSchema = z.object({
  name: z.string().trim().min(2).optional(),
  phone: z.string().trim().optional().nullable(),
  locale: z.enum(["en", "am", "om"]).optional(),
  calendarPref: z.enum(["ETHIOPIAN", "GREGORIAN"]).optional(),
  image: z.string().trim().max(2_000_000).optional().nullable(),
});

export async function PATCH(request: NextRequest) {
  const authResult = await requireMobileSalesUser("field:access");
  if (authResult.errorResponse) return authResult.errorResponse;
  const { user } = authResult;

  const body = await request.json().catch(() => null);
  const parsed = updateProfileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid profile update" },
      { status: 400 }
    );
  }

  const updated = await db.user.update({
    where: { id: user.id },
    data: {
      ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
      ...(parsed.data.phone !== undefined ? { phone: parsed.data.phone } : {}),
      ...(parsed.data.locale !== undefined ? { locale: parsed.data.locale } : {}),
      ...(parsed.data.calendarPref !== undefined
        ? { calendarPref: parsed.data.calendarPref }
        : {}),
      ...(parsed.data.image !== undefined ? { image: parsed.data.image } : {}),
    },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      locale: true,
      calendarPref: true,
      image: true,
    },
  });

  return NextResponse.json({ profile: updated });
}
