import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireMobileSalesUser } from "@/lib/auth/mobile";
import { getFieldCustomerWhere } from "@/features/field/customer-scope";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authResult = await requireMobileSalesUser("customer:read");
  if (authResult.errorResponse) return authResult.errorResponse;
  const { user } = authResult;
  const { id } = await context.params;

  const [scopeWhere, setting] = await Promise.all([
    getFieldCustomerWhere(user.id),
    db.setting.findUnique({
      where: { id: "singleton" },
      select: { overdueGraceDays: true, blockSaleOnOverdue: true },
    }),
  ]);

  const overdueCutoff = new Date();
  overdueCutoff.setDate(
    overdueCutoff.getDate() - (setting?.overdueGraceDays ?? 0)
  );

  const customer = await db.customer.findFirst({
    where: { id, ...scopeWhere },
    include: {
      sales: {
        orderBy: { soldAt: "desc" },
        take: 50,
        select: {
          id: true,
          number: true,
          status: true,
          paymentMethod: true,
          total: true,
          amountPaid: true,
          amountDue: true,
          dueDate: true,
          soldAt: true,
          soldBy: { select: { name: true } },
        },
      },
      payments: {
        orderBy: { receivedAt: "desc" },
        take: 50,
        select: {
          id: true,
          number: true,
          amount: true,
          method: true,
          reference: true,
          notes: true,
          receivedAt: true,
          receivedBy: { select: { name: true } },
        },
      },
    },
  });

  if (!customer) {
    return NextResponse.json({ error: "Customer not found" }, { status: 404 });
  }

  const hasOverdueInvoices =
    (setting?.blockSaleOnOverdue ?? true) &&
    customer.sales.some(
      (s) =>
        s.status === "COMPLETED" &&
        Number(s.amountDue) > 0 &&
        s.dueDate != null &&
        s.dueDate < overdueCutoff
    );

  return NextResponse.json({
    customer: {
      id: customer.id,
      code: customer.code,
      businessName: customer.businessName,
      businessType: customer.businessType,
      contactPerson: customer.contactPerson,
      phone: customer.phone,
      email: customer.email,
      tin: customer.tin,
      lat: customer.lat,
      lng: customer.lng,
      creditEnabled: customer.creditEnabled,
      creditLimit: customer.creditLimit.toString(),
      balance: customer.balance.toString(),
      hasOverdueInvoices,
      createdAt: customer.createdAt.toISOString(),
      sales: customer.sales.map((s) => ({
        id: s.id,
        number: s.number,
        status: s.status,
        paymentMethod: s.paymentMethod,
        total: s.total.toString(),
        amountPaid: s.amountPaid.toString(),
        amountDue: s.amountDue.toString(),
        dueDate: s.dueDate?.toISOString() ?? null,
        soldAt: s.soldAt.toISOString(),
        soldByName: s.soldBy.name,
      })),
      payments: customer.payments.map((p) => ({
        id: p.id,
        number: p.number,
        amount: p.amount.toString(),
        method: p.method,
        reference: p.reference,
        notes: p.notes,
        receivedAt: p.receivedAt.toISOString(),
        receivedByName: p.receivedBy.name,
      })),
    },
  });
}
