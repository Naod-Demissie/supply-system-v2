import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import { RoutePlaybackClient } from "@/components/tracking/RoutePlaybackClient";

export default async function UserRoutePlaybackPage({
  params,
}: {
  params: Promise<{ userId: string }>;
}) {
  const user = await requireActiveUser();
  requirePermission(user, "tracking:view");

  const { userId } = await params;
  const rep = await db.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true },
  });
  if (!rep) return notFound();

  const tileUrl =
    process.env.NEXT_PUBLIC_MAP_TILE_URL ||
    "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";

  return (
    <RoutePlaybackClient
      userId={rep.id}
      userName={rep.name}
      tileUrl={tileUrl}
    />
  );
}
