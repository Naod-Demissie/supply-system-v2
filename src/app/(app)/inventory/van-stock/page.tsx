import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import { getFieldVanData } from "@/features/field/queries";
import { listVanInventories } from "@/features/field-workflow/queries";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { TableEmptyState } from "@/components/shared/TableEmptyState";
import { getProfilePhotoRouteUrl } from "@/lib/staff/profile-photo";
import { getActiveWarehouseId } from "@/features/inventory/warehouse-helper";
import { getWarehouseInventoryOverview } from "@/features/inventory/queries";
import { InventorySummaryCards } from "@/components/inventory/InventorySummaryCards";
import { InventoryNavTabs } from "@/components/inventory/InventoryNavTabs";
import { InventoryTabHeader } from "@/components/inventory/InventoryTabHeader";
import { SalesVanStock } from "@/components/sales/SalesVanStock";
import { PageHeader } from "@/components/shared/PageHeader";
import { aggregateProductQuantities } from "@/features/field-workflow/stock-display-utils";
import { formatNumber } from "@/lib/money";
import { Role } from "@prisma/client";

function getInitials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] ?? "")
    .join("")
    .toUpperCase();
}

export default async function VanStockPage() {
  const user = await requireActiveUser();
  const isSalesRep = user.role === Role.SALES;

  if (isSalesRep) {
    requirePermission(user, "field:access");
    const data = await getFieldVanData(user.id);

    return (
      <div className="space-y-6">
        <PageHeader
          title="Van Stock"
          description="View and manage stock loaded on your sales van"
        />
        <InventoryNavTabs />
        <SalesVanStock van={data.van} />
      </div>
    );
  }

  requirePermission(user, "stock:read");
  const warehouseId = await getActiveWarehouseId(user);
  const [vans, summary] = await Promise.all([
    listVanInventories(),
    getWarehouseInventoryOverview(warehouseId),
  ]);
  const numberLocale = "en";

  return (
    <div className="space-y-6">
      <InventoryTabHeader tabKey="vanStock" />
      <InventorySummaryCards {...summary} isCashier={false} />
      <InventoryNavTabs />

      {vans.length === 0 ? (
        <Card>
          <CardContent>
            <TableEmptyState title="No active sales vans found." />
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 md:grid-cols-2">
          {vans.map((van) => {
            const products = aggregateProductQuantities(
              van.stockBatches,
              (batch) => batch.quantityOnHand
            );

            return (
              <Card key={van.id}>
                <CardHeader className="flex flex-row items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar className="size-10 shrink-0">
                      <AvatarImage
                        src={
                          van.ownerUser
                            ? (getProfilePhotoRouteUrl(van.ownerUser.id, van.ownerUser.image) ?? undefined)
                            : undefined
                        }
                        alt={van.ownerUser?.name ?? van.name}
                      />
                      <AvatarFallback>
                        {getInitials(van.ownerUser?.name ?? van.name)}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <CardTitle className="truncate text-base">
                        {van.ownerUser?.name ?? van.name}
                      </CardTitle>
                      <p className="text-muted-foreground truncate text-xs">
                        {van.name} • {van.code}
                      </p>
                    </div>
                  </div>
                  <Badge variant="secondary" className="shrink-0">
                    {products.length} {products.length === 1 ? "product" : "products"}
                  </Badge>
                </CardHeader>
                <CardContent>
                  {products.length === 0 ? (
                    <TableEmptyState title="Van is empty." />
                  ) : (
                    <div className="divide-y text-sm">
                      {products.map(({ product, quantity }) => (
                        <div
                          key={product.id}
                          className="flex justify-between py-2"
                        >
                          <div>
                            <p className="font-medium">{product.name}</p>
                          </div>
                          <span className="font-semibold">
                            {formatNumber(quantity, numberLocale)}{" "}
                            {product.baseUnitName}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
