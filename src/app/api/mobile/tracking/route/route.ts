import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireMobileSalesUser } from "@/lib/auth/mobile";
import {
  computeFilteredDistanceMeters,
  kalmanSmoothPings,
} from "@/server/services/tracking.service";

export async function GET(request: NextRequest) {
  const authResult = await requireMobileSalesUser("field:access");
  if (authResult.errorResponse) return authResult.errorResponse;
  const { user } = authResult;

  const dateStr = request.nextUrl.searchParams.get("date");
  const targetDate = dateStr ? new Date(`${dateStr}T00:00:00.000Z`) : undefined;

  const fieldDay = await db.fieldDay.findFirst({
    where: {
      userId: user.id,
      ...(targetDate ? { date: targetDate } : {}),
    },
    orderBy: { date: "desc" },
    include: {
      pings: {
        orderBy: { recordedAt: "asc" },
        select: {
          lat: true,
          lng: true,
          accuracy: true,
          speed: true,
          heading: true,
          recordedAt: true,
        },
      },
      visits: {
        orderBy: { checkInAt: "asc" },
        include: {
          customer: {
            select: { id: true, businessName: true, code: true, phone: true },
          },
        },
      },
      sales: {
        where: { status: "COMPLETED" },
        orderBy: { soldAt: "asc" },
        select: {
          id: true,
          number: true,
          total: true,
          paymentMethod: true,
          soldAt: true,
          lat: true,
          lng: true,
          customer: { select: { businessName: true } },
        },
      },
    },
  });

  if (!fieldDay) {
    return NextResponse.json({ fieldDay: null });
  }

  const { accepted: filteredPings } = computeFilteredDistanceMeters(fieldDay.pings);
  const cleanPings = kalmanSmoothPings(filteredPings);

  return NextResponse.json({
    fieldDay: {
      id: fieldDay.id,
      date: fieldDay.date.toISOString(),
      status: fieldDay.status,
      checkInAt: fieldDay.checkInAt.toISOString(),
      checkInLat: fieldDay.checkInLat,
      checkInLng: fieldDay.checkInLng,
      checkOutAt: fieldDay.checkOutAt?.toISOString() ?? null,
      checkOutLat: fieldDay.checkOutLat,
      checkOutLng: fieldDay.checkOutLng,
      distanceMeters: fieldDay.distanceMeters,
      pings: cleanPings.map((p) => ({
        lat: p.lat,
        lng: p.lng,
        accuracy: p.accuracy,
        speed: p.speed,
        heading: p.heading,
        recordedAt: p.recordedAt.toISOString(),
      })),
      visits: fieldDay.visits.map((v) => ({
        id: v.id,
        customerId: v.customer.id,
        customerName: v.customer.businessName,
        customerCode: v.customer.code,
        customerPhone: v.customer.phone,
        outcome: v.outcome,
        lat: v.lat,
        lng: v.lng,
        checkInAt: v.checkInAt.toISOString(),
        checkOutAt: v.checkOutAt?.toISOString() ?? null,
      })),
      sales: fieldDay.sales.map((s) => ({
        id: s.id,
        number: s.number,
        customerName: s.customer.businessName,
        total: s.total.toString(),
        paymentMethod: s.paymentMethod,
        lat: s.lat,
        lng: s.lng,
        soldAt: s.soldAt.toISOString(),
      })),
    },
  });
}
