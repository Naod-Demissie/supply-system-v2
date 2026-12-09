"use client";

import React, { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  createSupplierAction,
  updateSupplierAction,
} from "@/features/purchasing/actions";
import { supplierSchema, SupplierInput } from "@/features/purchasing/schemas";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { PhoneInput } from "@/components/shared/PhoneInput";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Building2,
  Plus,
  Trash2,
  Wallet,
  CreditCard,
  Building,
  User,
  ShieldCheck,
  ArrowLeft,
} from "lucide-react";
import {
  SUPPLIER_BANK_OPTIONS,
  SupplierBankAccount,
  parseSupplierAddressAndAccounts,
  serializeSupplierAddressAndAccounts,
} from "@/lib/constants/supplier-accounts";

export interface SupplierFormProps {
  initialData?: {
    id: string;
    name: string;
    contactPerson: string | null;
    phone: string | null;
    email: string | null;
    tin: string | null;
    address: string | null;
    paymentTermsDays: number | null;
    isActive: boolean;
  } | null;
  isEdit?: boolean;
}

let accountSeq = 0;
function createAccountId(): string {
  accountSeq += 1;
  return `acc-${Date.now()}-${accountSeq}`;
}

export function SupplierForm({ initialData, isEdit = false }: SupplierFormProps) {
  const router = useRouter();

  const parsedDetails = parseSupplierAddressAndAccounts(initialData?.address);

  const [loading, setLoading] = useState(false);
  const [streetAddress, setStreetAddress] = useState(parsedDetails.address);
  const [accounts, setAccounts] = useState<SupplierBankAccount[]>(
    parsedDetails.accounts
  );

  // New account draft state
  const [selectedBankId, setSelectedBankId] = useState<string>("CBE");
  const [accountNumber, setAccountNumber] = useState<string>("");
  const [accountHolder, setAccountHolder] = useState<string>("");

  const selectedBankOption =
    SUPPLIER_BANK_OPTIONS.find((b) => b.id === selectedBankId) ||
    SUPPLIER_BANK_OPTIONS[0];

  type FormInput = z.input<typeof supplierSchema>;
  type FormOutput = z.output<typeof supplierSchema>;

  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<FormInput, unknown, FormOutput>({
    resolver: zodResolver(supplierSchema),
    defaultValues: {
      name: initialData?.name || "",
      contactPerson: initialData?.contactPerson || "",
      phone: initialData?.phone || "",
      email: initialData?.email || "",
      tin: initialData?.tin || "",
      address: parsedDetails.address,
      paymentTermsDays: initialData?.paymentTermsDays ?? 30,
      isActive: initialData?.isActive ?? true,
    },
  });

  const handleAddAccount = () => {
    if (!accountNumber.trim()) {
      toast.error("Please enter an account or phone number");
      return;
    }

    const newAccount: SupplierBankAccount = {
      id: createAccountId(),
      bankId: selectedBankOption.id,
      bankName: selectedBankOption.name,
      accountNumber: accountNumber.trim(),
      accountHolder: accountHolder.trim() || undefined,
    };

    setAccounts((prev) => [...prev, newAccount]);
    setAccountNumber("");
    setAccountHolder("");
    toast.success(`${selectedBankOption.shortName} account added`);
  };

  const handleRemoveAccount = (id: string) => {
    setAccounts((prev) => prev.filter((acc) => acc.id !== id));
  };

  const onSubmit = async (values: FormOutput) => {
    setLoading(true);

    const finalAccounts = [...accounts];
    if (accountNumber.trim()) {
      finalAccounts.push({
        id: createAccountId(),
        bankId: selectedBankOption.id,
        bankName: selectedBankOption.name,
        accountNumber: accountNumber.trim(),
        accountHolder: accountHolder.trim() || undefined,
      });
    }

    const serializedAddress = serializeSupplierAddressAndAccounts(
      streetAddress,
      finalAccounts
    );

    const payload: SupplierInput = {
      ...values,
      name: values.name.trim(),
      contactPerson: values.contactPerson?.trim() || undefined,
      phone: values.phone?.trim() || undefined,
      email: values.email?.trim() || undefined,
      tin: values.tin?.trim() || undefined,
      address: serializedAddress || undefined,
      paymentTermsDays: Number(values.paymentTermsDays) || 30,
      isActive: values.isActive,
    };

    try {
      if (isEdit && initialData?.id) {
        const res = await updateSupplierAction({
          id: initialData.id,
          ...payload,
        });

        if (res?.serverError) {
          toast.error(res.serverError);
          setLoading(false);
          return;
        }

        if (res?.validationErrors) {
          toast.error("Please correct the form errors");
          setLoading(false);
          return;
        }

        toast.success("Supplier updated successfully");
      } else {
        const res = await createSupplierAction(payload);

        if (res?.serverError) {
          toast.error(res.serverError);
          setLoading(false);
          return;
        }

        if (res?.validationErrors) {
          toast.error("Please correct the form errors");
          setLoading(false);
          return;
        }

        toast.success("Supplier created successfully");
      }

      router.push("/purchasing/suppliers");
      router.refresh();
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : "Failed to save supplier"
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      {/* Top Header Bar */}
      <div className="mb-6 flex flex-col gap-4 border-b border-stone-100 pb-5 dark:border-zinc-800 sm:flex-row sm:items-center sm:justify-between">
        <Link
          href="/purchasing/suppliers"
          className="inline-flex items-center gap-2 text-sm font-semibold text-stone-600 transition-colors hover:text-stone-900 dark:text-zinc-400 dark:hover:text-zinc-100 w-full sm:w-auto"
        >
          <ArrowLeft className="size-4" />
          <span>{"Back to Suppliers"}</span>
        </Link>
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full sm:w-auto [&_button]:w-full sm:[&_button]:w-auto">
          <Button type="submit" disabled={loading}>
            {loading
              ? "Saving..."
              : isEdit
                ? "Update Supplier"
                : "Save Supplier"}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => router.push("/purchasing/suppliers")}
            disabled={loading}
          >
            {"Cancel"}
          </Button>
        </div>
      </div>

      {/* Page Title & Description */}
      <div className="mb-6">
        <h1 className="text-base font-semibold text-stone-900 dark:text-zinc-100">
          {isEdit ? "Edit Supplier" : "New Supplier"}
        </h1>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {isEdit
            ? "Update supplier details, contact information, and payment accounts."
            : "Register a new food or packaging supplier."}
        </p>
      </div>

      {/* Section 1: General Information */}
      <div className="space-y-4 rounded-xl border border-stone-200/80 bg-stone-50/40 p-4 sm:p-5 dark:border-zinc-800 dark:bg-zinc-800/20">
        <div className="flex items-center gap-2 border-b border-stone-200/80 pb-2 text-sm font-semibold text-stone-900 dark:border-zinc-800 dark:text-zinc-100">
          <Building2 className="size-4 text-primary" />
          <span>{"General Information"}</span>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="supplier-name" required>
            {"Supplier Name"}
          </Label>
          <Input
            id="supplier-name"
            {...register("name")}
            placeholder="e.g. Ethiopian Pharmaceuticals Supply Agency (EPSA)"
            className="h-10"
          />
          {errors.name && (
            <p className="text-xs text-destructive">{errors.name.message}</p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="contact-person">{"Contact Person"}</Label>
            <Input
              id="contact-person"
              {...register("contactPerson")}
              placeholder="e.g. Abebe Kebede"
              className="h-10"
            />
            {errors.contactPerson && (
              <p className="text-xs text-destructive">
                {errors.contactPerson.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="phone">{"Phone Number"}</Label>
            <Controller
              control={control}
              name="phone"
              render={({ field }) => (
                <PhoneInput
                  id="phone"
                  ariaLabel={"Phone Number"}
                  value={field.value || ""}
                  onChange={field.onChange}
                  disabled={loading}
                  className="h-10"
                />
              )}
            />
            {errors.phone && (
              <p className="text-xs text-destructive">{errors.phone.message}</p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="email">{"Email Address"}</Label>
            <Input
              id="email"
              type="email"
              {...register("email")}
              placeholder="e.g. contact@supplier.et"
              className="h-10"
            />
            {errors.email && (
              <p className="text-xs text-destructive">{errors.email.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="tin">{"TIN Number (10 digits)"}</Label>
            <Input
              id="tin"
              {...register("tin")}
              maxLength={10}
              placeholder="10 digit TIN"
              className="h-10 font-mono"
            />
            {errors.tin && (
              <p className="text-xs text-destructive">{errors.tin.message}</p>
            )}
          </div>
        </div>
      </div>

      {/* Section 2: Terms & Location */}
      <div className="space-y-4 rounded-xl border border-stone-200/80 bg-stone-50/40 p-4 sm:p-5 dark:border-zinc-800 dark:bg-zinc-800/20">
        <div className="flex items-center gap-2 border-b border-stone-200/80 pb-2 text-sm font-semibold text-stone-900 dark:border-zinc-800 dark:text-zinc-100">
          <ShieldCheck className="size-4 text-primary" />
          <span>{"Terms & Location"}</span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="payment-terms">{"Payment Terms (Days)"}</Label>
            <Input
              id="payment-terms"
              type="number"
              min={0}
              max={365}
              {...register("paymentTermsDays", { valueAsNumber: true })}
              className="h-10"
            />
            {errors.paymentTermsDays && (
              <p className="text-xs text-destructive">
                {errors.paymentTermsDays.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="address">{"Address / City"}</Label>
            <Input
              id="address"
              value={streetAddress}
              onChange={(e) => setStreetAddress(e.target.value)}
              placeholder="e.g. Addis Ababa, Bole Sub-City"
              className="h-10"
            />
          </div>
        </div>

        {isEdit && (
          <div className="flex items-center justify-between rounded-lg border border-border bg-background p-3.5 pt-3">
            <div className="space-y-0.5">
              <Label htmlFor="supplier-active" className="text-sm font-medium">
                {"Status"}
              </Label>
              <p className="text-xs text-muted-foreground">
                Active suppliers can be selected for new purchase orders.
              </p>
            </div>
            <Controller
              control={control}
              name="isActive"
              render={({ field }) => (
                <Switch
                  id="supplier-active"
                  checked={field.value}
                  onCheckedChange={field.onChange}
                />
              )}
            />
          </div>
        )}
      </div>

      {/* Section 3: Bank Accounts & Digital Wallets */}
      <div className="space-y-4 rounded-xl border border-stone-200/80 bg-stone-50/40 p-4 sm:p-5 dark:border-zinc-800 dark:bg-zinc-800/20">
        <div className="flex items-center justify-between border-b border-stone-200/80 pb-2 dark:border-zinc-800">
          <div className="flex items-center gap-2 text-sm font-semibold text-stone-900 dark:text-zinc-100">
            <Wallet className="size-4 text-primary" />
            <span>{"Bank Accounts & Digital Wallets"}</span>
          </div>
          <span className="text-xs text-muted-foreground font-medium">
            {accounts.length} {accounts.length === 1 ? "account" : "accounts"} added
          </span>
        </div>

        {/* Add Account Draft Inputs */}
        <div className="rounded-lg border bg-background p-4 shadow-xs space-y-4">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs font-semibold text-stone-800 dark:text-zinc-200">
              {"Add a payment receiving account:"}
            </p>
            <span className="text-[11px] text-muted-foreground">
              Add multiple bank accounts or mobile wallets as needed
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <Label htmlFor="bank-select" className="text-xs font-medium">
                {"Bank / Wallet"}
              </Label>
              <Select
                value={selectedBankId}
                onValueChange={(val) => {
                  if (val) setSelectedBankId(val);
                }}
              >
                <SelectTrigger id="bank-select" className="h-9 text-xs">
                  <SelectValue>
                    <div className="flex items-center gap-2">
                      {selectedBankOption.svg ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={selectedBankOption.svg}
                          alt=""
                          className="size-4 object-contain rounded-xs"
                        />
                      ) : selectedBankOption.isWallet ? (
                        <Wallet className="size-4 text-emerald-600" />
                      ) : (
                        <Building className="size-4 text-stone-500" />
                      )}
                      <span>{selectedBankOption.name}</span>
                    </div>
                  </SelectValue>
                </SelectTrigger>
                <SelectContent className="max-h-64">
                  {SUPPLIER_BANK_OPTIONS.map((bank) => (
                    <SelectItem
                      key={bank.id}
                      value={bank.id}
                      className="text-xs"
                    >
                      <div className="flex items-center gap-2">
                        {bank.svg ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={bank.svg}
                            alt=""
                            className="size-4 object-contain rounded-xs"
                          />
                        ) : bank.isWallet ? (
                          <Wallet className="size-4 text-emerald-600" />
                        ) : (
                          <Building className="size-4 text-stone-500" />
                        )}
                        <span>{bank.name}</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label htmlFor="account-num" className="text-xs font-medium">
                {"Account / Phone Number"}
              </Label>
              <Input
                id="account-num"
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddAccount();
                  }
                }}
                placeholder="e.g. 100012345678 or 0911..."
                className="h-9 font-mono text-xs"
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="account-name" className="text-xs font-medium">
                {"Account Holder Name"}
              </Label>
              <Input
                id="account-name"
                value={accountHolder}
                onChange={(e) => setAccountHolder(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddAccount();
                  }
                }}
                placeholder="e.g. Company or Agent"
                className="h-9 text-xs"
              />
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-dashed border-stone-200/80 pt-3 dark:border-zinc-800">
            <span className="text-[11px] text-muted-foreground">
              Press Enter or click &quot;{"Add"}&quot; to save this account to the list
            </span>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleAddAccount}
              className="h-8 gap-1.5 px-3.5 text-xs font-medium shrink-0"
            >
              <Plus className="size-3.5" />
              <span>{"Add"}</span>
            </Button>
          </div>
        </div>

        {/* Added Accounts List */}
        <div className="space-y-2">
          {accounts.length === 0 ? (
            <div className="rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground">
              {"No payment accounts added yet. Select a bank or wallet above and click Add to append account details."}
            </div>
          ) : (
            accounts.map((acc) => {
              const bankOpt = SUPPLIER_BANK_OPTIONS.find((b) => b.id === acc.bankId);
              return (
                <div
                  key={acc.id}
                  className="flex items-center justify-between gap-3 rounded-lg border bg-card p-3 shadow-2xs transition-colors hover:border-primary/40"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {bankOpt?.svg ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={bankOpt.svg}
                        alt=""
                        className="size-6 shrink-0 object-contain"
                      />
                    ) : (
                      <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border bg-muted/40">
                        {bankOpt?.isWallet ? (
                          <Wallet className="size-5 text-emerald-600" />
                        ) : (
                          <CreditCard className="size-5 text-stone-600 dark:text-zinc-300" />
                        )}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-foreground truncate">
                          {acc.bankName}
                        </span>
                        {acc.accountHolder && (
                          <span className="flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[10px] text-muted-foreground">
                            <User className="size-2.5" />
                            <span className="truncate max-w-[120px]">
                              {acc.accountHolder}
                            </span>
                          </span>
                        )}
                      </div>
                      <div className="font-mono text-xs font-medium text-foreground tracking-wide">
                        {acc.accountNumber}
                      </div>
                    </div>
                  </div>

                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => handleRemoveAccount(acc.id)}
                    aria-label={`Remove ${acc.bankName} account`}
                    className="size-8 text-stone-400 hover:bg-red-50 hover:text-destructive dark:hover:bg-red-950/30 shrink-0"
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </form>
  );
}
