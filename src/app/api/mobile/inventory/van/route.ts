import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireMobileSalesUser } from "@/lib/auth/mobile";

export async function GET() {
  const authResult = await requireMobileSalesUser("field:access");
  if (authResult.errorResponse) return authResult.errorResponse;
  const { user } = authResult;

  const [van, issues, returns, requests, warehouses] = await Promise.all([
    db.warehouse.findFirst({
      where: { kind: "VAN", ownerUserId: user.id, isActive: true },
      include: {
        stockBatches: {
          where: { quantityOnHand: { gt: 0 } },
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
          orderBy: { expiryDate: "asc" },
        },
      },
    }),
    db.stockIssue.findMany({
      where: { salesUserId: user.id },
      orderBy: { createdAt: "desc" },
      take: 25,
      include: {
        warehouse: { select: { id: true, name: true } },
        items: {
          include: {
            product: {
              select: {
                id: true,
                name: true,
                baseUnitName: true,
                imageUrl: true,
                images: {
                  orderBy: { sortOrder: "asc" },
                  take: 1,
                  select: { url: true },
                },
              },
            },
            batch: { select: { batchNumber: true, expiryDate: true } },
          },
        },
      },
    }),
    db.stockReturn.findMany({
      where: { salesUserId: user.id },
      orderBy: { createdAt: "desc" },
      take: 25,
      include: {
        warehouse: { select: { id: true, name: true } },
        _count: { select: { items: true } },
        items: {
          include: {
            product: {
              select: {
                id: true,
                name: true,
                baseUnitName: true,
                imageUrl: true,
                images: {
                  orderBy: { sortOrder: "asc" },
                  take: 1,
                  select: { url: true },
                },
              },
            },
            batch: { select: { batchNumber: true, expiryDate: true } },
          },
        },
      },
    }),
    db.stockRequest.findMany({
      where: { salesUserId: user.id },
      orderBy: { createdAt: "desc" },
      take: 25,
      include: {
        items: {
          include: {
            product: { select: { id: true, name: true } },
            productUnit: { select: { id: true, name: true, factor: true } },
          },
        },
      },
    }),
    db.warehouse.findMany({
      where: { kind: "WAREHOUSE", isActive: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true, code: true },
    }),
  ]);

  const lastCompletedReturn = await db.stockReturn.findFirst({
    where: { salesUserId: user.id, status: "COMPLETED" },
    orderBy: { completedAt: "desc" },
    select: { completedAt: true },
  });

  const soldRows = van
    ? await db.saleItem.groupBy({
        by: ["batchId", "productId"],
        where: {
          sale: {
            warehouseId: van.id,
            status: "COMPLETED",
            ...(lastCompletedReturn?.completedAt
              ? { soldAt: { gt: lastCompletedReturn.completedAt } }
              : {}),
          },
        },
        _sum: { baseQuantity: true },
      })
    : [];

  const soldByBatch = new Map<string, number>();
  for (const row of soldRows) {
    soldByBatch.set(row.batchId, row._sum.baseQuantity ?? 0);
  }

  return NextResponse.json({
    van: van
      ? {
          id: van.id,
          name: van.name,
          code: van.code,
          batches: van.stockBatches.map((b) => ({
            id: b.id,
            productId: b.productId,
            productName: b.product.name,
            productImageUrl: b.product.imageUrl ?? b.product.images[0]?.url ?? null,
            sku: b.product.sku,
            baseUnitName: b.product.baseUnitName,
            batchNumber: b.batchNumber,
            expiryDate: b.expiryDate.toISOString(),
            quantityOnHand: b.quantityOnHand,
            soldQuantity: soldByBatch.get(b.id) ?? 0,
            unitCost: b.unitCost.toString(),
          })),
        }
      : null,
    issues: issues.map((issue) => ({
      id: issue.id,
      number: issue.number,
      status: issue.status,
      warehouseName: issue.warehouse.name,
      createdAt: issue.createdAt.toISOString(),
      notes: issue.notes,
      items: issue.items
        .filter((item) => !item.isDraft)
        .map((item) => ({
          id: item.id,
          productId: item.productId,
          productName: item.product.name,
          productImageUrl:
            item.product.imageUrl ?? item.product.images[0]?.url ?? null,
          baseUnitName: item.product.baseUnitName,
          batchNumber: item.batch?.batchNumber ?? "—",
          quantity: item.quantity,
          receivedQty: item.receivedQty,
        })),
    })),
    returns: returns.map((ret) => ({
      id: ret.id,
      number: ret.number,
      status: ret.status,
      warehouseName: ret.warehouse.name,
      itemCount: ret._count.items,
      createdAt: ret.createdAt.toISOString(),
      countedAt: ret.countedAt?.toISOString() ?? null,
      acknowledgedAt: ret.acknowledgedAt?.toISOString() ?? null,
      notes: ret.notes,
      items: ret.items.map((item) => ({
        id: item.id,
        productId: item.productId,
        productName: item.product.name,
        productImageUrl:
          item.product.imageUrl ?? item.product.images[0]?.url ?? null,
        baseUnitName: item.product.baseUnitName,
        batchNumber: item.batch.batchNumber,
        declaredQty: item.declaredQty,
        goodQty: item.goodQty,
        damagedQty: item.damagedQty,
        expiredQty: item.expiredQty,
      })),
    })),
    requests: requests.map((req) => ({
      id: req.id,
      number: req.number,
      status: req.status,
      notes: req.notes,
      createdAt: req.createdAt.toISOString(),
      items: req.items.map((item) => ({
        id: item.id,
        productName: item.product.name,
        unitName: item.productUnit.name,
        quantity: item.quantity,
      })),
    })),
    warehouses,
  });
}
