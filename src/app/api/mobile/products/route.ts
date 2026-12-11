import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireMobileSalesUser } from "@/lib/auth/mobile";

export async function GET(request: NextRequest) {
  const authResult = await requireMobileSalesUser("product:read");
  if (authResult.errorResponse) return authResult.errorResponse;
  const { user } = authResult;

  const search = request.nextUrl.searchParams.get("search")?.trim();
  const categoryId = request.nextUrl.searchParams.get("categoryId")?.trim();

  const [categories, products, van] = await Promise.all([
    db.category.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
    db.product.findMany({
      where: {
        isActive: true,
        ...(categoryId ? { categoryId } : {}),
        ...(search
          ? {
              OR: [
                { name: { contains: search, mode: "insensitive" } },
                { sku: { contains: search, mode: "insensitive" } },
                { brandName: { contains: search, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      orderBy: { name: "asc" },
      include: {
        category: { select: { id: true, name: true } },
        images: { orderBy: { sortOrder: "asc" }, take: 1, select: { url: true } },
        units: {
          orderBy: { factor: "asc" },
          select: {
            id: true,
            name: true,
            factor: true,
            barcode: true,
            isBase: true,
            defaultPrice: true,
          },
        },
      },
    }),
    db.warehouse.findFirst({
      where: { kind: "VAN", ownerUserId: user.id, isActive: true },
      select: {
        stockBatches: {
          where: { quantityOnHand: { gt: 0 } },
          select: { productId: true, quantityOnHand: true },
        },
      },
    }),
  ]);

  const vanStockMap = new Map<string, number>();
  for (const batch of van?.stockBatches ?? []) {
    vanStockMap.set(
      batch.productId,
      (vanStockMap.get(batch.productId) ?? 0) + batch.quantityOnHand
    );
  }

  return NextResponse.json({
    categories,
    products: products.map((p) => ({
      id: p.id,
      name: p.name,
      sku: p.sku,
      brandName: p.brandName,
      size: p.size,
      storageCondition: p.storageCondition,
      description: p.description,
      baseUnitName: p.baseUnitName,
      vatApplicable: p.vatApplicable,
      chargeDelivery: p.chargeDelivery,
      deliveryFee: p.deliveryFee?.toString() ?? "0",
      imageUrl: p.imageUrl ?? p.images[0]?.url ?? null,
      category: p.category,
      vanStockQty: vanStockMap.get(p.id) ?? 0,
      units: p.units.map((u) => ({
        id: u.id,
        name: u.name,
        factor: u.factor,
        barcode: u.barcode,
        isBase: u.isBase,
        defaultPrice: u.defaultPrice.toString(),
      })),
    })),
  });
}
