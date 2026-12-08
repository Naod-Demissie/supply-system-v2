import { requireActiveUser } from "@/lib/auth/session";
import { can } from "@/lib/rbac/permissions";
import { getCategories } from "@/features/products/queries";
import { ProductForm } from "@/components/products/ProductForm";
import { ShieldAlert } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "New Product",
};

export default async function NewProductPage() {
  const user = await requireActiveUser();

  if (!can(user.role, "product:create")) {
    return (
      <div className="max-w-md mx-auto my-12 p-6 bg-card border rounded-lg text-center space-y-4 shadow-sm">
        <ShieldAlert className="h-10 w-10 text-amber-500 mx-auto" />
        <h2 className="text-lg font-semibold text-foreground">Access Restricted</h2>
        <p className="text-sm text-muted-foreground">
          You do not have permission to add new products.
        </p>
        <Link href="/products">
          <Button variant="outline" size="sm">
            Return to Products
          </Button>
        </Link>
      </div>
    );
  }

  const categories = await getCategories();

  return (
    <div className="w-full">
      <ProductForm
        categories={categories}
        canEditPrice={can(user.role, "product:price")}
      />
    </div>
  );
}
