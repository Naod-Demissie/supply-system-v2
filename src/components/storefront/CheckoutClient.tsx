"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useCart } from "./CartProvider";
import {
  placeOnlineOrderAction,
  saveCustomerAddressAction,
} from "@/features/storefront/actions";
import { compressAndUploadFile } from "@/lib/upload-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PhoneInput } from "@/components/shared/PhoneInput";
import { DatePicker } from "@/components/shared/DatePicker";
import { BankLogo } from "@/components/sales/BankAccountSelect";
import { resolveChekiBankForAccount } from "@/lib/constants/supplier-accounts";
import { ETHIOPIAN_REGIONS } from "@/lib/constants/ethiopia";
import { Copy, Upload } from "lucide-react";
import { toast } from "sonner";

interface AddressItem {
  id: string;
  label: string;
  recipientName: string;
  phone: string;
  region: string;
  city: string;
  subcity: string | null;
  streetAddress: string;
  isDefault: boolean;
}

interface StoreBankAccount {
  id: string;
  name: string;
  bankName: string | null;
  accountNumber: string | null;
}

export function CheckoutClient({
  addresses: initialAddresses,
  bankAccounts,
  minOrderAmount,
}: {
  addresses: AddressItem[];
  bankAccounts: StoreBankAccount[];
  minOrderAmount: number;
}) {
  const router = useRouter();
  const { items, totals, clearCart } = useCart();

  const [addresses, setAddresses] = useState(initialAddresses);
  const defaultAddr =
    initialAddresses.find((a) => a.isDefault) || initialAddresses[0];
  const [selectedAddressId, setSelectedAddressId] = useState(defaultAddr?.id || "");
  const [addingAddress, setAddingAddress] = useState(initialAddresses.length === 0);
  const [newAddr, setNewAddr] = useState({
    label: "Branch",
    recipientName: "",
    phone: "",
    region: "Addis Ababa",
    city: "Addis Ababa",
    subcity: "",
    streetAddress: "",
  });

  const [paymentMethod, setPaymentMethod] = useState<"CASH" | "BANK_TRANSFER">("CASH");
  const [selectedBankAccountId, setSelectedBankAccountId] = useState<string>(
    bankAccounts[0]?.id ?? ""
  );
  const [paymentReference, setPaymentReference] = useState("");
  const [paymentProofUrl, setPaymentProofUrl] = useState("");
  const [uploadingProof, setUploadingProof] = useState(false);
  const [customerNote, setCustomerNote] = useState("");
  const [requestedDeliveryDate, setRequestedDeliveryDate] = useState("");
  const [savingAddress, setSavingAddress] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [idempotencyKey] = useState(() =>
    typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : `ord-${Date.now()}-${Math.random().toString(36).slice(2)}`
  );

  const handleSaveNewAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAddress(true);
    try {
      const res = await saveCustomerAddressAction({
        ...newAddr,
        isDefault: addresses.length === 0,
      });
      if (res.error || !res.address) {
        toast.error(res.error || "Failed to save address");
        return;
      }
      setAddresses((prev) => [...prev, res.address]);
      setSelectedAddressId(res.address.id);
      setAddingAddress(false);
      toast.success("Address saved");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save address");
    } finally {
      setSavingAddress(false);
    }
  };

  const handleProofUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingProof(true);
    try {
      const url = await compressAndUploadFile(file, "payment-proofs");
      setPaymentProofUrl(url);
      toast.success("Payment proof uploaded");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploadingProof(false);
    }
  };

  const handlePlaceOrder = async () => {
    if (items.length === 0) {
      toast.error("Your cart is empty");
      return;
    }
    if (!selectedAddressId) {
      toast.error("Please select or add a delivery address");
      return;
    }
    if (minOrderAmount > 0 && Number(totals.total) < minOrderAmount) {
      toast.error(`Minimum order amount is ETB ${minOrderAmount.toFixed(2)}`);
      return;
    }
    if (paymentMethod === "BANK_TRANSFER" && !paymentProofUrl) {
      toast.error("Please upload your bank transfer receipt screenshot");
      return;
    }

    setSubmitting(true);
    try {
      let res;
      try {
        res = await placeOnlineOrderAction({
          addressId: selectedAddressId,
          paymentMethod,
          bankAccountId:
            paymentMethod === "BANK_TRANSFER"
              ? selectedBankAccountId || undefined
              : undefined,
          paymentReference:
            paymentMethod === "BANK_TRANSFER"
              ? paymentReference.trim() || undefined
              : undefined,
          paymentProofUrl,
          customerNote,
          requestedDeliveryDate,
          idempotencyKey,
          items: items.map((i) => ({
            productUnitId: i.productUnitId,
            quantity: i.quantity,
          })),
        });
      } catch (error) {
        console.error("Could not place online order.", error);
        toast.error("We couldn't place your order. Your cart is saved; please try again.");
        return;
      }
      if (res.error || !res.orderId) {
        toast.error(res.error || "We couldn't place your order. Your cart is saved; please try again.");
        return;
      }
      clearCart();
      toast.success(`Order ${res.number} received!`);
      router.push(`/account/orders/${res.orderId}?placed=1`);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  };

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-xl py-16 text-center space-y-4">
        <p className="text-muted-foreground">Your cart is empty.</p>
        <Button onClick={() => router.push("/shop")}>Browse Products</Button>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
      <div className="lg:col-span-2 space-y-6">
        {/* 1. Shipping Address */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">1. Shipping Address</CardTitle>
            <Button
              type="button"
              size="xs"
              variant="outline"
              onClick={() => setAddingAddress((v) => !v)}
            >
              {addingAddress ? "Cancel" : "+ New Address"}
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {addresses.map((a) => (
              <label
                key={a.id}
                className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 ${
                  selectedAddressId === a.id ? "border-primary bg-primary/5" : ""
                }`}
              >
                <input
                  type="radio"
                  name="address"
                  checked={selectedAddressId === a.id}
                  onChange={() => setSelectedAddressId(a.id)}
                  className="mt-1"
                />
                <div className="text-xs space-y-0.5">
                  <p className="font-semibold">
                    {a.label} — {a.recipientName} ({a.phone})
                  </p>
                  <p className="text-muted-foreground">
                    {a.streetAddress}, {a.subcity ? `${a.subcity}, ` : ""}
                    {a.city}, {a.region}
                  </p>
                </div>
              </label>
            ))}

            {addingAddress && (
              <form onSubmit={handleSaveNewAddress} className="space-y-4 border-t pt-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="checkout-addr-label" className="text-xs">
                      Address Label *
                    </Label>
                    <Input
                      id="checkout-addr-label"
                      required
                      placeholder="e.g. Bole Branch"
                      value={newAddr.label}
                      onChange={(e) => setNewAddr({ ...newAddr, label: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="checkout-addr-recipient" className="text-xs">
                      Recipient Name *
                    </Label>
                    <Input
                      id="checkout-addr-recipient"
                      required
                      placeholder="Full name"
                      value={newAddr.recipientName}
                      onChange={(e) =>
                        setNewAddr({ ...newAddr, recipientName: e.target.value })
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="checkout-addr-phone" className="text-xs">
                      Phone Number *
                    </Label>
                    <PhoneInput
                      id="checkout-addr-phone"
                      ariaLabel="Phone Number"
                      value={newAddr.phone}
                      onChange={(val) => setNewAddr({ ...newAddr, phone: val })}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="checkout-addr-region" className="text-xs">
                      Region / City *
                    </Label>
                    <Select
                      value={newAddr.region}
                      onValueChange={(val) => {
                        if (val) setNewAddr({ ...newAddr, region: val, city: val });
                      }}
                    >
                      <SelectTrigger id="checkout-addr-region" aria-label="Region">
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
                    <Label htmlFor="checkout-addr-subcity" className="text-xs">
                      Subcity *
                    </Label>
                    <Input
                      id="checkout-addr-subcity"
                      required
                      placeholder="e.g. Bole"
                      value={newAddr.subcity}
                      onChange={(e) => setNewAddr({ ...newAddr, subcity: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="checkout-addr-street" className="text-xs">
                      Street Address *
                    </Label>
                    <Input
                      id="checkout-addr-street"
                      required
                      placeholder="e.g. Bole Medhanialem, House #123"
                      value={newAddr.streetAddress}
                      onChange={(e) =>
                        setNewAddr({ ...newAddr, streetAddress: e.target.value })
                      }
                    />
                  </div>
                </div>
                <Button type="submit" size="sm" disabled={savingAddress}>
                  {savingAddress ? "Saving..." : "Save Address"}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>

        {/* 2. Payment */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">2. Payment (Pay on Delivery)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label
                className={`flex cursor-pointer items-center gap-2.5 rounded-lg border p-3 text-sm ${
                  paymentMethod === "CASH" ? "border-primary bg-primary/5" : ""
                }`}
              >
                <input
                  type="radio"
                  checked={paymentMethod === "CASH"}
                  onChange={() => setPaymentMethod("CASH")}
                />
                <span className="font-medium">Cash on Delivery</span>
              </label>
              <label
                className={`flex cursor-pointer items-center gap-2.5 rounded-lg border p-3 text-sm ${
                  paymentMethod === "BANK_TRANSFER" ? "border-primary bg-primary/5" : ""
                }`}
              >
                <input
                  type="radio"
                  checked={paymentMethod === "BANK_TRANSFER"}
                  onChange={() => setPaymentMethod("BANK_TRANSFER")}
                />
                <span className="font-medium">Bank Transfer</span>
              </label>
            </div>

            {paymentMethod === "BANK_TRANSFER" && (
              <div className="space-y-4 rounded-lg border bg-muted/30 p-4 text-xs">
                <p className="text-muted-foreground">
                  Select the account you transferred to, enter your transaction reference (if available), and upload the receipt screenshot.
                </p>
                {bankAccounts.length > 0 && (
                  <div className="space-y-2">
                    <Label className="text-xs font-medium">Transfer Destination Account</Label>
                    <div className="space-y-2">
                      {bankAccounts.map((acc) => {
                        const isSelected = selectedBankAccountId === acc.id;
                        return (
                          <div
                            key={acc.id}
                            role="button"
                            tabIndex={0}
                            onClick={() => setSelectedBankAccountId(acc.id)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                setSelectedBankAccountId(acc.id);
                              }
                            }}
                            className={`flex cursor-pointer items-center justify-between rounded-lg border bg-card p-2.5 transition-colors ${
                              isSelected
                                ? "border-primary ring-1 ring-primary/40 bg-primary/5"
                                : "hover:border-primary/40"
                            }`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <input
                                type="radio"
                                name="checkout-bank-account"
                                checked={isSelected}
                                onChange={() => setSelectedBankAccountId(acc.id)}
                                className="h-3.5 w-3.5 accent-primary"
                              />
                              <BankLogo bankName={acc.bankName || acc.name} size="md" />
                              <div className="min-w-0">
                                <p className="font-semibold truncate">
                                  {acc.bankName || acc.name}
                                </p>
                                <p className="font-mono text-muted-foreground truncate">
                                  {acc.accountNumber} ({acc.name})
                                </p>
                              </div>
                            </div>
                            {acc.accountNumber && (
                              <Button
                                type="button"
                                size="icon-xs"
                                variant="ghost"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  navigator.clipboard.writeText(acc.accountNumber!);
                                  toast.success("Copied account number");
                                }}
                              >
                                <Copy className="h-3.5 w-3.5" />
                              </Button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label htmlFor="checkout-payment-ref" className="text-xs font-medium">
                    Transaction Reference / Receipt ID (Recommended)
                  </Label>
                  <Input
                    id="checkout-payment-ref"
                    value={paymentReference}
                    onChange={(e) => setPaymentReference(e.target.value)}
                    placeholder={
                      resolveChekiBankForAccount(
                        bankAccounts.find((a) => a.id === selectedBankAccountId)?.bankName ||
                          bankAccounts.find((a) => a.id === selectedBankAccountId)?.name
                      ).refPlaceholder
                    }
                    className="h-9 bg-card font-mono text-xs"
                  />
                </div>

                <div className="space-y-2">
                  <Label>Payment Screenshot / Receipt *</Label>
                  <label className="flex cursor-pointer items-center gap-2 rounded-md border border-dashed bg-card p-3 hover:bg-muted">
                    <Upload className="h-4 w-4 text-muted-foreground" />
                    <span>
                      {uploadingProof
                        ? "Uploading..."
                        : paymentProofUrl
                          ? "Receipt uploaded (click to replace)"
                          : "Upload payment screenshot (JPEG/PNG/PDF, max 5MB)"}
                    </span>
                    <input
                      type="file"
                      accept="image/*,application/pdf"
                      className="hidden"
                      onChange={handleProofUpload}
                      disabled={uploadingProof}
                    />
                  </label>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* 3. Notes */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">3. Delivery Notes</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Preferred Delivery Date</Label>
              <DatePicker
                ariaLabel="Preferred Delivery Date"
                value={requestedDeliveryDate}
                onChange={setRequestedDeliveryDate}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Order Note</Label>
              <Input
                placeholder="Gate instructions, contact person..."
                value={customerNote}
                onChange={(e) => setCustomerNote(e.target.value)}
              />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Order Summary */}
      <div>
        <Card className="sticky top-20">
          <CardHeader>
            <CardTitle className="text-base">Order Summary</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2 text-xs">
              {items.map((item) => (
                <div key={item.productUnitId} className="flex justify-between gap-2">
                  <span className="truncate">
                    {item.quantity} × {item.name} ({item.unitName})
                  </span>
                  <span className="shrink-0 font-medium">
                    ETB {(Number(item.unitPrice) * item.quantity).toFixed(2)}
                  </span>
                </div>
              ))}
            </div>
            <div className="border-t pt-3 space-y-1.5 text-sm">
              <div className="flex justify-between text-muted-foreground">
                <span>Subtotal</span>
                <span>ETB {totals.subtotal}</span>
              </div>
              {Number(totals.deliveryFee) > 0 && (
                <div className="flex justify-between text-muted-foreground">
                  <span>Delivery Fee</span>
                  <span>ETB {totals.deliveryFee}</span>
                </div>
              )}
              <div className="flex justify-between text-muted-foreground">
                <span>VAT</span>
                <span>ETB {totals.vatAmount}</span>
              </div>
              <div className="flex justify-between border-t pt-2 text-base font-bold">
                <span>Total</span>
                <span>ETB {totals.total}</span>
              </div>
            </div>

            <Button
              type="button"
              className="w-full"
              size="lg"
              disabled={submitting || uploadingProof}
              onClick={handlePlaceOrder}
            >
              {submitting ? "Placing Order..." : "Place Order"}
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
