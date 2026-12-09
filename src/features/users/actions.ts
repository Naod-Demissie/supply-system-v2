"use server";

import { del, put } from "@vercel/blob";
import { db } from "@/lib/db";
import { logger } from "@/lib/logger";
import { permissionAction } from "@/lib/safe-action";
import {
  createUserSchema,
  updateUserSchema,
  type CreateUserInput,
} from "./schemas";
import {
  assertWarehouseAccess,
  ConflictError,
  ForbiddenError,
  getWarehouseScope,
  NotFoundError,
  requirePermission,
  ValidationError,
} from "@/lib/rbac/guards";
import { Prisma, Role } from "@prisma/client";
import { requireActiveUser, type AppUser } from "@/lib/auth/session";
import { sendInviteEmail } from "@/lib/email/templates";
import { env } from "@/lib/env";
import { randomBytes } from "crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { parseDateOnly } from "@/features/staff/date-utils";
import { getAddisAbabaTodayDateOnly } from "@/lib/calendar/date-utils";
import {
  canAccessWarehouseScope,
  getEffectiveWarehouseIds,
} from "@/lib/rbac/warehouse-scope";
import {
  hasValidProfilePhotoSignature,
  isManagedProfilePhotoPath,
  PROFILE_PHOTO_MAX_BYTES,
  PROFILE_PHOTO_MIME_TYPES,
} from "@/lib/staff/profile-photo";

const profilePhotoUploadSchema = z.object({
  userId: z.string().min(1).max(64),
  file: z
    .file()
    .max(PROFILE_PHOTO_MAX_BYTES)
    .mime([...PROFILE_PHOTO_MIME_TYPES]),
});

function splitStaffName(name: string) {
  const [firstName, ...lastNameParts] = name.trim().split(/\s+/);
  return {
    firstName,
    lastName: lastNameParts.join(" ") || firstName,
  };
}

const ROLE_TO_DEFAULT_JOB_TITLE: Record<Role, string> = {
  SYSTEM_ADMIN: "System Admin",
  ADMIN: "Admin",
  ACCOUNTANT: "Accountant",
  STORE_KEEPER: "Store Keeper",
  SALES: "Sales Rep",
  CUSTOMER: "Customer",
};

function getStaffProfile(input: CreateUserInput) {
  if (input.role === Role.SYSTEM_ADMIN) return null;

  const { staffWarehouseId, hireDate } = input;
  if (!staffWarehouseId || !hireDate) {
    throw new ValidationError("Complete the required staff profile fields.");
  }

  const jobTitle =
    input.jobTitle?.trim() || ROLE_TO_DEFAULT_JOB_TITLE[input.role] || input.role;
  const employeeNumber =
    input.employeeNumber?.trim() ||
    `EMP-${Date.now().toString(36).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`;

  return { employeeNumber, jobTitle, staffWarehouseId, hireDate };
}

type WarehouseScopedUser = {
  role: Role;
  userWarehouses: Array<{ warehouseId: string }>;
  employeeProfile?: { warehouseId: string | null } | null;
};

async function assertUserWarehouseAccess(
  caller: AppUser,
  target: WarehouseScopedUser
) {
  if (caller.role === Role.SYSTEM_ADMIN) return;

  if (target.role === Role.SYSTEM_ADMIN) {
    throw new ForbiddenError("You may only manage staff in your assigned warehouses.");
  }

  const branchScope = await getWarehouseScope(caller);
  const targetWarehouseIds = getEffectiveWarehouseIds(
    target.userWarehouses.map(({ warehouseId }) => warehouseId),
    target.employeeProfile?.warehouseId
  );
  if (!canAccessWarehouseScope(branchScope, targetWarehouseIds)) {
    throw new ForbiddenError("You may only manage staff in your assigned warehouses.");
  }
}

