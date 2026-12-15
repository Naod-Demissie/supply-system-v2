import { db } from "@/lib/db";
import { Prisma } from "@prisma/client";

function omitUnitCost<T extends { unitCost?: unknown }>(
  item: T
): Omit<T, "unitCost"> {
  const clone = { ...item };
  delete clone.unitCost;
  return clone;
}

export interface BranchInventoryFilter {
  search?: string;
  categoryId?: string;
  status?: "inStock" | "lowStock" | "outOfStock";
  storage?: "AMBIENT" | "COOL_DRY" | "REFRIGERATED" | "FROZEN";
  page?: number;
  pageSize?: number;
  isCashier?: boolean;
  sortBy?: string;
  sortDirection?: "asc" | "desc";
}

export async function getWarehouseInventoryOverview(
  warehouseId: string,
  isCashier = false
) {
  if (!warehouseId) {
    return {
      totalTracked: 0,
      branchTotalValuation: null,
      lowStockCount: 0,
      outOfStockCount: 0,
      expiringCount: 0,
    };
  }

  const [products, warehouseProducts, batchGroups, valuationRows] =
    await Promise.all([
      db.product.findMany({
        where: { isActive: true },
        select: {
          id: true,
          expiryAlertDays: true,
        },
      }),
      db.warehouseProduct.findMany({
        where: { warehouseId },
        select: { productId: true, reorderLevel: true },
      }),
      db.stockBatch.groupBy({
        by: ["productId"],
        where: { warehouseId, quantityOnHand: { gt: 0 } },
        _sum: { quantityOnHand: true },
        _min: { expiryDate: true },
      }),
      isCashier
        ? Promise.resolve([])
        : db.$queryRaw<Array<{ valuation: string }>>`
            SELECT COALESCE(SUM("unitCost" * "quantityOnHand"), 0)::text AS valuation
            FROM "StockBatch"
            WHERE "warehouseId" = ${warehouseId} AND "quantityOnHand" > 0
          `,
    ]);

  const now = new Date();
  const valuation = new Prisma.Decimal(valuationRows[0]?.valuation ?? 0);
  let lowStockCount = 0;
  let outOfStockCount = 0;
  let expiringCount = 0;

  const reorderMap = new Map<string, number>();
  for (const wp of warehouseProducts) {
    reorderMap.set(wp.productId, wp.reorderLevel);
  }

  const batchByProduct = new Map<
    string,
    { totalOnHand: number; earliestExpiry: Date | null }
  >();
  for (const group of batchGroups) {
    batchByProduct.set(group.productId, {
      totalOnHand: group._sum.quantityOnHand ?? 0,
      earliestExpiry: group._min.expiryDate ?? null,
    });
  }

  for (const product of products) {
    const reorderLevel = reorderMap.get(product.id) ?? 0;
    const alertThreshold = new Date(
      now.getTime() + (product.expiryAlertDays ?? 90) * 24 * 60 * 60 * 1000
    );
    const summary = batchByProduct.get(product.id);
    const totalOnHand = summary?.totalOnHand ?? 0;
    const earliestExpiry = summary?.earliestExpiry;

    if (reorderLevel > 0 && totalOnHand <= reorderLevel) {
      lowStockCount += 1;
    }
    if (totalOnHand === 0) {
      outOfStockCount += 1;
    }
    if (earliestExpiry && earliestExpiry <= alertThreshold) {
      expiringCount += 1;
    }
  }

  return {
    totalTracked: products.length,
    branchTotalValuation: isCashier ? null : valuation.toFixed(2),
    lowStockCount,
    outOfStockCount,
    expiringCount,
  };
}

