"use client";

import React, { useState } from "react";
import { Controller, useForm, useWatch, type FieldErrors } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { createUserSchema, updateUserSchema } from "../schemas";
import { createUserAction, updateUserAction } from "../actions";
import { Role, CalendarPref } from "@prisma/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { PhoneInput } from "@/components/shared/PhoneInput";
import { DatePicker } from "@/components/shared/DatePicker";
import { getAddisAbabaTodayDateOnly } from "@/lib/calendar/date-utils";
import { StaffProfilePhoto } from "@/features/staff/components/staff-profile-photo";
import { uploadStaffPhotoAction } from "../actions";

const ROLE_DISPLAY_NAMES: Record<Role, { en: string; am: string }> = {
  SYSTEM_ADMIN: { en: "System Admin", am: "የስርዓት አስተዳዳሪ" },
  ADMIN: { en: "Admin", am: "አስተዳዳሪ" },
  ACCOUNTANT: { en: "Accountant", am: "የሂሳብ ባለሙያ" },
  STORE_KEEPER: { en: "Store Keeper", am: "የመጋዘን ኃላፊ" },
  SALES: { en: "Sales Rep", am: "የሽያጭ ተወካይ" },
  CUSTOMER: { en: "Customer", am: "ደንበኛ" },
};

export interface WarehouseOption {
  id: string;
  name: string;
  code?: string;
}

export interface VanOption {
  id: string;
  name: string;
  code: string;
  ownerUserId: string | null;
  ownerUser?: { name: string } | null;
}

export interface UserFormData {
  id?: string;
  name: string;
  email: string;
  phone?: string;
  role: Role;
  warehouseIds: string[];
  isActive: boolean;
  locale: "en" | "am";
  calendarPref: CalendarPref;
  employeeNumber?: string;
  jobTitle?: string;
  staffWarehouseId?: string;
  vanWarehouseId?: string;
  hireDate?: string;
  basicSalary?: string;
  allowances?: string;
}

export interface UserFormProps {
  initialData?: {
    id: string;
    name: string;
    email: string;
    phone: string;
    role: Role;
    warehouseIds: string[];
    isActive: boolean;
    locale: "en" | "am";
    calendarPref: CalendarPref;
    employeeNumber?: string;
    jobTitle?: string;
    staffWarehouseId?: string;
    vanWarehouseId?: string;
    hireDate?: string;
    basicSalary?: string;
    allowances?: string;
    photoUrl?: string | null;
  };
  warehouses: WarehouseOption[];
  vans?: VanOption[];
  callerRole: Role;
  isEdit?: boolean;
  isStandalone?: boolean;
}

const JOB_TITLE_ROLES: { value: string; role: Role }[] = [
  { value: "Store Keeper", role: Role.STORE_KEEPER },
  { value: "Sales Rep", role: Role.SALES },
  { value: "Accountant", role: Role.ACCOUNTANT },
  { value: "Admin", role: Role.ADMIN },
  { value: "System Admin", role: Role.SYSTEM_ADMIN },
];

