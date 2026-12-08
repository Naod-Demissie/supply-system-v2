import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";

export async function getFieldCustomerWhere(
  userId: string
): Promise<Prisma.CustomerWhereInput> {
  const salesProfile = await db.salesProfile.findUnique({
    where: { userId },
    select: { routeId: true },
  });

  const ownership: Prisma.CustomerWhereInput[] = [{ createdById: userId }];
  if (salesProfile?.routeId) {
    ownership.push({ routeId: salesProfile.routeId });
  }

  return { isActive: true, OR: ownership };
}
