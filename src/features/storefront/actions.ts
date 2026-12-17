"use server";

import { z } from "zod";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth/auth";
import { requireUser } from "@/lib/auth/session";
import { ForbiddenError } from "@/lib/rbac/guards";
import { computeOrderTotals } from "@/server/services/order-totals.service";
import { getNextSequenceNumber } from "@/lib/sequences";
import { normalizeEthiopianPhone } from "@/lib/validation";
import { sendOrderStatusEmail } from "@/lib/email/order-emails";
import { BusinessType, Prisma, Role } from "@prisma/client";
import { revalidatePath } from "next/cache";

const registerCustomerSchema = z.object({
  email: z.string().trim().email("Valid email is required"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  businessName: z.string().trim().min(2, "Business name is required"),
  businessType: z.nativeEnum(BusinessType).default(BusinessType.RESTAURANT),
  contactPerson: z.string().trim().min(2, "Contact person is required"),
  phone: z.string().trim().min(9, "Phone number is required"),
  tin: z.string().trim().optional().or(z.literal("")),
  tradeLicenseNo: z.string().trim().optional().or(z.literal("")),
  address: z.object({
    label: z.string().trim().min(1).default("Main Branch"),
    recipientName: z.string().trim().min(2),
    phone: z.string().trim().min(9),
    region: z.string().trim().min(2),
    city: z.string().trim().min(2),
    subcity: z.string().trim().optional().or(z.literal("")),
    woreda: z.string().trim().optional().or(z.literal("")),
    streetAddress: z.string().trim().min(3),
    lat: z.number().optional().nullable(),
    lng: z.number().optional().nullable(),
  }),
});

export async function registerCustomerAction(raw: z.infer<typeof registerCustomerSchema>) {
  const parsed = registerCustomerSchema.safeParse(raw);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || "Invalid input" };
  }

  const input = parsed.data;
  const email = input.email.toLowerCase();
  const phone = normalizeEthiopianPhone(input.phone) || input.phone;

  const existingUser = await db.user.findUnique({ where: { email } });
  if (existingUser) {
    return { error: "An account with this email already exists." };
  }

  const ctx = await auth.$context;
  const passwordHash = await ctx.password.hash(input.password);

  await db.$transaction(async (tx) => {
    const mainWh = await tx.warehouse.findFirst({
      where: { kind: "WAREHOUSE", isActive: true },
      select: { id: true, code: true },
    });
    const code = mainWh
      ? await getNextSequenceNumber(tx, {
          warehouseId: mainWh.id,
          branchCode: mainWh.code,
          docType: "CUS",
        })
      : `CUS-${Date.now().toString(36).toUpperCase()}`;
    const user = await tx.user.create({
      data: {
        name: input.contactPerson,
        email,
        emailVerified: true,
        role: Role.CUSTOMER,
        isActive: true,
        phone,
      },
    });

    await tx.account.create({
      data: {
        accountId: user.id,
        providerId: "credential",
        userId: user.id,
        password: passwordHash,
      },
    });

    const customer = await tx.customer.create({
      data: {
        code,
        businessName: input.businessName,
        businessType: input.businessType,
        contactPerson: input.contactPerson,
        phone,
        email,
        tin: input.tin || null,
        tradeLicenseNo: input.tradeLicenseNo || null,
        source: "ONLINE",
        userId: user.id,
        lat: input.address.lat ?? null,
        lng: input.address.lng ?? null,
      },
    });

    await tx.customerAddress.create({
      data: {
        customerId: customer.id,
        label: input.address.label,
        recipientName: input.address.recipientName,
        phone: normalizeEthiopianPhone(input.address.phone) || input.address.phone,
        region: input.address.region,
        city: input.address.city,
        subcity: input.address.subcity || null,
        woreda: input.address.woreda || null,
        streetAddress: input.address.streetAddress,
        lat: input.address.lat ?? null,
        lng: input.address.lng ?? null,
        isDefault: true,
      },
    });
  });

  return { success: true };
}