async function assignVanToSalesRep(
  tx: Prisma.TransactionClient,
  options: {
    userId: string;
    userName: string;
    vanWarehouseId?: string;
    allowAutoCreate: boolean;
  }
) {
  const selection = options.vanWarehouseId?.trim() || (options.allowAutoCreate ? "__auto__" : "");

  if (selection === "__none__") {
    await tx.warehouse.updateMany({
      where: { kind: "VAN", ownerUserId: options.userId },
      data: { ownerUserId: null },
    });
    return;
  }

  if (selection === "__auto__") {
    const alreadyOwned = await tx.warehouse.findFirst({
      where: { kind: "VAN", ownerUserId: options.userId },
      select: { id: true },
    });
    if (!alreadyOwned) {
      await tx.warehouse.create({
        data: {
          code: `VAN-${options.userId.slice(-6).toUpperCase()}`,
          name: `Van — ${options.userName}`,
          kind: "VAN",
          region: "Addis Ababa",
          ownerUserId: options.userId,
          isActive: true,
        },
      });
    }
    return;
  }

  if (selection) {
    const targetVan = await tx.warehouse.findFirst({
      where: { id: selection, kind: "VAN", isActive: true },
      select: { id: true },
    });
    if (!targetVan) {
      throw new NotFoundError("Selected van not found.");
    }
    await tx.warehouse.updateMany({
      where: { kind: "VAN", ownerUserId: options.userId, id: { not: targetVan.id } },
      data: { ownerUserId: null },
    });
    await tx.warehouse.update({
      where: { id: targetVan.id },
      data: { ownerUserId: options.userId },
    });
  }
}

export const createUserAction = permissionAction("user:create")
  .schema(createUserSchema)
  .action(async ({ parsedInput, ctx }) => {
    const caller = ctx.user;

    if (caller.role !== Role.SYSTEM_ADMIN && parsedInput.role === Role.SYSTEM_ADMIN) {
      throw new ForbiddenError("Only System Admin can create System Admin accounts.");
    }

    // Check email uniqueness
    const existing = await db.user.findUnique({
      where: { email: parsedInput.email },
    });
    if (existing) {
      throw new ConflictError(`User with email '${parsedInput.email}' already exists.`);
    }

    const staffProfile = getStaffProfile(parsedInput);
    if (staffProfile) {
      await assertWarehouseAccess(ctx.user, staffProfile.staffWarehouseId);
      const activeWarehouse = await db.warehouse.findFirst({
        where: { id: staffProfile.staffWarehouseId, isActive: true },
        select: { id: true },
      });
      if (!activeWarehouse) throw new NotFoundError("Active staff warehouse not found.");
      const existingEmployee = await db.employee.findUnique({
        where: { employeeNumber: staffProfile.employeeNumber },
        select: { id: true },
      });
      if (existingEmployee) {
        throw new ConflictError("Employee number is already in use.");
      }
    }

    const user = await db.$transaction(async (tx) => {
      const createdUser = await tx.user.create({
        data: {
          name: parsedInput.name,
          email: parsedInput.email,
          phone: parsedInput.phone,
          role: parsedInput.role,
          locale: parsedInput.locale,
          calendarPref: parsedInput.calendarPref,
          isActive: true,
          userWarehouses:
            parsedInput.role === Role.SYSTEM_ADMIN
              ? undefined
              : {
                  create: parsedInput.warehouseIds.map((warehouseId) => ({
                    warehouseId,
                  })),
                },
        },
      });

      if (staffProfile) {
        const name = splitStaffName(parsedInput.name);
        const basicSalary = new Prisma.Decimal(
          ctx.user.role === Role.SYSTEM_ADMIN || ctx.user.role === Role.ADMIN
            ? parsedInput.basicSalary ?? "0"
            : "0"
        );
        const allowances = new Prisma.Decimal(
          ctx.user.role === Role.SYSTEM_ADMIN || ctx.user.role === Role.ADMIN
            ? parsedInput.allowances ?? "0"
            : "0"
        );
        const employee = await tx.employee.create({
          data: {
            warehouseId: staffProfile.staffWarehouseId,
            userId: createdUser.id,
            employeeNumber: staffProfile.employeeNumber,
            firstName: name.firstName,
            lastName: name.lastName,
            phone: parsedInput.phone,
            email: parsedInput.email,
            jobTitle: staffProfile.jobTitle,
            hireDate: new Date(`${staffProfile.hireDate}T00:00:00.000Z`),
            isActive: true,
            basicSalary,
            allowances,
          },
        });
        await tx.salaryHistory.create({
          data: {
            employeeId: employee.id,
            effectiveDate: employee.hireDate,
            oldBasicSalary: null,
            newBasicSalary: basicSalary,
            oldAllowances: null,
            newAllowances: allowances,
            changedById: ctx.user.id,
          },
        });
      }

      if (parsedInput.role === Role.SALES) {
        await assignVanToSalesRep(tx, {
          userId: createdUser.id,
          userName: parsedInput.name,
          vanWarehouseId: parsedInput.vanWarehouseId,
          allowAutoCreate: true,
        });
        await tx.salesProfile.upsert({
          where: { userId: createdUser.id },
          update: {},
          create: { userId: createdUser.id },
        });
      }

      return createdUser;
    });

    // Generate 48-hour invite token
    const token = randomBytes(24).toString("hex");
    const expiresAt = new Date(Date.now() + 48 * 3600 * 1000);

    await db.verification.create({
      data: {
        value: user.id,
        identifier: `reset-password:${token}`,
        expiresAt,
      },
    });

    const userLocale = user.locale ?? "en";
    const inviteUrl = `${env.BETTER_AUTH_URL}/${userLocale}/accept-invite?token=${token}`;

    let inviteSent = false;
    try {
      await sendInviteEmail({
        to: user.email,
        name: user.name,
        url: inviteUrl,
        locale: user.locale,
      });
      inviteSent = true;
    } catch (error) {
      logger.error(
        { err: error, userId: user.id },
        "Staff account was created but the invitation email could not be sent."
      );
    }

    revalidatePath("/staff");
    revalidatePath("/users");
    revalidatePath("/warehouses");
    revalidatePath("/staff/attendance");
    revalidatePath("/staff/leave");
    revalidatePath("/staff/payroll");
    return { success: true, inviteSent, userId: user.id };
  });

