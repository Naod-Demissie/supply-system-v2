import React from "react";
import { BRAND } from "@/config/brand";
import {
  getPublishedCategories,
  getStorefrontSettings,
} from "@/features/storefront/queries";
import { CartProvider } from "@/components/storefront/CartProvider";
import { StoreHeader } from "@/components/storefront/StoreHeader";
import { StoreFooter } from "@/components/storefront/StoreFooter";
import { CartDrawer } from "@/components/storefront/CartDrawer";

export default async function StorefrontLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  let settings: Awaited<ReturnType<typeof getStorefrontSettings>> = null;
  let categories: Awaited<ReturnType<typeof getPublishedCategories>> = [];

  try {
    [settings, categories] = await Promise.all([
      getStorefrontSettings(),
      getPublishedCategories(),
    ]);
  } catch {
    // Allow build-time prerender fallback
  }

  const companyName = settings?.companyName || BRAND.name;
  const vatRate = settings?.vatRate ? Number(settings.vatRate) : 15;
  const pricesIncludeVat = settings?.pricesIncludeVat ?? false;

  return (
    <CartProvider vatRate={vatRate} pricesIncludeVat={pricesIncludeVat}>
      <div className="flex min-h-svh flex-col bg-background text-foreground">
        <StoreHeader
          companyName={companyName}
          logoDataUrl={settings?.logoDataUrl}
          categories={categories}
        />
        <main className="flex-1">{children}</main>
        <StoreFooter
          companyName={companyName}
          phone={settings?.phone}
          email={settings?.email}
          address={settings?.address}
        />
        <CartDrawer />
      </div>
    </CartProvider>
  );
}
