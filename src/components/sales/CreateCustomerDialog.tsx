"use client";

import React, { useState } from "react";
import { BusinessType } from "@prisma/client";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label, RequiredMark } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PhoneInput } from "@/components/shared/PhoneInput";
import { createFieldCustomerAction } from "@/features/field/actions";
import { createCreditAccountAction } from "@/features/customers/actions";

interface CreateCustomerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialName?: string;
  mode: "field" | "office";
  warehouseId?: string;
  description?: string;
  onCreated: (customer: {
    id: string;
    code: string;
    businessName: string;
  }) => void;
}

const BUSINESS_TYPES: Array<{ value: BusinessType; label: string }> = [
  { value: BusinessType.RESTAURANT, label: "Restaurant" },
  { value: BusinessType.CAFE, label: "Cafe" },
  { value: BusinessType.HOTEL, label: "Hotel" },
  { value: BusinessType.CATERING, label: "Catering" },
  { value: BusinessType.SHOP, label: "Shop" },
  { value: BusinessType.INDIVIDUAL, label: "Individual" },
  { value: BusinessType.OTHER, label: "Other" },
];

export function CreateCustomerDialog({
  open,
  onOpenChange,
  initialName = "",
  mode,
  warehouseId,
  description = "Add a new customer and select them for this sale.",
  onCreated,
}: CreateCustomerDialogProps) {
  const [businessName, setBusinessName] = useState(initialName);
  const [businessType, setBusinessType] = useState<BusinessType>(
    BusinessType.RESTAURANT
  );
  const [contactPerson, setContactPerson] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [tin, setTin] = useState("");
  const [busy, setBusy] = useState(false);

  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen) {
      setBusinessName(initialName);
      setContactPerson("");
      setPhone("");
      setEmail("");
      setTin("");
      setBusinessType(BusinessType.RESTAURANT);
    }
    onOpenChange(nextOpen);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (businessName.trim().length < 2) {
      toast.error("Business name must be at least 2 characters");
      return;
    }
    if (contactPerson.trim().length < 2) {
      toast.error("Contact person must be at least 2 characters");
      return;
    }
    if (phone.trim().length < 9) {
      toast.error("Valid phone number is required");
      return;
    }

    setBusy(true);
    try {
      if (mode === "field") {
        const res = await createFieldCustomerAction({
          businessName: businessName.trim(),
          businessType,
          contactPerson: contactPerson.trim(),
          phone: phone.trim(),
          email: email.trim() || undefined,
          tin: tin.trim() || undefined,
        });
        if (res?.serverError) {
          toast.error(res.serverError);
          return;
        }
        if (res?.data?.customer) {
          toast.success(`Customer ${res.data.customer.businessName} created`);
          onCreated(res.data.customer);
          onOpenChange(false);
        }
      } else {
        const res = await createCreditAccountAction({
          warehouseId,
          name: businessName.trim(),
          businessType,
          contactPerson: contactPerson.trim(),
          phone: phone.trim(),
          email: email.trim() || undefined,
          tin: tin.trim() || undefined,
          creditEnabled: false,
          creditLimit: 0,
          creditTermsDays: 30,
        });
        if (res?.serverError) {
          toast.error(res.serverError);
          return;
        }
        const created = res?.data?.account as
          | { id: string; code: string; businessName: string }
          | undefined;
        if (created) {
          toast.success(`Customer ${created.businessName} created`);
          onCreated({
            id: created.id,
            code: created.code,
            businessName: created.businessName,
          });
          onOpenChange(false);
        }
      }
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to create customer"
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        overlayClassName="bg-black/75 backdrop-blur-sm"
        className="sm:max-w-md"
      >
        <DialogHeader>
          <DialogTitle>Create Customer</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="quick-customer-name">
              Business Name <RequiredMark />
            </Label>
            <Input
              id="quick-customer-name"
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              placeholder="e.g. Abyssinia Cafe"
              required
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Business Type</Label>
              <Select
                value={businessType}
                onValueChange={(v) =>
                  setBusinessType((v as BusinessType) ?? BusinessType.RESTAURANT)
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {BUSINESS_TYPES.map((bt) => (
                    <SelectItem key={bt.value} value={bt.value}>
                      {bt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="quick-customer-phone">
                Phone <RequiredMark />
              </Label>
              <PhoneInput
                id="quick-customer-phone"
                ariaLabel="Phone"
                value={phone}
                onChange={setPhone}
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="quick-customer-contact">
                Contact Person <RequiredMark />
              </Label>
              <Input
                id="quick-customer-contact"
                value={contactPerson}
                onChange={(e) => setContactPerson(e.target.value)}
                placeholder="Full name"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="quick-customer-email">Email (Optional)</Label>
              <Input
                id="quick-customer-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="customer@example.com"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="quick-customer-tin">TIN (Optional)</Label>
            <Input
              id="quick-customer-tin"
              value={tin}
              onChange={(e) => setTin(e.target.value)}
              placeholder="TIN number"
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={busy}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? "Creating..." : "Create Customer"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
