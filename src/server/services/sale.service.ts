import { PaymentMethod, Prisma, SaleChannel, VerificationStatus } from "@prisma/client";
import { ValidationError } from "@/lib/rbac/guards";
import { getNextSequenceNumber } from "@/lib/sequences";
import { allocateFefoForLocation } from "@/server/services/fefo.service";
import { applyStockMovement } from "@/server/services/stock.service";
import { computeOrderTotals } from "@/server/services/order-totals.service";
import {
  assertDayOpenForSaleMutation,
  syncSalesCashReconciliationForDay,
  toEatDateString,
} from "@/server/services/reconciliation.service";

export interface CreateSaleLineInput {
  productId: string;
  productUnitId: string;
  quantity: number;
  unitPrice?: number | string;
}

export interface CreateSaleInput {
  warehouseId: string;
  customerId: string;
  channel: SaleChannel;
  soldById: string;
  paymentMethod: PaymentMethod;
  amountPaid?: number | string;
  bankAccountId?: string | null;
  reference?: string | null;
  proofUrl?: string | null;
  visitId?: string | null;
  fieldDayId?: string | null;
  lat?: number | null;
  lng?: number | null;
  salesOrderId?: string | null;
  notes?: string | null;
  idempotencyKey: string;
  items: CreateSaleLineInput[];
}

