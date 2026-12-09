import { requireActiveUser } from "@/lib/auth/session";
import { can } from "@/lib/rbac/permissions";
import { getCategories } from "@/features/products/queries";
import { CategoryManager } from "@/components/products/CategoryManager";
import { CatalogNavTabs } from "@/components/products/CatalogNavTabs";
import { PageHeader } from "@/components/shared/PageHeader";
import { ShieldAlert } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Categories",
};

export default async function CategoriesPage({ }: {
  params?: Promise<{ locale?: string }>;
}) {
  const user = await requireActiveUser();

  if (!can(user.role, "category:manage")) {
    return (
      <div className="max-w-md mx-auto my-12 p-6 bg-card border rounded-lg text-center space-y-4 shadow-sm">
        <ShieldAlert className="h-10 w-10 text-amber-500 mx-auto" />
        <h2 className="text-lg font-semibold text-foreground">Access Restricted</h2>
        <p className="text-sm text-muted-foreground">
          You do not have permission to manage categories. Only authorized Admin or System Admin users can perform category administration.
        </p>
        <Link href="/products">
          <Button variant="outline" size="sm">
            Return to Catalog
          </Button>
        </Link>
      </div>
    );
  }

  const categories = await getCategories();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Categories"
        description="Organize products into wholesale and retail categories"
        className="w-full"
      />
      <CatalogNavTabs />
      <CategoryManager categories={categories} />
    </div>
  );
}
