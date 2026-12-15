import { notFound } from "next/navigation";
import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import { can } from "@/lib/rbac/permissions";
import { getOnlineOrderDetail } from "@/features/orders/queries";
import { OrderDetailClient } from "@/components/orders/OrderDetailClient";
import { serializeForClient } from "@/lib/serialize";

export default async function OrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireActiveUser();
  requirePermission(user, "order:read");

  const { id } = await params;
  const data = await getOnlineOrderDetail(id);
  if (!data) return notFound();

  return (
    <OrderDetailClient
      order={serializeForClient(data.order)}
      warehouses={data.warehouses}
      salesReps={data.salesReps}
      bankAccounts={data.bankAccounts}
      stockMap={data.stockMap}
      todayIssueBySalesRep={data.todayIssueBySalesRep}
      permissions={{
        canConfirm: can(user.role, "order:confirm"),
        canDispatch: can(user.role, "order:dispatch"),
        canDeliver: can(user.role, "order:deliver"),
        canVerifyPayment: can(user.role, "order:verifyPayment"),
      }}
    />
  );
}
