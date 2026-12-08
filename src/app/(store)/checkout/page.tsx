import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { Role } from "@prisma/client";
import { CheckoutClient } from "@/components/storefront/CheckoutClient";

export const dynamic = "force-dynamic";

export default async function CheckoutPage() {
  const session = await getSession();
  if (!session?.user) {
    redirect("/login?next=/checkout");
  }

  const role = (session!.user as unknown as Record<string, unknown>).role as Role;
  if (role !== Role.CUSTOMER) {
    redirect("/dashboard");
  }

  const [customer, bankAccounts, setting] = await Promise.all([
    db.customer.findUnique({
      where: { userId: session!.user.id },
      include: { addresses: { orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }] } },
    }),
    db.bankAccount.findMany({
      where: { showOnStorefront: true, isActive: true },
      select: { id: true, name: true, bankName: true, accountNumber: true },
    }),
    db.setting.findUnique({
      where: { id: "singleton" },
      select: { minOrderAmount: true },
    }),
  ]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-6">
      <h1 className="text-2xl font-bold">Checkout</h1>
      <CheckoutClient
        addresses={customer?.addresses || []}
        bankAccounts={bankAccounts}
        minOrderAmount={setting?.minOrderAmount ? Number(setting.minOrderAmount) : 0}
      />
    </div>
  );
}
