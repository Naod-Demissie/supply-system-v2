import { NextRequest, NextResponse } from "next/server";
import { verifyCronAuth } from "@/features/notifications/cron-auth";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  if (!verifyCronAuth(request)) {
    return new NextResponse("Unauthorized", { status: 401 });
  }

  try {
    const setting = await db.setting.findUnique({
      where: { id: "singleton" },
      select: { retentionDays: true },
    });
    const retentionDays = setting?.retentionDays ?? 90;
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - retentionDays);

    const deleted = await db.locationPing.deleteMany({
      where: { recordedAt: { lt: cutoff } },
    });

    return NextResponse.json({
      success: true,
      retentionDays,
      deletedCount: deleted.count,
    });
  } catch (error) {
    console.error("Cron tracking-cleanup failed:", error);
    return new NextResponse("Internal Server Error", { status: 500 });
  }
}
