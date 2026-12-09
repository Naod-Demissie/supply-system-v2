import { redirect } from "next/navigation";

export default async function SalesStockRequestNewPage() {
  redirect("/inventory/issues");
}
