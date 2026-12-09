import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Link from "next/link";
import {
  getPublishedProductBySlug,
  getRelatedPublishedProducts,
} from "@/features/storefront/queries";
import { ProductDetailClient } from "@/components/storefront/ProductDetailClient";
import { ProductCard } from "@/components/storefront/ProductCard";
import { serializeForClient } from "@/lib/serialize";
import { ChevronRight } from "lucide-react";

export const revalidate = 60;

export async function generateMetadata({ params }: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = await getPublishedProductBySlug(slug);
  if (!product) return { title: "Product Not Found" };

  return {
    title: product.name,
    description: product.description || `${product.name} wholesale supply`,
    openGraph: {
      title: product.name,
      description: product.description || undefined,
      images: product.imageUrl ? [{ url: product.imageUrl }] : undefined,
    },
  };
}

export default async function StorefrontProductDetailPage({ params }: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = await getPublishedProductBySlug(slug);
  if (!product) notFound();

  const related = await getRelatedPublishedProducts(product.categoryId, product.id);
  const defaultUnit = product.units[0];

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.description || undefined,
    image: product.imageUrl || undefined,
    brand: product.brandName
      ? { "@type": "Brand", name: product.brandName }
      : undefined,
    offers: defaultUnit
      ? {
          "@type": "Offer",
          priceCurrency: "ETB",
          price: defaultUnit.defaultPrice.toFixed(2),
          availability: "https://schema.org/InStock",
        }
      : undefined,
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-12">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* Breadcrumb */}
      <nav className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
        <Link href="/" className="hover:text-foreground">
          Home
        </Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <Link href="/shop" className="hover:text-foreground">
          Shop
        </Link>
        {product.category && (
          <>
            <ChevronRight className="h-3.5 w-3.5" />
            <Link
              href={`/shop?category=${product.category.slug}`}
              className="hover:text-foreground"
            >
              {product.category.name}
            </Link>
          </>
        )}
        <ChevronRight className="h-3.5 w-3.5" />
        <span className="font-medium text-foreground">
          {product.name}
        </span>
      </nav>

      <ProductDetailClient
        product={{
          ...serializeForClient(product),
          deliveryFee: product.deliveryFee ? product.deliveryFee.toFixed(2) : null,
          units: product.units.map((u) => ({
            ...u,
            defaultPrice: u.defaultPrice.toFixed(2),
          })),
        }}
      />

      {related.length > 0 && (
        <section className="space-y-4 border-t pt-8">
          <h2 className="text-lg font-bold">
            {"Related Products"}
          </h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {related.map((p) => (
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
        </section>
      )}
    </div>
  );
}
