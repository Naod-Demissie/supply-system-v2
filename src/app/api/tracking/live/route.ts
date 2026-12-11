import { NextResponse } from "next/server";
import { getSession, AppUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import { db } from "@/lib/db";
import { Role } from "@prisma/client";
import { getProfilePhotoRouteUrl } from "@/lib/staff/profile-photo";

export async function GET() {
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

    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);

    const salesUsers = await db.user.findMany({
      where: { role: Role.SALES, isActive: true },
      select: {
        id: true,
        name: true,
        image: true,
        phone: true,
        fieldDays: {
          where: {
            OR: [{ status: "ACTIVE" }, { date: { gte: today } }],
          },
          include: {
            pings: {
              where: {
                OR: [{ accuracy: null }, { accuracy: { lte: 30 } }],
              },
              orderBy: { recordedAt: "desc" },
              take: 1,
            },
            _count: { select: { visits: true, sales: true } },
          },
          orderBy: { checkInAt: "desc" },
          take: 1,
        },
      },
      orderBy: { name: "asc" },
    });

    const userIds = salesUsers.map((u) => u.id);
    const vans =
      userIds.length > 0
        ? await db.warehouse.findMany({
            where: { kind: "VAN", isActive: true, ownerUserId: { in: userIds } },
            select: { ownerUserId: true, name: true, code: true },
          })
        : [];
    const vanByOwner = new Map(vans.map((v) => [v.ownerUserId, `${v.name} (${v.code})`]));

    const statusOrder: Record<string, number> = {
      ACTIVE: 0,
      COMPLETED: 1,
      OFF_DUTY: 2,
    };

    const reps = salesUsers
      .map((u) => {
        const fd = u.fieldDays[0];
        const latest = fd?.pings[0];
        const status = fd?.status ?? "OFF_DUTY";
        return {
          fieldDayId: fd?.id ?? null,
          userId: u.id,
          name: u.name,
          photoUrl: getProfilePhotoRouteUrl(u.id, u.image),
          phone: u.phone,
          vanName: vanByOwner.get(u.id) ?? null,
          status,
          checkInAt: fd?.checkInAt.toISOString() ?? null,
          lastPingAt: fd?.lastPingAt?.toISOString() ?? null,
          distanceMeters: fd?.distanceMeters ?? 0,
          visitsCount: fd?._count.visits ?? 0,
          salesCount: fd?._count.sales ?? 0,
          lat: latest?.lat ?? fd?.checkInLat ?? null,
          lng: latest?.lng ?? fd?.checkInLng ?? null,
        };
      })
      .sort((a, b) => (statusOrder[a.status] ?? 9) - (statusOrder[b.status] ?? 9));

    const fieldDayIds = salesUsers
      .map((u) => u.fieldDays[0]?.id)
      .filter((id): id is string => Boolean(id));

    const pinnedSales =
      fieldDayIds.length > 0
        ? await db.sale.findMany({
            where: {
              fieldDayId: { in: fieldDayIds },
              status: "COMPLETED",
              lat: { not: null },
              lng: { not: null },
            },
            orderBy: { soldAt: "desc" },
            select: {
              id: true,
              number: true,
              total: true,
              paymentMethod: true,
              soldAt: true,
              lat: true,
              lng: true,
              soldById: true,
              customer: { select: { businessName: true } },
              soldBy: { select: { name: true } },
            },
          })
        : [];

    return NextResponse.json({
      reps,
      sales: pinnedSales.map((s) => ({
        id: s.id,
        number: s.number,
        customerName: s.customer.businessName,
        soldById: s.soldById,
        soldByName: s.soldBy.name,
        total: s.total.toString(),
        paymentMethod: s.paymentMethod,
        soldAt: s.soldAt.toISOString(),
        lat: s.lat!,
        lng: s.lng!,
      })),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Forbidden";
    return NextResponse.json({ error: msg }, { status: 403 });
  }
}
