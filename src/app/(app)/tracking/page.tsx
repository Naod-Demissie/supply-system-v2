import { requireActiveUser } from "@/lib/auth/session";
import { can } from "@/lib/rbac/permissions";
import { LiveTrackingClient } from "@/components/tracking/LiveTrackingClient";
import { PageHeader } from "@/components/shared/PageHeader";
import { AccessRestricted } from "@/components/shared/AccessRestricted";

export default async function TrackingPage() {
  const user = await requireActiveUser();
  if (!can(user.role, "tracking:view")) {
    return <AccessRestricted />;
  }
  const tileUrl =
    process.env.NEXT_PUBLIC_MAP_TILE_URL ||
    "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";

  return (
    <div className="space-y-6">
      <PageHeader
        title={"Live Field Tracking"}
        description={"Real-time GPS locations, visit counts, and distances for field sales reps"}
      />
      <LiveTrackingClient tileUrl={tileUrl} />
    </div>
  );
}
