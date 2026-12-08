import { redirect } from "next/navigation";

interface BranchPageProps {
  params: Promise<{
    locale: string;
    id: string;
  }>;
}

export default async function BranchDetailPage({ params }: BranchPageProps) {
  const { id, locale } = await params;
  redirect(`/warehouses/${id}/edit`);
}