export async function createSale(
  tx: Prisma.TransactionClient,
  input: CreateSaleInput
) {
  const existing = await tx.sale.findUnique({
    where: { idempotencyKey: input.idempotencyKey },
    include: { items: true },
  });
  if (existing) {
    return existing;
  }

  if (input.items.length === 0) {
    throw new ValidationError("At least one item is required");
  }

  await assertDayOpenForSaleMutation(tx, {
    warehouseId: input.warehouseId,
    salesRepId: input.soldById,
    dateStr: toEatDateString(new Date()),
  });

  const [warehouse, customer, setting] = await Promise.all([
    tx.warehouse.findUnique({
      where: { id: input.warehouseId },
      select: { id: true, code: true, isActive: true },
    }),
    tx.customer.findUnique({
      where: { id: input.customerId },
      select: {
        id: true,
        businessName: true,
        creditEnabled: true,
        creditLimit: true,
        creditTermsDays: true,
        balance: true,
      },
    }),
    tx.setting.findUnique({
      where: { id: "singleton" },
      select: {
        vatRate: true,
        pricesIncludeVat: true,
        blockSaleOnOverdue: true,
        overdueGraceDays: true,
      },
    }),
  ]);

  if (!warehouse || !warehouse.isActive) {
    throw new ValidationError("Active warehouse/van is required");
  }
  if (!customer) {
    throw new ValidationError("Customer not found");
  }

  const unitIds = [...new Set(input.items.map((i) => i.productUnitId))];
  const units = await tx.productUnit.findMany({
    where: { id: { in: unitIds } },
    include: {
      product: {
        select: {
          id: true,
          name: true,
          vatApplicable: true,
          chargeDelivery: true,
          deliveryFee: true,
        },
      },
    },
  });
  const unitMap = new Map(units.map((u) => [u.id, u]));

  for (const item of input.items) {
    const u = unitMap.get(item.productUnitId);
    if (!u || u.productId !== item.productId) {
      throw new ValidationError("Invalid product or unit selection");
    }
    if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
      throw new ValidationError("Quantity must be a positive integer");
    }
  }

  const vatRate = Number(setting?.vatRate ?? 15);
  const pricesIncludeVat = setting?.pricesIncludeVat ?? false;

  const computed = computeOrderTotals({
    vatRate,
    pricesIncludeVat,
    items: input.items.map((item) => {
      const u = unitMap.get(item.productUnitId)!;
      return {
        quantity: item.quantity,
        unitPrice: item.unitPrice ?? u.defaultPrice,
        vatApplicable: u.product.vatApplicable,
        chargeDelivery: u.product.chargeDelivery,
        deliveryFeePerUnit: u.product.deliveryFee,
      };
    }),
  });

  const totalDecimal = new Prisma.Decimal(computed.total);
  let amountPaidDecimal = totalDecimal;
  let amountDueDecimal = new Prisma.Decimal(0);
  let dueDate: Date | null = null;
  let verification: VerificationStatus = "NOT_REQUIRED";

  if (input.paymentMethod === "BANK_TRANSFER") {
    verification = "PENDING";
  } else if (input.paymentMethod === "CREDIT") {
    if (!customer.creditEnabled) {
      throw new ValidationError(
        `Credit is not enabled for ${customer.businessName}`
      );
    }

    if (setting?.blockSaleOnOverdue !== false) {
      const graceDays = setting?.overdueGraceDays ?? 0;
      const cutoff = new Date();
      cutoff.setDate(cutoff.getDate() - graceDays);
      const overdueCount = await tx.sale.count({
        where: {
          customerId: customer.id,
          status: "COMPLETED",
          amountDue: { gt: 0 },
          dueDate: { lt: cutoff },
        },
      });
      if (overdueCount > 0) {
        throw new ValidationError(
          "Customer has overdue credit invoices exceeding grace period"
        );
      }
    }

    if (Number(input.amountPaid ?? 0) > 0) {
      throw new ValidationError(
        "Split payments are not allowed. A credit sale must be 100% on credit."
      );
    }

    amountPaidDecimal = new Prisma.Decimal(0);
    amountDueDecimal = totalDecimal;

    const projectedBalance = customer.balance.add(amountDueDecimal);
    if (projectedBalance.gt(customer.creditLimit)) {
      throw new ValidationError(
        `Credit limit exceeded (${projectedBalance.toFixed(2)} > ${customer.creditLimit.toFixed(2)} ETB)`
      );
    }

    dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + (customer.creditTermsDays || 30));
  }

  const saleNumber = await getNextSequenceNumber(tx, {
    warehouseId: warehouse.id,
    branchCode: warehouse.code,
    docType: "INV",
  });

  const saleItemsData: Prisma.SaleItemCreateWithoutSaleInput[] = [];

  for (let i = 0; i < input.items.length; i++) {
    const item = input.items[i];
    const u = unitMap.get(item.productUnitId)!;
    const line = computed.lines[i];
    const baseQty = item.quantity * u.factor;

    const allocations = await allocateFefoForLocation(tx, {
      warehouseId: warehouse.id,
      productId: item.productId,
      baseQuantity: baseQty,
    });

    for (let idx = 0; idx < allocations.length; idx++) {
      const alloc = allocations[idx];
      await applyStockMovement(tx, {
        warehouseId: warehouse.id,
        productId: item.productId,
        batchId: alloc.batchId,
        type: "SALE",
        quantityDelta: -alloc.quantity,
        unitCost: alloc.unitCost,
        refType: "SALE",
        refId: saleNumber,
        createdById: input.soldById,
      });

      const ratio = alloc.quantity / baseQty;
      saleItemsData.push({
        product: { connect: { id: item.productId } },
        productUnit: { connect: { id: item.productUnitId } },
        batch: { connect: { id: alloc.batchId } },
        quantity: idx === 0 ? item.quantity : 0,
        baseQuantity: alloc.quantity,
        unitPrice: new Prisma.Decimal(item.unitPrice ?? u.defaultPrice),
        vatAmount: new Prisma.Decimal(line.vatAmount)
          .mul(ratio)
          .toDecimalPlaces(2),
        lineTotal: new Prisma.Decimal(line.lineTotal)
          .mul(ratio)
          .toDecimalPlaces(2),
        unitCostSnapshot: alloc.unitCost,
      });
    }
  }

  const sale = await tx.sale.create({
    data: {
      warehouseId: warehouse.id,
      number: saleNumber,
      customerId: customer.id,
      channel: input.channel,
      soldById: input.soldById,
      salesOrderId: input.salesOrderId || null,
      visitId: input.visitId || null,
      fieldDayId: input.fieldDayId || null,
      lat: input.lat ?? null,
      lng: input.lng ?? null,
      subtotal: new Prisma.Decimal(computed.subtotal),
      vatAmount: new Prisma.Decimal(computed.vatAmount),
      deliveryFee: new Prisma.Decimal(computed.deliveryFee),
      total: totalDecimal,
      paymentMethod: input.paymentMethod,
      amountPaid: amountPaidDecimal,
      amountDue: amountDueDecimal,
      dueDate,
      bankAccountId: input.bankAccountId || null,
      reference: input.reference || null,
      proofUrl: input.proofUrl || null,
      verification,
      notes: input.notes || null,
      idempotencyKey: input.idempotencyKey,
      items: { create: saleItemsData },
    },
    include: { items: true },
  });

  if (amountDueDecimal.gt(0)) {
    await tx.customer.update({
      where: { id: customer.id },
      data: { balance: { increment: amountDueDecimal } },
    });
  }

  await syncSalesCashReconciliationForDay(tx, {
    salesRepId: sale.soldById,
    dateStr: toEatDateString(sale.soldAt),
    actorId: sale.soldById,
    warehouseId: sale.warehouseId,
  });

  return sale;
}