const addressSchema = z.object({
  id: z.string().optional(),
  label: z.string().trim().min(1, "Label is required"),
  recipientName: z.string().trim().min(2, "Recipient name is required"),
  phone: z.string().trim().min(9, "Phone is required"),
  region: z.string().trim().min(2, "Region is required"),
  city: z.string().trim().min(2, "City is required"),
  subcity: z.string().trim().optional().or(z.literal("")),
  woreda: z.string().trim().optional().or(z.literal("")),
  streetAddress: z.string().trim().min(3, "Street address is required"),
  isDefault: z.boolean().default(false),
});

async function requireCustomerRecord() {
  const user = await requireUser();
  if (!user.isActive) {
    throw new ForbiddenError("Inactive customer accounts cannot perform this action.");
  }
  if (user.role !== Role.CUSTOMER) {
    throw new ForbiddenError("Only customer accounts can perform this action.");
  }
  let customer = await db.customer.findUnique({
    where: { userId: user.id },
  });
  if (!customer) {
    customer = await db.$transaction(async (tx) => {
      const existing = await tx.customer.findUnique({
        where: { userId: user.id },
      });
      if (existing) return existing;

      const mainWh = await tx.warehouse.findFirst({
        where: { kind: "WAREHOUSE", isActive: true },
        select: { id: true, code: true },
      });
      const code = mainWh
        ? await getNextSequenceNumber(tx, {
            warehouseId: mainWh.id,
            branchCode: mainWh.code,
            docType: "CUS",
          })
        : `CUS-${Date.now().toString(36).toUpperCase()}`;

      return tx.customer.create({
        data: {
          code,
          businessName: user.name || "Customer",
          businessType: BusinessType.RESTAURANT,
          contactPerson: user.name || "Customer",
          phone: normalizeEthiopianPhone(user.phone || "") || user.phone || "+251900000000",
          email: user.email,
          source: "ONLINE",
          userId: user.id,
        },
      });
    });
  }
  return { user, customer };
}

export async function saveCustomerAddressAction(raw: z.infer<typeof addressSchema>) {
  try {
    const { customer } = await requireCustomerRecord();
    const parsed = addressSchema.safeParse(raw);
    if (!parsed.success) {
      return { error: parsed.error.issues[0]?.message || "Invalid address" };
    }
    const d = parsed.data;

    const address = await db.$transaction(async (tx) => {
      if (d.isDefault) {
        await tx.customerAddress.updateMany({
          where: { customerId: customer.id },
          data: { isDefault: false },
        });
      }
      if (d.id) {
        return tx.customerAddress.update({
          where: { id: d.id, customerId: customer.id },
          data: {
            label: d.label,
            recipientName: d.recipientName,
            phone: d.phone,
            region: d.region,
            city: d.city,
            subcity: d.subcity || null,
            woreda: d.woreda || null,
            streetAddress: d.streetAddress,
            isDefault: d.isDefault,
          },
        });
      }
      return tx.customerAddress.create({
        data: {
          customerId: customer.id,
          label: d.label,
          recipientName: d.recipientName,
          phone: d.phone,
          region: d.region,
          city: d.city,
          subcity: d.subcity || null,
          woreda: d.woreda || null,
          streetAddress: d.streetAddress,
          isDefault: d.isDefault,
        },
      });
    });

    revalidatePath("/account/addresses");
    revalidatePath("/checkout");
    return { success: true, address };
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "Failed to save address",
    };
  }
}

export async function deleteCustomerAddressAction(addressId: string) {
  const { customer } = await requireCustomerRecord();
  await db.customerAddress.deleteMany({
    where: { id: addressId, customerId: customer.id },
  });
  revalidatePath("/account/addresses");
  revalidatePath("/checkout");
  return { success: true };
}

