"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { registerCustomerAction } from "@/features/storefront/actions";
import { authClient } from "@/lib/auth/auth-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PhoneInput } from "@/components/shared/PhoneInput";
import { ETHIOPIAN_REGIONS } from "@/lib/constants/ethiopia";
import { BusinessType } from "@prisma/client";
import { toast } from "sonner";

const businessTypeOptions: Array<{ value: BusinessType; label: string }> = [
  { value: BusinessType.RESTAURANT, label: "Restaurant" },
  { value: BusinessType.HOTEL, label: "Hotel" },
  { value: BusinessType.CAFE, label: "Cafe" },
  { value: BusinessType.CATERING, label: "Catering" },
  { value: BusinessType.SHOP, label: "Shop" },
  { value: BusinessType.INDIVIDUAL, label: "Individual" },
  { value: BusinessType.OTHER, label: "Other" },
];

function CustomerRegisterPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/account";

  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    email: "",
    password: "",
    confirmPassword: "",
    businessName: "",
    businessType: BusinessType.RESTAURANT as BusinessType,
    contactPerson: "",
    phone: "",
    tin: "",
    tradeLicenseNo: "",
    addressLabel: "Main Location",
    region: "Addis Ababa",
    city: "Addis Ababa",
    subcity: "Bole",
    woreda: "",
    streetAddress: "",
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.password !== form.confirmPassword) {
      toast.error("Passwords do not match");
      return;
    }
    setLoading(true);
    try {
      const res = await registerCustomerAction({
        email: form.email,
        password: form.password,
        businessName: form.businessName,
        businessType: form.businessType,
        contactPerson: form.contactPerson,
        phone: form.phone,
        tin: form.tin,
        tradeLicenseNo: form.tradeLicenseNo,
        address: {
          label: form.addressLabel,
          recipientName: form.contactPerson,
          phone: form.phone,
          region: form.region,
          city: form.city,
          subcity: form.subcity,
          woreda: form.woreda,
          streetAddress: form.streetAddress,
        },
      });
      if (res.error) {
        toast.error(res.error);
        return;
      }

      await authClient.signIn.email({
        email: form.email.trim().toLowerCase(),
        password: form.password,
      });

      toast.success("Account created! Welcome.");
      router.push(nextPath.startsWith("/") ? nextPath : "/account");
      router.refresh();
    } catch {
      toast.error("Registration failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <Card>
        <CardHeader>
          <CardTitle>Create Business Account</CardTitle>
          <CardDescription>
            Register your restaurant, hotel, cafe, or business to order wholesale supplies.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Business Name *</Label>
                <Input
                  required
                  value={form.businessName}
                  onChange={(e) => setForm({ ...form, businessName: e.target.value })}
                  placeholder="e.g. Habesha Kitchen"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Business Type *</Label>
                <Select
                  value={form.businessType}
                  onValueChange={(value) => {
                    const selectedOption = businessTypeOptions.find(
                      (option) => option.value === value
                    );
                    if (selectedOption) {
                      setForm((current) => ({
                        ...current,
                        businessType: selectedOption.value,
                      }));
                    }
                  }}
                >
                  <SelectTrigger>
                    <SelectValue>
                      {businessTypeOptions.find(
                        (option) => option.value === form.businessType
                      )?.label ?? ""}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {businessTypeOptions.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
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
                <Label htmlFor="register-phone">Phone *</Label>
                <PhoneInput
                  id="register-phone"
                  ariaLabel="Phone"
                  value={form.phone}
                  onChange={(val) => setForm({ ...form, phone: val })}
                  className="border-border"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Email *</Label>
                <Input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>TIN</Label>
                <Input
                  value={form.tin}
                  onChange={(e) => setForm({ ...form, tin: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Password *</Label>
                <PasswordInput
                  required
                  minLength={8}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Confirm Password *</Label>
                <PasswordInput
                  required
                  minLength={8}
                  value={form.confirmPassword}
                  onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
                />
              </div>
            </div>

            <div className="border-t pt-4 space-y-4">
              <h3 className="text-sm font-semibold">Primary Delivery Address</h3>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="register-region">Region *</Label>
                  <Select
                    value={form.region}
                    onValueChange={(val) => {
                      if (val) setForm({ ...form, region: val });
                    }}
                  >
                    <SelectTrigger id="register-region">
                      <SelectValue placeholder="Select Ethiopian Region" />
                    </SelectTrigger>
                    <SelectContent>
                      {ETHIOPIAN_REGIONS.map((r) => (
                        <SelectItem key={r.id} value={r.nameEn}>
                          {r.nameEn}
                          {r.isCity ? " (City)" : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>City *</Label>
                  <Input
                    required
                    value={form.city}
                    onChange={(e) => setForm({ ...form, city: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Subcity</Label>
                  <Input
                    value={form.subcity}
                    onChange={(e) => setForm({ ...form, subcity: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Woreda</Label>
                  <Input
                    value={form.woreda}
                    onChange={(e) => setForm({ ...form, woreda: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label>Street Address *</Label>
                  <Input
                    required
                    value={form.streetAddress}
                    onChange={(e) => setForm({ ...form, streetAddress: e.target.value })}
                    placeholder="Bole Medhanialem, Building 4"
                  />
                </div>
              </div>
            </div>

            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? "Creating account..." : "Create Account"}
            </Button>

            <p className="text-center text-xs text-muted-foreground">
              Already have an account?{" "}
              <Link href="/login" className="font-semibold text-primary hover:underline">
                Sign in
              </Link>
            </p>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

export default function CustomerRegisterPage() {
  return (
    <Suspense fallback={null}>
      <CustomerRegisterPageContent />
    </Suspense>
  );
}
