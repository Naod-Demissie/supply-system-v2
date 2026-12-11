import { NextRequest, NextResponse } from "next/server";
import { PaymentMethod, SaleStatus, type Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requireMobileSalesUser } from "@/lib/auth/mobile";

export async function GET(request: NextRequest) {
  const authResult = await requireMobileSalesUser("sale:readOwn");
  if (authResult.errorResponse) return authResult.errorResponse;
  const { user } = authResult;

  const search = request.nextUrl.searchParams.get("search")?.trim();
  const method = request.nextUrl.searchParams.get("method");
  const status = request.nextUrl.searchParams.get("status");
  const dateRange = request.nextUrl.searchParams.get("dateRange");
  const creditOnly = request.nextUrl.searchParams.get("creditOnly") === "true";

  const where: Prisma.SaleWhereInput = {
    soldById: user.id,
  };

  if (
    method &&
    Object.values(PaymentMethod).includes(method as PaymentMethod)
  ) {
    where.paymentMethod = method as PaymentMethod;
  }
  if (status && Object.values(SaleStatus).includes(status as SaleStatus)) {
    where.status = status as SaleStatus;
  }
  if (creditOnly) {
    where.amountDue = { gt: 0 };
  }
  if (dateRange === "TODAY") {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    where.soldAt = { gte: start };
  } else if (dateRange === "7D") {
    const start = new Date();
    start.setDate(start.getDate() - 7);
    start.setHours(0, 0, 0, 0);
    where.soldAt = { gte: start };
  } else if (dateRange === "30D") {
    const start = new Date();
    start.setDate(start.getDate() - 30);
    start.setHours(0, 0, 0, 0);
    where.soldAt = { gte: start };
  }
  if (search) {
    where.OR = [
      { number: { contains: search, mode: "insensitive" } },
      { customer: { businessName: { contains: search, mode: "insensitive" } } },
    ];
  }

  const completedWhere: Prisma.SaleWhereInput = {
    ...where,
    status: SaleStatus.COMPLETED,
  };

  const [sales, totalCount, agg, cashAgg, digitalAgg] = await Promise.all([
    db.sale.findMany({
      where,
      orderBy: { soldAt: "desc" },
      take: 50,
      select: {
        id: true,
        number: true,
        status: true,
        channel: true,
        paymentMethod: true,
        total: true,
        amountPaid: true,
        amountDue: true,
        soldAt: true,
        customer: {
          select: { id: true, businessName: true, phone: true },
        },
        _count: { select: { items: true } },
      },
    }),
    db.sale.count({ where }),
    db.sale.aggregate({
      where: completedWhere,
      _sum: { total: true, vatAmount: true, amountDue: true },
    }),
    db.sale.aggregate({
      where: { ...completedWhere, paymentMethod: PaymentMethod.CASH },
      _sum: { amountPaid: true },
    }),
    db.sale.aggregate({
      where: {
        ...completedWhere,
        paymentMethod: PaymentMethod.BANK_TRANSFER,
      },
      _sum: { amountPaid: true },
    }),
  ]);

  return NextResponse.json({
    summary: {
      totalRevenue: (agg._sum.total ?? 0).toString(),
      totalVat: (agg._sum.vatAmount ?? 0).toString(),
      cashAmount: (cashAgg._sum.amountPaid ?? 0).toString(),
      digitalAmount: (digitalAgg._sum.amountPaid ?? 0).toString(),
      creditDue: (agg._sum.amountDue ?? 0).toString(),
      totalCount,
    },
    sales: sales.map((s) => ({
      id: s.id,
      number: s.number,
      status: s.status,
      channel: s.channel,
      paymentMethod: s.paymentMethod,
      total: s.total.toString(),
      amountPaid: s.amountPaid.toString(),
      amountDue: s.amountDue.toString(),
      soldAt: s.soldAt.toISOString(),
      customerId: s.customer?.id ?? null,
      customerName: s.customer?.businessName ?? "Walk-in Customer",
      customerPhone: s.customer?.phone ?? null,
      itemCount: s._count.items,
    })),
  });
}
