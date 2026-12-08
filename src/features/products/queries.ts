import { db } from "@/lib/db";
import { Prisma, StorageCondition } from "@prisma/client";
import { parseSortDirection, parseSortField } from "@/lib/table-sorting";

export interface GetProductsParams {
  search?: string;
  categoryId?: string;
  storageCondition?: StorageCondition;
  isPublished?: boolean;
  isActive?: boolean;
  warehouseId?: string;
  page?: number;
  pageSize?: number;
  sortBy?: string;
  sortDirection?: string;
}

export async function getCategories() {
  return db.category.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: {
      parent: { select: { id: true, name: true } },
      _count: { select: { products: true } },
    },
  });
}

export async function getCategoryById(id: string) {
  return db.category.findUnique({
    where: { id },
    include: {
      parent: true,
      children: true,
    },
  });
}

export async function getProducts(params: GetProductsParams = {}) {
  const {
    search,
    categoryId,
    storageCondition,
    isPublished,
    isActive,
    warehouseId,
    page = 1,
    pageSize = 20,
    sortBy: rawSortBy,
    sortDirection: rawSortDirection,
  } = params;

  const where: Prisma.ProductWhereInput = {};

  if (isActive !== undefined) where.isActive = isActive;
  if (isPublished !== undefined) where.isPublished = isPublished;
  if (categoryId) where.categoryId = categoryId;
  if (storageCondition) where.storageCondition = storageCondition;

  if (search && search.trim() !== "") {
    const q = search.trim();
    where.OR = [
      { name: { contains: q, mode: "insensitive" } },
      { nameAm: { contains: q, mode: "insensitive" } },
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

  const sortBy = parseSortField(
    rawSortBy,
    ["name", "brandName", "createdAt", "isActive"] as const,
    "name"
  );
  const sortDirection = parseSortDirection(rawSortDirection, "asc");

  const [items, total] = await Promise.all([
    db.product.findMany({
      where,
      include: {
        category: { select: { id: true, name: true, nameAm: true, slug: true } },
        images: { orderBy: { sortOrder: "asc" } },
        units: {
          orderBy: { factor: "asc" },
        },
        ...(warehouseId
          ? {
              warehouseProducts: {
                where: { warehouseId },
              },
              stockBatches: {
                where: { warehouseId, quantityOnHand: { gt: 0 } },
                select: { quantityOnHand: true, expiryDate: true },
              },
            }
          : {}),
      },
      orderBy: [{ [sortBy]: sortDirection }, { id: "asc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    db.product.count({ where }),
  ]);

  return {
    items,
    products: items,
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  };
}

export async function getProductPriceHistory(productId: string) {
  return db.priceHistory.findMany({
    where: { productUnit: { productId } },
    orderBy: { changedAt: "desc" },
    take: 50,
    include: {
      productUnit: { select: { id: true, name: true } },
      changedBy: { select: { id: true, name: true } },
    },
  });
}

export async function getProductBranchStockSummary(productId: string) {
  const batches = await db.stockBatch.findMany({
    where: { productId, quantityOnHand: { gt: 0 }, warehouse: { kind: "WAREHOUSE" } },
    include: { warehouse: { select: { id: true, name: true, code: true } } },
  });
  let totalOnHand = 0;
  const map = new Map<
    string,
    { warehouseId: string; warehouseName: string; warehouseCode: string; quantityOnHand: number }
  >();
  for (const b of batches) {
    totalOnHand += b.quantityOnHand;
    const existing = map.get(b.warehouseId) || {
      warehouseId: b.warehouseId,
      warehouseName: b.warehouse.name,
      warehouseCode: b.warehouse.code,
      quantityOnHand: 0,
    };
    existing.quantityOnHand += b.quantityOnHand;
    map.set(b.warehouseId, existing);
  }
  return { totalOnHand, byWarehouse: Array.from(map.values()) };
}

export async function getProductById(id: string, warehouseId?: string) {
  return db.product.findUnique({
    where: { id },
    include: {
      category: true,
      images: { orderBy: { sortOrder: "asc" } },
      units: {
        orderBy: { factor: "asc" },
        include: {
          priceHistories: {
            orderBy: { changedAt: "desc" },
            take: 10,
            include: {
              changedBy: { select: { id: true, name: true } },
            },
          },
        },
      },
      warehouseProducts: warehouseId
        ? { where: { warehouseId } }
        : { include: { warehouse: { select: { id: true, name: true, code: true } } } },
    },
  });
}

export async function checkDuplicateProduct(input: {
  name?: string;
  brandName?: string;
  size?: string;
  manufacturer?: string;
  barcode?: string;
  excludeId?: string;
}) {
  const { name, barcode, excludeId } = input;
  const orConditions: Prisma.ProductWhereInput[] = [];

  if (name && name.trim().length >= 2) {
    orConditions.push({ name: { equals: name.trim(), mode: "insensitive" } });
  }
  if (barcode && barcode.trim().length > 0) {
    orConditions.push({
      units: { some: { barcode: barcode.trim() } },
    });
  }

  if (orConditions.length === 0) return [];

  return db.product.findMany({
    where: {
      OR: orConditions,
      ...(excludeId ? { id: { not: excludeId } } : {}),
    },
    select: {
      id: true,
      name: true,
      brandName: true,
      size: true,
      sku: true,
    },
    take: 5,
  });
}

export async function findProductByBarcode(barcode: string) {
  const unit = await db.productUnit.findUnique({
    where: { barcode: barcode.trim() },
    include: {
      product: {
        include: {
          category: { select: { id: true, name: true } },
          units: { orderBy: { factor: "asc" } },
        },
      },
    },
  });
  return unit;
}
