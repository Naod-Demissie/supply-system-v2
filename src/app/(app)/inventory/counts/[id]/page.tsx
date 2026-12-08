import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import { can } from "@/lib/rbac/permissions";
import { getStockCountById } from "@/features/inventory/queries";
import { StockCountWorksheet } from "@/components/inventory/StockCountWorksheet";
import { notFound } from "next/navigation";
import { serializeForClient } from "@/lib/serialize";

export const dynamic = "force-dynamic";

interface CountDetailPageProps {
  params: Promise<{
    id: string;
  }>;
}

export default async function CountDetailPage({ params }: CountDetailPageProps) {
  const user = await requireActiveUser();
  requirePermission(user, "stock:count");

  const { id } = await params;
  const count = await getStockCountById(id);

  if (!count) {
    notFound();
  }

  return (
    <div className="w-full">
      <StockCountWorksheet
        count={serializeForClient(count) as never}
        canManageStock={can(user.role, "stock:count")}
      />
    </div>
  );
}
