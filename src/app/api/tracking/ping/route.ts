import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSession, AppUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import { db } from "@/lib/db";
import { Role } from "@prisma/client";
import { computeFilteredDistanceMeters } from "@/server/services/tracking.service";

const pingPayloadSchema = z.object({
  pings: z
    .array(
      z.object({
        lat: z.number().min(-90).max(90),
        lng: z.number().min(-180).max(180),
        accuracy: z.number().optional().nullable(),
        speed: z.number().optional().nullable(),
        heading: z.number().optional().nullable(),
        recordedAt: z.string().optional(),
      })
    )
    .min(1)
    .max(200),
});

const pingRateMap = new Map<string, number[]>();
const PING_RATE_WINDOW_MS = 60_000;
const PING_RATE_MAX = 20;

export async function POST(request: NextRequest) {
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
    if (user.role !== Role.SALES) {
      return NextResponse.json({ error: "Only SALES reps can submit location pings" }, { status: 403 });
    }
    requirePermission(user, "field:access");

    const nowMs = Date.now();
    const recent = (pingRateMap.get(user.id) ?? []).filter((t) => nowMs - t < PING_RATE_WINDOW_MS);
    if (recent.length >= PING_RATE_MAX) {
      return NextResponse.json({ error: "Too many location pings" }, { status: 429 });
    }
    recent.push(nowMs);
    pingRateMap.set(user.id, recent);

    const body = await request.json();
    const parsed = pingPayloadSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid ping payload" },
        { status: 400 }
      );
    }

    const activeDay = await db.fieldDay.findFirst({
      where: { userId: user.id, status: "ACTIVE" },
      orderBy: { checkInAt: "desc" },
    });
    if (!activeDay) {
      return NextResponse.json(
        { error: "No active field day check-in found" },
        { status: 400 }
      );
    }

    const now = new Date();
    const maxFutureMs = now.getTime() + 60_000;
    const minPastMs = Math.max(
      activeDay.checkInAt.getTime() - 60_000,
      now.getTime() - 24 * 60 * 60_000
    );

    const validPings = parsed.data.pings.filter((p) => {
      if (!p.recordedAt) return true;
      const ts = new Date(p.recordedAt).getTime();
      return Number.isFinite(ts) && ts <= maxFutureMs && ts >= minPastMs;
    });

    if (validPings.length === 0) {
      return NextResponse.json(
        { error: "All pings have invalid or stale timestamps" },
        { status: 400 }
      );
    }

    const candidatePings = validPings
      .filter((p) => p.accuracy == null || p.accuracy <= 30)
      .map((p) => ({
        fieldDayId: activeDay.id,
        userId: user.id,
        lat: p.lat,
        lng: p.lng,
        accuracy: p.accuracy ?? null,
        speed: p.speed ?? null,
        heading: p.heading ?? null,
        recordedAt: p.recordedAt ? new Date(p.recordedAt) : now,
      }))
      .sort((a, b) => a.recordedAt.getTime() - b.recordedAt.getTime());

    if (candidatePings.length === 0) {
      return NextResponse.json({
        success: true,
        inserted: 0,
        distanceMeters: activeDay.distanceMeters,
      });
    }

    // O(1) incremental distance: only fetch the single most recent stored ping
    const lastStoredPing = await db.locationPing.findFirst({
      where: {
        fieldDayId: activeDay.id,
        OR: [{ accuracy: null }, { accuracy: { lte: 30 } }],
      },
      select: { lat: true, lng: true, accuracy: true, recordedAt: true },
      orderBy: { recordedAt: "desc" },
    });

    const chain = lastStoredPing
      ? [lastStoredPing, ...candidatePings]
      : candidatePings;
    const { accepted, distanceMeters: deltaMeters } =
      computeFilteredDistanceMeters(chain);

    const pingsToInsert = accepted.filter(
      (p): p is (typeof candidatePings)[number] => "fieldDayId" in p
    );

    if (pingsToInsert.length === 0) {
      return NextResponse.json({
        success: true,
        inserted: 0,
        distanceMeters: activeDay.distanceMeters,
      });
    }

    await db.locationPing.createMany({ data: pingsToInsert });

    const updatedDay = await db.fieldDay.update({
      where: { id: activeDay.id },
      data: {
        lastPingAt: pingsToInsert[pingsToInsert.length - 1].recordedAt,
        ...(deltaMeters > 0
          ? { distanceMeters: { increment: deltaMeters } }
          : {}),
      },
      select: { distanceMeters: true },
    });

    return NextResponse.json({
      success: true,
      inserted: pingsToInsert.length,
      distanceMeters: updatedDay.distanceMeters,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Forbidden";
    return NextResponse.json({ error: msg }, { status: 403 });
  }
}
