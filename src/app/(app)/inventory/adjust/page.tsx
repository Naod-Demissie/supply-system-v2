import { redirect } from "next/navigation";

export default async function InventoryAdjustRedirect({ searchParams,
}: {
  searchParams?: Promise<{ productId?: string; batchId?: string }>;
}) {
  const search = searchParams ? await searchParams : {};
  const queryParams = new URLSearchParams();
  if (search?.productId) queryParams.set("productId", search.productId);
  if (search?.batchId) queryParams.set("batchId", search.batchId);
  const q = queryParams.toString() ? `?${queryParams.toString()}` : "";
  redirect(`/inventory/adjustments/new${q}`);
}
