import { NextRequest, NextResponse } from "next/server";
import { verifyCronAuth } from "@/features/notifications/cron-auth";
import { processLowStockAlerts } from "@/features/notifications/low-stock-alerts";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  if (!verifyCronAuth(request)) {
    return new NextResponse("Unauthorized", { status: 401 });
  }

  try {
    const result = await processLowStockAlerts();
    return NextResponse.json(result);
  } catch (error) {
    console.error("Cron low-stock failed:", error);
    return new NextResponse("Internal Server Error", { status: 500 });
  }
}
