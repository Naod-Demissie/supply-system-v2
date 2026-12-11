import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireMobileSalesUser } from "@/lib/auth/mobile";
import { completeStockReturn } from "@/features/field-workflow/return-completion";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authResult = await requireMobileSalesUser("return:acknowledge");
  if (authResult.errorResponse) return authResult.errorResponse;
  const { user } = authResult;
  const { id } = await context.params;

  const ret = await db.stockReturn.findUnique({
    where: { id },
    include: { items: { include: { batch: true } } },
  });

  if (!ret) {
    return NextResponse.json(
      { error: "Stock return not found" },
      { status: 404 }
    );
  }
  if (ret.salesUserId !== user.id) {
    return NextResponse.json(
      { error: "Only the assigned sales rep can acknowledge this return" },
      { status: 403 }
    );
  }
  if (ret.status !== "DISCREPANCY" && ret.status !== "COUNTED") {
    return NextResponse.json(
      { error: "Return must be counted before acknowledgement" },
      { status: 409 }
    );
  }

  await db.$transaction(async (tx) => {
    await completeStockReturn(
      tx,
      ret,
      ret.items.map((item) => ({
        productId: item.productId,
        batchId: item.batchId,
        declaredQty: item.declaredQty,
        goodQty: item.goodQty ?? 0,
        damagedQty: item.damagedQty ?? 0,
        expiredQty: item.expiredQty ?? 0,
        unitCost: item.unitCost,
        batch: item.batch,
      })),
      user.id
    );

    await tx.stockReturn.update({
      where: { id: ret.id },
      data: {
        status: "COMPLETED",
        acknowledgedAt: new Date(),
        completedAt: new Date(),
      },
    });
  });

  return NextResponse.json({ success: true });
}
