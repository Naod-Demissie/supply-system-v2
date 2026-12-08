import { requireActiveUser } from "@/lib/auth/session";
import { can } from "@/lib/rbac/permissions";
import { getProductById, getCategories } from "@/features/products/queries";
import { ProductForm } from "@/components/products/ProductForm";
import { notFound } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

interface EditProductPageProps {
  params: Promise<{
    id: string;
    locale?: string;
  }>;
}

export async function generateMetadata({ params }: EditProductPageProps) {
  const { id } = await params;
  const product = await getProductById(id);
  if (!product) {
    return { title: "Edit Product" };
  }
  return {
    title: `Edit ${product.name}`,
  };
}

export default async function EditProductPage({ params }: EditProductPageProps) {
  const user = await requireActiveUser();
  const { id, locale = "en" } = await params;

  if (!can(user.role, "product:update")) {
    return (
      <div className="max-w-md mx-auto my-12 p-6 bg-card border rounded-lg text-center space-y-4 shadow-sm">
        <ShieldAlert className="h-10 w-10 text-amber-500 mx-auto" />
        <h2 className="text-lg font-semibold text-foreground">Access Restricted</h2>
        <p className="text-sm text-muted-foreground">
          You do not have permission to edit products.
        </p>
        <Link href={`/${locale}/products/${id}`}>
          <Button variant="outline" size="sm">
            Back to Product Details
          </Button>
        </Link>
      </div>
    );
  }
  const product = await getProductById(id);

  if (!product) {
    notFound();
  }

  const categories = await getCategories();

  const initialData = {
    id: product.id,
    name: product.name,
    nameAm: product.nameAm || "",
    slug: product.slug,
    brandName: product.brandName || "",
    description: product.description || "",
    descriptionAm: product.descriptionAm || "",
    imageUrl: product.imageUrl || "",
    images: product.images.map((img) => img.url),
    size: product.size || "",
    variant: product.variant || "",
    manufacturer: product.manufacturer || "",
    countryOfOrigin: product.countryOfOrigin || "",
    categoryId: product.categoryId || "",
    trackExpiry: product.trackExpiry,
    expiryAlertDays: product.expiryAlertDays || undefined,
    storageCondition: product.storageCondition,
    storageNotes: product.storageNotes || "",
    vatApplicable: product.vatApplicable,
    chargeDelivery: product.chargeDelivery,
    deliveryFee: product.deliveryFee ? String(product.deliveryFee) : "",
    isPublished: product.isPublished,
    baseUnitName: product.baseUnitName,
    isActive: product.isActive,
    updatedAt: product.updatedAt.toISOString(),
    units: product.units.map((u) => ({
      id: u.id,
      name: u.name,
      factor: u.factor,
      barcode: u.barcode || "",
      isBase: u.isBase,
      defaultPrice: String(u.defaultPrice),
    })),
  };

  return (
    <div className="w-full">
      <ProductForm
        initialData={initialData}
        categories={categories}
        canEditPrice={can(user.role, "product:price")}
      />
    </div>
  );
}
