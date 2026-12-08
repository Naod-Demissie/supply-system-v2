import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import { can } from "@/lib/rbac/permissions";
import {
  getProductById,
  getProductPriceHistory,
  getProductBranchStockSummary,
} from "@/features/products/queries";
import { getWarehouses } from "@/features/warehouses/queries";
import { ProductDetailView } from "@/components/products/ProductDetailView";
import { notFound } from "next/navigation";
import { serializeForClient } from "@/lib/serialize";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: ProductDetailPageProps) {
  const { id } = await params;
  const product = await getProductById(id);
  if (!product) {
    return { title: "Product Details" };
  }
  return {
    title: product.name,
  };
}

interface ProductDetailPageProps {
  params: Promise<{
    id: string;
  }>;
}

export default async function ProductDetailPage({ params }: ProductDetailPageProps) {
  const user = await requireActiveUser();
  requirePermission(user, "product:read");

  const { id } = await params;
  const product = await getProductById(id);

  if (!product) {
    notFound();
  }

  const [priceHistories, warehouses, stockSummary] = await Promise.all([
    getProductPriceHistory(product.id),
    can(user.role, "warehouse:read") ? getWarehouses({ isActive: true }) : Promise.resolve([]),
    getProductBranchStockSummary(product.id),
  ]);

  return (
    <div className="w-full">
      <ProductDetailView
        product={serializeForClient(product) as never}
        priceHistories={serializeForClient(priceHistories) as never}
        canEditProduct={can(user.role, "product:update")}
        canEditPrice={can(user.role, "product:price")}
        warehouses={warehouses}
        stockSummary={stockSummary}
      />
    </div>
  );
}
