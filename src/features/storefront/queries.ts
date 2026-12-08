import { cache } from "react";
import { db } from "@/lib/db";
import { Prisma } from "@prisma/client";
import {
  getCachedPublishedCategories,
  getCachedStorefrontSettings,
} from "@/lib/cache";

export async function getStorefrontSettings() {
  return getCachedStorefrontSettings();
}

export async function getPublishedCategories() {
  return getCachedPublishedCategories();
}

export type ShopSortOption =
  | "best_match"
  | "orders"
  | "newest"
  | "price_asc"
  | "price_desc"
  | "name";

export async function getPublishedProducts(params: {
  q?: string;
  categorySlug?: string;
  minPrice?: number;
  maxPrice?: number;
  sort?: ShopSortOption;
  page?: number;
  pageSize?: number;
} = {}) {
  const {
    q,
    categorySlug,
    minPrice,
    maxPrice,
    sort = "best_match",
    page = 1,
    pageSize = 24,
  } = params;

  const hasMinPrice = typeof minPrice === "number" && !Number.isNaN(minPrice) && minPrice >= 0;
  const hasMaxPrice = typeof maxPrice === "number" && !Number.isNaN(maxPrice) && maxPrice >= 0;

  const unitFilter: Prisma.ProductUnitWhereInput = {};
  if (hasMinPrice || hasMaxPrice) {
    unitFilter.defaultPrice = {
      ...(hasMinPrice ? { gte: minPrice } : {}),
      ...(hasMaxPrice ? { lte: maxPrice } : {}),
    };
  }

  const where: Prisma.ProductWhereInput = {
    isPublished: true,
    isActive: true,
    units: { some: unitFilter },
  };

  if (categorySlug) {
    const slugs = categorySlug
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (slugs.length > 0) {
      where.category = {
        OR: [{ slug: { in: slugs } }, { parent: { slug: { in: slugs } } }],
      };
    }
  }

  if (q?.trim()) {
    const term = q.trim();
    where.OR = [
      { name: { contains: term, mode: "insensitive" } },
      { nameAm: { contains: term, mode: "insensitive" } },
      { brandName: { contains: term, mode: "insensitive" } },
      { sku: { contains: term, mode: "insensitive" } },
    ];
  }

  const orderBy: Prisma.ProductOrderByWithRelationInput[] =
    sort === "newest"
      ? [{ createdAt: "desc" }]
      : sort === "orders"
        ? [{ salesOrderItems: { _count: "desc" } }, { name: "asc" }]
        : [{ name: "asc" }];

  const [items, total] = await Promise.all([
    db.product.findMany({
      where,
      select: {
        id: true,
        name: true,
        nameAm: true,
        slug: true,
        brandName: true,
        size: true,
        variant: true,
        imageUrl: true,
        vatApplicable: true,
        chargeDelivery: true,
        deliveryFee: true,
        category: { select: { id: true, name: true, nameAm: true, slug: true } },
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
      },
      orderBy,
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    db.product.count({ where }),
  ]);

  let sorted = items;
  if (sort === "price_asc" || sort === "price_desc") {
    sorted = [...items].sort((a, b) => {
      const pa = Number(a.units[0]?.defaultPrice ?? 0);
      const pb = Number(b.units[0]?.defaultPrice ?? 0);
      return sort === "price_asc" ? pa - pb : pb - pa;
    });
  }

  return {
    items: sorted,
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export const getPublishedProductBySlug = cache(async (slug: string) => {
  return db.product.findFirst({
    where: {
      slug,
      isPublished: true,
      isActive: true,
    },
    select: {
      id: true,
      name: true,
      nameAm: true,
      slug: true,
      brandName: true,
      sku: true,
      description: true,
      descriptionAm: true,
      imageUrl: true,
      size: true,
      variant: true,
      manufacturer: true,
      countryOfOrigin: true,
      baseUnitName: true,
      storageCondition: true,
      storageNotes: true,
      vatApplicable: true,
      chargeDelivery: true,
      deliveryFee: true,
      categoryId: true,
      category: { select: { id: true, name: true, nameAm: true, slug: true } },
      images: { orderBy: { sortOrder: "asc" }, select: { id: true, url: true } },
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
    },
  });
});

export async function getRelatedPublishedProducts(
  categoryId: string | null,
  excludeProductId: string
) {
  if (!categoryId) return [];
  return db.product.findMany({
    where: {
      categoryId,
      id: { not: excludeProductId },
      isPublished: true,
      isActive: true,
    },
    select: {
      id: true,
      name: true,
      nameAm: true,
      slug: true,
      brandName: true,
      size: true,
      imageUrl: true,
      vatApplicable: true,
      chargeDelivery: true,
      deliveryFee: true,
      units: {
        orderBy: { factor: "asc" },
        select: { id: true, name: true, factor: true, defaultPrice: true },
      },
    },
    take: 4,
  });
}

export async function getCustomerByUserId(userId: string) {
  return db.customer.findUnique({
    where: { userId },
    include: {
      addresses: {
        orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
      },
      user: { select: { email: true, name: true } },
    },
  });
}

export async function getCustomerOrders(customerId: string) {
  return db.salesOrder.findMany({
    where: { customerId },
    orderBy: { createdAt: "desc" },
    include: {
      items: {
        select: {
          id: true,
          quantity: true,
          unitPrice: true,
          lineTotal: true,
          confirmedQuantity: true,
          product: {
            select: {
              id: true,
              name: true,
              nameAm: true,
              slug: true,
              imageUrl: true,
            },
          },
          productUnit: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      },
    },
  });
}

export async function getCustomerOrderById(customerId: string, orderId: string) {
  return db.salesOrder.findFirst({
    where: { id: orderId, customerId },
    include: {
      warehouse: { select: { name: true, code: true } },
      items: {
        include: {
          product: {
            select: {
              id: true,
              name: true,
              nameAm: true,
              slug: true,
              imageUrl: true,
              vatApplicable: true,
              chargeDelivery: true,
              deliveryFee: true,
            },
          },
          productUnit: {
            select: { id: true, name: true, defaultPrice: true },
          },
        },
      },
    },
  });
}
