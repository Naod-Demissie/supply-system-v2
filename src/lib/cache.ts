import { unstable_cache } from "next/cache";
import { db } from "@/lib/db";

export const CACHE_TAGS = {
  SETTINGS: "settings",
  WAREHOUSES: "warehouses",
  CATEGORIES: "catalog-categories",
} as const;

function toCacheableLogoUrl(
  logoDataUrl: string | null,
  updatedAt: Date
): string | null {
  if (!logoDataUrl) return null;
  if (logoDataUrl.startsWith("data:")) {
    return `/api/branding/logo?v=${updatedAt.getTime()}`;
  }
  return logoDataUrl;
}

export const getCachedBranding = unstable_cache(
  async () => {
    const setting = await db.setting.findUnique({
      where: { id: "singleton" },
      select: { companyName: true, logoDataUrl: true, updatedAt: true },
    });
    if (!setting) return null;
    return {
      companyName: setting.companyName,
      logoDataUrl: toCacheableLogoUrl(setting.logoDataUrl, setting.updatedAt),
    };
  },
  ["system-branding-settings"],
  {
    revalidate: 3600,
    tags: [CACHE_TAGS.SETTINGS],
  }
);

export const getCachedActiveWarehouses = unstable_cache(
  async () => {
    return db.warehouse.findMany({
      where: { isActive: true, kind: "WAREHOUSE" },
      select: { id: true, name: true, code: true },
      orderBy: { name: "asc" },
    });
  },
  ["active-warehouses-list"],
  {
    revalidate: 3600,
    tags: [CACHE_TAGS.WAREHOUSES],
  }
);

export const getCachedCategories = unstable_cache(
  async () => {
    return db.category.findMany({
      orderBy: { name: "asc" },
      include: {
        _count: {
          select: { products: true },
        },
      },
    });
  },
  ["all-categories-list"],
  {
    revalidate: 3600,
    tags: [CACHE_TAGS.CATEGORIES],
  }
);

export const getCachedStorefrontSettings = unstable_cache(
  async () => {
    const setting = await db.setting.findUnique({
      where: { id: "singleton" },
      select: {
        companyName: true,
        companyNameAm: true,
        logoDataUrl: true,
        updatedAt: true,
        phone: true,
        email: true,
        address: true,
        storefrontTagline: true,
        storefrontTaglineAm: true,
        vatRate: true,
        pricesIncludeVat: true,
        minOrderAmount: true,
        storefrontEnabled: true,
      },
    });
    if (!setting) return null;
    return {
      ...setting,
      logoDataUrl: toCacheableLogoUrl(setting.logoDataUrl, setting.updatedAt),
      vatRate: Number(setting.vatRate),
      minOrderAmount: Number(setting.minOrderAmount),
    };
  },
  ["storefront-settings"],
  {
    revalidate: 300,
    tags: [CACHE_TAGS.SETTINGS],
  }
);

export const getCachedPublishedCategories = unstable_cache(
  async () => {
    return db.category.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: {
        id: true,
        name: true,
        nameAm: true,
        slug: true,
        imageUrl: true,
        parentId: true,
        _count: {
          select: {
            products: { where: { isPublished: true, isActive: true } },
          },
        },
      },
    });
  },
  ["published-categories-list"],
  {
    revalidate: 300,
    tags: [CACHE_TAGS.CATEGORIES],
  }
);
