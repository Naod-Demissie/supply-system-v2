import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireMobileSalesUser } from "@/lib/auth/mobile";
import { getNextSequenceNumber } from "@/lib/sequences";

export async function GET() {
  const authResult = await requireMobileSalesUser("remittance:submit");
  if (authResult.errorResponse) return authResult.errorResponse;
  const { user } = authResult;

  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  const [bankAccounts, remittances, fieldDay] = await Promise.all([
    db.bankAccount.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true, bankName: true, accountNumber: true },
    }),
    db.cashRemittance.findMany({
      where: { submittedById: user.id },
      orderBy: { createdAt: "desc" },
      take: 25,
      include: {
        bankAccount: { select: { name: true, bankName: true } },
      },
    }),
    db.fieldDay.findUnique({
      where: { userId_date: { userId: user.id, date: today } },
      select: { id: true },
    }),
  ]);

  return NextResponse.json({
    bankAccounts,
    fieldDayId: fieldDay?.id ?? null,
    remittances: remittances.map((r) => ({
      id: r.id,
      number: r.number,
      amount: r.amount.toString(),
      status: r.status,
      reference: r.reference,
      rejectReason: r.rejectReason,
      bankName: r.bankAccount.bankName,
      accountName: r.bankAccount.name,
      depositedAt: r.depositedAt.toISOString(),
      createdAt: r.createdAt.toISOString(),
    })),
  });
}

const submitRemittanceSchema = z.object({
  bankAccountId: z.string().min(1),
  amount: z.coerce.number().positive(),
  reference: z.string().trim().optional(),
  depositSlipUrl: z.string().optional(),
  depositedAt: z.string().min(1),
  fieldDayId: z.string().optional(),
  notes: z.string().trim().optional(),
});

export async function POST(request: NextRequest) {
  const authResult = await requireMobileSalesUser("remittance:submit");
  if (authResult.errorResponse) return authResult.errorResponse;
  const { user } = authResult;

  const body = await request.json().catch(() => null);
  const parsed = submitRemittanceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid remittance payload" },
      { status: 400 }
    );
  }

  const firstWh = await db.warehouse.findFirst({
    where: { isActive: true },
    select: { id: true, code: true },
  });
  if (!firstWh) {
    return NextResponse.json(
      { error: "No active warehouse found" },
      { status: 400 }
    );
  }

  const rem = await db.$transaction(async (tx) => {
    const number = await getNextSequenceNumber(tx, {
      warehouseId: firstWh.id,
      branchCode: firstWh.code,
      docType: "DEP",
    });

    return tx.cashRemittance.create({
      data: {
        number,
        submittedById: user.id,
        bankAccountId: parsed.data.bankAccountId,
        amount: new Prisma.Decimal(parsed.data.amount.toFixed(2)),
        reference: parsed.data.reference || null,
        depositSlipUrl: parsed.data.depositSlipUrl || null,
        depositedAt: new Date(parsed.data.depositedAt),
        fieldDayId: parsed.data.fieldDayId || null,
        notes: parsed.data.notes || null,
      },
      select: { id: true, number: true },
    });
  });

  return NextResponse.json(
    { success: true, id: rem.id, number: rem.number },
    { status: 201 }
  );
}
