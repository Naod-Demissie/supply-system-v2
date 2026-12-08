"use server";

import { db } from "@/lib/db";
import { permissionAction } from "@/lib/safe-action";
import {
  categorySchema,
  updateCategorySchema,
  createProductSchema,
  updateProductSchema,
  updateProductPriceSchema,
  updateWarehouseProductSchema,
  duplicateCheckSchema,
  barcodeLookupSchema,
} from "./schemas";
import { checkDuplicateProduct, findProductByBarcode } from "./queries";
import { ConflictError, NotFoundError, assertWarehouseAccess } from "@/lib/rbac/guards";
import { Prisma } from "@prisma/client";
import { revalidatePath, revalidateTag } from "next/cache";
import { CACHE_TAGS } from "@/lib/cache";
import { z } from "zod";

function slugify(value: string): string {
  const base = value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return base || `item-${Date.now()}`;
}

// ==========================================
// Category Actions
// ==========================================

export const createCategoryAction = permissionAction("category:manage")
  .schema(categorySchema)
  .action(async ({ parsedInput }) => {
    const parentId = parsedInput.parentId?.trim() || null;
    const existing = await db.category.findFirst({
      where: {
        name: { equals: parsedInput.name.trim(), mode: "insensitive" },
        parentId,
      },
    });
    if (existing) {
      throw new ConflictError(`Category '${parsedInput.name}' already exists.`);
    }

    const baseSlug = slugify(parsedInput.slug || parsedInput.name);
    const slugExists = await db.category.findUnique({ where: { slug: baseSlug } });
    const slug = slugExists ? `${baseSlug}-${Date.now().toString(36)}` : baseSlug;

    const category = await db.category.create({
      data: {
        name: parsedInput.name.trim(),
        nameAm: parsedInput.nameAm?.trim() || null,
        slug,
        imageUrl: parsedInput.imageUrl?.trim() || null,
        sortOrder: parsedInput.sortOrder ?? 0,
        parentId,
        isActive: parsedInput.isActive ?? true,
      },
    });

    revalidateTag(CACHE_TAGS.CATEGORIES, "max");
    revalidatePath("/products");
    revalidatePath("/products/categories");
    return { success: true, category };
  });

export const updateCategoryAction = permissionAction("category:manage")
  .schema(updateCategorySchema)
  .action(async ({ parsedInput }) => {
    const existing = await db.category.findUnique({ where: { id: parsedInput.id } });
    if (!existing) throw new NotFoundError("Category not found.");

    const parentId = parsedInput.parentId?.trim() || null;
    const nameDuplicate = await db.category.findFirst({
      where: {
        name: { equals: parsedInput.name.trim(), mode: "insensitive" },
        parentId,
        id: { not: parsedInput.id },
      },
    });
    if (nameDuplicate) {
      throw new ConflictError(`Category '${parsedInput.name}' already exists.`);
    }

    const category = await db.category.update({
      where: { id: parsedInput.id },
      data: {
        name: parsedInput.name.trim(),
        nameAm: parsedInput.nameAm?.trim() || null,
        imageUrl: parsedInput.imageUrl?.trim() || null,
        sortOrder: parsedInput.sortOrder ?? existing.sortOrder,
        parentId,
        isActive: parsedInput.isActive ?? existing.isActive,
      },
    });

    revalidateTag(CACHE_TAGS.CATEGORIES, "max");
    revalidatePath("/products");
    revalidatePath("/products/categories");
    return { success: true, category };
  });

export const deleteCategoryAction = permissionAction("category:manage")
  .schema(z.object({ id: z.string().min(1) }))
  .action(async ({ parsedInput }) => {
    const existing = await db.category.findUnique({
      where: { id: parsedInput.id },
      include: { _count: { select: { products: true, children: true } } },
    });
    if (!existing) throw new NotFoundError("Category not found.");
    if (existing._count.products > 0) {
      throw new ConflictError(
        `Cannot delete category '${existing.name}' because it is linked to ${existing._count.products} product(s).`
      );
    }
    if (existing._count.children > 0) {
      throw new ConflictError(
        `Cannot delete category '${existing.name}' because it has subcategories.`
      );
    }

    await db.category.delete({ where: { id: parsedInput.id } });
    revalidateTag(CACHE_TAGS.CATEGORIES, "max");
    revalidatePath("/products");
    revalidatePath("/products/categories");
    return { success: true };
  });

// ==========================================
// Product Actions
// ==========================================

