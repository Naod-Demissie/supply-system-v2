import Image from "next/image";
import Link from "next/link";
import { BRAND } from "@/config/brand";
import {
  getPublishedProducts,
  getStorefrontSettings,
} from "@/features/storefront/queries";
import { ProductCard } from "@/components/storefront/ProductCard";
import { Button } from "@/components/ui/button";
import { ArrowRight, CheckCircle2, ClipboardList, Truck } from "lucide-react";
import { serializeForClient } from "@/lib/serialize";
import { TableEmptyState } from "@/components/shared/TableEmptyState";

export const revalidate = 60;

export default async function StorefrontHomePage() {

  let settings: Awaited<ReturnType<typeof getStorefrontSettings>> = null;
  let popular: Awaited<ReturnType<typeof getPublishedProducts>> = {
    items: [],
    total: 0,
    page: 1,
    pageSize: 8,
    totalPages: 1,
  };

  try {
    [settings, popular] = await Promise.all([
      getStorefrontSettings(),
      getPublishedProducts({ pageSize: 8, sort: "newest" }),
    ]);
  } catch {
    // build-time fallback
  }

  const companyName =
    settings?.companyName || BRAND.name;
  const tagline =
    settings?.storefrontTagline || BRAND.tagline;

  return (
    <div className="space-y-14 pb-12">
      {/* Hero */}
      <section className="border-b bg-gradient-to-br from-primary/10 via-background to-accent/10">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20">
          <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-2 lg:gap-12">
            <div className="max-w-2xl space-y-5">
              <span className="inline-block rounded-full bg-primary/15 px-3.5 py-1 text-xs font-semibold text-primary">
                {companyName}
              </span>
              <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">
                {tagline}
              </h1>
              <p className="text-base text-muted-foreground sm:text-lg">
                {BRAND.description}
              </p>
              <div className="flex flex-wrap gap-3 pt-2">
                <Link href="/shop">
                  <Button size="lg" className="gap-2">
                    {"Shop now"}
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                <Link href="/register">
                  <Button size="lg" variant="outline">
                    {"Open Business Account"}
                  </Button>
                </Link>
              </div>
            </div>
            <div className="relative flex justify-center">
              <Image
                src="/hero-image.webp"
                alt={companyName}
                width={1200}
                height={800}
                priority
                className="h-auto w-full object-contain"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Popular Products */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold">
            {"Popular Products"}
          </h2>
          <Link href="/shop" className="text-sm font-medium text-primary hover:underline">
            {"Shop all"}
          </Link>
        </div>
        {popular.items.length === 0 ? (
          <TableEmptyState
            title={
              "Products will be available soon."
            }
            className="rounded-xl border bg-card p-8"
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {popular.items.map((p) => (
              <ProductCard
                key={p.id}
                product={{
                  ...serializeForClient(p),
                  deliveryFee: p.deliveryFee ? p.deliveryFee.toFixed(2) : null,
                  units: p.units.map((u) => ({
                    ...u,
                    defaultPrice: u.defaultPrice.toFixed(2),
                  })),
                }}
              />
            ))}
          </div>
        )}
      </section>

      {/* How ordering works */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="rounded-2xl border bg-card p-6 sm:p-10 space-y-6">
          <h2 className="text-xl font-bold text-center">
            {"How Ordering Works"}
          </h2>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
            <div className="flex flex-col items-center text-center space-y-2">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-primary/10 text-primary">
                <ClipboardList className="h-5 w-5" />
              </div>
              <h3 className="font-semibold text-sm">
                {"1. Order Online"}
              </h3>
              <p className="text-xs text-muted-foreground">
                Browse wholesale food items and place your order in minutes.
              </p>
            </div>
            <div className="flex flex-col items-center text-center space-y-2">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-secondary/10 text-secondary">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <h3 className="font-semibold text-sm">
                {"2. We Confirm"}
              </h3>
              <p className="text-xs text-muted-foreground">
                Our team verifies availability and schedules dispatch from the nearest warehouse.
              </p>
            </div>
            <div className="flex flex-col items-center text-center space-y-2">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-accent/20 text-foreground">
                <Truck className="h-5 w-5" />
              </div>
              <h3 className="font-semibold text-sm">
                {"3. Pay on Delivery"}
              </h3>
              <p className="text-xs text-muted-foreground">
                Pay by Cash on Delivery or Bank Transfer with receipt upload.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