export const updateUserAction = permissionAction("user:update")
  .schema(updateUserSchema)
  .action(async ({ parsedInput, ctx }) => {
    const caller = ctx.user;

    const targetUser = await db.user.findUnique({
      where: { id: parsedInput.id },
      include: {
        userWarehouses: true,
        employeeProfile: {
          select: {
            id: true,
            warehouseId: true,
            basicSalary: true,
            allowances: true,
            jobTitle: true,
            employeeNumber: true,
            hireDate: true,
          },
        },
      },
    });

    if (!targetUser) {
      throw new NotFoundError("User not found.");
    }
    await assertUserWarehouseAccess(caller, targetUser);
    if (parsedInput.role === Role.SYSTEM_ADMIN && targetUser.employeeProfile) {
      throw new ConflictError(
        "Remove the linked staff profile before changing this user to System Admin."
      );
    }

    if (caller.role !== Role.SYSTEM_ADMIN && parsedInput.role === Role.SYSTEM_ADMIN) {
      throw new ForbiddenError("Only System Admin can promote users to System Admin.");
    }

    // Keep at least one active System Admin account.
    if (
      targetUser.role === Role.SYSTEM_ADMIN &&
      (parsedInput.role !== Role.SYSTEM_ADMIN || parsedInput.isActive === false)
    ) {
      const activeSystemAdminsCount = await db.user.count({
        where: { role: Role.SYSTEM_ADMIN, isActive: true },
      });
      if (activeSystemAdminsCount <= 1) {
        throw new ValidationError("The last active System Admin cannot be deactivated or demoted.");
      }
    }

    // Update user record
    const updatedUser = await db.$transaction(async (tx) => {
      // Delete old warehouse assignments
      await tx.userWarehouse.deleteMany({
        where: { userId: parsedInput.id },
      });

      // Update user details
      const user = await tx.user.update({
        where: { id: parsedInput.id },
        data: {
          name: parsedInput.name,
          phone: parsedInput.phone,
          role: parsedInput.role,
          isActive: parsedInput.isActive,
          locale: parsedInput.locale,
          calendarPref: parsedInput.calendarPref,
          userWarehouses:
            parsedInput.role === Role.SYSTEM_ADMIN
              ? undefined
              : {
                  create: parsedInput.warehouseIds.map((warehouseId) => ({
                    warehouseId,
                  })),
                },
        },
      });

      if (targetUser.employeeProfile && parsedInput.role !== Role.SYSTEM_ADMIN) {
        const name = splitStaffName(parsedInput.name);
        const warehouseId =
          parsedInput.staffWarehouseId && parsedInput.warehouseIds.includes(parsedInput.staffWarehouseId)
            ? parsedInput.staffWarehouseId
            : targetUser.employeeProfile.warehouseId &&
                parsedInput.warehouseIds.includes(targetUser.employeeProfile.warehouseId)
              ? targetUser.employeeProfile.warehouseId
              : parsedInput.warehouseIds[0];

        const employeeData: Prisma.EmployeeUpdateInput = {
          ...(warehouseId ? { warehouse: { connect: { id: warehouseId } } } : {}),
          firstName: name.firstName,
          lastName: name.lastName,
          phone: parsedInput.phone,
          email: parsedInput.email,
          isActive: parsedInput.isActive,
          jobTitle: parsedInput.jobTitle || targetUser.employeeProfile.jobTitle,
        };

        if (parsedInput.employeeNumber) {
          employeeData.employeeNumber = parsedInput.employeeNumber;
        }
        if (parsedInput.hireDate) {
          employeeData.hireDate = parseDateOnly(parsedInput.hireDate);
        }

        if (
          (caller.role === Role.SYSTEM_ADMIN || caller.role === Role.ADMIN) &&
          parsedInput.basicSalary !== undefined
        ) {
          const newBasicSalary = new Prisma.Decimal(parsedInput.basicSalary || "0");
          const newAllowances = new Prisma.Decimal(parsedInput.allowances || "0");
          employeeData.basicSalary = newBasicSalary;
          employeeData.allowances = newAllowances;

          const oldBasic = targetUser.employeeProfile.basicSalary;
          const oldAllow = targetUser.employeeProfile.allowances;
          if (!oldBasic.equals(newBasicSalary) || !oldAllow.equals(newAllowances)) {
            await tx.salaryHistory.create({
              data: {
                employeeId: targetUser.employeeProfile.id,
                effectiveDate: parsedInput.hireDate
                  ? parseDateOnly(parsedInput.hireDate)
                  : targetUser.employeeProfile.hireDate,
                oldBasicSalary: oldBasic,
                newBasicSalary,
                oldAllowances: oldAllow,
                newAllowances,
                changedById: caller.id,
              },
            });
          }
        }

        await tx.employee.update({
          where: { userId: parsedInput.id },
          data: employeeData,
        });
      } else if (!targetUser.employeeProfile && parsedInput.role !== Role.SYSTEM_ADMIN && parsedInput.warehouseIds.length > 0) {
        const name = splitStaffName(parsedInput.name);
        const staffWarehouseId =
          parsedInput.staffWarehouseId && parsedInput.warehouseIds.includes(parsedInput.staffWarehouseId)
            ? parsedInput.staffWarehouseId
            : parsedInput.warehouseIds[0];
        const basicSalary = new Prisma.Decimal(
          caller.role === Role.SYSTEM_ADMIN || caller.role === Role.ADMIN
            ? parsedInput.basicSalary ?? "0"
            : "0"
        );
        const allowances = new Prisma.Decimal(
          caller.role === Role.SYSTEM_ADMIN || caller.role === Role.ADMIN
            ? parsedInput.allowances ?? "0"
            : "0"
        );
        const employeeNumber = parsedInput.employeeNumber || `EMP-${Date.now().toString().slice(-6)}`;
        const employee = await tx.employee.create({
          data: {
            userId: user.id,
            warehouseId: staffWarehouseId,
            employeeNumber,
            firstName: name.firstName,
            lastName: name.lastName,
            phone: parsedInput.phone,
            email: parsedInput.email,
            jobTitle: parsedInput.jobTitle || parsedInput.role,
            hireDate: parsedInput.hireDate
              ? parseDateOnly(parsedInput.hireDate)
              : parseDateOnly(getAddisAbabaTodayDateOnly()),
            basicSalary,
            allowances,
            isActive: parsedInput.isActive,
          },
        });
        if (caller.role === Role.SYSTEM_ADMIN || caller.role === Role.ADMIN) {
          await tx.salaryHistory.create({
            data: {
              employeeId: employee.id,
              effectiveDate: employee.hireDate,
              oldBasicSalary: null,
              newBasicSalary: basicSalary,
              oldAllowances: null,
              newAllowances: allowances,
              changedById: caller.id,
            },
          });
        }
      }

      if (parsedInput.role === Role.SALES) {
        if (parsedInput.vanWarehouseId !== undefined) {
          await assignVanToSalesRep(tx, {
            userId: user.id,
            userName: parsedInput.name,
            vanWarehouseId: parsedInput.vanWarehouseId,
            allowAutoCreate: true,
          });
        }
        await tx.salesProfile.upsert({
          where: { userId: user.id },
          update: {},
          create: { userId: user.id },
        });
      } else {
        await tx.warehouse.updateMany({
          where: { kind: "VAN", ownerUserId: user.id },
          data: { ownerUserId: null },
        });
      }

      // If deactivated, invalidate all active sessions immediately
      if (!parsedInput.isActive) {
        await tx.session.deleteMany({
          where: { userId: parsedInput.id },
        });
      }

      return user;
    });

    revalidatePath("/staff");
    revalidatePath("/users");
    revalidatePath(`/users/${updatedUser.id}`);
    revalidatePath("/warehouses");
    revalidatePath("/staff/attendance");
    revalidatePath("/staff/leave");
    return { success: true };
  });

