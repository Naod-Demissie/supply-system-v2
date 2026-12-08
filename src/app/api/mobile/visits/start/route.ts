import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireMobileSalesUser } from "@/lib/auth/mobile";
import { getFieldCustomerWhere } from "@/features/field/customer-scope";

const startVisitSchema = z.object({
  customerId: z.string().min(1),
  lat: z.number().optional().nullable(),
  lng: z.number().optional().nullable(),
});

export async function POST(request: NextRequest) {
  const authResult = await requireMobileSalesUser("field:access");
  if (authResult.errorResponse) return authResult.errorResponse;
  const { user } = authResult;

  const body = await request.json().catch(() => null);
  const parsed = startVisitSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid visit payload" },
      { status: 400 }
    );
  }

  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const fd = await db.fieldDay.findUnique({
    where: { userId_date: { userId: user.id, date: today } },
  });
  if (!fd || fd.status !== "ACTIVE") {
    return NextResponse.json(
      { error: "Please check in to start your shift first" },
      { status: 400 }
    );
  }

  const customer = await db.customer.findFirst({
    where: {
      id: parsed.data.customerId,
      ...(await getFieldCustomerWhere(user.id)),
    },
    select: { id: true, businessName: true },
  });
  if (!customer) {
    return NextResponse.json({ error: "Customer not found" }, { status: 404 });
  }

  const visit = await db.visit.create({
    data: {
      fieldDayId: fd.id,
      userId: user.id,
      customerId: customer.id,
      lat: parsed.data.lat ?? null,
      lng: parsed.data.lng ?? null,
    },
    select: { id: true, checkInAt: true },
  });

  return NextResponse.json(
    {
      id: visit.id,
      customerId: customer.id,
      customerName: customer.businessName,
      checkInAt: visit.checkInAt.toISOString(),
    },
    { status: 201 }
  );
}
