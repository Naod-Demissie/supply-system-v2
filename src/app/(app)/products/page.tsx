import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import { can } from "@/lib/rbac/permissions";
import { getProducts, getCategories } from "@/features/products/queries";
import { CatalogListView } from "@/components/products/CatalogListView";
import { serializeForClient } from "@/lib/serialize";
import { parseTablePagination } from "@/lib/table-pagination";
import { StorageCondition } from "@prisma/client";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Products",
};

interface CatalogPageProps {
  searchParams: Promise<{
    search?: string;
    category?: string;
    storage?: string;
    page?: string;
    pageSize?: string;
    sortBy?: string;
    sortDirection?: string;
  }>;
}

export default async function CatalogPage({ searchParams }: CatalogPageProps) {
  const user = await requireActiveUser();
  requirePermission(user, "product:read");

  const resolvedParams = await searchParams;
  const { page, pageSize } = parseTablePagination(resolvedParams);
  const search = resolvedParams.search;
  const categoryId = resolvedParams.category;
  const storageCondition =
    resolvedParams.storage &&
    Object.values(StorageCondition).includes(resolvedParams.storage as StorageCondition)
      ? (resolvedParams.storage as StorageCondition)
      : undefined;

  const [categories, result] = await Promise.all([
    getCategories(),
    getProducts({
      search,
      categoryId,
      storageCondition,
      page,
      pageSize,
      sortBy: resolvedParams.sortBy,
      sortDirection: resolvedParams.sortDirection,
    }),
  ]);

  return (
    <CatalogListView
      products={serializeForClient(result.products) as never}
      categories={categories}
      total={result.total}
      page={page}
      pageSize={pageSize}
      canCreateProduct={can(user.role, "product:create")}
    />
  );
}