const placeOrderSchema = z
  .object({
    addressId: z.string().min(1, "Shipping address is required"),
    paymentMethod: z.enum(["CASH", "BANK_TRANSFER"]),
    bankAccountId: z.string().trim().optional().or(z.literal("")),
    paymentReference: z.string().trim().optional().or(z.literal("")),
    paymentProofUrl: z.string().trim().optional().or(z.literal("")),
    customerNote: z.string().trim().optional().or(z.literal("")),
    requestedDeliveryDate: z.string().optional().or(z.literal("")),
    idempotencyKey: z.string().min(8),
    items: z
      .array(
        z.object({
          productUnitId: z.string().min(1),
          quantity: z.number().int().min(1),
        })
      )
      .min(1, "Cart cannot be empty"),
  })
  .refine(
    (d) =>
      d.paymentMethod !== "BANK_TRANSFER" ||
      Boolean(d.paymentProofUrl && d.paymentProofUrl.trim().length > 0),
    {
      message: "Bank transfer requires uploading a payment screenshot.",
      path: ["paymentProofUrl"],
    }
  );

export async function placeOnlineOrderAction(raw: z.infer<typeof placeOrderSchema>) {
  const { customer } = await requireCustomerRecord();
  const parsed = placeOrderSchema.safeParse(raw);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || "Invalid order payload" };
  }
  const input = parsed.data;

  // Idempotency check
  const existingOrder = await db.salesOrder.findUnique({
    where: { idempotencyKey: input.idempotencyKey },
    select: { id: true, number: true },
  });
  if (existingOrder) {
    return { success: true, orderId: existingOrder.id, number: existingOrder.number };
  }

  const address = await db.customerAddress.findFirst({
    where: { id: input.addressId, customerId: customer.id },
  });
  if (!address) {
    return { error: "Selected shipping address not found." };
  }

  const setting = await db.setting.findUnique({
    where: { id: "singleton" },
    select: {
      vatRate: true,
      pricesIncludeVat: true,
      minOrderAmount: true,
      storefrontEnabled: true,
    },
  });
  if (setting && !setting.storefrontEnabled) {
    return { error: "Online ordering is currently paused." };
  }

  const unitIds = input.items.map((i) => i.productUnitId);
  const dbUnits = await db.productUnit.findMany({
    where: {
      id: { in: unitIds },
      product: { isPublished: true, isActive: true },
    },
    include: {
      product: {
        select: {
          id: true,
          vatApplicable: true,
          chargeDelivery: true,
          deliveryFee: true,
        },
      },
    },
  });
  const unitMap = new Map(dbUnits.map((u) => [u.id, u]));

  for (const item of input.items) {
    if (!unitMap.has(item.productUnitId)) {
      return {
        error:
          "One or more items in your cart are no longer available. Please review your cart.",
      };
    }
  }

  const vatRate = setting?.vatRate ?? new Prisma.Decimal(15);
  const pricesIncludeVat = setting?.pricesIncludeVat ?? false;

  const computed = computeOrderTotals({
    vatRate,
    pricesIncludeVat,
    items: input.items.map((i) => {
      const u = unitMap.get(i.productUnitId)!;
      return {
        quantity: i.quantity,
        unitPrice: u.defaultPrice,
        vatApplicable: u.product.vatApplicable,
        chargeDelivery: u.product.chargeDelivery,
        deliveryFeePerUnit: u.product.deliveryFee,
      };
    }),
  });

  if (setting?.minOrderAmount && computed.total.lessThan(setting.minOrderAmount)) {
    return {
      error: `Minimum order amount is ETB ${setting.minOrderAmount.toFixed(2)}.`,
    };
  }

  const order = await db.$transaction(async (tx) => {
    const mainWh = await tx.warehouse.findFirst({
      where: { kind: "WAREHOUSE", isActive: true },
      select: { id: true, code: true },
    });
    const number = mainWh
      ? await getNextSequenceNumber(tx, {
          warehouseId: mainWh.id,
          branchCode: mainWh.code,
          docType: "SO",
        })
      : `SO-${Date.now()}`;

    return tx.salesOrder.create({
      data: {
        number,
        customerId: customer.id,
        addressSnapshot: {
          label: address.label,
          recipientName: address.recipientName,
          phone: address.phone,
          region: address.region,
          city: address.city,
          subcity: address.subcity,
          woreda: address.woreda,
          streetAddress: address.streetAddress,
          lat: address.lat,
          lng: address.lng,
        },
        status: "PENDING",
        paymentMethod: input.paymentMethod,
        bankAccountId:
          input.paymentMethod === "BANK_TRANSFER" && input.bankAccountId
            ? input.bankAccountId
            : null,
        paymentReference:
          input.paymentMethod === "BANK_TRANSFER" && input.paymentReference
            ? input.paymentReference.trim()
            : null,
        paymentProofUrl: input.paymentProofUrl || null,
        paymentVerification:
          input.paymentMethod === "BANK_TRANSFER" ? "PENDING" : "NOT_REQUIRED",
        subtotal: computed.subtotal,
        vatAmount: computed.vatAmount,
        deliveryFee: computed.deliveryFee,
        total: computed.total,
        customerNote: input.customerNote || null,
        requestedDeliveryDate: input.requestedDeliveryDate
          ? new Date(input.requestedDeliveryDate)
          : null,
        idempotencyKey: input.idempotencyKey,
        items: {
          create: input.items.map((i, idx) => {
            const u = unitMap.get(i.productUnitId)!;
            const line = computed.lines[idx];
            return {
              productId: u.product.id,
              productUnitId: u.id,
              quantity: i.quantity,
              unitPrice: u.defaultPrice,
              vatAmount: line.vatAmount,
              deliveryFee: line.deliveryFee,
              lineTotal: line.lineTotal,
            };
          }),
        },
      },
      select: { id: true, number: true },
    });
  }, { maxWait: 10000, timeout: 20000 });

  if (customer.email) {
    await sendOrderStatusEmail({
      to: customer.email,
      customerName: customer.businessName,
      orderNumber: order.number,
      status: "PLACED",
      totalEtb: computed.total.toFixed(2),
      url: `${process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"}/en/account/orders/${order.id}`,
    });
  }

  revalidatePath("/account/orders");
  revalidatePath("/orders");
  return { success: true, orderId: order.id, number: order.number };
}

