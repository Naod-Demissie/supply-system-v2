"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  startVisitAction,
  createFieldCustomerAction,
} from "@/features/field/actions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PhoneInput } from "@/components/shared/PhoneInput";
import { TableEmptyState } from "@/components/shared/TableEmptyState";
import { toast } from "sonner";
import { ArrowLeft, MapPin, Plus, Search } from "lucide-react";

export function SalesRouteCustomersClient({
  customers,
}: {
  customers: Array<{
    id: string;
    code: string;
    businessName: string;
    phone: string;
    balance: string;
  }>;
}) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [businessName, setBusinessName] = useState("");
  const [contactPerson, setContactPerson] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);

  const filtered = customers.filter(
    (c) =>
      c.businessName.toLowerCase().includes(q.toLowerCase()) ||
      c.phone.includes(q) ||
      c.code.toLowerCase().includes(q.toLowerCase())
  );

  const handleStartVisit = async (customerId: string) => {
    setBusy(true);
    try {
      const res = await startVisitAction({ customerId });
      if (res?.serverError) {
        toast.error(res.serverError);
        return;
      }
      if (res?.data?.id) {
        router.push(`/sales/visits/${res.data.id}`);
      }
    } catch {
      toast.error("Failed to start visit");
    } finally {
      setBusy(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await createFieldCustomerAction({
        businessName,
        contactPerson,
        phone,
      });
      if (res?.serverError) {
        toast.error(res.serverError);
        return;
      }
      toast.success("Customer created");
      setShowNew(false);
      setBusinessName("");
      setContactPerson("");
      setPhone("");
      router.refresh();
    } catch {
      toast.error("Failed to create customer");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="text-muted-foreground absolute top-2.5 left-2.5 h-4 w-4" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search customer..."
            className="pl-8"
          />
        </div>
        <Button
          size="sm"
          className="h-11"
          aria-expanded={showNew}
          aria-controls="field-customer-form"
          onClick={() => setShowNew(!showNew)}
        >
          {showNew ? (
            <ArrowLeft className="mr-1 h-4 w-4" />
          ) : (
            <Plus className="mr-1 h-4 w-4" />
          )}
          {showNew ? "Back" : "New"}
        </Button>
      </div>

      {showNew && (
        <Card id="field-customer-form">
          <CardHeader>
            <CardTitle className="text-base">Register Field Customer</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="space-y-3">
              <div className="space-y-1">
                <Label>Business Name *</Label>
                <Input
                  required
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>Contact Person *</Label>
                <Input
                  required
                  value={contactPerson}
                  onChange={(e) => setContactPerson(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="field-customer-phone">Phone *</Label>
                <PhoneInput
                  id="field-customer-phone"
                  ariaLabel="Phone"
                  value={phone}
                  onChange={setPhone}
                />
              </div>
              <Button type="submit" disabled={busy} className="w-full">
                {busy ? "Saving..." : "Save Customer"}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="space-y-2">
        {filtered.length === 0 ? (
          <TableEmptyState />
        ) : (
          filtered.map((c) => (
            <Card key={c.id}>
              <CardContent className="flex items-center justify-between gap-2 py-3">
                <div>
                  <p className="font-medium">{c.businessName}</p>
                  <p className="text-muted-foreground text-xs">
                    {c.phone} • Balance: {Number(c.balance).toFixed(2)} ETB
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onClick={() => handleStartVisit(c.id)}
                >
                  <MapPin className="mr-1 h-3.5 w-3.5" />
                  Visit
                </Button>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
