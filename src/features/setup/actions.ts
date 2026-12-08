"use server";

import { baseAction } from "@/lib/safe-action";
import { setupSystemSchema } from "./schemas";
import { db } from "@/lib/db";
import { ConflictError } from "@/lib/rbac/guards";
import { Role } from "@prisma/client";
import { hashPassword } from "better-auth/crypto";
import { revalidatePath } from "next/cache";

export const setupSystemAction = baseAction
  .inputSchema(setupSystemSchema)
  .action(async ({ parsedInput }) => {
    // Ensure system is uninitialized
    const userCount = await db.user.count();
    if (userCount > 0) {
      throw new ConflictError("System is already initialized.");
    }

    const currentYear = new Date().getUTCFullYear();
    const hashedPassword = await hashPassword(parsedInput.ownerPassword);

    const result = await db.$transaction(async (tx) => {
      // 1. Create or update Setting singleton
      const setting = await tx.setting.upsert({
        where: { id: "singleton" },
        update: {
          companyName: parsedInput.companyName,
          tin: parsedInput.tin,
          vatRegistrationNo: parsedInput.vatRegistrationNo || null,
          licenseNo: parsedInput.licenseNo || null,
          vatRate: parsedInput.vatRate,
          pricesIncludeVat: parsedInput.pricesIncludeVat,
        },
        create: {
          id: "singleton",
          companyName: parsedInput.companyName,
          tin: parsedInput.tin,
          vatRegistrationNo: parsedInput.vatRegistrationNo || null,
          licenseNo: parsedInput.licenseNo || null,
          vatRate: parsedInput.vatRate,
          pricesIncludeVat: parsedInput.pricesIncludeVat,
        },
      });

      // 2. Create first Warehouse
      const warehouse = await tx.warehouse.create({
        data: {
          name: parsedInput.branchName,
          code: parsedInput.branchCode,
          region: parsedInput.region,
          phone: parsedInput.branchPhone || null,
          isActive: true,
        },
      });

      // 3. Create initial DocumentSequence for the warehouse
      await tx.documentSequence.createMany({
        data: [
          { warehouseId: warehouse.id, docType: "REC", year: currentYear, lastNumber: 0 },
          { warehouseId: warehouse.id, docType: "PO", year: currentYear, lastNumber: 0 },
          { warehouseId: warehouse.id, docType: "GRN", year: currentYear, lastNumber: 0 },
        ],
      });

      // 4. Create initial Owner User
      const owner = await tx.user.create({
        data: {
          name: parsedInput.ownerName,
          email: parsedInput.ownerEmail,
          role: Role.SYSTEM_ADMIN,
          isActive: true,
          phone: parsedInput.ownerPhone || null,
          locale: "en",
          calendarPref: "ETHIOPIAN",
          emailVerified: true,
        },
      });

      // 5. Link credential Account for Better Auth
      await tx.account.create({
        data: {
          userId: owner.id,
          providerId: "credential",
          accountId: owner.id,
          password: hashedPassword,
        },
      });

      return {
        settingId: setting.id,
        warehouseId: warehouse.id,
        ownerId: owner.id,
      };
    });

    revalidatePath("/setup");
    revalidatePath("/login");

    return {
      success: true,
      data: result,
    };
  });
