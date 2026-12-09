import { redirect } from "next/navigation";

interface BranchPageProps {
  params: Promise<{id: string }>;
}

export default async function BranchDetailPage({ params }: BranchPageProps) {
  const { id } = await params;
  redirect(`/warehouses/${id}/edit`);
}
