"use client";

import React, { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  updateProfileSchema,
  changePasswordSchema,
  UpdateProfileInput,
  ChangePasswordInput,
} from "../schemas";
import { updateProfileAction, changePasswordAction } from "../actions";
import { CalendarPref, Role } from "@prisma/client";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { PhoneInput } from "@/components/shared/PhoneInput";
import { CalendarDays, Eye, EyeOff, ShieldCheck, UserRound } from "lucide-react";
import { StaffProfilePhoto } from "@/features/staff/components/staff-profile-photo";
import {
  ProfileLeaveTab,
  type ProfileLeaveData,
} from "@/features/staff/components/profile-leave-tab";

export interface ProfileFormProps {
  user: {
    id: string;
    name: string;
    email: string;
    phone?: string | null | undefined;
    role: Role;
    locale: string;
    calendarPref: CalendarPref;
    notifyLowStock?: boolean;
    notifyExpiry?: boolean;
    notifyDailySummary?: boolean;
    notifyShiftVariance?: boolean;
  };
  photoUrl?: string | null;
  leaveData: ProfileLeaveData | null;
  canViewLeave: boolean;
  canApplyLeave: boolean;
  initialTab?: "details" | "leave";
}

export function ProfileForm({
  user,
  photoUrl = null,
  leaveData,
  canViewLeave,
  canApplyLeave,
  initialTab = "details",
}: ProfileFormProps) {
  const router = useRouter();
  const [isUpdatingProfile, setIsUpdatingProfile] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [visiblePasswords, setVisiblePasswords] = useState({
    currentPassword: false,
    newPassword: false,
    confirmPassword: false,
  });

  // Profile Form
  const {
    register: registerProfile,
    handleSubmit: handleProfileSubmit,
    setValue: setProfileValue,
    control: profileControl,
    formState: { errors: profileErrors },
  } = useForm<UpdateProfileInput>({
    resolver: zodResolver(updateProfileSchema),
    defaultValues: {
      name: user.name,
      phone: user.phone || "",
      locale: (user.locale as "en" | "am") || "en",
      calendarPref: user.calendarPref,
      notifyLowStock: user.notifyLowStock ?? true,
      notifyExpiry: user.notifyExpiry ?? true,
      notifyDailySummary: user.notifyDailySummary ?? true,
      notifyShiftVariance: user.notifyShiftVariance ?? true,
    },
  });

  // Password Form
  const {
    register: registerPassword,
    handleSubmit: handlePasswordSubmit,
    reset: resetPasswordForm,
    formState: { errors: passwordErrors },
  } = useForm<ChangePasswordInput>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    },
  });

  const selectedLocale = useWatch({ control: profileControl, name: "locale" });
  const selectedCalendar = useWatch({
    control: profileControl,
    name: "calendarPref",
  });
  const notifyExpiry = useWatch({
    control: profileControl,
    name: "notifyExpiry",
  });
  const notifyLowStock = useWatch({
    control: profileControl,
    name: "notifyLowStock",
  });
  const notifyDailySummary = useWatch({
    control: profileControl,
    name: "notifyDailySummary",
  });

  async function onSaveProfile(data: UpdateProfileInput) {
    setIsUpdatingProfile(true);
    try {
      const res = await updateProfileAction({
        ...data,
        phone: data.phone || undefined,
      });
      if (res?.data?.success) {
        toast.success("Profile updated successfully.");
        if (typeof window !== "undefined") {
          window.dispatchEvent(
            new CustomEvent("app:profile-updated", {
              detail: { name: data.name },
            })
          );
        }
        if (data.locale && data.locale !== user.locale) {
          router.replace("/profile");
          router.refresh();
        } else {
          router.refresh();
        }
      } else {
        toast.error(res?.serverError || "Failed to update profile.");
      }
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : "Failed to update profile"
      );
    } finally {
      setIsUpdatingProfile(false);
    }
  }

  async function onChangePassword(data: ChangePasswordInput) {
    setIsChangingPassword(true);
    try {
      const res = await changePasswordAction(data);
      if (res?.data?.success) {
        toast.success("Password changed successfully.");
        resetPasswordForm();
      } else {
        toast.error(res?.serverError || "Failed to change password.");
      }
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : "Failed to change password"
      );
    } finally {
      setIsChangingPassword(false);
    }
  }

  return (
    <div className="w-full space-y-6">
      <Tabs
        defaultValue={initialTab === "leave" && canViewLeave ? "leave" : "details"}
        className="w-full space-y-6"
      >
        <div className="overflow-x-auto overflow-y-hidden">
          <TabsList
            variant="line"
            className="flex h-auto w-full min-w-max justify-start gap-3 rounded-none border-b border-stone-200 bg-transparent p-0 pb-1 mb-2 sm:gap-8 dark:border-zinc-800"
          >
            <TabsTrigger
              value="details"
              className="relative inline-flex gap-2 px-2 py-3 text-center text-xs leading-tight whitespace-normal sm:text-sm"
            >
              <UserRound className="size-4 shrink-0" />
              Personal & Preferences
            </TabsTrigger>
            <TabsTrigger
              value="security"
              className="relative inline-flex gap-2 px-2 py-3 text-center text-xs leading-tight whitespace-normal sm:text-sm"
            >
              <ShieldCheck className="size-4 shrink-0" />
              Security & Password
            </TabsTrigger>
            {canViewLeave && (
              <TabsTrigger
                value="leave"
                className="relative inline-flex gap-2 px-2 py-3 text-center text-xs leading-tight whitespace-normal sm:text-sm"
              >
                <CalendarDays className="size-4 shrink-0" />
                {"Leave"}
              </TabsTrigger>
            )}
          </TabsList>
        </div>

        {/* Tab 1: Personal Details */}
        <TabsContent value="details" className="mt-6">
          <Card className="border-border">
            <CardHeader>
              <CardTitle>Personal Information</CardTitle>
              <CardDescription>
                Update your contact information and display preferences.
              </CardDescription>
            </CardHeader>
            <form onSubmit={handleProfileSubmit(onSaveProfile)}>
              <CardContent className="space-y-6">
                <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-6 p-4 rounded-xl border bg-stone-50/50 dark:bg-zinc-800/40">
                  <StaffProfilePhoto
                    userId={user.id}
                    name={user.name}
                    photoUrl={photoUrl}
                    canEdit={true}
                    size="lg"
                  />
                  <div className="text-center sm:text-left space-y-1">
                    <p className="text-sm font-medium text-stone-900 dark:text-zinc-100">
                      Profile Photo
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Click the camera button to change your photo. Click the photo to preview.
                    </p>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label>Email Address</Label>
                  <Input
                    id="email"
                    value={user.email}
                    disabled
                    readOnly
                    tabIndex={-1}
                    aria-disabled="true"
                    className="bg-muted/50 cursor-not-allowed select-none pointer-events-none focus:outline-none focus:ring-0 focus-visible:ring-0 opacity-70"
                  />
                  <p className="text-muted-foreground text-[11px]">
                    Email address is tied to your login and cannot be altered
                    directly.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <Label>Role</Label>
                  <Input
                    id="role"
                    value={user.role.replace("_", " ")}
                    disabled
                    readOnly
                    tabIndex={-1}
                    aria-disabled="true"
                    className="bg-muted/50 cursor-not-allowed select-none pointer-events-none focus:outline-none focus:ring-0 focus-visible:ring-0 opacity-70"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="name" required>Full Name</Label>
                  <Input id="name" {...registerProfile("name")} />
                  {profileErrors.name && (
                    <p className="text-destructive text-xs">
                      {profileErrors.name.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="phone">Phone Number</Label>
                  <Controller
                    control={profileControl}
                    name="phone"
                    render={({ field }) => (
                      <PhoneInput
                        id="phone"
                        ariaLabel="Phone Number"
                        value={field.value ?? ""}
                        onChange={field.onChange}
                        onBlur={field.onBlur}
                        inputRef={field.ref}
                        disabled={isUpdatingProfile}
                        invalid={Boolean(profileErrors.phone)}
                      />
                    )}
                  />
                  {profileErrors.phone && (
                    <p className="text-destructive text-xs">
                      {profileErrors.phone.message}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="calendarPref">Preferred Calendar</Label>
                    <Select
                      value={selectedCalendar}
                      onValueChange={(val) => {
                        if (val)
                          setProfileValue("calendarPref", val as CalendarPref);
                      }}
                    >
                      <SelectTrigger id="calendarPref" className="w-full">
                        <SelectValue>
                          {selectedCalendar === CalendarPref.GREGORIAN
                            ? "Gregorian (GC)"
                            : "Ethiopian (EC)"}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={CalendarPref.ETHIOPIAN}>
                          Ethiopian (EC)
                        </SelectItem>
                        <SelectItem value={CalendarPref.GREGORIAN}>
                          Gregorian (GC)
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-3 border-t pt-4">
                  <div>
                    <h3 className="text-sm font-semibold">
                      {"Email Notifications"}
                    </h3>
                    <p className="text-muted-foreground text-xs">
                      {`Configure automated email alerts sent to ${user.email}.`}
                    </p>
                  </div>

                  {user.role === Role.SALES ? (
                    <div className="rounded-lg border border-dashed p-3 bg-muted/30 text-xs text-muted-foreground">
                      {"Sales rep accounts receive issue and return notifications. Expiry, low stock, and daily summaries are delivered to store keepers and admins."}
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center justify-between rounded-lg border p-3">
                        <div className="space-y-0.5">
                          <Label
                            htmlFor="notifyExpiry"
                            className="text-sm font-medium"
                          >
                            {"Batch Expiry Alerts"}
                          </Label>
                          <p className="text-muted-foreground text-xs">
                            {"Daily digest of batches expiring soon or expired."}
                          </p>
                        </div>
                        <Switch
                          id="notifyExpiry"
                          checked={notifyExpiry ?? true}
                          onCheckedChange={(checked) =>
                            setProfileValue("notifyExpiry", checked)
                          }
                        />
                      </div>

                      <div className="flex items-center justify-between rounded-lg border p-3">
                        <div className="space-y-0.5">
                          <Label
                            htmlFor="notifyLowStock"
                            className="text-sm font-medium"
                          >
                            {"Low Stock Alerts"}
                          </Label>
                          <p className="text-muted-foreground text-xs">
                            {"Daily digest of items running low or out of stock."}
                          </p>
                        </div>
                        <Switch
                          id="notifyLowStock"
                          checked={notifyLowStock ?? true}
                          onCheckedChange={(checked) =>
                            setProfileValue("notifyLowStock", checked)
                          }
                        />
                      </div>

                      <div className="flex items-center justify-between rounded-lg border p-3">
                        <div className="space-y-0.5">
                          <Label
                            htmlFor="notifyDailySummary"
                            className="text-sm font-medium"
                          >
                            {"Daily End-of-Day Summary"}
                          </Label>
                          <p className="text-muted-foreground text-xs">
                            {"Nightly recap of sales, gross profit, and day-close summaries."}
                          </p>
                        </div>
                        <Switch
                          id="notifyDailySummary"
                          checked={notifyDailySummary ?? true}
                          onCheckedChange={(checked) =>
                            setProfileValue("notifyDailySummary", checked)
                          }
                        />
                      </div>
                    </>
                  )}
                </div>
              </CardContent>
              <CardFooter className="flex justify-end border-t p-4">
                <Button type="submit" disabled={isUpdatingProfile}>
                  {isUpdatingProfile
                    ? "Saving..."
                    : "Save Preferences"}
                </Button>
              </CardFooter>
            </form>
          </Card>
        </TabsContent>

        {canViewLeave && (
          <TabsContent value="leave" className="mt-6">
            <ProfileLeaveTab
              leaveData={leaveData}
              canApply={canApplyLeave}
              calendar={user.calendarPref}
              locale="en"
            />
          </TabsContent>
        )}

        {/* Tab 2: Security & Password */}
        <TabsContent value="security" className="mt-6">
          <Card className="border-border">
            <CardHeader>
              <CardTitle>Change Password</CardTitle>
              <CardDescription>
                Ensure your account is protected with a secure password (minimum
                8 characters).
              </CardDescription>
            </CardHeader>
            <form onSubmit={handlePasswordSubmit(onChangePassword)}>
              <CardContent className="space-y-5 pt-2 pb-6">
                <div className="space-y-1.5">
                  <Label htmlFor="currentPassword">Current Password *</Label>
                  <div className="relative">
                    <Input
                      id="currentPassword"
                      type={
                        visiblePasswords.currentPassword ? "text" : "password"
                      }
                      placeholder="••••••••"
                      className="pr-11"
                      {...registerPassword("currentPassword")}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setVisiblePasswords((current) => ({
                          ...current,
                          currentPassword: !current.currentPassword,
                        }))
                      }
                      aria-label={(visiblePasswords.currentPassword ? "Hide password" : "Show password")}
                      aria-pressed={visiblePasswords.currentPassword}
                      className="absolute inset-y-0 right-0 inline-flex w-10 items-center justify-center rounded-r-lg text-neutral-500 transition-colors duration-200 hover:text-neutral-950 focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-700 motion-reduce:transition-none dark:text-zinc-400 dark:hover:text-zinc-100"
                    >
                      {visiblePasswords.currentPassword ? (
                        <EyeOff aria-hidden="true" className="size-4" />
                      ) : (
                        <Eye aria-hidden="true" className="size-4" />
                      )}
                    </button>
                  </div>
                  {passwordErrors.currentPassword && (
                    <p className="text-destructive text-xs">
                      {passwordErrors.currentPassword.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="newPassword">New Password *</Label>
                  <div className="relative">
                    <Input
                      id="newPassword"
                      type={visiblePasswords.newPassword ? "text" : "password"}
                      placeholder="••••••••"
                      className="pr-11"
                      {...registerPassword("newPassword")}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setVisiblePasswords((current) => ({
                          ...current,
                          newPassword: !current.newPassword,
                        }))
                      }
                      aria-label={(visiblePasswords.newPassword ? "Hide password" : "Show password")}
                      aria-pressed={visiblePasswords.newPassword}
                      className="absolute inset-y-0 right-0 inline-flex w-10 items-center justify-center rounded-r-lg text-neutral-500 transition-colors duration-200 hover:text-neutral-950 focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-700 motion-reduce:transition-none dark:text-zinc-400 dark:hover:text-zinc-100"
                    >
                      {visiblePasswords.newPassword ? (
                        <EyeOff aria-hidden="true" className="size-4" />
                      ) : (
                        <Eye aria-hidden="true" className="size-4" />
                      )}
                    </button>
                  </div>
                  {passwordErrors.newPassword && (
                    <p className="text-destructive text-xs">
                      {passwordErrors.newPassword.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="confirmPassword" required>
                    Confirm New Password *
                  </Label>
                  <div className="relative">
                    <Input
                      id="confirmPassword"
                      type={
                        visiblePasswords.confirmPassword ? "text" : "password"
                      }
                      placeholder="••••••••"
                      className="pr-11"
                      {...registerPassword("confirmPassword")}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setVisiblePasswords((current) => ({
                          ...current,
                          confirmPassword: !current.confirmPassword,
                        }))
                      }
                      aria-label={(visiblePasswords.confirmPassword ? "Hide password" : "Show password")}
                      aria-pressed={visiblePasswords.confirmPassword}
                      className="absolute inset-y-0 right-0 inline-flex w-10 items-center justify-center rounded-r-lg text-neutral-500 transition-colors duration-200 hover:text-neutral-950 focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-700 motion-reduce:transition-none dark:text-zinc-400 dark:hover:text-zinc-100"
                    >
                      {visiblePasswords.confirmPassword ? (
                        <EyeOff aria-hidden="true" className="size-4" />
                      ) : (
                        <Eye aria-hidden="true" className="size-4" />
                      )}
                    </button>
                  </div>
                  {passwordErrors.confirmPassword && (
                    <p className="text-destructive text-xs">
                      {passwordErrors.confirmPassword.message}
                    </p>
                  )}
                </div>
              </CardContent>
              <CardFooter className="flex justify-end border-t pt-6 pb-4">
                <Button type="submit" disabled={isChangingPassword}>
                  {isChangingPassword ? "Updating..." : "Update Password"}
                </Button>
              </CardFooter>
            </form>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
