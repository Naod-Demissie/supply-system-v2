import { NextRequest, NextResponse } from "next/server";
import { PaymentMethod, SaleChannel } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireMobileSalesUser } from "@/lib/auth/mobile";
import { getFieldCustomerWhere } from "@/features/field/customer-scope";
import { createSale } from "@/server/services/sale.service";

export async function GET() {
  const authResult = await requireMobileSalesUser("field:access");
  if (authResult.errorResponse) return authResult.errorResponse;
  const { user } = authResult;

  const [setting, customerWhere] = await Promise.all([
    db.setting.findUnique({
      where: { id: "singleton" },
      select: {
        vatRate: true,
        pricesIncludeVat: true,
        overdueGraceDays: true,
        blockSaleOnOverdue: true,
        blockNearExpiryDays: true,
      },
    }),
    getFieldCustomerWhere(user.id),
  ]);

  const overdueCutoff = new Date();
  overdueCutoff.setDate(
    overdueCutoff.getDate() - (setting?.overdueGraceDays ?? 0)
  );
  const nearExpiryCutoff = new Date();
  nearExpiryCutoff.setDate(
    nearExpiryCutoff.getDate() + (setting?.blockNearExpiryDays ?? 0)
  );

  const [customers, van, bankAccounts] = await Promise.all([
    db.customer.findMany({
      where: customerWhere,
      orderBy: { businessName: "asc" },
      select: {
        id: true,
        businessName: true,
        email: true,
        creditEnabled: true,
        creditLimit: true,
        balance: true,
        sales: {
          where: {
            status: "COMPLETED",
            amountDue: { gt: 0 },
            dueDate: { lt: overdueCutoff },
          },
          select: { id: true },
        },
      },
    }),
    db.warehouse.findFirst({
      where: { kind: "VAN", ownerUserId: user.id, isActive: true },
      select: {
        id: true,
        stockBatches: {
          where: {
            quantityOnHand: { gt: 0 },
            expiryDate: { gt: nearExpiryCutoff },
          },
          select: {
            productId: true,
            quantityOnHand: true,
            expiryDate: true,
          },
        },
      },
    }),
    db.bankAccount.findMany({
      where: { isActive: true, type: "BANK" },
      orderBy: [{ bankName: "asc" }, { name: "asc" }],
      select: { id: true, bankName: true, name: true, accountNumber: true },
    }),
  ]);

  const stockByProduct = new Map<string, number>();
  const earliestExpiryByProduct = new Map<string, Date>();
  for (const batch of van?.stockBatches ?? []) {
    stockByProduct.set(
      batch.productId,
      (stockByProduct.get(batch.productId) ?? 0) + batch.quantityOnHand
    );
    const earliest = earliestExpiryByProduct.get(batch.productId);
    if (!earliest || batch.expiryDate < earliest) {
      earliestExpiryByProduct.set(batch.productId, batch.expiryDate);
    }
  }

  const products = stockByProduct.size
    ? await db.product.findMany({
        where: { id: { in: [...stockByProduct.keys()] }, isActive: true },
        orderBy: { name: "asc" },
        select: {
          id: true,
          name: true,
          imageUrl: true,
          images: {
            orderBy: { sortOrder: "asc" },
            take: 1,
            select: { url: true },
          },
          baseUnitName: true,
          vatApplicable: true,
          chargeDelivery: true,
          deliveryFee: true,
          units: {
            orderBy: { factor: "asc" },
            select: { id: true, name: true, factor: true, defaultPrice: true },
          },
        },
      })
    : [];

  return NextResponse.json({
    customers: customers.map((c) => ({
      id: c.id,
      businessName: c.businessName,
      email: c.email,
      creditEnabled: c.creditEnabled,
      creditLimit: c.creditLimit.toString(),
      balance: c.balance.toString(),
      hasOverdueInvoices:
        (setting?.blockSaleOnOverdue ?? true) && c.sales.length > 0,
    })),
    products: products.map((p) => ({
      id: p.id,
      name: p.name,
      imageUrl: p.imageUrl ?? p.images[0]?.url ?? null,
      baseUnitName: p.baseUnitName,
      vatApplicable: p.vatApplicable,
      chargeDelivery: p.chargeDelivery,
      deliveryFee: p.deliveryFee?.toString() ?? "0",
      availableBaseQuantity: stockByProduct.get(p.id) ?? 0,
      earliestExpiry: earliestExpiryByProduct.get(p.id)?.toISOString() ?? null,
      units: p.units.map((u) => ({
        id: u.id,
        name: u.name,
        factor: u.factor,
        defaultPrice: u.defaultPrice.toString(),
      })),
    })),
    bankAccounts,
    vatRate: setting?.vatRate.toString() ?? "15.00",
    pricesIncludeVat: setting?.pricesIncludeVat ?? false,
  });
}

