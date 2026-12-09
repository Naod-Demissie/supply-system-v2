"use client";

import React, { useState, useEffect, useRef } from "react";
import Image from "next/image";
import { useForm, useWatch, type FieldErrors } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { updateSettingsSchema, UpdateSettingsInput } from "../schemas";
import { updateSettingsAction } from "../actions";
import { CalendarPref } from "@prisma/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  BellRing,
  Building,
  Building2,
  Camera,
  Check,
  CreditCard,
  Eye,
  Languages,
  Package,
  Percent,
  Plus,
  ReceiptText,
  RotateCcw,
  Trash2,
  Truck,
  User,
  Wallet,
  X,
} from "lucide-react";
import { Can } from "@/components/shared/Can";
import { cn } from "@/lib/utils";
import type { WarehouseItem } from "@/features/warehouses/components/warehouses-table-client";
import {
  VansTableClient,
  type SalesRepOption,
} from "@/features/warehouses/components/vans-table-client";
import { PayrollSettingsPanel } from "./PayrollSettingsPanel";
import {
  SUPPLIER_BANK_OPTIONS,
  OwnerBankAccount,
} from "@/lib/constants/supplier-accounts";

const SETTINGS_TABS = [
  "business",
  "bankAccounts",
  "tax",
  "inventory",
  "notifications",
  "receipts",
  "localization",
  "payroll",
  "warehouses",
] as const;

type SettingsTab = (typeof SETTINGS_TABS)[number];

const SETTINGS_TAB_FIELDS: Record<string, string[]> = {
  business: ["companyName", "logoDataUrl", "tin", "vatRegistrationNo", "licenseNo"],
  bankAccounts: ["bankAccounts"],
  tax: ["vatRate", "pricesIncludeVat"],
  inventory: ["defaultExpiryAlertDays", "defaultLowStockThreshold"],
  notifications: [
    "lowStockEmailEnabled",
    "expiryEmailEnabled",
    "dailySummaryEmailEnabled",
  ],
  receipts: ["receiptFooter"],
  localization: ["defaultLocale", "defaultCalendar"],
};

const settingsTabTriggerClass = (isActive: boolean) =>
  cn(
    "relative inline-flex h-auto flex-none items-center justify-start gap-2 whitespace-nowrap rounded-none border-0 bg-transparent p-0 px-2 pb-3 text-xs font-medium transition-colors after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:bg-stone-900 after:opacity-0 after:transition-opacity hover:text-stone-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 data-active:bg-transparent dark:after:bg-stone-100 dark:data-active:border-transparent dark:data-active:bg-transparent sm:text-sm",
    isActive
      ? "font-semibold text-stone-900 after:opacity-100 dark:text-zinc-100"
      : "text-stone-500 dark:text-zinc-400 dark:hover:text-zinc-200"
  );

export interface SettingsFormProps {
  initialData: {
    companyName: string;
    logoDataUrl: string | null;
    tin: string;
    vatRegistrationNo?: string | null;
    licenseNo?: string | null;
    vatRate: number;
    pricesIncludeVat: boolean;
    defaultExpiryAlertDays: number;
    blockNearExpiryDays?: number | null;
    defaultLowStockThreshold: number;
    blockSaleOnOverdue?: boolean;
    overdueGraceDays?: number;
    creditReminderEmails?: boolean;
    commissionEnabled?: boolean;
    commissionRate?: number;
    lowStockEmailEnabled: boolean;
    expiryEmailEnabled: boolean;
    dailySummaryEmailEnabled: boolean;
    receiptFooter?: string | null;
    defaultLocale: string;
    defaultCalendar: CalendarPref;
    weeklyOffDays: string[];
    absentDaysAffectPay: boolean;
    bankAccounts?: OwnerBankAccount[];
  };
  canEdit: boolean;
  warehouses: WarehouseItem[];
  salesReps?: SalesRepOption[];
  locale: string;
  canViewWarehouses: boolean;
  initialTab: SettingsTab;
}

