"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { updateCustomerCreditSettingsAction } from "@/features/customers/actions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export function CustomerCreditSettingsCard({
  customerId,
  initialEnabled,
  initialLimit,
  initialTermsDays,
  canEdit,
}: {
  customerId: string;
  initialEnabled: boolean;
  initialLimit: number;
  initialTermsDays: number;
  canEdit: boolean;
}) {
  const router = useRouter();
  const [creditEnabled, setCreditEnabled] = useState(initialEnabled);
  const [creditLimit, setCreditLimit] = useState(String(initialLimit));
  const [creditTermsDays, setCreditTermsDays] = useState(String(initialTermsDays));
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await updateCustomerCreditSettingsAction({
        id: customerId,
        creditEnabled,
        creditLimit: Number(creditLimit) || 0,
        creditTermsDays: Number(creditTermsDays) || 0,
      });
      if (res?.serverError) {
        toast.error(res.serverError);
        return;
      }
      toast.success("Credit settings updated");
      router.refresh();
    } catch {
      toast.error("Failed to update credit settings");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Credit Terms &amp; Limit</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSave} className="grid gap-4 sm:grid-cols-4 sm:items-end">
          <div className="flex items-center gap-2 pb-2">
            <Checkbox
              id="creditEnabled"
              checked={creditEnabled}
              disabled={!canEdit}
              onCheckedChange={(v) => setCreditEnabled(v === true)}
            />
            <Label htmlFor="creditEnabled">Credit Enabled</Label>
          </div>
          <div className="space-y-1.5">
            <Label
              htmlFor="creditLimit"
              className={!creditEnabled ? "text-muted-foreground" : undefined}
            >
              Credit Limit (ETB)
            </Label>
            <Input
              id="creditLimit"
              type="number"
              min={0}
              step="0.01"
              disabled={!canEdit || !creditEnabled}
              value={creditLimit}
              onChange={(e) => setCreditLimit(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label
              htmlFor="creditTermsDays"
              className={!creditEnabled ? "text-muted-foreground" : undefined}
            >
              Terms (Days)
            </Label>
            <Input
              id="creditTermsDays"
              type="number"
              min={0}
              max={365}
              disabled={!canEdit || !creditEnabled}
              value={creditTermsDays}
              onChange={(e) => setCreditTermsDays(e.target.value)}
            />
          </div>
          {canEdit && (
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : "Save Credit Settings"}
            </Button>
          )}
        </form>
      </CardContent>
    </Card>
  );
}
