import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireMobileSalesUser } from "@/lib/auth/mobile";
import { getNextSequenceNumber } from "@/lib/sequences";

const createReturnSchema = z.object({
  warehouseId: z.string().min(1).optional(),
  notes: z.string().trim().optional(),
  items: z
    .array(
      z.object({
        batchId: z.string().min(1),
        declaredQty: z.coerce.number().int().min(1),
      })
    )
    .min(1),
});

export async function POST(request: NextRequest) {
  const authResult = await requireMobileSalesUser("return:create");
  if (authResult.errorResponse) return authResult.errorResponse;
  const { user } = authResult;

  const body = await request.json().catch(() => null);
  const parsed = createReturnSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid stock return payload" },
      { status: 400 }
    );
  }

  const [van, explicitWh, latestIssue] = await Promise.all([
    db.warehouse.findFirst({
      where: { kind: "VAN", ownerUserId: user.id, isActive: true },
      select: { id: true, code: true },
    }),
    parsed.data.warehouseId
      ? db.warehouse.findFirst({
          where: {
            id: parsed.data.warehouseId,
            kind: "WAREHOUSE",
            isActive: true,
          },
          select: { id: true },
        })
      : Promise.resolve(null),
    !parsed.data.warehouseId
      ? db.stockIssue.findFirst({
          where: { salesUserId: user.id },
          orderBy: { createdAt: "desc" },
          select: { warehouseId: true },
        })
      : Promise.resolve(null),
  ]);

  const destWh =
    explicitWh ??
    (latestIssue
      ? await db.warehouse.findFirst({
          where: { id: latestIssue.warehouseId, kind: "WAREHOUSE", isActive: true },
          select: { id: true },
        })
      : null) ??
    (await db.warehouse.findFirst({
      where: { kind: "WAREHOUSE", isActive: true },
      orderBy: { createdAt: "asc" },
      select: { id: true },
    }));

  if (!van) {
    return NextResponse.json(
      { error: "No active van assigned to your account" },
      { status: 400 }
    );
  }
  if (!destWh) {
    return NextResponse.json(
      { error: "Valid destination warehouse is required" },
      { status: 400 }
    );
  }

  const batchIds = parsed.data.items.map((i) => i.batchId);
  const batches = await db.stockBatch.findMany({
    where: { id: { in: batchIds }, warehouseId: van.id },
  });
  const batchMap = new Map(batches.map((b) => [b.id, b]));

  for (const item of parsed.data.items) {
    const b = batchMap.get(item.batchId);
    if (!b || b.quantityOnHand < item.declaredQty) {
      return NextResponse.json(
        { error: "Insufficient van stock for return" },
        { status: 400 }
      );
    }
  }

  const ret = await db.$transaction(async (tx) => {
    const number = await getNextSequenceNumber(tx, {
      warehouseId: van.id,
      branchCode: van.code,
      docType: "RET",
    });

    return tx.stockReturn.create({
      data: {
        number,
        vanWarehouseId: van.id,
        warehouseId: destWh.id,
        salesUserId: user.id,
        status: "SUBMITTED",
        notes: parsed.data.notes || null,
        items: {
          create: parsed.data.items.map((i) => {
            const b = batchMap.get(i.batchId)!;
            return {
              productId: b.productId,
              batchId: b.id,
              declaredQty: i.declaredQty,
              unitCost: b.unitCost,
            };
          }),
        },
      },
      select: { id: true, number: true },
    });
  });

  return NextResponse.json(
    { success: true, id: ret.id, number: ret.number },
    { status: 201 }
  );
}
