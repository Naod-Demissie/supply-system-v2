"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  saveCustomerAddressAction,
  deleteCustomerAddressAction,
  setDefaultCustomerAddressAction,
} from "@/features/storefront/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PhoneInput } from "@/components/shared/PhoneInput";
import { ETHIOPIAN_REGIONS } from "@/lib/constants/ethiopia";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { MapPin, Plus, Trash2, Star, Pencil } from "lucide-react";
import { toast } from "sonner";
import { TableEmptyState } from "@/components/shared/TableEmptyState";

export interface AddressItem {
  id: string;
  label: string;
  recipientName: string;
  phone: string;
  region: string;
  city: string;
  subcity: string | null;
  woreda: string | null;
  streetAddress: string;
  isDefault: boolean;
}

const emptyForm = {
  id: undefined as string | undefined,
  label: "",
  recipientName: "",
  phone: "",
  region: "Addis Ababa",
  city: "Addis Ababa",
  subcity: "",
  woreda: "",
  streetAddress: "",
  isDefault: false,
};

export function AddressesClient({ addresses }: { addresses: AddressItem[] }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const openNew = () => {
    setForm({ ...emptyForm, isDefault: addresses.length === 0 });
    setEditing(true);
  };

  const openEdit = (addr: AddressItem) => {
    setForm({
      id: addr.id,
      label: addr.label,
      recipientName: addr.recipientName,
      phone: addr.phone,
      region: addr.region,
      city: addr.city,
      subcity: addr.subcity ?? "",
      woreda: addr.woreda ?? "",
      streetAddress: addr.streetAddress,
      isDefault: addr.isDefault,
    });
    setEditing(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await saveCustomerAddressAction(form);
      if ("error" in res && typeof res.error === "string" && res.error) {
        toast.error(res.error);
        return;
      }
      toast.success(form.id ? "Address updated" : "Address added");
      setEditing(false);
      router.refresh();
    } catch {
      toast.error("Failed to save address");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    const res = await deleteCustomerAddressAction(id);
    if ("error" in res && typeof res.error === "string" && res.error) {
      toast.error(res.error);
      return;
    }
    toast.success("Address deleted");
    router.refresh();
  };

  const handleSetDefault = async (id: string) => {
    const res = await setDefaultCustomerAddressAction(id);
    if ("error" in res && typeof res.error === "string" && res.error) {
      toast.error(res.error);
      return;
    }
    toast.success("Default address updated");
    router.refresh();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold">Delivery Addresses</h2>
        {!editing && (
          <Button onClick={openNew} size="sm">
            <Plus className="mr-1.5 h-4 w-4" />
            Add Address
          </Button>
        )}
      </div>

      {editing && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              {form.id ? "Edit Address" : "New Delivery Address"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSave} className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Label *</Label>
                <Input
                  required
                  value={form.label}
                  onChange={(e) => setForm({ ...form, label: e.target.value })}
                  placeholder="Main Kitchen / Bole Branch"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Recipient Name *</Label>
                <Input
                  required
                  value={form.recipientName}
                  onChange={(e) => setForm({ ...form, recipientName: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="addr-phone">Phone *</Label>
                <PhoneInput
                  id="addr-phone"
                  ariaLabel="Phone"
                  value={form.phone}
                  onChange={(val) => setForm({ ...form, phone: val })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="addr-region">Region *</Label>
                <Select
                  value={form.region}
                  onValueChange={(val) => {
                    if (val) setForm({ ...form, region: val });
                  }}
                >
                  <SelectTrigger id="addr-region">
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
              <div className="space-y-1.5">
                <Label>Street Address *</Label>
                <Input
                  required
                  value={form.streetAddress}
                  onChange={(e) => setForm({ ...form, streetAddress: e.target.value })}
                />
              </div>
              <div className="flex items-center gap-2 sm:col-span-2">
                <Checkbox
                  id="isDefault"
                  checked={form.isDefault}
                  onCheckedChange={(v) => setForm({ ...form, isDefault: v === true })}
                />
                <Label htmlFor="isDefault">Set as default delivery address</Label>
              </div>
              <div className="flex gap-2 sm:col-span-2">
                <Button type="submit" disabled={saving}>
                  {saving ? "Saving..." : "Save Address"}
                </Button>
                <Button type="button" variant="outline" onClick={() => setEditing(false)}>
                  Cancel
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {addresses.length === 0 ? (
        <Card>
          <CardContent>
            <TableEmptyState title="No delivery addresses saved yet." />
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {addresses.map((addr) => (
            <Card key={addr.id}>
              <CardContent className="pt-5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 font-medium">
                    <MapPin className="h-4 w-4 text-primary" />
                    <span>{addr.label}</span>
                    {addr.isDefault && <Badge variant="secondary">Default</Badge>}
                  </div>
                  <div className="flex items-center gap-1">
                    {!addr.isDefault && (
                      <Button
                        size="icon"
                        variant="ghost"
                        title="Set as default"
                        onClick={() => handleSetDefault(addr.id)}
                      >
                        <Star className="h-4 w-4" />
                      </Button>
                    )}
                    <Button
                      size="icon"
                      variant="ghost"
                      title="Edit"
                      onClick={() => openEdit(addr)}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      title="Delete"
                      onClick={() => handleDelete(addr.id)}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                </div>
                <div className="mt-2 space-y-1 text-sm text-muted-foreground">
                  <p className="text-foreground">{addr.recipientName} — {addr.phone}</p>
                  <p>
                    {addr.streetAddress}
                    {addr.subcity ? `, ${addr.subcity}` : ""}
                    {addr.woreda ? `, Woreda ${addr.woreda}` : ""}
                  </p>
                  <p>{addr.city}, {addr.region}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
