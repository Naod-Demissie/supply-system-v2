import { NextRequest, NextResponse } from "next/server";
import { VisitOutcome } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireMobileSalesUser } from "@/lib/auth/mobile";

const completeVisitSchema = z.object({
  outcome: z.nativeEnum(VisitOutcome),
  notes: z.string().trim().optional(),
  photoUrl: z.string().trim().optional(),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authResult = await requireMobileSalesUser("field:access");
  if (authResult.errorResponse) return authResult.errorResponse;
  const { user } = authResult;
  const { id } = await context.params;

  const body = await request.json().catch(() => null);
  const parsed = completeVisitSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid visit outcome" },
      { status: 400 }
    );
  }

  const visit = await db.visit.findFirst({
    where: { id, userId: user.id },
  });
  if (!visit) {
    return NextResponse.json({ error: "Visit not found" }, { status: 404 });
  }

  await db.visit.update({
    where: { id: visit.id },
    data: {
      outcome: parsed.data.outcome,
      notes: parsed.data.notes || null,
      photoUrl: parsed.data.photoUrl || null,
      checkOutAt: new Date(),
    },
  });

  return NextResponse.json({ success: true });
}