export async function setDefaultCustomerAddressAction(addressId: string) {
  const { customer } = await requireCustomerRecord();
  const existing = await db.customerAddress.findFirst({
    where: { id: addressId, customerId: customer.id },
    select: { id: true },
  });
  if (!existing) {
    return { error: "Address not found" };
  }

  await db.$transaction(async (tx) => {
    await tx.customerAddress.updateMany({
      where: { customerId: customer.id },
      data: { isDefault: false },
    });
    await tx.customerAddress.update({
      where: { id: addressId },
      data: { isDefault: true },
    });
  });

  revalidatePath("/account/addresses");
  revalidatePath("/checkout");
  return { success: true };
}

const updateProfileSchema = z.object({
  businessName: z.string().trim().min(2, "Business name is required"),
  businessType: z.nativeEnum(BusinessType),
  contactPerson: z.string().trim().min(2, "Contact person is required"),
  phone: z.string().trim().min(9, "Phone number is required"),
  tin: z.string().trim().optional().or(z.literal("")),
  tradeLicenseNo: z.string().trim().optional().or(z.literal("")),
});

export async function updateCustomerProfileAction(
  raw: z.infer<typeof updateProfileSchema>
) {
  const { user, customer } = await requireCustomerRecord();
  const parsed = updateProfileSchema.safeParse(raw);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || "Invalid input" };
  }
  const d = parsed.data;
  const phone = normalizeEthiopianPhone(d.phone) || d.phone;

  await db.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: user.id },
      data: { name: d.contactPerson, phone },
    });
    await tx.customer.update({
      where: { id: customer.id },
      data: {
        businessName: d.businessName,
        businessType: d.businessType,
        contactPerson: d.contactPerson,
        phone,
        tin: d.tin || null,
        tradeLicenseNo: d.tradeLicenseNo || null,
      },
    });
  });

  revalidatePath("/account");
  revalidatePath("/account/profile");
  return { success: true };
}
