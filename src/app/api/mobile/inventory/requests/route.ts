import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireMobileSalesUser } from "@/lib/auth/mobile";
import { createStockRequestSchema } from "@/features/field-workflow/schemas";
import { getNextSequenceNumber } from "@/lib/sequences";

export async function GET() {
  const authResult = await requireMobileSalesUser("request:create");
  if (authResult.errorResponse) return authResult.errorResponse;

  const products = await db.product.findMany({
    where: { isActive: true },
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      sku: true,
      imageUrl: true,
      baseUnitName: true,
      units: {
        orderBy: { factor: "asc" },
        select: { id: true, name: true, factor: true },
      },
    },
  });

  return NextResponse.json({ products });
}

export async function POST(request: NextRequest) {
  const authResult = await requireMobileSalesUser("request:create");
  if (authResult.errorResponse) return authResult.errorResponse;
  const { user } = authResult;

  const body = await request.json().catch(() => null);
  const parsed = createStockRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid stock request" },
      { status: 400 }
    );
  }

  const van = await db.warehouse.findFirst({
    where: { kind: "VAN", ownerUserId: user.id, isActive: true },
    select: { id: true, code: true },
  });
  if (!van) {
    return NextResponse.json(
      { error: "No active van assigned to your account" },
      { status: 400 }
    );
  }

  const productIds = [...new Set(parsed.data.items.map((i) => i.productId))];
  const unitIds = [...new Set(parsed.data.items.map((i) => i.productUnitId))];

  const [products, productUnits] = await Promise.all([
    db.product.findMany({
      where: { id: { in: productIds }, isActive: true },
      select: { id: true },
    }),
    db.productUnit.findMany({
      where: { id: { in: unitIds } },
      select: { id: true, productId: true, factor: true },
    }),
  ]);

  if (products.length !== productIds.length) {
    return NextResponse.json(
      { error: "All requested products must be active" },
      { status: 400 }
    );
  }

  const unitsById = new Map(productUnits.map((u) => [u.id, u]));
  for (const item of parsed.data.items) {
    const unit = unitsById.get(item.productUnitId);
    if (!unit || unit.productId !== item.productId || unit.factor < 1) {
      return NextResponse.json(
        { error: "Selected unit does not belong to product" },
        { status: 400 }
      );
    }
  }

  const created = await db.$transaction(async (tx) => {
    const number = await getNextSequenceNumber(tx, {
      warehouseId: van.id,
      branchCode: van.code,
      docType: "REQ",
    });

    return tx.stockRequest.create({
      data: {
        number,
        salesUserId: user.id,
        notes: parsed.data.notes || null,
        items: {
          create: parsed.data.items.map((i) => ({
            productId: i.productId,
            productUnitId: i.productUnitId,
            quantity: i.quantity,
          })),
        },
      },
      select: { id: true, number: true },
    });
  });

  return NextResponse.json(
    { success: true, id: created.id, number: created.number },
    { status: 201 }
  );
}