export const resendInviteAction = permissionAction("user:create")
  .schema(z.object({ userId: z.string() }))
  .action(async ({ parsedInput, ctx }) => {
    const user = await db.user.findUnique({
      where: { id: parsedInput.userId },
      include: {
        userWarehouses: { select: { warehouseId: true } },
        employeeProfile: { select: { warehouseId: true } },
      },
    });

    if (!user) {
      throw new NotFoundError("User not found.");
    }
    await assertUserWarehouseAccess(ctx.user, user);

    // Invalidate old invite tokens
    await db.verification.deleteMany({
      where: { value: user.id },
    });

    // Generate new 48-hour invite token
    const token = randomBytes(24).toString("hex");
    const expiresAt = new Date(Date.now() + 48 * 3600 * 1000);

    await db.verification.create({
      data: {
        value: user.id,
        identifier: `reset-password:${token}`,
        expiresAt,
      },
    });

    const userLocale = user.locale ?? "en";
    const inviteUrl = `${env.BETTER_AUTH_URL}/${userLocale}/accept-invite?token=${token}`;

    await sendInviteEmail({
      to: user.email,
      name: user.name,
      url: inviteUrl,
      locale: user.locale,
    });

    return { success: true };
  });

export const toggleUserActiveAction = permissionAction("user:deactivate")
  .schema(
    z.object({
      userId: z.string(),
      isActive: z.boolean(),
    })
  )
  .action(async ({ parsedInput, ctx }) => {
    const targetUser = await db.user.findUnique({
      where: { id: parsedInput.userId },
      include: {
        userWarehouses: { select: { warehouseId: true } },
        employeeProfile: { select: { warehouseId: true } },
      },
    });

    if (!targetUser) {
      throw new NotFoundError("User not found.");
    }
    await assertUserWarehouseAccess(ctx.user, targetUser);

    if (targetUser.role === Role.SYSTEM_ADMIN && !parsedInput.isActive) {
      const activeSystemAdminsCount = await db.user.count({
        where: { role: Role.SYSTEM_ADMIN, isActive: true },
      });
      if (activeSystemAdminsCount <= 1) {
        throw new ValidationError("The last active System Admin cannot be deactivated.");
      }
    }

    await db.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: parsedInput.userId },
        data: { isActive: parsedInput.isActive },
      });

      await tx.employee.updateMany({
        where: { userId: parsedInput.userId },
        data: { isActive: parsedInput.isActive },
      });

      if (!parsedInput.isActive) {
        await tx.session.deleteMany({
          where: { userId: parsedInput.userId },
        });
      }

    });

    revalidatePath("/staff");
    revalidatePath("/users");
    revalidatePath("/staff/attendance");
    revalidatePath("/staff/leave");
    return { success: true };
  });