export const createProductAction = permissionAction("product:create")
  .schema(createProductSchema)
  .action(async ({ parsedInput }) => {
    const baseSlug = slugify(parsedInput.slug || parsedInput.name);
    const slugExists = await db.product.findUnique({ where: { slug: baseSlug } });
    const slug = slugExists ? `${baseSlug}-${Date.now().toString(36)}` : baseSlug;

    const product = await db.product.create({
      data: {
        name: parsedInput.name.trim(),
        nameAm: parsedInput.nameAm?.trim() || null,
        slug,
        brandName: parsedInput.brandName?.trim() || null,
        description: parsedInput.description?.trim() || null,
        descriptionAm: parsedInput.descriptionAm?.trim() || null,
        imageUrl: parsedInput.imageUrl?.trim() || parsedInput.images[0] || null,
        size: parsedInput.size?.trim() || null,
        variant: parsedInput.variant?.trim() || null,
        manufacturer: parsedInput.manufacturer?.trim() || null,
        countryOfOrigin: parsedInput.countryOfOrigin?.trim() || null,
        categoryId: parsedInput.categoryId?.trim() || null,
        trackExpiry: parsedInput.trackExpiry,
        expiryAlertDays: parsedInput.expiryAlertDays ?? null,
        storageCondition: parsedInput.storageCondition,
        storageNotes: parsedInput.storageNotes?.trim() || null,
        vatApplicable: parsedInput.vatApplicable,
        chargeDelivery: parsedInput.chargeDelivery,
        deliveryFee:
          parsedInput.chargeDelivery && parsedInput.deliveryFee
            ? new Prisma.Decimal(parsedInput.deliveryFee)
            : null,
        isPublished: parsedInput.isPublished,
        baseUnitName: parsedInput.baseUnitName.trim(),
        isActive: parsedInput.isActive,
        images:
          parsedInput.images.length > 0
            ? {
                create: parsedInput.images.map((url, idx) => ({
                  url,
                  sortOrder: idx,
                })),
              }
            : undefined,
        units: {
          create: parsedInput.units.map((u) => ({
            name: u.name.trim(),
            factor: u.factor,
            barcode: u.barcode?.trim() || null,
            isBase: u.isBase,
            defaultPrice: new Prisma.Decimal(u.defaultPrice),
          })),
        },
      },
      include: { units: true, images: true },
    });

    revalidatePath("/products");
    return { success: true, product };
  });

export const updateProductAction = permissionAction("product:update")
  .schema(updateProductSchema)
  .action(async ({ parsedInput, ctx }) => {
    const existing = await db.product.findUnique({
      where: { id: parsedInput.id },
      include: { units: true },
    });
    if (!existing) throw new NotFoundError("Product not found.");

    const product = await db.$transaction(async (tx) => {
      const updated = await tx.product.update({
        where: { id: parsedInput.id },
        data: {
          name: parsedInput.name.trim(),
          nameAm: parsedInput.nameAm?.trim() || null,
          brandName: parsedInput.brandName?.trim() || null,
          description: parsedInput.description?.trim() || null,
          descriptionAm: parsedInput.descriptionAm?.trim() || null,
          imageUrl: parsedInput.imageUrl?.trim() || parsedInput.images[0] || null,
          size: parsedInput.size?.trim() || null,
          variant: parsedInput.variant?.trim() || null,
          manufacturer: parsedInput.manufacturer?.trim() || null,
          countryOfOrigin: parsedInput.countryOfOrigin?.trim() || null,
          categoryId: parsedInput.categoryId?.trim() || null,
          trackExpiry: parsedInput.trackExpiry,
          expiryAlertDays: parsedInput.expiryAlertDays ?? null,
          storageCondition: parsedInput.storageCondition,
          storageNotes: parsedInput.storageNotes?.trim() || null,
          vatApplicable: parsedInput.vatApplicable,
          chargeDelivery: parsedInput.chargeDelivery,
          deliveryFee:
            parsedInput.chargeDelivery && parsedInput.deliveryFee
              ? new Prisma.Decimal(parsedInput.deliveryFee)
              : null,
          isPublished: parsedInput.isPublished,
          baseUnitName: parsedInput.baseUnitName.trim(),
          isActive: parsedInput.isActive,
        },
      });

      await tx.productImage.deleteMany({ where: { productId: parsedInput.id } });
      if (parsedInput.images.length > 0) {
        await tx.productImage.createMany({
          data: parsedInput.images.map((url, sortOrder) => ({
            productId: parsedInput.id,
            url,
            sortOrder,
          })),
        });
      }

      for (const u of parsedInput.units) {
        if (u.id) {
          const prev = existing.units.find((eu) => eu.id === u.id);
          const newPrice = new Prisma.Decimal(u.defaultPrice);
          await tx.productUnit.update({
            where: { id: u.id },
            data: {
              name: u.name.trim(),
              factor: u.factor,
              barcode: u.barcode?.trim() || null,
              isBase: u.isBase,
              defaultPrice: newPrice,
            },
          });
          if (prev && !prev.defaultPrice.equals(newPrice)) {
            await tx.priceHistory.create({
              data: {
                productUnitId: u.id,
                oldPrice: prev.defaultPrice,
                newPrice,
                changedById: ctx.user.id,
              },
            });
          }
        } else {
          await tx.productUnit.create({
            data: {
              productId: parsedInput.id,
              name: u.name.trim(),
              factor: u.factor,
              barcode: u.barcode?.trim() || null,
              isBase: u.isBase,
              defaultPrice: new Prisma.Decimal(u.defaultPrice),
            },
          });
        }
      }

      return updated;
    });

    revalidatePath("/products");
    revalidatePath(`/products/${parsedInput.id}`);
    return { success: true, product };
  });

