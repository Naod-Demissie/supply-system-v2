import { NextRequest, NextResponse } from "next/server";
import { verifyCronAuth } from "@/features/notifications/cron-auth";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  if (!verifyCronAuth(request)) {
    return new NextResponse("Unauthorized", { status: 401 });
  }

  try {
    const now = new Date();
    const overdueSales = await db.sale.findMany({
      where: {
        status: "COMPLETED",
        amountDue: { gt: 0 },
        dueDate: { lt: now },
      },
      select: {
        id: true,
        number: true,
        amountDue: true,
        customer: { select: { businessName: true, phone: true } },
      },
      take: 100,
    });

    if (overdueSales.length > 0) {
      const dateKey = now.toISOString().slice(0, 10);
      await db.notificationLog.upsert({
        where: { dedupeKey: `OVERDUE_AR_${dateKey}` },
        create: {
          type: "OVERDUE_RECEIVABLES",
          toEmail: "accounting@supply.local",
          subject: `${overdueSales.length} Overdue Credit Invoice(s)`,
          status: "SENT",
          dedupeKey: `OVERDUE_AR_${dateKey}`,
        },
        update: {},
      });
    }

    return NextResponse.json({
      success: true,
      overdueCount: overdueSales.length,
    });
  } catch (error) {
    console.error("Cron overdue-receivables failed:", error);
    return new NextResponse("Internal Server Error", { status: 500 });
  }
}
