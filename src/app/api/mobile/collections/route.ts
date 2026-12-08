import { NextRequest, NextResponse } from "next/server";
import { PaymentMethod, Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireMobileSalesUser } from "@/lib/auth/mobile";
import { getFieldCustomerWhere } from "@/features/field/customer-scope";
import { getNextSequenceNumber } from "@/lib/sequences";

export async function GET() {
  const authResult = await requireMobileSalesUser("customer:collect");
  if (authResult.errorResponse) return authResult.errorResponse;
  const { user } = authResult;

  const [customers, payments] = await Promise.all([
    db.customer.findMany({
      where: { ...(await getFieldCustomerWhere(user.id)), balance: { gt: 0 } },
      orderBy: { businessName: "asc" },
      select: { id: true, businessName: true, balance: true },
    }),
    db.customerPayment.findMany({
      where: { receivedById: user.id },
      orderBy: { receivedAt: "desc" },
      take: 30,
      include: {
        customer: { select: { id: true, businessName: true } },
      },
    }),
  ]);

  return NextResponse.json({
    customers: customers.map((c) => ({
      id: c.id,
      businessName: c.businessName,
      balance: c.balance.toString(),
    })),
    payments: payments.map((p) => ({
      id: p.id,
      number: p.number,
      customerName: p.customer.businessName,
      amount: p.amount.toString(),
      method: p.method,
      reference: p.reference,
      receivedAt: p.receivedAt.toISOString(),
    })),
  });
}

const collectSchema = z.object({
  customerId: z.string().min(1),
  amount: z.coerce.number().positive(),
  method: z.nativeEnum(PaymentMethod),
  reference: z.string().trim().optional(),
  notes: z.string().trim().optional(),
});

export async function POST(request: NextRequest) {
  const authResult = await requireMobileSalesUser("customer:collect");
  if (authResult.errorResponse) return authResult.errorResponse;
  const { user } = authResult;

  const body = await request.json().catch(() => null);
  const parsed = collectSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid payment payload" },
      { status: 400 }
    );
  }

  const account = await db.customer.findFirst({
    where: {
      id: parsed.data.customerId,
      ...(await getFieldCustomerWhere(user.id)),
    },
    select: { id: true, balance: true, businessName: true },
  });
  if (!account) {
    return NextResponse.json({ error: "Customer not found" }, { status: 404 });
  }

  const paymentAmount = new Prisma.Decimal(parsed.data.amount.toFixed(2));
  if (paymentAmount.lessThan(new Prisma.Decimal("0.01"))) {
    return NextResponse.json(
      { error: "Payment amount must be at least 0.01 ETB" },
      { status: 400 }
    );
  }
  if (paymentAmount.greaterThan(account.balance)) {
    return NextResponse.json(
      {
        error: `Amount (${paymentAmount.toFixed(2)} ETB) cannot exceed balance (${account.balance.toFixed(2)} ETB)`,
      },
      { status: 400 }
    );
  }

  const payment = await db.$transaction(async (tx) => {
    const firstWarehouse = await tx.warehouse.findFirst({
      where: { kind: "WAREHOUSE", isActive: true },
      select: { id: true, code: true },
    });
    const number = firstWarehouse
      ? await getNextSequenceNumber(tx, {
          warehouseId: firstWarehouse.id,
          branchCode: firstWarehouse.code,
          docType: "RCT",
        })
      : `RCT-${Date.now()}`;

    const created = await tx.customerPayment.create({
      data: {
        number,
        customerId: account.id,
        amount: paymentAmount,
        method: parsed.data.method,
        reference: parsed.data.reference || null,
        notes: parsed.data.notes || null,
        receivedById: user.id,
      },
    });

    const openSales = await tx.sale.findMany({
      where: {
        customerId: account.id,
        status: "COMPLETED",
        amountDue: { gt: 0 },
      },
      orderBy: { soldAt: "asc" },
      select: { id: true, amountPaid: true, amountDue: true },
    });

    let remaining = paymentAmount;
    for (const sale of openSales) {
      if (remaining.lte(0)) break;
      const alloc = remaining.gte(sale.amountDue) ? sale.amountDue : remaining;
      await tx.sale.update({
        where: { id: sale.id },
        data: {
          amountPaid: sale.amountPaid.add(alloc),
          amountDue: sale.amountDue.sub(alloc),
        },
      });
      remaining = remaining.sub(alloc);
    }

    await tx.customer.update({
      where: { id: account.id },
      data: {
        balance: account.balance.sub(paymentAmount),
      },
    });

    return created;
  });

  return NextResponse.json(
    { success: true, id: payment.id, number: payment.number },
    { status: 201 }
  );
}
