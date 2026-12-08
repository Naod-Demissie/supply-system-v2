import { redirect } from "next/navigation";

export default async function StockReturnsPage({ }: {
  params: Promise<{ locale: "en" | "am" }>;
}) {
  redirect("/inventory/issues?tab=returns");
}
