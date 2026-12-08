import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import { can } from "@/lib/rbac/permissions";
import { getActiveWarehouseId } from "@/features/inventory/warehouse-helper";
import {
  getWarehouseInventoryOverview,
  getExpiringBatches,
} from "@/features/inventory/queries";
import { ExpiryMonitorView } from "@/components/inventory/ExpiryMonitorView";
import { Role } from "@prisma/client";
import { serializeForClient } from "@/lib/serialize";

export const dynamic = "force-dynamic";

export default async function ExpiryAlertsPage(props: {
  params: Promise<{ locale: "en" | "am" }>;
}) {
  const { locale } = await props.params;
  const user = await requireActiveUser();
  requirePermission(user, "stock:read");

  const warehouseId = await getActiveWarehouseId(user);
  const isCashier = user.role === Role.SALES;
  const [batches, summary] = await Promise.all([
    getExpiringBatches(warehouseId, isCashier),
    getWarehouseInventoryOverview(warehouseId, isCashier),
  ]);

  const serializedBatches = serializeForClient(batches) as typeof batches;
  const serializedSummary = serializeForClient(summary) as typeof summary;

  return (
    <ExpiryMonitorView
      {...serializedBatches}
      locale={locale}
      canWriteOff={can(user.role, "stock:writeoff")}
      summary={serializedSummary}
      isCashier={isCashier}
    />
  );
}
