import Link from "next/link";
import { getSession } from "@/lib/auth/session";
import { getCustomerByUserId, getCustomerOrders } from "@/features/storefront/queries";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { TableEmptyState } from "@/components/shared/TableEmptyState";
import { OrderItemCard } from "@/components/storefront/OrderItemCard";
import { ShoppingBag, MapPin, Package, ArrowRight } from "lucide-react";

export default async function CustomerAccountOverviewPage() {
  const session = await getSession();
  const userId = session?.user?.id;
  if (!userId) return null;

  const customer = await getCustomerByUserId(userId);
  if (!customer) {
    return (
      <Card>
        <CardContent className="py-10 text-center text-muted-foreground">
          Customer profile not found. Please contact support.
        </CardContent>
      </Card>
    );
  }

  const orders = await getCustomerOrders(customer.id);
  const recentOrders = orders.slice(0, 5);
  const defaultAddr =
    customer.addresses.find((a) => a.isDefault) ?? customer.addresses[0] ?? null;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Business
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-lg font-semibold">{customer.businessName}</p>
            <p className="text-xs text-muted-foreground">{customer.code}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Orders
            </CardTitle>
          </CardHeader>
          <CardContent className="flex items-center justify-between">
            <p className="text-2xl font-bold">{orders.length}</p>
            <Package className="h-5 w-5 text-primary" />
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Default Delivery Address
            </CardTitle>
          </CardHeader>
          <CardContent>
            {defaultAddr ? (
              <div className="text-sm">
                <p className="flex items-center gap-1 font-medium">
                  <MapPin className="h-3.5 w-3.5 text-primary" />
                  {defaultAddr.label}
                </p>
                <p className="text-xs text-muted-foreground">
                  {defaultAddr.streetAddress}, {defaultAddr.city}
                </p>
              </div>
            ) : (
              <Link href="/account/addresses" className="text-sm text-primary underline">
                Add a delivery address
              </Link>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">Recent Orders</CardTitle>
          <div className="flex gap-2">
            <Link
              href="/account/orders"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              View All
              <ArrowRight className="ml-1.5 h-4 w-4" />
            </Link>
            <Link href="/shop" className={buttonVariants({ size: "sm" })}>
              <ShoppingBag className="mr-1.5 h-4 w-4" />
              Browse Catalog
            </Link>
          </div>
        </CardHeader>
        <CardContent>
          {recentOrders.length === 0 ? (
            <TableEmptyState title="You have not placed any orders yet." />
          ) : (
            <div className="space-y-4">
              {recentOrders.map((order) => {
                const visibleItems = order.items.slice(0, 2);
                const extraCount = order.items.length - visibleItems.length;
                return (
                  <div
                    key={order.id}
                    className="space-y-3 rounded-lg border p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <Link
                          href={`/account/orders/${order.id}`}
                          className="font-medium text-primary hover:underline"
                        >
                          {order.number}
                        </Link>
                        <p className="text-xs text-muted-foreground">
                          {order.items.length} item(s) •{" "}
                          {order.paymentMethod.replace("_", " ")}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <Badge variant="outline">
                          {order.status.replace("_", " ")}
                        </Badge>
                        <span className="font-semibold">
                          {Number(order.total).toFixed(2)} ETB
                        </span>
                      </div>
                    </div>

                    <div className="space-y-2">
                      {visibleItems.map((item) => (
                        <OrderItemCard
                          key={item.id}
                          name={item.product.name}
                          slug={item.product.slug}
                          imageUrl={item.product.imageUrl}
                          quantity={item.quantity}
                          confirmedQuantity={item.confirmedQuantity}
                          unitName={item.productUnit.name}
                          unitPrice={item.unitPrice.toString()}
                          lineTotal={item.lineTotal.toString()}
                        />
                      ))}
                      {extraCount > 0 && (
                        <Link
                          href={`/account/orders/${order.id}`}
                          className="block text-xs font-medium text-primary hover:underline"
                        >
                          + {extraCount} more item(s)
                        </Link>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
