"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { setupSystemSchema, SetupSystemInput } from "../schemas";
import { setupSystemAction } from "../actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { PhoneInput } from "@/components/shared/PhoneInput";
import { GenerateIdentifierButton } from "@/components/shared/GenerateIdentifierButton";

export function SetupWizard() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);

  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors },
  } = useForm<SetupSystemInput>({
    resolver: zodResolver(setupSystemSchema),
    defaultValues: {
      vatRate: 15.0,
      pricesIncludeVat: false,
      region: "Addis Ababa",
      branchCode: "BR01",
    },
  });

  const onSubmit = async (data: SetupSystemInput) => {
    setError(null);
    setIsPending(true);
    try {
      const result = await setupSystemAction(data);
      if (result?.serverError) {
        setError(result.serverError);
      } else if (result?.validationErrors) {
        setError("Please correct the form fields highlighted below.");
      } else if (result?.data?.success) {
        router.push("/login?setup=success");
      }
    } catch (e: unknown) {
      if (e instanceof Error) {
        setError(e.message);
      } else {
        setError("An unexpected error occurred during setup.");
      }
    } finally {
      setIsPending(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/40 p-4">
      <Card className="w-full max-w-2xl shadow-lg">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl font-bold tracking-tight text-primary">
            Initial System Setup
          </CardTitle>
          <CardDescription>
            Configure your company, the first warehouse, and the primary System Admin account.
          </CardDescription>
        </CardHeader>
        <form onSubmit={handleSubmit(onSubmit)}>
          <CardContent className="space-y-6">
            {error && (
              <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/50 dark:text-red-400">
                {error}
              </div>
            )}

            {/* Section 1: Company Details */}
            <div className="space-y-4">
              <h3 className="border-b pb-1 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                1. Company Information
              </h3>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="companyName">Company Name *</Label>
                  <Input
                    id="companyName"
                    placeholder="e.g. Addis Food Distribution PLC"
                    {...register("companyName")}
                    disabled={isPending}
                  />
                  {errors.companyName && (
                    <p className="text-xs text-red-500">{errors.companyName.message}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="tin">Tax Identification Number (TIN) *</Label>
                  <Input
                    id="tin"
                    placeholder="10 digits e.g. 0012345678"
                    maxLength={10}
                    {...register("tin")}
                    disabled={isPending}
                  />
                  {errors.tin && <p className="text-xs text-red-500">{errors.tin.message}</p>}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="vatRegistrationNo">VAT Registration No.</Label>
                  <Input
                    id="vatRegistrationNo"
                    placeholder="e.g. 123456"
                    {...register("vatRegistrationNo")}
                    disabled={isPending}
                  />
                  {errors.vatRegistrationNo && (
                    <p className="text-xs text-red-500">{errors.vatRegistrationNo.message}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="licenseNo">Trade License No.</Label>
                  <Input
                    id="licenseNo"
                    placeholder="e.g. AA/BL/2026/01"
                    {...register("licenseNo")}
                    disabled={isPending}
                  />
                  {errors.licenseNo && (
                    <p className="text-xs text-red-500">{errors.licenseNo.message}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="vatRate">VAT Rate (%)</Label>
                  <Input
                    id="vatRate"
                    type="number"
                    step="0.01"
                    {...register("vatRate", { valueAsNumber: true })}
                    disabled={isPending}
                  />
                  {errors.vatRate && (
                    <p className="text-xs text-red-500">{errors.vatRate.message}</p>
                  )}
                </div>
              </div>
            </div>

            {/* Section 2: First Warehouse */}
            <div className="space-y-4">
              <h3 className="border-b pb-1 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                2. Primary Warehouse
              </h3>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="branchName">Warehouse Name *</Label>
                  <Input
                    id="branchName"
                    placeholder="e.g. Main Warehouse / Bole"
                    {...register("branchName")}
                    disabled={isPending}
                  />
                  {errors.branchName && (
                    <p className="text-xs text-red-500">{errors.branchName.message}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="branchCode">Warehouse Code (2-10 letters/numbers) *</Label>
                  <div className="flex items-center gap-2">
                    <Input
                      id="branchCode"
                      placeholder="e.g. BR01"
                      {...register("branchCode")}
                      disabled={isPending}
                      className="min-w-0 flex-1"
                    />
                    <GenerateIdentifierButton
                      kind="warehouse"
                      onGenerate={(identifier) =>
                        setValue("branchCode", identifier, {
                          shouldValidate: true,
                          shouldDirty: true,
                        })
                      }
                    />
                  </div>
                  {errors.branchCode && (
                    <p className="text-xs text-red-500">{errors.branchCode.message}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="region">Region / City Administration *</Label>
                  <Input
                    id="region"
                    placeholder="e.g. Addis Ababa"
                    {...register("region")}
                    disabled={isPending}
                  />
                  {errors.region && <p className="text-xs text-red-500">{errors.region.message}</p>}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="branchPhone">Warehouse Phone</Label>
                  <Controller
                    control={control}
                    name="branchPhone"
                    render={({ field }) => (
                      <PhoneInput
                        id="branchPhone"
                        ariaLabel="Warehouse Phone"
                        value={field.value ?? ""}
                        onChange={field.onChange}
                        onBlur={field.onBlur}
                        inputRef={field.ref}
                        disabled={isPending}
                        invalid={Boolean(errors.branchPhone)}
                      />
                    )}
                  />
                  {errors.branchPhone && (
                    <p className="text-xs text-red-500">{errors.branchPhone.message}</p>
                  )}
                </div>
              </div>
            </div>

            {/* Section 3: System Admin Account */}
            <div className="space-y-4">
              <h3 className="border-b pb-1 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                3. System Admin Account
              </h3>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="ownerName">Full Name *</Label>
                  <Input
                    id="ownerName"
                    placeholder="e.g. Abebe Balcha"
                    {...register("ownerName")}
                    disabled={isPending}
                  />
                  {errors.ownerName && (
                    <p className="text-xs text-red-500">{errors.ownerName.message}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="ownerPhone">Phone</Label>
                  <Controller
                    control={control}
                    name="ownerPhone"
                    render={({ field }) => (
                      <PhoneInput
                        id="ownerPhone"
                        ariaLabel="System Admin Phone"
                        value={field.value ?? ""}
                        onChange={field.onChange}
                        onBlur={field.onBlur}
                        inputRef={field.ref}
                        disabled={isPending}
                        invalid={Boolean(errors.ownerPhone)}
                      />
                    )}
                  />
                  {errors.ownerPhone && (
                    <p className="text-xs text-red-500">{errors.ownerPhone.message}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="ownerEmail">Email Address (Login ID) *</Label>
                  <Input
                    id="ownerEmail"
                    type="email"
                    placeholder="admin@yourcompany.et"
                    {...register("ownerEmail")}
                    disabled={isPending}
                  />
                  {errors.ownerEmail && (
                    <p className="text-xs text-red-500">{errors.ownerEmail.message}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="ownerPassword">Master Password (min 8 chars) *</Label>
                  <PasswordInput
                    id="ownerPassword"
                    placeholder="••••••••"
                    {...register("ownerPassword")}
                    disabled={isPending}
                  />
                  {errors.ownerPassword && (
                    <p className="text-xs text-red-500">{errors.ownerPassword.message}</p>
                  )}
                </div>
              </div>
            </div>
          </CardContent>

          <CardFooter className="flex flex-col gap-3 sm:flex-row sm:justify-end">
            <Button
              type="submit"
              className="w-full bg-teal-700 hover:bg-teal-800 sm:w-auto"
              disabled={isPending}
            >
              {isPending ? "Configuring System..." : "Complete Setup & Launch"}
            </Button>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}
