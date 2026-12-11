import { NextRequest, NextResponse } from "next/server";
import { PaymentMethod, Prisma, SaleStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { requireMobileSalesUser } from "@/lib/auth/mobile";

export async function GET(request: NextRequest) {
  const authResult = await requireMobileSalesUser("sale:readOwn");
  if (authResult.errorResponse) return authResult.errorResponse;
  const { user } = authResult;

  const filter = request.nextUrl.searchParams.get("filter") ?? "ALL";
  const search = request.nextUrl.searchParams.get("search")?.trim();
  const now = new Date();

  const baseWhere: Prisma.SaleWhereInput = {
    soldById: user.id,
    paymentMethod: PaymentMethod.CREDIT,
    ...(search
      ? {
          OR: [
            { number: { contains: search, mode: "insensitive" } },
            {
              customer: {
                businessName: { contains: search, mode: "insensitive" },
              },
            },
          ],
        }
      : {}),
  };

  const listWhere: Prisma.SaleWhereInput = { ...baseWhere };
  if (filter === "OVERDUE") {
    listWhere.status = SaleStatus.COMPLETED;
    listWhere.amountDue = { gt: 0 };
    listWhere.dueDate = { lt: now };
  } else if (filter === "OPEN") {
    listWhere.status = SaleStatus.COMPLETED;
    listWhere.amountDue = { gt: 0 };
  } else if (filter === "PAID") {
    listWhere.status = SaleStatus.COMPLETED;
    listWhere.amountDue = { lte: 0 };
  }

  const [invoices, totalCount, agg, overdueCount] = await Promise.all([
    db.sale.findMany({
      where: listWhere,
      orderBy: [{ soldAt: "desc" }],
      take: 50,
      include: {
        customer: { select: { id: true, businessName: true, phone: true } },
      },
    }),
    db.sale.count({ where: baseWhere }),
    db.sale.aggregate({
      where: { ...baseWhere, status: SaleStatus.COMPLETED },
      _sum: { total: true, amountPaid: true, amountDue: true },
    }),
    db.sale.count({
      where: {
        ...baseWhere,
        status: SaleStatus.COMPLETED,
        amountDue: { gt: 0 },
        dueDate: { lt: now },
      },
    }),
  ]);

  return NextResponse.json({
    summary: {
      totalCount,
      totalInvoiced: (agg._sum.total ?? 0).toString(),
      totalPaid: (agg._sum.amountPaid ?? 0).toString(),
      totalDue: (agg._sum.amountDue ?? 0).toString(),
      overdueCount,
    },
    invoices: invoices.map((inv) => {
      const due = Number(inv.amountDue);
      const isOverdue =
        inv.status === SaleStatus.COMPLETED &&
        due > 0 &&
        inv.dueDate != null &&
        inv.dueDate < now;
      return {
        id: inv.id,
        number: inv.number,
        soldAt: inv.soldAt.toISOString(),
        dueDate: inv.dueDate?.toISOString() ?? null,
        status: inv.status,
        total: inv.total.toString(),
        amountPaid: inv.amountPaid.toString(),
        amountDue: inv.amountDue.toString(),
        isOverdue,
        customerName: inv.customer?.businessName ?? "Walk-in Customer",
        customerPhone: inv.customer?.phone ?? null,
      };
    }),
  });
}
