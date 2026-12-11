import Link from "next/link";
import { redirect } from "next/navigation";
import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import { getFieldVanData } from "@/features/field/queries";
import { InventoryNavTabs } from "@/components/inventory/InventoryNavTabs";
import { SalesVanStock } from "@/components/sales/SalesVanStock";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Role } from "@prisma/client";

export default async function VanStockPage() {
  const user = await requireActiveUser();
  if (user.role !== Role.SALES) {
    redirect("/inventory");
  }

  requirePermission(user, "field:access");
  const data = await getFieldVanData(user.id);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Van Stock"
        description="Review your van stock, stock issues, and returns."
      />
      <InventoryNavTabs />
      <SalesVanStock van={data.van} />
      {data.dispatchedOrders.length > 0 && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base">
                Assigned Online Deliveries
              </CardTitle>
              <p className="text-muted-foreground text-xs">
                Dispatched online orders you are carrying (separate from sellable van stock).
              </p>
            </div>
            <Badge variant="secondary">
              {data.dispatchedOrders.length} active
            </Badge>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.dispatchedOrders.map((order) => (
              <div
                key={order.id}
                className="flex flex-col gap-2 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/orders/${order.id}`}
                      className="text-primary font-mono text-sm font-semibold hover:underline"
                    >
                      {order.number}
                    </Link>
                    <span className="text-sm font-medium">
                      {order.customer.businessName}
                    </span>
                    {order.stockIssue && (
                      <Link
                        href={`/inventory/issues/${order.stockIssue.id}`}
                        className="text-muted-foreground font-mono text-xs hover:underline"
                      >
                        Issue: {order.stockIssue.number}
                      </Link>
                    )}
                  </div>
                  <p className="text-muted-foreground text-xs">
                    {order.items
                      .map(
                        (item) =>
                          `${item.product.name} × ${item.confirmedQuantity ?? item.quantity} ${item.productUnit.name}`
                      )
                      .join(", ")}
                  </p>
                </div>
                <Link
                  href={`/orders/${order.id}`}
                  className="text-primary text-xs font-medium hover:underline"
                >
                  Open Order →
                </Link>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