export function SettingsForm({
  initialData,
  canEdit,
  warehouses,
  salesReps = [],
  locale,
  canViewWarehouses,
  initialTab,
}: SettingsFormProps) {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [activeTab, setActiveTab] = useState<SettingsTab>(
    canEdit ? initialTab : initialTab === "bankAccounts" || initialTab === "tax" ? initialTab : "tax"
  );
  const logoFileInputRef = useRef<HTMLInputElement>(null);
  const [showLogoPreview, setShowLogoPreview] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    control,
    reset,
    formState: { errors, isDirty, dirtyFields },
  } = useForm<UpdateSettingsInput>({
    resolver: zodResolver(updateSettingsSchema) as never,
    defaultValues: {
      companyName: initialData.companyName,
      logoDataUrl: initialData.logoDataUrl,
      tin: initialData.tin,
      vatRegistrationNo: initialData.vatRegistrationNo || "",
      licenseNo: initialData.licenseNo || "",
      vatRate: initialData.vatRate,
      pricesIncludeVat: initialData.pricesIncludeVat,
      defaultExpiryAlertDays: initialData.defaultExpiryAlertDays,
      blockNearExpiryDays: initialData.blockNearExpiryDays ?? null,
      defaultLowStockThreshold: initialData.defaultLowStockThreshold ?? 10,
      blockSaleOnOverdue: initialData.blockSaleOnOverdue ?? true,
      overdueGraceDays: initialData.overdueGraceDays ?? 0,
      creditReminderEmails: initialData.creditReminderEmails ?? false,
      commissionEnabled: initialData.commissionEnabled ?? false,
      commissionRate: initialData.commissionRate ?? 0,
      lowStockEmailEnabled: initialData.lowStockEmailEnabled,
      expiryEmailEnabled: initialData.expiryEmailEnabled,
      dailySummaryEmailEnabled: initialData.dailySummaryEmailEnabled,
      receiptFooter: initialData.receiptFooter || "",
      defaultLocale: (initialData.defaultLocale as "en" | "am") || "en",
      defaultCalendar: initialData.defaultCalendar,
      bankAccounts: initialData.bankAccounts || [],
    },
  });

  const accounts = useWatch({ control, name: "bankAccounts" }) || [];
  const blockSaleOnOverdueVal = Boolean(useWatch({ control, name: "blockSaleOnOverdue" }));
  const commissionEnabledVal = Boolean(useWatch({ control, name: "commissionEnabled" }));
  const creditReminderEmailsVal = Boolean(useWatch({ control, name: "creditReminderEmails" }));
  const [selectedBankId, setSelectedBankId] = useState<string>("CBE");
  const [accountNumber, setAccountNumber] = useState<string>("");
  const [accountHolder, setAccountHolder] = useState<string>("");

  const selectedBankOption =
    SUPPLIER_BANK_OPTIONS.find((b) => b.id === selectedBankId) ||
    SUPPLIER_BANK_OPTIONS[0];

  const handleAddAccount = () => {
    if (!accountNumber.trim()) {
      toast.error("Please enter an account number or mobile wallet phone number.");
      return;
    }
    const exists = accounts.some(
      (a) =>
        a.bankId === selectedBankOption.id &&
        a.accountNumber.trim().toLowerCase() === accountNumber.trim().toLowerCase()
    );
    if (exists) {
      toast.error("This account number has already been added.");
      return;
    }

    const newAccount: OwnerBankAccount = {
      id: `acc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      bankId: selectedBankOption.id,
      bankName: selectedBankOption.name,
      accountNumber: accountNumber.trim(),
      accountHolder: accountHolder.trim() || undefined,
      accountHolderName: accountHolder.trim() || undefined,
      isPrimary: accounts.length === 0,
    };

    const nextAccounts = [...accounts, newAccount];
    setValue("bankAccounts", nextAccounts, { shouldDirty: true, shouldValidate: true });
    setAccountNumber("");
    setAccountHolder("");
    toast.success(`${selectedBankOption.shortName} account added`);
  };

  const handleRemoveAccount = (id: string) => {
    const nextAccounts = accounts.filter((a) => a.id !== id);
    if (nextAccounts.length > 0 && !nextAccounts.some((a) => a.isPrimary)) {
      nextAccounts[0].isPrimary = true;
    }
    setValue("bankAccounts", nextAccounts, { shouldDirty: true, shouldValidate: true });
    toast.info("Account removed");
  };

  const pricesIncludeVat = useWatch({ control, name: "pricesIncludeVat" });
  const lowStockEmailEnabled = useWatch({
    control,
    name: "lowStockEmailEnabled",
  });
  const expiryEmailEnabled = useWatch({ control, name: "expiryEmailEnabled" });
  const dailySummaryEmailEnabled = useWatch({
    control,
    name: "dailySummaryEmailEnabled",
  });
  const defaultLocale = useWatch({ control, name: "defaultLocale" });
  const defaultCalendar = useWatch({ control, name: "defaultCalendar" });
  const receiptFooter = useWatch({ control, name: "receiptFooter" }) || "";
  const logoDataUrl = useWatch({ control, name: "logoDataUrl" });

  // Warn before leaving page if form is dirty
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isDirty) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty]);

  // Dirty indicators per tab
  const isBusinessDirty = Boolean(
    dirtyFields.companyName ||
    dirtyFields.logoDataUrl ||
    dirtyFields.tin ||
    dirtyFields.vatRegistrationNo ||
    dirtyFields.licenseNo
  );
  const isBankAccountsDirty = Boolean(dirtyFields.bankAccounts);
  const isTaxDirty = Boolean(
    dirtyFields.vatRate || dirtyFields.pricesIncludeVat
  );
  const isInventoryDirty = Boolean(dirtyFields.defaultExpiryAlertDays);
  const isNotificationsDirty = Boolean(
    dirtyFields.lowStockEmailEnabled ||
    dirtyFields.expiryEmailEnabled ||
    dirtyFields.dailySummaryEmailEnabled
  );
  const isReceiptsDirty = Boolean(dirtyFields.receiptFooter);
  const isLocalizationDirty = Boolean(
    dirtyFields.defaultLocale || dirtyFields.defaultCalendar
  );

  async function onSubmit(data: UpdateSettingsInput) {
    if (!canEdit) return;
    setIsSubmitting(true);
    try {
      const res = await updateSettingsAction(data);
      if (res?.data?.success) {
        toast.success("Settings updated successfully across all sections.");
        reset(data);
        if (typeof window !== "undefined") {
          window.dispatchEvent(
            new CustomEvent("app:branding-updated", {
              detail: {
                companyName: data.companyName,
                logoDataUrl: data.logoDataUrl,
              },
            })
          );
        }
        router.refresh();
      } else {
        toast.error(res?.serverError || "Failed to update settings.");
      }
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : "Failed to update settings"
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  function onLogoFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    if (!file) return;

    const input = event.currentTarget;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      toast.error("Choose a PNG, JPEG, or WebP image.");
      input.value = "";
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string") {
        toast.error("The selected image could not be read. Try another file.");
        input.value = "";
        return;
      }
      const dataUrl = reader.result;

      // If file is already <= 512 KB, use directly
      if (file.size <= 512 * 1024) {
        setValue("logoDataUrl", dataUrl, {
          shouldDirty: true,
          shouldValidate: true,
        });
        return;
      }

      // Automatically downscale high-resolution images
      const img = new window.Image();
      img.onload = () => {
        const maxDim = 512;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          toast.error("Choose an image that is 512 KB or smaller.");
          input.value = "";
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL("image/jpeg", 0.85);
        setValue("logoDataUrl", compressed, {
          shouldDirty: true,
          shouldValidate: true,
        });
      };
      img.onerror = () => {
        toast.error("The selected image could not be read. Try another file.");
        input.value = "";
      };
      img.src = dataUrl;
    };
    reader.onerror = () => {
      toast.error("The selected image could not be read. Try another file.");
      input.value = "";
    };
    reader.readAsDataURL(file);
  }

  function onInvalid(formErrors: FieldErrors<UpdateSettingsInput>) {
    const errorKeys = Object.keys(formErrors) as Array<keyof UpdateSettingsInput>;
    if (errorKeys.length === 0) return;
    const firstKey = errorKeys[0];
    const targetTab = (Object.keys(SETTINGS_TAB_FIELDS) as SettingsTab[]).find((tab) =>
      SETTINGS_TAB_FIELDS[tab]?.includes(firstKey)
    );
    if (targetTab && targetTab !== activeTab) {
      setActiveTab(targetTab);
    }
    const message = formErrors[firstKey]?.message?.toString();
    toast.error(message || "Please correct the errors in the form before saving.");
    setTimeout(() => {
      const el =
        document.getElementById(firstKey) ||
        document.querySelector(`[name="${firstKey}"]`);
      if (el && "focus" in el && typeof (el as HTMLElement).focus === "function") {
        (el as HTMLElement).focus();
      }
    }, 100);
  }

  return (
    <form onSubmit={handleSubmit(onSubmit, onInvalid)} className="space-y-6">
      {!canEdit && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/50 dark:text-amber-300">
          Viewing settings in read-only mode. Only Admin and System Admin can modify
          organization settings.
        </div>
      )}

      {/* Unsaved changes banner */}
      {isDirty && (
        <div className="flex flex-col items-start justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50/90 p-3.5 text-xs text-amber-900 shadow-xs sm:flex-row sm:items-center dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-amber-600" />
            <div>
              <span className="font-semibold">{"Unsaved Changes:"}</span>{" "}
              {"You have modified configuration parameters. Saving will apply all modified sections across the organization."}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={() => reset()}
              disabled={isSubmitting}
              className="h-7 gap-1 border-amber-300 text-xs hover:bg-amber-100 dark:border-amber-700"
            >
              <RotateCcw className="h-3 w-3" />
              {"Discard Changes"}
            </Button>
            <Button
              type="submit"
              size="xs"
              disabled={isSubmitting}
              className="h-7 gap-1 text-xs"
            >
              <Check className="h-3 w-3" />
              {isSubmitting ? "Saving Settings..." : "Save Settings"}
            </Button>
          </div>
        </div>
      )}

      <Tabs
        value={activeTab}
        onValueChange={(value) => {
          if (SETTINGS_TABS.some((tab) => tab === value)) setActiveTab(value);
        }}
        className="w-full space-y-4"
      >
        <div className="overflow-x-auto overflow-y-hidden">
          <TabsList
            variant="line"
            className="flex h-auto min-w-max justify-start gap-3 rounded-none border-b border-stone-200 bg-transparent p-0 px-1 sm:gap-8 dark:border-zinc-800"
          >
            {canEdit && (
              <TabsTrigger
                value="business"
                className={settingsTabTriggerClass(activeTab === "business")}
              >
                <Building2 className="h-4 w-4" />
                <span>{"Business"}</span>
                {isBusinessDirty && (
                  <span className="ml-1.5 inline-block h-1.5 w-1.5 rounded-full bg-amber-500" />
                )}
              </TabsTrigger>
            )}
            <TabsTrigger
              value="bankAccounts"
              className={settingsTabTriggerClass(activeTab === "bankAccounts")}
            >
              <Wallet className="h-4 w-4" />
              <span>{"Bank Accounts"}</span>
              {isBankAccountsDirty && (
                <span className="ml-1.5 inline-block h-1.5 w-1.5 rounded-full bg-amber-500" />
              )}
            </TabsTrigger>
            <TabsTrigger
              value="tax"
              className={settingsTabTriggerClass(activeTab === "tax")}
            >
              <Percent className="h-4 w-4" />
              <span>{"Tax"}</span>
              {isTaxDirty && (
                <span className="ml-1.5 inline-block h-1.5 w-1.5 rounded-full bg-amber-500" />
              )}
            </TabsTrigger>
            {canEdit && (
              <>
                <TabsTrigger
                  value="inventory"
                  className={settingsTabTriggerClass(activeTab === "inventory")}
                >
                  <Package className="h-4 w-4" />
                  <span>{"Inventory"}</span>
                  {isInventoryDirty && (
                    <span className="ml-1.5 inline-block h-1.5 w-1.5 rounded-full bg-amber-500" />
                  )}
                </TabsTrigger>
                <TabsTrigger
                  value="notifications"
                  className={settingsTabTriggerClass(activeTab === "notifications")}
                >
                  <BellRing className="h-4 w-4" />
                  <span>{"Notifications"}</span>
                  {isNotificationsDirty && (
                    <span className="ml-1.5 inline-block h-1.5 w-1.5 rounded-full bg-amber-500" />
                  )}
                </TabsTrigger>
                <TabsTrigger
                  value="receipts"
                  className={settingsTabTriggerClass(activeTab === "receipts")}
                >
                  <ReceiptText className="h-4 w-4" />
                  <span>{"Receipts"}</span>
                  {isReceiptsDirty && (
                    <span className="ml-1.5 inline-block h-1.5 w-1.5 rounded-full bg-amber-500" />
                  )}
                </TabsTrigger>
                <TabsTrigger
                  value="localization"
                  className={settingsTabTriggerClass(activeTab === "localization")}
                >
                  <Languages className="h-4 w-4" />
                  <span>{"Localization"}</span>
                  {isLocalizationDirty && (
                    <span className="ml-1.5 inline-block h-1.5 w-1.5 rounded-full bg-amber-500" />
                  )}
                </TabsTrigger>
              </>
            )}
            {canEdit && (
              <TabsTrigger
                value="payroll"
                className={settingsTabTriggerClass(activeTab === "payroll")}
              >
                <ReceiptText className="h-4 w-4" />
                <span>{"Payroll"}</span>
              </TabsTrigger>
            )}
            {canViewWarehouses && (
              <TabsTrigger
                value="warehouses"
                className={settingsTabTriggerClass(activeTab === "warehouses")}
              >
                <Truck className="h-4 w-4" />
                <span>Vans</span>
              </TabsTrigger>
            )}
          </TabsList>
        </div>

        {/* Tab 1: Business */}
        <TabsContent value="business">
          <Card className="border-border">
            <CardHeader>
              <CardTitle>{"Company Business Profile"}</CardTitle>
              <CardDescription>
                {"Legal identification and contact information printed on official receipts and tax invoices."}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Logo Section at the Top */}
              <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-6 p-4 rounded-xl border bg-stone-50/50 dark:bg-zinc-800/40">
                {/* Logo Avatar with Camera Floating Action */}
                <div className="relative group shrink-0">
                  <div
                    onClick={() => {
                      if (logoDataUrl) setShowLogoPreview(true);
                    }}
                    className={cn(
                      "relative flex size-24 sm:size-28 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-stone-100 to-stone-200 dark:from-zinc-800 dark:to-zinc-900 border border-stone-200 dark:border-zinc-700 shadow-sm transition-all duration-200 ring-4 ring-stone-100 dark:ring-zinc-800",
                      logoDataUrl && "cursor-pointer group-hover:ring-stone-300 dark:group-hover:ring-zinc-600"
                    )}
                  >
                    {logoDataUrl ? (
                      <>
                        <Image
                          src={logoDataUrl}
                          alt={"Company logo preview"}
                          fill
                          unoptimized
                          className="object-contain p-2 transition-transform duration-200 group-hover:scale-105"
                        />
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                          <Eye className="size-6 text-white" />
                        </div>
                      </>
                    ) : (
                      <Building2 className="text-muted-foreground size-10" />
                    )}
                  </div>

                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => logoFileInputRef.current?.click()}
                      className="absolute -bottom-1.5 -right-1.5 flex size-8 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-md transition-all duration-150 hover:bg-primary/90 hover:scale-105 focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 cursor-pointer"
                      title={logoDataUrl ? "Change logo" : "Upload logo"}
                      aria-label={logoDataUrl ? "Change logo" : "Upload logo"}
                    >
                      <Camera className="size-4" />
                    </button>
                  )}
                </div>

                {/* Hidden File Input */}
                <input
                  ref={logoFileInputRef}
                  id="pharmacyLogo"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  disabled={!canEdit}
                  className="hidden"
                  onChange={onLogoFileChange}
                />
                <input type="hidden" {...register("logoDataUrl")} />

                {/* Info & Action Buttons */}
                <div className="text-center sm:text-left space-y-2 flex-1 min-w-0">
                  <div>
                    <p className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
                      {"Company logo"}
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {"PNG, JPEG, or WebP image. Maximum file size: 512 KB."}
                    </p>
                    {errors.logoDataUrl && (
                      <p className="text-destructive text-xs mt-1">
                        {errors.logoDataUrl.message}
                      </p>
                    )}
                  </div>

                  {canEdit && (
                    <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-1">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-8 text-xs cursor-pointer"
                        onClick={() => logoFileInputRef.current?.click()}
                      >
                        <Camera className="mr-1.5 h-3.5 w-3.5" />
                        {logoDataUrl ? "Change Logo" : "Upload Logo"}
                      </Button>
                      {logoDataUrl && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-8 text-xs text-rose-600 hover:text-rose-700 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40 cursor-pointer"
                          onClick={() =>
                            setValue("logoDataUrl", null, { shouldDirty: true })
                          }
                        >
                          <X className="mr-1.5 h-3.5 w-3.5" />
                          {"Remove logo"}
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Pharmacy Name */}
              <div className="space-y-1.5">
                <Label htmlFor="companyName">
                  {"Company Legal Name"}{" "}
                  <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="companyName"
                  disabled={!canEdit}
                  placeholder={"e.g. Serkalem Import and Export"}
                  {...register("companyName")}
                />
                {errors.companyName && (
                  <p className="text-destructive text-xs">
                    {errors.companyName.message}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="tin">
                    {"Tax Identification Number (TIN)"}{" "}
                    <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="tin"
                    disabled={!canEdit}
                    maxLength={10}
                    placeholder="10-digit TIN (e.g. 0012345678)"
                    className="font-mono"
                    {...register("tin")}
                  />
                  {errors.tin && (
                    <p className="text-destructive text-xs">
                      {errors.tin.message}
                    </p>
                  )}
                  <p className="text-muted-foreground text-[11px]">
                    {"10-digit national tax identification number registered with the Ministry of Revenue."}
                  </p>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="vatRegistrationNo">
                    {"VAT Registration Number"}
                  </Label>
                  <Input
                    id="vatRegistrationNo"
                    disabled={!canEdit}
                    placeholder="e.g. VAT-987654"
                    className="font-mono"
                    {...register("vatRegistrationNo")}
                  />
                  {errors.vatRegistrationNo && (
                    <p className="text-destructive text-xs">
                      {errors.vatRegistrationNo.message}
                    </p>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="licenseNo">
                  {"Trade License No."}
                </Label>
                <Input
                  id="licenseNo"
                  disabled={!canEdit}
                  placeholder="e.g. AA/BL/2026/041"
                  {...register("licenseNo")}
                />
                {errors.licenseNo && (
                  <p className="text-destructive text-xs">
                    {errors.licenseNo.message}
                  </p>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab 2: Bank Accounts & Wallets */}
        <TabsContent value="bankAccounts" className="space-y-4">
          <Card className="border-border">
            <CardHeader>
              <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2 text-base font-semibold">
                    <Wallet className="h-5 w-5 text-primary" />
                    <span>{"Company Bank & Petty Cash Accounts"}</span>
                  </CardTitle>
                  <CardDescription className="text-xs">
                    {"Configure verified Ethiopian bank accounts and digital wallets for payment verification and collections."}
                  </CardDescription>
                </div>
                <span className="text-xs text-muted-foreground font-medium">
                  {accounts.length} {accounts.length === 1 ? "account configured" : "accounts configured"}
                </span>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Add Account Inputs if canEdit */}
              {canEdit && (
                <div className="rounded-lg border bg-background p-4 shadow-xs space-y-4">
                  <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-xs font-semibold text-stone-800 dark:text-zinc-200">
                      {"Add Bank Account"}
                    </p>
                    <span className="text-[11px] text-muted-foreground">
                      {"Verified Ethiopian bank accounts and mobile wallets used for customer payment verifications."}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div className="space-y-1">
                      <Label htmlFor="owner-bank-select" className="text-xs font-medium">
                        {"Bank / Digital Wallet Provider"}
                      </Label>
                      <Select
                        value={selectedBankId}
                        onValueChange={(val) => {
                          if (val) setSelectedBankId(val);
                        }}
                      >
                        <SelectTrigger id="owner-bank-select" className="h-9 text-xs">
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
                            <SelectItem key={bank.id} value={bank.id} className="text-xs">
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
                      <Label htmlFor="owner-account-num" className="text-xs font-medium">
                        {"Account / Phone Number"}
                      </Label>
                      <Input
                        id="owner-account-num"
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
                      <Label htmlFor="owner-account-name" className="text-xs font-medium">
                        {"Account Holder / Business Name"}
                      </Label>
                      <Input
                        id="owner-account-name"
                        value={accountHolder}
                        onChange={(e) => setAccountHolder(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleAddAccount();
                          }
                        }}
                        placeholder="e.g. Serkalem Import and Export"
                        className="h-9 text-xs"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-dashed border-stone-200/80 pt-3 dark:border-zinc-800">
                    <span className="text-[11px] text-muted-foreground">
                      {"Press Enter or click 'Add Account' to save this account to the list."}
                    </span>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={handleAddAccount}
                      className="h-8 gap-1.5 px-3.5 text-xs font-medium shrink-0"
                    >
                      <Plus className="size-3.5" />
                      <span>{"Add Account"}</span>
                    </Button>
                  </div>
                </div>
              )}

              {/* Added Accounts List */}
              <div className="space-y-2">
                {accounts.length === 0 ? (
                  <div className="rounded-lg border border-dashed p-6 text-center text-xs text-muted-foreground">
                    {"No bank accounts configured yet."}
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
                                  <span className="truncate max-w-[150px]">
                                    {acc.accountHolder}
                                  </span>
                                </span>
                              )}
                              {acc.isPrimary && (
                                <span className="rounded bg-teal-50 px-1.5 py-0.5 text-[10px] font-medium text-teal-800 border border-teal-200 dark:bg-teal-950/40 dark:text-teal-400 dark:border-teal-800">
                                  Primary
                                </span>
                              )}
                            </div>
                            <div className="font-mono text-xs font-medium text-foreground tracking-wide">
                              {acc.accountNumber}
                            </div>
                          </div>
                        </div>

                        {canEdit && (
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
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {canViewWarehouses && (() => {
          const vans = warehouses.filter((w) => w.kind === "VAN");
          return (
            <TabsContent value="warehouses">
              <Card className="border-border">
                <CardHeader>
                  <CardTitle>Vans</CardTitle>
                  <CardDescription>
                    Manage sales vans and their assigned sales representatives
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <VansTableClient vans={vans} salesReps={salesReps} />
                </CardContent>
              </Card>
            </TabsContent>
          );
        })()}

        {/* Tab 2: Tax */}
        <TabsContent value="tax">
          <Card className="border-border">
            <CardHeader>
              <CardTitle>{"Value Added Tax (VAT) Configuration"}</CardTitle>
              <CardDescription>
                {"Set national standard VAT rates and pricing calculation policies."}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="max-w-xs space-y-1.5">
                <Label htmlFor="vatRate">
                  {"Standard VAT Rate (%)"}{" "}
                  <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="vatRate"
                  type="number"
                  step="0.01"
                  disabled={!canEdit}
                  placeholder="15.00"
                  {...register("vatRate", { valueAsNumber: true })}
                />
                {errors.vatRate && (
                  <p className="text-destructive text-xs">
                    {errors.vatRate.message}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-between rounded-lg border p-4 shadow-xs">
                <div className="space-y-0.5">
                  <Label
                    htmlFor="pricesIncludeVat"
                    className="text-sm font-medium"
                  >
                    {"Catalog Prices Include VAT"}
                  </Label>
                  <p className="text-muted-foreground text-xs">
                    {"When enabled, product prices entered in the catalog are treated as VAT-inclusive."}
                  </p>
                </div>
                <Switch
                  id="pricesIncludeVat"
                  disabled={!canEdit}
                  checked={pricesIncludeVat}
                  onCheckedChange={(checked) =>
                    setValue("pricesIncludeVat", checked, { shouldDirty: true })
                  }
                />
              </div>

              {/* Tax Calculation Preview */}
              <div className="bg-muted/30 space-y-2 rounded-lg border p-4 text-xs">
                <div className="text-foreground font-semibold">
                  {"Tax Calculation Preview"}
                </div>
                <p className="text-muted-foreground">
                  {"How a 100 ETB product will be billed:"}
                </p>
                <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
                  <div
                    className={`rounded border p-2.5 ${pricesIncludeVat ? "border-primary bg-primary/5" : "bg-card"}`}
                  >
                    <div className="text-foreground font-medium">
                      {"Catalog Prices Include VAT"}{" "}
                      {pricesIncludeVat ? "(Active)" : "(Inactive)"}
                    </div>
                    <div className="text-muted-foreground mt-0.5 text-[11px]">
                      Customer pays: <strong>ETB 100.00</strong> (Subtotal: ETB
                      86.96 + VAT: ETB 13.04)
                    </div>
                  </div>
                  <div
                    className={`rounded border p-2.5 ${!pricesIncludeVat ? "border-primary bg-primary/5" : "bg-card"}`}
                  >
                    <div className="text-foreground font-medium">
                      Catalog Price Excludes VAT{" "}
                      {!pricesIncludeVat ? "(Active)" : "(Inactive)"}
                    </div>
                    <div className="text-muted-foreground mt-0.5 text-[11px]">
                      Customer pays: <strong>ETB 115.00</strong> (Subtotal: ETB
                      100.00 + VAT: ETB 15.00)
                    </div>
                  </div>
                </div>
                <p className="text-muted-foreground pt-1 text-[11px]">
                  {"Historical sales record VAT rates at time of transaction and are not altered by changing this rate."}
                </p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab 3: Inventory */}
        <TabsContent value="inventory">
          <Card className="border-border">
            <CardHeader>
              <CardTitle>{"Inventory Expiry Alert Configuration"}</CardTitle>
              <CardDescription>
                {"Set thresholds for batch shelf-life warnings and near-expiry discounting."}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="max-w-xs space-y-1.5">
                <Label htmlFor="defaultExpiryAlertDays">
                  {"Default Expiry Alert Window (Days)"}{" "}
                  <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="defaultExpiryAlertDays"
                  type="number"
                  min={15}
                  max={365}
                  disabled={!canEdit}
                  placeholder="90"
                  {...register("defaultExpiryAlertDays", {
                    valueAsNumber: true,
                  })}
                />
                {errors.defaultExpiryAlertDays && (
                  <p className="text-destructive text-xs">
                    {errors.defaultExpiryAlertDays.message}
                  </p>
                )}
                <p className="text-muted-foreground text-xs">
                  {"Items reaching this window appear on the Expiry Monitor and trigger warning notifications."}
                </p>
              </div>

              <div className="max-w-xs space-y-1.5">
                <Label htmlFor="defaultLowStockThreshold">
                  {"Default Low Stock Reorder Threshold"}{" "}
                  <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="defaultLowStockThreshold"
                  type="number"
                  min={1}
                  max={10000}
                  disabled={!canEdit}
                  placeholder="10"
                  {...register("defaultLowStockThreshold", {
                    valueAsNumber: true,
                  })}
                />
                {errors.defaultLowStockThreshold && (
                  <p className="text-destructive text-xs">
                    {errors.defaultLowStockThreshold.message}
                  </p>
                )}
                <p className="text-muted-foreground text-xs">
                  {"Default minimum stock unit threshold that triggers reorder alerts."}
                </p>
              </div>

              <div className="max-w-xs space-y-1.5">
                <Label htmlFor="blockNearExpiryDays">
                  Block Sale / Issue Near Expiry (Days)
                </Label>
                <Input
                  id="blockNearExpiryDays"
                  type="number"
                  min={1}
                  max={365}
                  disabled={!canEdit}
                  placeholder="Leave blank to allow"
                  {...register("blockNearExpiryDays", {
                    setValueAs: (v) =>
                      v === "" || v === null || Number.isNaN(Number(v))
                        ? null
                        : Number(v),
                  })}
                />
                <p className="text-muted-foreground text-xs">
                  Optional: block selling or issuing batches expiring within N days.
                </p>
              </div>

              <div className="space-y-4 border-t pt-4">
                <div className="flex items-center justify-between rounded-lg border p-4 shadow-xs">
                  <div className="space-y-0.5">
                    <Label htmlFor="blockSaleOnOverdue" className="text-sm font-medium">
                      Block Credit Sales When Overdue
                    </Label>
                    <p className="text-muted-foreground text-xs">
                      Block new credit sales if customer has overdue invoices beyond grace days.
                    </p>
                  </div>
                  <Switch
                    id="blockSaleOnOverdue"
                    disabled={!canEdit}
                    checked={blockSaleOnOverdueVal}
                    onCheckedChange={(checked) =>
                      setValue("blockSaleOnOverdue", checked, { shouldDirty: true })
                    }
                  />
                </div>

                <div className="max-w-xs space-y-1.5">
                  <Label htmlFor="overdueGraceDays">Overdue Grace Days</Label>
                  <Input
                    id="overdueGraceDays"
                    type="number"
                    min={0}
                    max={365}
                    disabled={!canEdit}
                    {...register("overdueGraceDays", { valueAsNumber: true })}
                  />
                </div>

                <div className="flex items-center justify-between rounded-lg border p-4 shadow-xs">
                  <div className="space-y-0.5">
                    <Label htmlFor="commissionEnabled" className="text-sm font-medium">
                      Enable Sales Commission
                    </Label>
                    <p className="text-muted-foreground text-xs">
                      Optional commission calculation for field sales reps.
                    </p>
                  </div>
                  <Switch
                    id="commissionEnabled"
                    disabled={!canEdit}
                    checked={commissionEnabledVal}
                    onCheckedChange={(checked) =>
                      setValue("commissionEnabled", checked, { shouldDirty: true })
                    }
                  />
                </div>

                <div className="max-w-xs space-y-1.5">
                  <Label htmlFor="commissionRate">Commission Rate (%)</Label>
                  <Input
                    id="commissionRate"
                    type="number"
                    step="0.01"
                    min={0}
                    max={100}
                    disabled={!canEdit}
                    {...register("commissionRate", { valueAsNumber: true })}
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab 4: Notifications */}
        <TabsContent value="notifications">
          <Card className="border-border">
            <CardHeader>
              <CardTitle>{"Automated Email Notifications"}</CardTitle>
              <CardDescription>
                {"Configure automated alerts dispatched via email for operations."}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between rounded-lg border p-4 shadow-xs">
                <div className="space-y-0.5">
                  <Label
                    htmlFor="expiryEmailEnabled"
                    className="text-sm font-medium"
                  >
                    {"Batch Expiry Warning Emails"}
                  </Label>
                  <p className="text-muted-foreground text-xs">
                    {"Dispatches daily notifications for batches approaching the alert window."}
                  </p>
                </div>
                <Switch
                  id="expiryEmailEnabled"
                  disabled={!canEdit}
                  checked={expiryEmailEnabled}
                  onCheckedChange={(checked) =>
                    setValue("expiryEmailEnabled", checked, {
                      shouldDirty: true,
                    })
                  }
                />
              </div>

              <div className="flex items-center justify-between rounded-lg border p-4 shadow-xs">
                <div className="space-y-0.5">
                  <Label
                    htmlFor="lowStockEmailEnabled"
                    className="text-sm font-medium"
                  >
                    {"Low Stock Reorder Emails"}
                  </Label>
                  <p className="text-muted-foreground text-xs">
                    {"Alerts managers when inventory falls below defined warehouse reorder levels."}
                  </p>
                </div>
                <Switch
                  id="lowStockEmailEnabled"
                  disabled={!canEdit}
                  checked={lowStockEmailEnabled}
                  onCheckedChange={(checked) =>
                    setValue("lowStockEmailEnabled", checked, {
                      shouldDirty: true,
                    })
                  }
                />
              </div>

              <div className="flex items-center justify-between rounded-lg border p-4 shadow-xs">
                <div className="space-y-0.5">
                  <Label
                    htmlFor="dailySummaryEmailEnabled"
                    className="text-sm font-medium"
                  >
                    {"Daily Sales Summary Email"}
                  </Label>
                  <p className="text-muted-foreground text-xs">
                    {"Sends end-of-day revenue, day-close, and payment breakdowns to admins."}
                  </p>
                </div>
                <Switch
                  id="dailySummaryEmailEnabled"
                  disabled={!canEdit}
                  checked={dailySummaryEmailEnabled}
                  onCheckedChange={(checked) =>
                    setValue("dailySummaryEmailEnabled", checked, {
                      shouldDirty: true,
                    })
                  }
                />
              </div>

              <div className="flex items-center justify-between rounded-lg border p-4 shadow-xs">
                <div className="space-y-0.5">
                  <Label
                    htmlFor="creditReminderEmails"
                    className="text-sm font-medium"
                  >
                    Overdue Credit Reminder Emails
                  </Label>
                  <p className="text-muted-foreground text-xs">
                    Send automated overdue credit reminder emails to customers.
                  </p>
                </div>
                <Switch
                  id="creditReminderEmails"
                  disabled={!canEdit}
                  checked={creditReminderEmailsVal}
                  onCheckedChange={(checked) =>
                    setValue("creditReminderEmails", checked, {
                      shouldDirty: true,
                    })
                  }
                />
              </div>

              {/* Delivery Gateway Notice */}
              <div className="bg-muted/30 space-y-1 rounded-lg border p-3.5 text-xs">
                <div className="text-foreground font-semibold">
                  {"Configured Delivery Channel"}
                </div>
                <p className="text-muted-foreground">
                  {"Notifications are dispatched through the configured SMTP mail gateway to active System Admin and Admin email addresses."}
                </p>
                <div className="text-muted-foreground flex flex-wrap items-center gap-4 pt-1 text-[11px]">
                  <span>
                    {"Cron Schedule:"} <strong>{"Daily at 23:00 UTC"}</strong>
                  </span>
                  <span>
                    {"Timezone:"} <strong>{"East Africa Time (EAT / UTC+3)"}</strong>
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab 5: Receipts */}
        <TabsContent value="receipts">
          <Card className="border-border">
            <CardHeader>
              <CardTitle>{"Receipt Footer Customization"}</CardTitle>
              <CardDescription>
                {"Customize the footer message printed on A4 PDF invoices and documents."}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="receiptFooter">{"Receipt Footer Message"}</Label>
                  <span
                    className={`text-xs ${
                      receiptFooter.length > 300
                        ? "text-destructive font-bold"
                        : "text-muted-foreground"
                    }`}
                  >
                    {receiptFooter.length} / 300 characters
                  </span>
                </div>
                <Input
                  id="receiptFooter"
                  disabled={!canEdit}
                  maxLength={300}
                  placeholder={"e.g. Thank you for your business! Please verify goods upon delivery."}
                  {...register("receiptFooter")}
                />
                {errors.receiptFooter && (
                  <p className="text-destructive text-xs">
                    {errors.receiptFooter.message}
                  </p>
                )}
                <p className="text-muted-foreground text-xs">
                  {"Appears at the bottom of A4 PDF printed invoices and receipts. Supports English and Amharic Unicode text."}
                </p>
              </div>

              {/* Thermal Slip Footer Preview */}
              <div className="bg-muted/20 mt-4 rounded-lg border p-4">
                <div className="mb-2 flex items-center justify-between text-xs font-semibold">
                  <span>{"Document Footer Preview (A4 PDF)"}</span>
                  <span className="text-muted-foreground text-[10px]">
                    {"Live simulation"}
                  </span>
                </div>
                <div className="mx-auto max-w-[70mm] space-y-1.5 rounded border bg-white p-3 text-center font-mono text-[10px] text-black shadow-xs">
                  <div className="border-t border-dashed border-gray-400 pt-2 text-gray-500">
                    {"... [Receipt Items & Totals] ..."}
                  </div>
                  <div className="py-1 leading-tight font-semibold break-words text-slate-900">
                    {receiptFooter.trim() || (
                      <span className="text-gray-400 italic">
                        Default: Thank you for your purchase!
                      </span>
                    )}
                  </div>
                  <div className="text-[8px] text-gray-400">
                    {"Reliable Wholesale Food Distribution"}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab 6: Localization */}
        <TabsContent value="localization">
          <Card className="border-border">
            <CardHeader>
              <CardTitle>{"System Localization Defaults"}</CardTitle>
              <CardDescription>
                {"Default language and calendar system assigned to new user accounts and system templates."}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="defaultCalendar">{"Default Calendar"}</Label>
                  <Select
                    disabled={!canEdit}
                    value={defaultCalendar}
                    onValueChange={(val) => {
                      if (val)
                        setValue("defaultCalendar", val as CalendarPref, {
                          shouldDirty: true,
                        });
                    }}
                  >
                    <SelectTrigger id="defaultCalendar" className="w-full">
                      <SelectValue>
                        {defaultCalendar === CalendarPref.GREGORIAN
                          ? "Gregorian Calendar (GC)"
                          : "Ethiopian Calendar (EC)"}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={CalendarPref.ETHIOPIAN}>
                        {"Ethiopian Calendar (EC)"}
                      </SelectItem>
                      <SelectItem value={CalendarPref.GREGORIAN}>
                        {"Gregorian Calendar (GC)"}
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
        {canEdit && (
          <TabsContent value="payroll">
            <Card className="border-border">
              <CardHeader>
                <CardTitle>{"Payroll settings"}</CardTitle>
                <CardDescription>{"Configure weekly rest days and whether absences reduce salary."}</CardDescription>
              </CardHeader>
              <CardContent>
                <PayrollSettingsPanel
                  initialWeeklyOffDays={initialData.weeklyOffDays}
                  initialAbsentDaysAffectPay={initialData.absentDaysAffectPay}
                  canEdit={canEdit}
                />
              </CardContent>
            </Card>
          </TabsContent>
        )}
      </Tabs>

      {canEdit && activeTab !== "warehouses" && activeTab !== "payroll" && (
        <div className="flex items-center justify-end gap-3 border-t pt-4">
          {isDirty && (
            <Button
              type="button"
              variant="outline"
              onClick={() => reset()}
              disabled={isSubmitting}
            >
              {"Discard Changes"}
            </Button>
          )}
          <Button
            type="submit"
            disabled={!isDirty || isSubmitting}
            title={
              !isDirty ? "No changes to save" : "Save all modified settings"
            }
          >
            {isSubmitting
              ? "Saving Settings..."
              : isDirty
                ? "Save Settings"
                : "Saved"}
          </Button>
        </div>
      )}

      {/* Logo Preview Dialog */}
      <Dialog open={showLogoPreview} onOpenChange={setShowLogoPreview}>
        <DialogContent className="max-w-md p-6">
          <DialogHeader>
            <DialogTitle>{"Company logo"}</DialogTitle>
          </DialogHeader>
          {logoDataUrl && (
            <div className="relative mt-2 flex max-h-[70vh] items-center justify-center overflow-hidden rounded-xl border bg-muted/40 p-4">
              <Image
                src={logoDataUrl}
                alt={"Company logo preview"}
                width={400}
                height={400}
                unoptimized
                className="max-h-[60vh] w-auto object-contain"
              />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </form>
  );
}
