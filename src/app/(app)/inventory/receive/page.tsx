import { redirect } from "next/navigation";

export default async function InventoryReceiveRedirect({ searchParams,
}: {
  searchParams?: Promise<{ poId?: string }>;
}) {
  const search = searchParams ? await searchParams : {};
  const query = search?.poId ? `?poId=${search.poId}` : "";
  redirect(`/purchasing/receipts/new${query}`);
}
