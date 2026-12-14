import Link from "next/link";
import { getSession } from "@/lib/auth/session";
import { getCustomerByUserId, getCustomerOrders } from "@/features/storefront/queries";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { TableEmptyState } from "@/components/shared/TableEmptyState";
import { OrderItemCard } from "@/components/storefront/OrderItemCard";

export default async function CustomerOrdersPage() {
  const session = await getSession();
  const userId = session?.user?.id;
  if (!userId) return null;

  const customer = await getCustomerByUserId(userId);
  if (!customer) return null;

  const orders = await getCustomerOrders(customer.id);

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle>Order History</CardTitle>
        <Link href="/shop" className={buttonVariants({ size: "sm" })}>
          New Order
        </Link>
      </CardHeader>
      <CardContent>
        {orders.length === 0 ? (
          <TableEmptyState title="No orders placed yet." />
        ) : (
          <div className="space-y-4">
            {orders.map((order) => {
              const addr = order.addressSnapshot as Record<string, string> | null;
              const visibleItems = order.items.slice(0, 3);
              const extraCount = order.items.length - visibleItems.length;
              return (
                <div
                  key={order.id}
                  className="space-y-3 rounded-lg border p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/account/orders/${order.id}`}
                          className="font-semibold text-primary hover:underline"
                        >
                          {order.number}
                        </Link>
                        <Badge variant="outline">
                          {(order.status === "PENDING_DISPATCH"
                            ? "CONFIRMED"
                            : order.status
                          ).replace("_", " ")}
                        </Badge>
                        <Badge variant="secondary">
                          {order.paymentVerification.replace("_", " ")}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {new Date(order.createdAt).toLocaleDateString()} •{" "}
                        {order.items.length} line(s) •{" "}
                        {addr?.city
                          ? `${addr.label ?? "Address"} (${addr.city})`
                          : "Delivery address"}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-semibold">
                        {Number(order.total).toFixed(2)} ETB
                      </span>
                      <Link
                        href={`/account/orders/${order.id}`}
                        className={buttonVariants({
                          variant: "outline",
                          size: "sm",
                        })}
                      >
                        Details
                      </Link>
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
  );
}
