"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { updateCustomerProfileAction } from "@/features/storefront/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PhoneInput } from "@/components/shared/PhoneInput";
import { BusinessType } from "@prisma/client";
import { toast } from "sonner";

export interface CustomerProfileData {
  email: string;
  businessName: string;
  businessType: BusinessType;
  contactPerson: string;
  phone: string;
  tin: string;
  tradeLicenseNo: string;
}

export function ProfileClient({ initial }: { initial: CustomerProfileData }) {
  const router = useRouter();
  const [form, setForm] = useState(initial);
  const [saving, setSaving] = useState(false);
  const businessTypeLabels: Record<string, string> = {
    RESTAURANT: "Restaurant / Cafe",
    HOTEL: "Hotel",
    CAFE: "Cafe",
    SUPERMARKET: "Supermarket / Mini-market",
    WHOLESALER: "Wholesaler",
    CATERING: "Catering",
    BAKERY: "Bakery",
    SHOP: "Shop",
    INDIVIDUAL: "Individual",
    OTHER: "Other",
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await updateCustomerProfileAction({
        businessName: form.businessName,
        businessType: form.businessType,
        contactPerson: form.contactPerson,
        phone: form.phone,
        tin: form.tin,
        tradeLicenseNo: form.tradeLicenseNo,
      });
      if ("error" in res && res.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Profile updated");
      router.refresh();
    } catch {
      toast.error("Failed to update profile");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Business &amp; Contact Profile</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Email</Label>
            <Input value={form.email} disabled />
          </div>
          <div className="space-y-1.5">
            <Label>Business Name *</Label>
            <Input
              required
              value={form.businessName}
              onChange={(e) => setForm({ ...form, businessName: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Business Type *</Label>
            <Select
              value={form.businessType}
              onValueChange={(v) => setForm({ ...form, businessType: v as BusinessType })}
            >
              <SelectTrigger>
                <SelectValue>
                  {businessTypeLabels[String(form.businessType)] ?? "Other"}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="RESTAURANT">Restaurant / Cafe</SelectItem>
                <SelectItem value="HOTEL">Hotel</SelectItem>
                <SelectItem value="SUPERMARKET">Supermarket / Mini-market</SelectItem>
                <SelectItem value="WHOLESALER">Wholesaler</SelectItem>
                <SelectItem value="CATERING">Catering</SelectItem>
                <SelectItem value="BAKERY">Bakery</SelectItem>
                <SelectItem value="OTHER">Other</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Contact Person *</Label>
            <Input
              required
              value={form.contactPerson}
              onChange={(e) => setForm({ ...form, contactPerson: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="profile-phone">Phone *</Label>
            <PhoneInput
              id="profile-phone"
              ariaLabel="Phone"
              value={form.phone}
              onChange={(val) => setForm({ ...form, phone: val })}
            />
          </div>
          <div className="space-y-1.5">
            <Label>TIN Number</Label>
            <Input
              value={form.tin}
              onChange={(e) => setForm({ ...form, tin: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Trade License No</Label>
            <Input
              value={form.tradeLicenseNo}
              onChange={(e) => setForm({ ...form, tradeLicenseNo: e.target.value })}
            />
          </div>
          <div className="sm:col-span-2">
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : "Save Changes"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
