import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { Role } from "@prisma/client";
import { CustomerAccountNav } from "@/components/storefront/CustomerAccountNav";

export const dynamic = "force-dynamic";

export default async function CustomerAccountLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();

  if (!session?.user) {
    redirect("/login?next=/account");
    return null;
  }

  const role = (session.user as unknown as Record<string, unknown>).role as Role | undefined;
  if (role && role !== Role.CUSTOMER) {
    redirect("/dashboard");
    return null;
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="mb-6 flex flex-col gap-4 border-b pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Customer Account</h1>
          <p className="text-sm text-muted-foreground">
            Manage your orders, delivery addresses, and business details
          </p>
        </div>
        <CustomerAccountNav />
      </div>
      {children}
    </div>
  );
}
