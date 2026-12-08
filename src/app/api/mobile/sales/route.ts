import { NextRequest, NextResponse } from "next/server";
import { PaymentMethod, type Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requireMobileSalesUser } from "@/lib/auth/mobile";

export async function GET(request: NextRequest) {
  const authResult = await requireMobileSalesUser("sale:readOwn");
  if (authResult.errorResponse) return authResult.errorResponse;
  const { user } = authResult;

  const search = request.nextUrl.searchParams.get("search")?.trim();
  const method = request.nextUrl.searchParams.get("method");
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
  if (creditOnly) {
    where.amountDue = { gt: 0 };
  }
  if (search) {
    where.OR = [
      { number: { contains: search, mode: "insensitive" } },
      { customer: { businessName: { contains: search, mode: "insensitive" } } },
    ];
  }

  const sales = await db.sale.findMany({
    where,
    orderBy: { soldAt: "desc" },
    take: 40,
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
  });

  return NextResponse.json({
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