export async function uploadStaffPhotoAction(formData: FormData) {
  const caller = await requireActiveUser();

  const rawFile = formData.get("file");
  const parsed = profilePhotoUploadSchema.safeParse({
    userId: formData.get("userId"),
    file: rawFile,
  });
  if (!parsed.success) {
    return {
      success: false as const,
      reason:
        rawFile instanceof File && rawFile.size > PROFILE_PHOTO_MAX_BYTES
          ? ("tooLarge" as const)
          : ("invalid" as const),
    };
  }

  const { userId, file } = parsed.data;
  const isSelf = caller.id === userId;
  if (!isSelf) {
    requirePermission(caller, "user:update");
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  if (!hasValidProfilePhotoSignature(file.type, bytes)) {
    return { success: false as const, reason: "invalid" as const };
  }

  const targetUser = await db.user.findUnique({
    where: { id: userId },
    include: {
      userWarehouses: { select: { warehouseId: true } },
      employeeProfile: { select: { id: true, warehouseId: true } },
    },
  });
  if (!targetUser) {
    throw new NotFoundError("Staff account not found.");
  }
  if (!isSelf) {
    if (targetUser.role === Role.SYSTEM_ADMIN && caller.role !== Role.SYSTEM_ADMIN) {
      throw new ForbiddenError("Cannot modify System Admin profile photo.");
    }
    await assertUserWarehouseAccess(caller, targetUser);
  }

  const extension =
    file.type === "image/jpeg"
      ? "jpg"
      : file.type === "image/png"
        ? "png"
        : "webp";
  let uploadedPath: string;
  if (env.BLOB_READ_WRITE_TOKEN) {
    try {
      const blob = await put(
        `staff/${targetUser.id}/profile.${extension}`,
        bytes,
        {
          access: "private",
          addRandomSuffix: true,
          contentType: file.type,
          cacheControlMaxAge: 300,
          token: env.BLOB_READ_WRITE_TOKEN,
        }
      );
      uploadedPath = blob.pathname;
    } catch (error) {
      logger.warn(
        { err: error, userId: targetUser.id },
        "Vercel blob upload failed, falling back to database storage."
      );
      uploadedPath = `data:${file.type};base64,${bytes.toString("base64")}`;
    }
  } else {
    uploadedPath = `data:${file.type};base64,${bytes.toString("base64")}`;
  }

  try {
    await db.user.update({
      where: { id: targetUser.id },
      data: { image: uploadedPath },
    });
  } catch (error) {
    if (!uploadedPath.startsWith("data:image/")) {
      try {
        await del(
          uploadedPath,
          env.BLOB_READ_WRITE_TOKEN
            ? { token: env.BLOB_READ_WRITE_TOKEN }
            : undefined
        );
      } catch (cleanupError) {
        logger.error(
          { err: cleanupError, userId: targetUser.id, imagePath: uploadedPath },
          "Failed to clean up an unlinked staff profile photo."
        );
      }
    }
    logger.error(
      { err: error, userId: targetUser.id },
      "Failed to save staff profile photo."
    );
    return { success: false as const, reason: "uploadFailed" as const };
  }

  if (
    targetUser.image &&
    targetUser.image !== uploadedPath &&
    isManagedProfilePhotoPath(targetUser.image, targetUser.id) &&
    !targetUser.image.startsWith("data:image/")
  ) {
    try {
      await del(
        targetUser.image,
        env.BLOB_READ_WRITE_TOKEN
          ? { token: env.BLOB_READ_WRITE_TOKEN }
          : undefined
      );
    } catch (error) {
      logger.warn(
        { err: error, userId: targetUser.id, imagePath: targetUser.image },
        "Staff profile photo updated, but the previous photo could not be deleted."
      );
    }
  }

  revalidatePath("/profile");
  revalidatePath("/staff");
  revalidatePath("/users");
  revalidatePath("/staff/attendance");
  revalidatePath("/staff/leave");
  revalidatePath("/", "layout");
  revalidatePath(
    targetUser.employeeProfile
      ? `/staff/${targetUser.employeeProfile.id}`
      : `/profile`
  );
  return { success: true as const };
}
