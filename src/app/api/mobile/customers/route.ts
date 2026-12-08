import { NextRequest, NextResponse } from "next/server";
import { BusinessType, Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireMobileSalesUser } from "@/lib/auth/mobile";
import { getFieldCustomerWhere } from "@/features/field/customer-scope";
import { getNextSequenceNumber } from "@/lib/sequences";

export async function GET(request: NextRequest) {
  const authResult = await requireMobileSalesUser("field:access");
  if (authResult.errorResponse) return authResult.errorResponse;
  const { user } = authResult;

  const search = request.nextUrl.searchParams.get("search")?.trim();
  const scopeWhere = await getFieldCustomerWhere(user.id);

  const customers = await db.customer.findMany({
    where: {
      ...scopeWhere,
      ...(search
        ? {
            OR: [
              { businessName: { contains: search, mode: "insensitive" } },
              { contactPerson: { contains: search, mode: "insensitive" } },
              { phone: { contains: search, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    orderBy: { businessName: "asc" },
    take: 80,
    select: {
      id: true,
      code: true,
      businessName: true,
      businessType: true,
      contactPerson: true,
      phone: true,
      tin: true,
      lat: true,
      lng: true,
      balance: true,
      creditEnabled: true,
      creditLimit: true,
    },
  });

  return NextResponse.json({
    customers: customers.map((c) => ({
      ...c,
      balance: c.balance.toString(),
      creditLimit: c.creditLimit.toString(),
    })),
  });
}

const createCustomerSchema = z.object({
  businessName: z.string().trim().min(2),
  businessType: z.nativeEnum(BusinessType).default(BusinessType.RESTAURANT),
  contactPerson: z.string().trim().min(2),
  phone: z.string().trim().min(9),
  tin: z.string().trim().optional(),
  lat: z.number().optional().nullable(),
  lng: z.number().optional().nullable(),
});

export async function POST(request: NextRequest) {
  const authResult = await requireMobileSalesUser("customer:create");
  if (authResult.errorResponse) return authResult.errorResponse;
  const { user } = authResult;

  const body = await request.json().catch(() => null);
  const parsed = createCustomerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid customer payload" },
      { status: 400 }
    );
  }

  const [salesProfile, firstWh] = await Promise.all([
    db.salesProfile.findUnique({
      where: { userId: user.id },
      select: { routeId: true },
    }),
    db.warehouse.findFirst({
      where: { isActive: true },
      select: { id: true, code: true },
    }),
  ]);

  const customer = await db.$transaction(async (tx) => {
    const code = firstWh
      ? await getNextSequenceNumber(tx, {
          warehouseId: firstWh.id,
          branchCode: firstWh.code,
          docType: "CUS",
        })
      : `CUS-${Date.now().toString(36).toUpperCase()}`;

    return tx.customer.create({
      data: {
        code,
        businessName: parsed.data.businessName,
        businessType: parsed.data.businessType,
        contactPerson: parsed.data.contactPerson,
        phone: parsed.data.phone,
        tin: parsed.data.tin || null,
        lat: parsed.data.lat ?? null,
        lng: parsed.data.lng ?? null,
        source: "FIELD",
        routeId: salesProfile?.routeId ?? null,
        createdById: user.id,
        balance: new Prisma.Decimal(0),
      },
      select: { id: true, code: true, businessName: true },
    });
  });

  return NextResponse.json({ success: true, customer }, { status: 201 });
}