export function UserForm({ initialData, warehouses, vans = [], callerRole, isEdit = false, isStandalone = false }: UserFormProps) {
  const router = useRouter();
  const locale = "en";
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [pendingPhoto, setPendingPhoto] = useState<File | null>(null);

  // Schema depends on whether it's edit or create
  const schema = isEdit ? updateUserSchema : createUserSchema;

  const {
    register,
    handleSubmit,
    setValue,
    control,
    formState: { errors },
  } = useForm<UserFormData>({
    resolver: zodResolver(schema),
    defaultValues: initialData
      ? {
          id: initialData.id,
          name: initialData.name,
          email: initialData.email,
          phone: initialData.phone || "",
          role: initialData.role,
          warehouseIds: initialData.warehouseIds || [],
          isActive: initialData.isActive ?? true,
          locale: initialData.locale || "en",
          calendarPref: initialData.calendarPref || CalendarPref.ETHIOPIAN,
          employeeNumber: initialData.employeeNumber ?? "",
          jobTitle: initialData.jobTitle ?? "",
          staffWarehouseId: initialData.staffWarehouseId ?? initialData.warehouseIds?.[0] ?? "",
          vanWarehouseId: initialData.vanWarehouseId ?? "__none__",
          hireDate: initialData.hireDate ?? getAddisAbabaTodayDateOnly(),
          basicSalary: initialData.basicSalary ? String(initialData.basicSalary) : "",
          allowances: initialData.allowances ? String(initialData.allowances) : "",
        }
      : {
          name: "",
          email: "",
          phone: "",
          role: Role.SALES,
          warehouseIds: warehouses.length > 0 ? [warehouses[0].id] : [],
          isActive: true,
          locale: "en",
          calendarPref: CalendarPref.ETHIOPIAN,
          employeeNumber: "",
          jobTitle: "Sales Rep",
          staffWarehouseId: warehouses[0]?.id ?? "",
          vanWarehouseId: "__auto__",
          hireDate: getAddisAbabaTodayDateOnly(),
          basicSalary: "",
          allowances: "",
        },
  });

  const selectedRole = useWatch({ control, name: "role" });
  const selectedJobTitle = useWatch({ control, name: "jobTitle" });
  const selectedBranchIds = useWatch({ control, name: "warehouseIds" }) || [];
  const isActive = useWatch({ control, name: "isActive" });
  const selectedLocale = useWatch({ control, name: "locale" });
  const selectedCalendar = useWatch({ control, name: "calendarPref" });
  const selectedStaffWarehouseId = useWatch({ control, name: "staffWarehouseId" });
  const selectedVanWarehouseId = useWatch({ control, name: "vanWarehouseId" });

  React.useEffect(() => {
    if (!isEdit) {
      const defaultTitle = JOB_TITLE_ROLES.find((j) => j.role === selectedRole)?.value;
      if (defaultTitle && !selectedJobTitle) {
        setValue("jobTitle", defaultTitle, { shouldValidate: true });
      }
    }
  }, [selectedRole, isEdit, setValue, selectedJobTitle]);

  function handleBranchToggle(warehouseId: string, checked: boolean) {
    if (checked) {
      setValue("warehouseIds", [...selectedBranchIds, warehouseId], { shouldValidate: true });
      if (!selectedStaffWarehouseId) {
        setValue("staffWarehouseId", warehouseId, { shouldValidate: true });
      }
    } else {
      const nextWarehouseIds = selectedBranchIds.filter((id: string) => id !== warehouseId);
      setValue(
        "warehouseIds",
        nextWarehouseIds,
        { shouldValidate: true }
      );
      if (selectedStaffWarehouseId === warehouseId) {
        setValue("staffWarehouseId", nextWarehouseIds[0] ?? "", { shouldValidate: true });
      }
    }
  }

  async function onSubmit(data: UserFormData) {
    setIsSubmitting(true);
    try {
      if (isEdit && initialData) {
        const res = await updateUserAction({
          id: data.id || initialData.id,
          name: data.name,
          email: initialData.email,
          phone: data.phone || undefined,
          role: data.role,
          warehouseIds: data.role === Role.SYSTEM_ADMIN ? [] : data.warehouseIds,
          isActive: data.isActive,
          locale: data.locale,
          calendarPref: data.calendarPref,
          employeeNumber: data.employeeNumber || undefined,
          jobTitle: data.jobTitle || undefined,
          staffWarehouseId: data.staffWarehouseId || undefined,
          vanWarehouseId: data.role === Role.SALES ? (data.vanWarehouseId || "__none__") : undefined,
          hireDate: data.hireDate || undefined,
          basicSalary: data.basicSalary || undefined,
          allowances: data.allowances || undefined,
        });

        if (res?.data?.success) {
          toast.success("User updated successfully.");
          router.push("/staff");
          router.refresh();
        } else {
          toast.error(res?.serverError || "Failed to update user.");
        }
      } else {
        const defaultJobTitle =
          JOB_TITLE_ROLES.find((j) => j.role === data.role)?.value || data.role;
        const res = await createUserAction({
          name: data.name,
          email: data.email,
          phone: data.phone || undefined,
          role: data.role,
          warehouseIds: data.role === Role.SYSTEM_ADMIN ? [] : data.warehouseIds,
          isActive: true,
          locale: data.locale,
          calendarPref: data.calendarPref,
          employeeNumber: data.employeeNumber || undefined,
          jobTitle: data.jobTitle || defaultJobTitle,
          staffWarehouseId: data.staffWarehouseId,
          vanWarehouseId: data.role === Role.SALES ? (data.vanWarehouseId || "__auto__") : undefined,
          hireDate: data.hireDate,
          basicSalary: data.basicSalary,
          allowances: data.allowances,
        });

        if (res?.data?.success) {
          if (pendingPhoto && res.data.userId) {
            try {
              const photoForm = new FormData();
              photoForm.set("userId", res.data.userId);
              photoForm.set("file", pendingPhoto);
              await uploadStaffPhotoAction(photoForm);
            } catch {
              // photo upload error logged in action
            }
          }

          if (res.data.inviteSent) {
            toast.success("Staff member created.");
          } else {
            toast.warning("Staff member created, but the invitation email failed. Use Resend Invite from the staff list.");
          }
          router.push("/staff");
          router.refresh();
        } else {
          toast.error(res?.serverError || "Failed to invite user.");
        }
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "An unexpected error occurred");
    } finally {
      setIsSubmitting(false);
    }
  }

  function onInvalid(formErrors: FieldErrors<UserFormData>) {
    const errorKeys = Object.keys(formErrors) as Array<keyof UserFormData>;
    if (errorKeys.length === 0) return;
    const firstKey = errorKeys[0];
    const message = formErrors[firstKey]?.message?.toString();
    toast.error(message || "Please complete all required fields correctly.");
    const element =
      document.getElementById(firstKey) ||
      document.querySelector(`[name="${firstKey}"]`);
    if (element && "focus" in element && typeof (element as HTMLElement).focus === "function") {
      (element as HTMLElement).focus();
    }
  }

  // Determine which roles this caller can assign
  const allowedRoles =
    callerRole === Role.SYSTEM_ADMIN
      ? isEdit
        ? [Role.SYSTEM_ADMIN, Role.ADMIN, Role.ACCOUNTANT, Role.STORE_KEEPER, Role.SALES]
        : [Role.ADMIN, Role.ACCOUNTANT, Role.STORE_KEEPER, Role.SALES]
      : [Role.ADMIN, Role.ACCOUNTANT, Role.STORE_KEEPER, Role.SALES];

  const formBody = (
    <form onSubmit={handleSubmit(onSubmit, onInvalid)}>
      {isEdit && <input type="hidden" {...register("id")} />}
      {isStandalone && (
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-stone-100 pb-5 dark:border-zinc-800">
          <Link
            href="/staff"
            className="inline-flex items-center gap-2 text-sm font-semibold text-stone-600 hover:text-stone-900 transition-colors dark:text-zinc-400 dark:hover:text-zinc-100 w-full sm:w-auto"
          >
            <ArrowLeft className="size-4" />
            <span>{"Back to Staff list"}</span>
          </Link>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full sm:w-auto [&_button]:w-full sm:[&_button]:w-auto">
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting
                ? "Saving..."
                : isEdit
                  ? "Update staff"
                  : "Create staff and send invitation"}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => router.push("/staff")}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
          </div>
        </div>
      )}

      {isStandalone && (
        <div className="mb-6">
          <h1 className="text-base font-semibold text-stone-900 dark:text-zinc-100">
            {isEdit ? "Edit staff member" : "Create staff member"}
          </h1>
        </div>
      )}

      <div className="mb-6 flex flex-col sm:flex-row items-center gap-4 sm:gap-6 p-4 rounded-xl border bg-stone-50/50 dark:bg-zinc-800/40">
        <StaffProfilePhoto
          userId={isEdit ? initialData?.id : null}
          name={useWatch({ control, name: "name" }) || initialData?.name || "Staff"}
          photoUrl={initialData?.photoUrl}
          canEdit={true}
          size="md"
          onFileSelect={!isEdit ? (file) => setPendingPhoto(file) : undefined}
        />
        <div className="text-center sm:text-left space-y-1">
          <p className="text-sm font-medium text-stone-900 dark:text-zinc-100">
            {"Profile photo"}
          </p>
          <p className="text-xs text-muted-foreground">
            {isEdit
              ? "Click the camera button to change the profile photo immediately. Click the photo to preview."
              : "Upload an optional profile photo for this staff member. Click the photo to preview."}
          </p>
        </div>
      </div>

      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="name" required>Full Name</Label>
              <Input
                id="name"
                placeholder="e.g. Abebe Kebede"
                {...register("name")}
              />
              {errors.name && (
                <p className="text-xs text-destructive">{errors.name.message as string}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="email" required>Email Address</Label>
              <Input
                id="email"
                type="email"
                disabled={isEdit}
                placeholder="staff@supply.et"
                {...register("email")}
              />
              {errors.email && (
                <p className="text-xs text-destructive">{errors.email.message as string}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="phone">Phone Number</Label>
              <Controller
                control={control}
                name="phone"
                render={({ field }) => (
                  <PhoneInput
                    id="phone"
                    ariaLabel="Phone Number"
                    value={field.value ?? ""}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    inputRef={field.ref}
                    disabled={isSubmitting}
                    invalid={Boolean(errors.phone)}
                  />
                )}
              />
              {errors.phone && (
                <p className="text-xs text-destructive">{errors.phone.message as string}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="role" required>{"Job title"}</Label>
              <Select
                value={selectedRole}
                onValueChange={(val) => {
                  if (val) {
                    setValue("role", val as Role, { shouldValidate: true });
                    const matchingTitle =
                      JOB_TITLE_ROLES.find((j) => j.role === val)?.value || val;
                    setValue("jobTitle", matchingTitle, { shouldValidate: true });
                  }
                }}
              >
                <SelectTrigger id="role" className="h-10 w-full">
                  <SelectValue placeholder={"Job title"}>
                    {ROLE_DISPLAY_NAMES[selectedRole]?.[locale as "en" | "am"] ||
                      selectedRole}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {allowedRoles.map((r) => (
                    <SelectItem key={r} value={r}>
                      {ROLE_DISPLAY_NAMES[r]?.[locale as "en" | "am"] || r}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.role && (
                <p className="text-xs text-destructive">{errors.role.message as string}</p>
              )}
            </div>
          </div>

          {/* Warehouse Assignments (Not needed for SYSTEM_ADMIN) */}
          {selectedRole !== Role.SYSTEM_ADMIN && (
            <div className="space-y-2 rounded-lg border p-4">
              <Label required className="text-sm font-semibold">Assigned Warehouses</Label>
              <p className="text-xs text-muted-foreground">
                Select one or more warehouses where this staff member can operate.
              </p>
              <div className="grid grid-cols-1 gap-2 pt-2 sm:grid-cols-2">
                {warehouses.map((b) => {
                  const isChecked = selectedBranchIds.includes(b.id);
                  return (
                    <div
                      key={b.id}
                      className="flex items-center space-x-2 rounded border p-2 text-sm"
                    >
                      <Checkbox
                        id={`warehouse-${b.id}`}
                        checked={isChecked}
                        onCheckedChange={(checked) =>
                          handleBranchToggle(b.id, Boolean(checked))
                        }
                      />
                      <label
                        htmlFor={`warehouse-${b.id}`}
                        className="flex-1 cursor-pointer select-none text-xs font-medium"
                      >
                        {b.name} {b.code ? `(${b.code})` : ""}
                      </label>
                    </div>
                  );
                })}
              </div>
              {errors.warehouseIds && (
                <p className="text-xs text-destructive">
                  {errors.warehouseIds.message as string}
                </p>
              )}
            </div>
          )}

          {selectedRole === Role.SALES && (
            <div className="space-y-2 rounded-lg border p-4">
              <Label htmlFor="vanWarehouseId" className="text-sm font-semibold">
                {"Assign Van"}
              </Label>
              <p className="text-xs text-muted-foreground">
                {"Select an existing van or auto-create a new van for this sales rep."}
              </p>
              <Select
                value={selectedVanWarehouseId || (isEdit ? "__none__" : "__auto__")}
                onValueChange={(val) => {
                  if (val) setValue("vanWarehouseId", val, { shouldDirty: true });
                }}
                disabled={isSubmitting}
              >
                <SelectTrigger id="vanWarehouseId" className="h-10 w-full">
                  <SelectValue>
                    {selectedVanWarehouseId === "__auto__"
                      ? "Auto-create a new Van"
                      : selectedVanWarehouseId === "__none__" || !selectedVanWarehouseId
                        ? "No van assigned"
                        : (() => {
                            const v = vans.find((item) => item.id === selectedVanWarehouseId);
                            return v ? `${v.name} (${v.code})` : "No van assigned";
                          })()}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__auto__">{"Auto-create a new Van"}</SelectItem>
                  <SelectItem value="__none__">{"No van assigned"}</SelectItem>
                  {vans.map((van) => {
                    const assignedElsewhere =
                      van.ownerUserId && van.ownerUserId !== initialData?.id;
                    return (
                      <SelectItem key={van.id} value={van.id}>
                        {van.name} ({van.code})
                        {assignedElsewhere && van.ownerUser
                          ? ` — ${van.ownerUser.name}`
                          : ""}
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            </div>
          )}

          {selectedRole !== Role.SYSTEM_ADMIN && (
            <section className="space-y-4 rounded-lg border p-4">
              <h2 className="text-sm font-semibold">{"Employment details"}</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="staffWarehouseId" required>
                    {"Primary staff warehouse"}
                  </Label>
                  <Select
                    value={selectedStaffWarehouseId}
                    onValueChange={(value) =>
                      value &&
                      setValue("staffWarehouseId", value, { shouldValidate: true })
                    }
                  >
                    <SelectTrigger id="staffWarehouseId" className="h-10 w-full">
                      <SelectValue placeholder={"Select warehouse"}>
                        {warehouses.find((warehouse) => warehouse.id === selectedStaffWarehouseId)?.name}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {warehouses
                        .filter((warehouse) => selectedBranchIds.includes(warehouse.id))
                        .map((warehouse) => (
                          <SelectItem key={warehouse.id} value={warehouse.id}>
                            {warehouse.name}
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                  {errors.staffWarehouseId && (
                    <p className="text-xs text-destructive">
                      {errors.staffWarehouseId.message}
                    </p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="hireDate" required>
                    {"Hire date"}
                  </Label>
                  <Controller
                    control={control}
                    name="hireDate"
                    render={({ field }) => (
                      <DatePicker
                        id="hireDate"
                        ariaLabel={"Hire date"}
                        value={field.value ?? ""}
                        onChange={field.onChange}
                        onBlur={field.onBlur}
                        required
                      />
                    )}
                  />
                  {errors.hireDate && (
                    <p className="text-xs text-destructive">
                      {errors.hireDate.message}
                    </p>
                  )}
                </div>
                {(callerRole === Role.SYSTEM_ADMIN || callerRole === Role.ADMIN) && (
                  <>
                    <div className="space-y-1.5">
                      <Label htmlFor="basicSalary" required>
                        {"Basic salary (ETB)"}
                      </Label>
                      <Input
                        id="basicSalary"
                        type="number"
                        min="0"
                        step="0.01"
                        placeholder="0.00"
                        {...register("basicSalary")}
                      />
                      {errors.basicSalary && (
                        <p className="text-xs text-destructive">
                          {errors.basicSalary.message}
                        </p>
                      )}
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="allowances" required>
                        {"Allowances (ETB)"}
                      </Label>
                      <Input
                        id="allowances"
                        type="number"
                        min="0"
                        step="0.01"
                        placeholder="0.00"
                        {...register("allowances")}
                      />
                      {errors.allowances && (
                        <p className="text-xs text-destructive">
                          {errors.allowances.message}
                        </p>
                      )}
                    </div>
                  </>
                )}
              </div>
            </section>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="calendarPref">Calendar Preference</Label>
              <Select
                value={selectedCalendar}
                onValueChange={(val) => {
                  if (val) setValue("calendarPref", val as CalendarPref);
                }}
              >
                <SelectTrigger id="calendarPref" className="h-10 w-full">
                  <SelectValue>
                    {selectedCalendar === CalendarPref.GREGORIAN
                      ? "Gregorian (GC)"
                      : "Ethiopian (EC)"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={CalendarPref.ETHIOPIAN}>Ethiopian (EC)</SelectItem>
                  <SelectItem value={CalendarPref.GREGORIAN}>Gregorian (GC)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {isEdit && (
            <div className="flex items-center justify-between rounded-lg border p-3 shadow-xs">
              <div className="space-y-0.5">
                <Label htmlFor="isActive" className="text-sm font-medium">
                  Active Account
                </Label>
                <p className="text-xs text-muted-foreground">
                  Deactivating revokes active sessions and blocks sign-in.
                </p>
              </div>
              <Switch
                id="isActive"
                checked={isActive}
                onCheckedChange={(checked) => setValue("isActive", checked)}
              />
            </div>
          )}
        </div>

        {!isStandalone && (
          <div className="flex flex-col sm:flex-row sm:justify-end gap-3 border-t border-stone-100 dark:border-zinc-800 pt-4 mt-6 w-full sm:w-auto [&_button]:w-full sm:[&_button]:w-auto">
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting
                ? "Saving..."
                : isEdit
                  ? "Update staff"
                  : "Create staff and send invitation"}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => router.push("/staff")}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
          </div>
        )}
      </form>
  );

  if (isStandalone) {
    return <div className="w-full">{formBody}</div>;
  }

  return (
    <Card className="w-full border-border">
      <CardHeader>
        <CardTitle>
          {isEdit ? "Edit Staff Member" : "Create staff member"}
        </CardTitle>
        <CardDescription>
          {isEdit
            ? "Update account access and warehouse assignments."
            : "Create the login account and staff profile together."}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {formBody}
      </CardContent>
    </Card>
  );
}
