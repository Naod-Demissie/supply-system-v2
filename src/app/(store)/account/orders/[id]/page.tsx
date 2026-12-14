import { notFound } from "next/navigation";
import Link from "next/link";
import { getSession } from "@/lib/auth/session";
import { getCustomerByUserId, getCustomerOrderById } from "@/features/storefront/queries";
import { ReorderButton } from "@/components/storefront/ReorderButton";
import { OrderItemCard } from "@/components/storefront/OrderItemCard";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { ArrowLeft, CheckCircle2, Circle, XCircle } from "lucide-react";

const STATUS_STEPS = ["PENDING", "CONFIRMED", "DISPATCHED", "DELIVERED"] as const;

export default async function CustomerOrderDetailPage({ params }: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await getSession();
  const userId = session?.user?.id;
  if (!userId) return null;

  const customer = await getCustomerByUserId(userId);
  if (!customer) return notFound();

  const order = await getCustomerOrderById(customer.id, id);
  if (!order) return notFound();

  const customerStatus =
    order.status === "PENDING_DISPATCH" ? "CONFIRMED" : order.status;
  const currentIdx = STATUS_STEPS.indexOf(
    customerStatus as (typeof STATUS_STEPS)[number]
  );

  const addr = order.addressSnapshot as Record<string, string> | null;

  const reorderItems = order.items.map((item) => ({
    productId: item.product.id,
    slug: item.product.slug,
    name: item.product.name,
    nameAm: item.product.nameAm,
    imageUrl: item.product.imageUrl,
    productUnitId: item.productUnit.id,
    unitName: item.productUnit.name,
    unitPrice: item.productUnit.defaultPrice.toString(),
    vatApplicable: item.product.vatApplicable,
    chargeDelivery: item.product.chargeDelivery,
    deliveryFeePerUnit: item.product.deliveryFee?.toString() ?? null,
    quantity: item.quantity,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/account/orders"
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            <ArrowLeft className="mr-1.5 h-4 w-4" />
            Back
          </Link>
          <div>
            <h2 className="text-xl font-bold">{order.number}</h2>
            <p className="text-xs text-muted-foreground">
              Placed on {new Date(order.createdAt).toLocaleString()}
            </p>
          </div>
        </div>
        <ReorderButton items={reorderItems} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Order Status Timeline</CardTitle>
        </CardHeader>
        <CardContent>
          {order.status === "CANCELLED" || order.status === "REJECTED" ? (
            <div className="flex items-center gap-2 text-destructive">
              <XCircle className="h-5 w-5" />
              <span className="font-medium">Order {order.status}</span>
              {order.cancelReason && (
                <span className="text-sm text-muted-foreground">
                  — {order.cancelReason}
                </span>
              )}
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-4">
              {STATUS_STEPS.map((step, idx) => {
                const done = currentIdx >= idx;
                return (
                  <div
                    key={step}
                    className={`flex items-center gap-2 rounded-md border p-3 ${
                      done ? "border-primary/40 bg-primary/5" : "opacity-60"
                    }`}
                  >
                    {done ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" />
                    ) : (
                      <Circle className="h-4 w-4 shrink-0 text-muted-foreground" />
                    )}
                    <span className="text-xs font-medium">{step}</span>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-6 md:grid-cols-3">
        <Card className="min-w-0 md:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Items</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {order.items.map((item) => (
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
          </CardContent>
        </Card>

        <div className="min-w-0 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Subtotal</span>
                <span>{Number(order.subtotal).toFixed(2)} ETB</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">VAT</span>
                <span>{Number(order.vatAmount).toFixed(2)} ETB</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Delivery Fee</span>
                <span>{Number(order.deliveryFee).toFixed(2)} ETB</span>
              </div>
              <div className="flex justify-between border-t pt-2 font-bold">
                <span>Total</span>
                <span>{Number(order.total).toFixed(2)} ETB</span>
              </div>
              <div className="pt-2">
                <Badge variant="outline">
                  {order.paymentMethod.replace("_", " ")} —{" "}
                  {order.paymentVerification.replace("_", " ")}
                </Badge>
              </div>
              {order.paymentProofUrl && (
                <div className="pt-2">
                  <p className="mb-1 text-xs text-muted-foreground">Payment Proof</p>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={order.paymentProofUrl}
                    alt="Payment proof"
                    className="max-h-36 rounded border object-contain"
                  />
                </div>
              )}
            </CardContent>
          </Card>

          {addr && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Delivery Address</CardTitle>
              </CardHeader>
              <CardContent className="space-y-1 text-sm text-muted-foreground">
                <p className="font-medium text-foreground">{addr.label || "Delivery"}</p>
                <p>
                  {addr.recipientName} — {addr.phone}
                </p>
                <p>{addr.streetAddress}</p>
                <p>
                  {addr.city}, {addr.region}
                </p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