export async function voidSale(
  tx: Prisma.TransactionClient,
  input: { saleId: string; reason: string; voidedById: string }
) {
  const sale = await tx.sale.findUnique({
    where: { id: input.saleId },
    include: {
      items: true,
      fieldDay: { include: { dayClose: { select: { status: true } } } },
    },
  });
  if (!sale) throw new ValidationError("Sale not found");
  if (sale.status !== "COMPLETED") {
    throw new ValidationError("Only completed sales can be voided");
  }
  if (sale.fieldDay?.dayClose?.status === "APPROVED") {
    throw new ValidationError(
      "Cannot void an invoice after day close has been approved"
    );
  }
  const saleDayStart = new Date(
    Date.UTC(
      sale.soldAt.getUTCFullYear(),
      sale.soldAt.getUTCMonth(),
      sale.soldAt.getUTCDate()
    )
  );
  const approvedDayClose = await tx.dayClose.findFirst({
    where: {
      userId: sale.soldById,
      date: saleDayStart,
      status: "APPROVED",
    },
    select: { id: true },
  });
  if (approvedDayClose) {
    throw new ValidationError(
      "Cannot void an invoice after day close has been approved"
    );
  }

  const saleDateStr = toEatDateString(sale.soldAt);
  await assertDayOpenForSaleMutation(tx, {
    warehouseId: sale.warehouseId,
    salesRepId: sale.soldById,
    dateStr: saleDateStr,
  });

  for (const item of sale.items) {
    await applyStockMovement(tx, {
      warehouseId: sale.warehouseId,
      productId: item.productId,
      batchId: item.batchId,
      type: "ADJUSTMENT_IN",
      quantityDelta: item.baseQuantity,
      unitCost: item.unitCostSnapshot,
      refType: "SALE_VOID",
      refId: sale.id,
      reason: input.reason,
      createdById: input.voidedById,
    });
  }

  if (sale.amountDue.gt(0)) {
    await tx.customer.update({
      where: { id: sale.customerId },
      data: { balance: { decrement: sale.amountDue } },
    });
  }

  const voidedSale = await tx.sale.update({
    where: { id: sale.id },
    data: {
      status: "VOIDED",
      voidReason: input.reason,
      voidedById: input.voidedById,
      voidedAt: new Date(),
    },
  });

  await syncSalesCashReconciliationForDay(tx, {
    salesRepId: sale.soldById,
    dateStr: saleDateStr,
    actorId: input.voidedById,
    warehouseId: sale.warehouseId,
  });

  return voidedSale;
}
