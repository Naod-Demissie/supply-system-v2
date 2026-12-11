import { NextRequest, NextResponse } from "next/server";
import { getSession, AppUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import { db } from "@/lib/db";
import { Role } from "@prisma/client";
import {
  computeFilteredDistanceMeters,
  kalmanSmoothPings,
} from "@/server/services/tracking.service";

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rawUser = session.user as unknown as Record<string, unknown>;
  const user: AppUser = {
    id: session.user.id,
    name: session.user.name,
    email: session.user.email,
    role: (rawUser.role as Role) ?? Role.SALES,
    isActive: rawUser.isActive !== false,
    locale: (rawUser.locale as string) ?? "en",
    calendarPref: (rawUser.calendarPref as "ETHIOPIAN" | "GREGORIAN") ?? "ETHIOPIAN",
  };

  try {
    requirePermission(user, "tracking:view");

    const userId = request.nextUrl.searchParams.get("userId");
    const dateStr = request.nextUrl.searchParams.get("date");
    if (!userId) {
      return NextResponse.json({ error: "userId is required" }, { status: 400 });
    }

    const targetDate = dateStr ? new Date(`${dateStr}T00:00:00.000Z`) : undefined;
    const fieldDay = await db.fieldDay.findFirst({
      where: {
        userId,
        ...(targetDate ? { date: targetDate } : {}),
      },
      orderBy: { date: "desc" },
      include: {
        user: { select: { id: true, name: true, phone: true } },
        pings: {
          orderBy: { recordedAt: "asc" },
          select: { lat: true, lng: true, accuracy: true, recordedAt: true },
        },
        visits: {
          orderBy: { checkInAt: "asc" },
          include: {
            customer: { select: { businessName: true, code: true } },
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
        user: fieldDay.user,
        date: fieldDay.date.toISOString(),
        status: fieldDay.status,
        distanceMeters: fieldDay.distanceMeters,
        pings: cleanPings.map((p) => ({
          lat: p.lat,
          lng: p.lng,
          accuracy: p.accuracy,
          recordedAt: p.recordedAt.toISOString(),
        })),
        visits: fieldDay.visits.map((v) => ({
          id: v.id,
          customerName: v.customer.businessName,
          outcome: v.outcome,
          lat: v.lat,
          lng: v.lng,
          checkInAt: v.checkInAt.toISOString(),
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
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Forbidden";
    return NextResponse.json({ error: msg }, { status: 403 });
  }
}
