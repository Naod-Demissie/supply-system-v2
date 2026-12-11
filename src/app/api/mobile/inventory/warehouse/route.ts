import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireMobileSalesUser } from "@/lib/auth/mobile";

export async function GET(request: NextRequest) {
  const authResult = await requireMobileSalesUser("field:access");
  if (authResult.errorResponse) return authResult.errorResponse;

  const warehouseId = request.nextUrl.searchParams.get("warehouseId");
  const search = request.nextUrl.searchParams.get("search")?.trim();

  const warehouses = await db.warehouse.findMany({
    where: { kind: "WAREHOUSE", isActive: true },
    orderBy: { name: "asc" },
    select: { id: true, name: true, code: true },
  });

  const targetId = warehouseId || warehouses[0]?.id;
  if (!targetId) {
    return NextResponse.json({ warehouses: [], batches: [] });
  }

  const batches = await db.stockBatch.findMany({
    where: {
      warehouseId: targetId,
      quantityOnHand: { gt: 0 },
      ...(search
        ? {
            product: {
              name: { contains: search, mode: "insensitive" },
            },
          }
        : {}),
    },
    orderBy: [{ product: { name: "asc" } }, { expiryDate: "asc" }],
    take: 100,
    include: {
      product: {
        select: {
          id: true,
          name: true,
          sku: true,
          baseUnitName: true,
          imageUrl: true,
          images: {
            orderBy: { sortOrder: "asc" },
            take: 1,
            select: { url: true },
          },
        },
      },
    },
  });

  return NextResponse.json({
    warehouses,
    selectedWarehouseId: targetId,
    batches: batches.map((b) => ({
      id: b.id,
      productId: b.productId,
      productName: b.product.name,
      productImageUrl: b.product.imageUrl ?? b.product.images[0]?.url ?? null,
      sku: b.product.sku,
      baseUnitName: b.product.baseUnitName,
      batchNumber: b.batchNumber,
      expiryDate: b.expiryDate.toISOString(),
      quantityOnHand: b.quantityOnHand,
    })),
  });
}
