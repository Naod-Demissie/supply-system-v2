import { Prisma } from "@prisma/client";

export async function getFieldCustomerWhere(
  _userId: string
): Promise<Prisma.CustomerWhereInput> {
  return { isActive: true };
}
