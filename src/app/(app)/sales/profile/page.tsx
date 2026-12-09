import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import { db } from "@/lib/db";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/PageHeader";

export default async function SalesFieldProfilePage() {
  const user = await requireActiveUser();
  requirePermission(user, "field:access");
  const [van, salesProfile] = await Promise.all([
    db.warehouse.findFirst({
      where: { kind: "VAN", ownerUserId: user.id },
      select: { name: true, code: true },
    }),
    db.salesProfile.findUnique({
      where: { userId: user.id },
      include: { route: { select: { name: true } } },
    }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title={"Sales Profile"}
        description={"Review your assigned van and sales route."}
      />
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Field Rep Profile</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <p>
            <span className="text-muted-foreground">Name:</span> {user.name}
          </p>
          <p>
            <span className="text-muted-foreground">Email:</span> {user.email}
          </p>
          <p>
            <span className="text-muted-foreground">Assigned Van:</span>{" "}
            {van ? `${van.name} (${van.code})` : "—"}
          </p>
          <p>
            <span className="text-muted-foreground">Route:</span>{" "}
            {salesProfile?.route?.name ?? "—"}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