export async function getWarehouseInventory(
  warehouseId: string,
  filter: BranchInventoryFilter = {}
) {
  const {
    search,
    categoryId,
    status,
    storage,
    page = 1,
    pageSize = 20,
    isCashier = false,
    sortBy,
    sortDirection = "asc",
  } = filter;

  const whereProduct: Prisma.ProductWhereInput = {
    isActive: true,
  };

  if (categoryId) {
    whereProduct.categoryId = categoryId;
  }

  if (storage === "REFRIGERATED" || storage === "FROZEN" || storage === "COOL_DRY" || storage === "AMBIENT") {
    whereProduct.storageCondition = storage;
  }

  if (search && search.trim() !== "") {
    const q = search.trim();
    whereProduct.OR = [
      { name: { contains: q, mode: "insensitive" } },
      { brandName: { contains: q, mode: "insensitive" } },
      { sku: { contains: q, mode: "insensitive" } },
      {
        units: {
          some: {
            barcode: { contains: q, mode: "insensitive" },
          },
        },
      },
    ];
  }

  // Get matching products with their batches in this warehouse
  const products = await db.product.findMany({
    where: whereProduct,
    include: {
      category: { select: { id: true, name: true } },
      units: {
        orderBy: { factor: "asc" },
        select: {
          id: true,
          name: true,
          factor: true,
          isBase: true,
          defaultPrice: true,
        },
      },
      warehouseProducts: {
        where: { warehouseId },
        select: { reorderLevel: true, isListed: true },
      },
      stockBatches: {
        where: { warehouseId, quantityOnHand: { gt: 0 } },
        select: {
          id: true,
          batchNumber: true,
          expiryDate: true,
          quantityOnHand: true,
          unitCost: !isCashier,
          receivedAt: true,
        },
        orderBy: { expiryDate: "asc" },
      },
    },
    orderBy: { name: "asc" },
  });

  const now = new Date();
  const defaultAlertDays = 90;

  // Process inventory summaries
  const summaries = products.map((p) => {
    const reorderLevel = p.warehouseProducts[0]?.reorderLevel ?? 0;
    const isListed = p.warehouseProducts[0]?.isListed ?? true;
    const alertDays = p.expiryAlertDays ?? defaultAlertDays;
    const alertThreshold = new Date(
      now.getTime() + alertDays * 24 * 60 * 60 * 1000
    );

    let totalOnHand = 0;
    let nonExpiredOnHand = 0;
    let nearestExpiry: Date | null = null;
    let hasExpired = false;
    let hasExpiringSoon = false;
    let totalValuation = new Prisma.Decimal(0);

    for (const batch of p.stockBatches) {
      totalOnHand += batch.quantityOnHand;
      const isBatchExpired = batch.expiryDate < now;

      if (!isBatchExpired) {
        nonExpiredOnHand += batch.quantityOnHand;
        if (!nearestExpiry || batch.expiryDate < nearestExpiry) {
          nearestExpiry = batch.expiryDate;
        }
        if (batch.expiryDate <= alertThreshold) {
          hasExpiringSoon = true;
        }
      } else {
        hasExpired = true;
      }

      if (!isCashier && "unitCost" in batch && batch.unitCost) {
        const batchValue = (batch.unitCost as Prisma.Decimal).mul(
          batch.quantityOnHand
        );
        totalValuation = totalValuation.add(batchValue);
      }
    }

    let stockStatus: "inStock" | "lowStock" | "outOfStock" = "inStock";
    if (totalOnHand === 0) {
      stockStatus = "outOfStock";
    } else if (reorderLevel > 0 && totalOnHand <= reorderLevel) {
      stockStatus = "lowStock";
    }

    let expiryStatus: "ok" | "expiringSoon" | "expired" = "ok";
    if (hasExpired && nonExpiredOnHand === 0) {
      expiryStatus = "expired";
    } else if (hasExpiringSoon || hasExpired) {
      expiryStatus = "expiringSoon";
    }

    return {
      product: {
        id: p.id,
        name: p.name,
        brandName: p.brandName,
        imageUrl: p.imageUrl,
        size: p.size,
        baseUnitName: p.baseUnitName,
        storageCondition: p.storageCondition,
        category: p.category,
        units: p.units,
      },
      reorderLevel,
      isListed,
      totalOnHand,
      nonExpiredOnHand,
      batchCount: p.stockBatches.length,
      nearestExpiry,
      stockStatus,
      expiryStatus,
      valuation: isCashier ? null : totalValuation.toFixed(2),
    };
  });

  // Filter by stockStatus if specified
  const filtered = status
    ? summaries.filter((s) => s.stockStatus === status)
    : summaries;

  let sorted = filtered;
  if (sortBy) {
    sorted = [...filtered].sort((a, b) => {
      let valA: unknown;
      let valB: unknown;

      switch (sortBy) {
        case "product":
          valA = a.product.name;
          valB = b.product.name;
          break;
        case "category":
          valA = a.product.category?.name ?? "";
          valB = b.product.category?.name ?? "";
          break;
        case "onHand":
        case "totalOnHand":
          valA = a.totalOnHand;
          valB = b.totalOnHand;
          break;
        case "batches":
        case "batchCount":
          valA = a.batchCount;
          valB = b.batchCount;
          break;
        case "nearestExpiry":
          valA = a.nearestExpiry ? a.nearestExpiry.getTime() : Infinity;
          valB = b.nearestExpiry ? b.nearestExpiry.getTime() : Infinity;
          break;
        case "status":
          valA = a.stockStatus;
          valB = b.stockStatus;
          break;
        case "valuation":
          valA = a.valuation ? parseFloat(a.valuation) : 0;
          valB = b.valuation ? parseFloat(b.valuation) : 0;
          break;
        default:
          valA = a.product.name;
          valB = b.product.name;
      }

      if (typeof valA === "number" && typeof valB === "number") {
        return sortDirection === "asc" ? valA - valB : valB - valA;
      }
      const strA = String(valA ?? "").toLowerCase();
      const strB = String(valB ?? "").toLowerCase();
      const cmp = strA.localeCompare(strB);
      return sortDirection === "asc" ? cmp : -cmp;
    });
  }

  const total = sorted.length;
  const paginated = sorted.slice((page - 1) * pageSize, page * pageSize);

  // Compute warehouse-wide summary metrics across all products in catalog
  const lowStockCount = summaries.filter(
    (s) => s.reorderLevel > 0 && s.totalOnHand <= s.reorderLevel
  ).length;
  const outOfStockCount = summaries.filter((s) => s.totalOnHand === 0).length;
  const expiringCount = summaries.filter((s) => s.expiryStatus !== "ok").length;

  // Compute total warehouse valuation
  let branchTotalValuation = new Prisma.Decimal(0);
  if (!isCashier) {
    for (const item of summaries) {
      if (item.valuation) {
        branchTotalValuation = branchTotalValuation.add(
          new Prisma.Decimal(item.valuation)
        );
      }
    }
  }

  return {
    items: paginated,
    total,
    totalTracked: summaries.length,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
    branchTotalValuation: isCashier ? null : branchTotalValuation.toFixed(2),
    lowStockCount,
    outOfStockCount,
    expiringCount,
  };
}