const createFieldSaleSchema = z
  .object({
    customerId: z.string().min(1),
    paymentMethod: z.nativeEnum(PaymentMethod),
    amountPaid: z.coerce.number().min(0).optional(),
    bankAccountId: z.string().min(1).optional(),
    reference: z.string().trim().optional(),
    proofUrl: z.string().optional(),
    visitId: z.string().optional(),
    lat: z.number().finite().min(-90).max(90).optional(),
    lng: z.number().finite().min(-180).max(180).optional(),
    notes: z.string().trim().optional(),
    idempotencyKey: z.string().min(1),
    items: z
      .array(
        z.object({
          productId: z.string().min(1),
          productUnitId: z.string().min(1),
          quantity: z.coerce.number().int().min(1),
        })
      )
      .min(1),
  })
  .superRefine((input, ctx) => {
    if (
      (input.lat !== undefined && input.lng === undefined) ||
      (input.lng !== undefined && input.lat === undefined)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["lat"],
        message: "Both latitude and longitude are required when pinning a location",
      });
    }
    if (input.paymentMethod === PaymentMethod.BANK_TRANSFER) {
      if (!input.bankAccountId) {
        ctx.addIssue({
          code: "custom",
          path: ["bankAccountId"],
          message: "Select the bank account that received the transfer",
        });
      }
      if (!input.proofUrl) {
        ctx.addIssue({
          code: "custom",
          path: ["proofUrl"],
          message: "Provide bank transfer proof URL or reference",
        });
      }
    }
  });

export async function POST(request: NextRequest) {
  const authResult = await requireMobileSalesUser("sale:create");
  if (authResult.errorResponse) return authResult.errorResponse;
  const { user } = authResult;

  const body = await request.json().catch(() => null);
  const parsed = createFieldSaleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid sale payload" },
      { status: 400 }
    );
  }

  const customer = await db.customer.findFirst({
    where: {
      id: parsed.data.customerId,
      ...(await getFieldCustomerWhere(user.id)),
    },
    select: { id: true },
  });
  if (!customer) {
    return NextResponse.json({ error: "Customer not found" }, { status: 404 });
  }

  if (parsed.data.visitId) {
    const visit = await db.visit.findFirst({
      where: {
        id: parsed.data.visitId,
        userId: user.id,
        customerId: parsed.data.customerId,
        checkOutAt: null,
      },
      select: { id: true },
    });
    if (!visit) {
      return NextResponse.json(
        { error: "Active visit not found" },
        { status: 404 }
      );
    }
  }

  const van = await db.warehouse.findFirst({
    where: { kind: "VAN", ownerUserId: user.id, isActive: true },
    select: { id: true },
  });
  if (!van) {
    return NextResponse.json(
      { error: "No active van assigned to your account" },
      { status: 400 }
    );
  }

  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const activeDay = await db.fieldDay.findFirst({
    where: { userId: user.id, date: today, status: "ACTIVE" },
    select: { id: true },
  });
  if (!activeDay) {
    return NextResponse.json(
      { error: "Check in before recording a field sale" },
      { status: 400 }
    );
  }

  if (parsed.data.paymentMethod === PaymentMethod.BANK_TRANSFER) {
    const bankAccount = await db.bankAccount.findFirst({
      where: { id: parsed.data.bankAccountId, isActive: true, type: "BANK" },
      select: { id: true },
    });
    if (!bankAccount) {
      return NextResponse.json(
        { error: "Select an active bank account" },
        { status: 400 }
      );
    }
  }

  try {
    const sale = await db.$transaction(async (tx) => {
      const created = await createSale(tx, {
        warehouseId: van.id,
        customerId: parsed.data.customerId,
        channel: SaleChannel.FIELD,
        soldById: user.id,
        paymentMethod: parsed.data.paymentMethod,
        amountPaid: parsed.data.amountPaid,
        bankAccountId: parsed.data.bankAccountId,
        reference: parsed.data.reference,
        proofUrl: parsed.data.proofUrl,
        visitId: parsed.data.visitId,
        fieldDayId: activeDay.id,
        lat: parsed.data.lat ?? null,
        lng: parsed.data.lng ?? null,
        notes: parsed.data.notes,
        idempotencyKey: parsed.data.idempotencyKey,
        items: parsed.data.items,
      });

      if (parsed.data.visitId) {
        await tx.visit.update({
          where: { id: parsed.data.visitId },
          data: {
            saleId: created.id,
            outcome: "SALE",
            checkOutAt: new Date(),
          },
        });
      }

      return created;
    });

    return NextResponse.json(
      { success: true, id: sale.id, number: sale.number },
      { status: 201 }
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to create sale";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