export const updateProductPriceAction = permissionAction("product:price")
  .schema(updateProductPriceSchema)
  .action(async ({ parsedInput, ctx }) => {
    const unit = await db.productUnit.findUnique({
      where: { id: parsedInput.productUnitId },
    });
    if (!unit) throw new NotFoundError("Product unit not found.");

    const newPrice = new Prisma.Decimal(parsedInput.price);
    await db.$transaction(async (tx) => {
      await tx.productUnit.update({
        where: { id: unit.id },
        data: { defaultPrice: newPrice },
      });
      await tx.priceHistory.create({
        data: {
          productUnitId: unit.id,
          oldPrice: unit.defaultPrice,
          newPrice,
          changedById: ctx.user.id,
        },
      });
    });

    revalidatePath("/products");
    revalidatePath(`/products/${unit.productId}`);
    return { success: true };
  });

export const updateWarehouseProductAction = permissionAction("stock:read")
  .schema(updateWarehouseProductSchema)
  .action(async ({ parsedInput, ctx }) => {
    await assertWarehouseAccess(ctx.user, parsedInput.warehouseId);

    await db.warehouseProduct.upsert({
      where: {
        warehouseId_productId: {
          warehouseId: parsedInput.warehouseId,
          productId: parsedInput.productId,
        },
      },
      create: {
        warehouseId: parsedInput.warehouseId,
        productId: parsedInput.productId,
        reorderLevel: parsedInput.reorderLevel,
        isListed: parsedInput.isListed,
      },
      update: {
        reorderLevel: parsedInput.reorderLevel,
        isListed: parsedInput.isListed,
      },
    });

    revalidatePath("/inventory");
    revalidatePath(`/products/${parsedInput.productId}`);
    return { success: true };
  });

export const checkDuplicateProductAction = permissionAction("product:read")
  .schema(duplicateCheckSchema)
  .action(async ({ parsedInput }) => {
    const matches = await checkDuplicateProduct(parsedInput);
    return { matches };
  });

export const lookupBarcodeAction = permissionAction("product:read")
  .schema(barcodeLookupSchema)
  .action(async ({ parsedInput }) => {
    const unit = await findProductByBarcode(parsedInput.barcode);
    return { unit };
  });

export const toggleProductActiveAction = permissionAction("product:update")
  .schema(z.object({ id: z.string().min(1), isActive: z.boolean().optional() }))
  .action(async ({ parsedInput }) => {
    const existing = await db.product.findUnique({
      where: { id: parsedInput.id },
      select: { isActive: true },
    });
    if (!existing) throw new NotFoundError("Product not found.");
    const nextActive = parsedInput.isActive ?? !existing.isActive;
    const product = await db.product.update({
      where: { id: parsedInput.id },
      data: { isActive: nextActive },
    });
    revalidatePath("/products");
    revalidatePath(`/products/${parsedInput.id}`);
    return { success: true, isActive: product.isActive, product };
  });

export const addProductUnitAction = permissionAction("product:update")
  .schema(
    z.object({
      productId: z.string().min(1),
      unit: z.object({
        name: z.string().trim().min(1).max(40),
        factor: z.coerce.number().int().min(1),
        barcode: z.string().trim().optional().or(z.literal("")),
        isBase: z.boolean().optional().default(false),
        defaultPrice: z.string().trim().regex(/^\d+(\.\d{1,2})?$/),
      }),
    })
  )
  .action(async ({ parsedInput }) => {
    const unit = await db.productUnit.create({
      data: {
        productId: parsedInput.productId,
        name: parsedInput.unit.name,
        factor: parsedInput.unit.factor,
        barcode: parsedInput.unit.barcode?.trim() || null,
        isBase: false,
        defaultPrice: new Prisma.Decimal(parsedInput.unit.defaultPrice),
      },
    });
    revalidatePath(`/products/${parsedInput.productId}`);
    return { success: true, unit };
  });