export async function getProductStockDetails(
  productId: string,
  warehouseId: string,
  isCashier = false
) {
  const [product, batches, movements] = await Promise.all([
    db.product.findUnique({
      where: { id: productId },
      include: {
        category: true,
        units: { orderBy: { factor: "asc" } },
        warehouseProducts: { where: { warehouseId } },
      },
    }),
    db.stockBatch.findMany({
      where: { warehouseId, productId },
      orderBy: { expiryDate: "asc" },
      select: {
        id: true,
        batchNumber: true,
        expiryDate: true,
        quantityOnHand: true,
        unitCost: !isCashier,
        receivedAt: true,
        createdAt: true,
      },
    }),
    db.stockMovement.findMany({
      where: { warehouseId, productId },
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        batch: { select: { batchNumber: true, expiryDate: true } },
        createdBy: { select: { id: true, name: true, role: true } },
      },
    }),
  ]);

  return {
    product,
    batches: isCashier ? batches.map(omitUnitCost) : batches,
    movements: isCashier ? movements.map(omitUnitCost) : movements,
  };
}

export async function getExpiringBatches(warehouseId: string, isCashier = false) {
  const now = new Date();
  const alertWindow = new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000); // 90 days default

  const batches = await db.stockBatch.findMany({
    where: {
      warehouseId,
      quantityOnHand: { gt: 0 },
      expiryDate: { lte: alertWindow },
    },
    orderBy: { expiryDate: "asc" },
    include: {
      product: {
        select: {
          id: true,
          name: true,
          brandName: true,
          size: true,
          baseUnitName: true,
          storageCondition: true,
          imageUrl: true,
        },
      },
    },
  });

  const expired = batches.filter((b) => b.expiryDate < now);
  const expiringSoon = batches.filter((b) => b.expiryDate >= now);

  return {
    expired: isCashier ? expired.map(omitUnitCost) : expired,
    expiringSoon: isCashier ? expiringSoon.map(omitUnitCost) : expiringSoon,
  };
}

export async function getLowStockProducts(warehouseId: string) {
  const warehouseProducts = await db.warehouseProduct.findMany({
    where: {
      warehouseId,
      reorderLevel: { gt: 0 },
      isListed: true,
    },
    include: {
      product: {
        include: {
          units: { orderBy: { factor: "asc" } },
          stockBatches: {
            where: { warehouseId, quantityOnHand: { gt: 0 } },
            select: { quantityOnHand: true, expiryDate: true },
          },
        },
      },
    },
  });

  const lowStock = [];
  const now = new Date();

  for (const bp of warehouseProducts) {
    const totalOnHand = bp.product.stockBatches.reduce(
      (sum, b) => sum + b.quantityOnHand,
      0
    );
    const nonExpiredOnHand = bp.product.stockBatches
      .filter((b) => b.expiryDate >= now)
      .reduce((sum, b) => sum + b.quantityOnHand, 0);

    if (totalOnHand <= bp.reorderLevel) {
      lowStock.push({
        product: bp.product,
        reorderLevel: bp.reorderLevel,
        totalOnHand,
        nonExpiredOnHand,
        shortfall: Math.max(0, bp.reorderLevel - totalOnHand),
      });
    }
  }

  return lowStock.sort((a, b) => b.shortfall - a.shortfall);
}

export async function getStockCounts(warehouseId: string) {
  return db.stockCount.findMany({
    where: { warehouseId },
    orderBy: { createdAt: "desc" },
    include: {
      startedBy: { select: { id: true, name: true } },
      _count: { select: { lines: true } },
    },
  });
}

export async function getStockCountById(id: string) {
  return db.stockCount.findUnique({
    where: { id },
    include: {
      warehouse: true,
      startedBy: { select: { id: true, name: true, role: true } },
      lines: {
        include: {
          batch: {
            include: {
              product: {
                select: {
                  id: true,
                  name: true,
                  brandName: true,
                  size: true,
                  baseUnitName: true,
                  imageUrl: true,
                  units: {
                    select: {
                      id: true,
                      name: true,
                      barcode: true,
                    },
                  },
                },
              },
            },
          },
        },
        orderBy: { batch: { product: { name: "asc" } } },
      },
    },
  });
}
