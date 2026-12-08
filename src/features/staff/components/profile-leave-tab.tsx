"use client";

import { useState, useTransition, type FormEvent } from "react";
import type { LeaveStatus } from "@prisma/client";
import { toast } from "sonner";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { DatePicker } from "@/components/shared/DatePicker";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { TableEmptyState } from "@/components/shared/TableEmptyState";
import { formatDateOnly } from "@/lib/calendar/date-utils";
import { getLocalizedLeaveTypeName } from "@/lib/staff/leave-utils";
import { useCalendarPreference } from "@/components/shared/useCalendarPreference";
import { cn } from "@/lib/utils";
import { applyLeaveAction } from "@/features/staff/actions";
import { useRouter } from "next/navigation";

export interface ProfileLeaveData {
  employeeId: string;
  leaveTypes: Array<{
    id: string;
    name: string;
    shortCode: string;
    color: string;
    isPaid: boolean;
    annualEntitlementDays: string | null;
    requiresApproval: boolean;
    isActive: boolean;
  }>;
  applications: Array<{
    id: string;
    startDate: string;
    endDate: string;
    requestedDays: string;
    reason: string | null;
    status: LeaveStatus;
    leaveTypeId: string;
    leaveType: ProfileLeaveData["leaveTypes"][number];
  }>;
  balances: Array<{
    leaveTypeId: string;
    entitlement: string | null;
    used: string;
    remaining: string | null;
  }>;
}

export function ProfileLeaveTab({
  leaveData,
  canApply,
  calendar,
  locale,
}: {
  leaveData: ProfileLeaveData | null;
  canApply: boolean;
  calendar: "ETHIOPIAN" | "GREGORIAN";
  locale: "en" | "am";
}) {
const t = (key: string) => key.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/^./, (c) => c.toUpperCase());
  const router = useRouter();
  const preference = useCalendarPreference(calendar);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [leaveTypeId, setLeaveTypeId] = useState(
    leaveData?.leaveTypes.find((type) => type.isActive)?.id ?? ""
  );
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [reason, setReason] = useState("");
  const [startHalfDay, setStartHalfDay] = useState(false);
  const [endHalfDay, setEndHalfDay] = useState(false);
  const [pending, startTransition] = useTransition();

  function submitLeave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!leaveData) return;

    startTransition(async () => {
      try {
        const result = await applyLeaveAction({
          employeeId: leaveData.employeeId,
          leaveTypeId,
          startDate,
          endDate,
          startHalfDay,
          endHalfDay,
          reason,
        });
        if (!result?.data?.success) {
          toast.error(result?.serverError || "Leave Save Failed");
          return;
        }

        toast.success("Leave Applied");
        setIsDialogOpen(false);
        setStartDate("");
        setEndDate("");
        setReason("");
        setStartHalfDay(false);
        setEndHalfDay(false);
        router.refresh();
      } catch (error) {
        console.error("Could not submit leave application.", error);
        toast.error("Leave Save Failed");
      }
    });
  }

  if (!leaveData) {
    return (
      <Card>
        <CardContent className="pt-6">
          <TableEmptyState title={"Leave Profile Unavailable"} />
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold">{"Leave Balances"}</h2>
            <p className="text-xs text-muted-foreground">
              {"Leave Balances Subtitle"}
            </p>
          </div>
          {canApply && (
            <Button
              size="sm"
              onClick={() => setIsDialogOpen(true)}
              className="w-full gap-1.5 sm:w-auto"
            >
              <Plus className="size-4" />
              {"Apply For Leave"}
            </Button>
          )}
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {leaveData.balances.map((balance) => {
            const type = leaveData.leaveTypes.find(
              (item) => item.id === balance.leaveTypeId
            );
            if (!type) return null;

            return (
              <div
                key={type.id}
                className="flex flex-col justify-between rounded-xl border border-stone-200/80 bg-white p-4 shadow-xs dark:border-zinc-800 dark:bg-zinc-900"
              >
                <div className="flex items-center gap-2">
                  <span
                    className="size-2.5 rounded-full"
                    style={{ backgroundColor: type.color }}
                  />
                  <span className="text-sm font-semibold">
                    {getLocalizedLeaveTypeName(type, t)}
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-1 text-xs text-muted-foreground">
                  <span>
                    {"Entitlement"}:{" "}
                    <strong className="text-foreground">
                      {balance.entitlement ?? "Unlimited"}
                    </strong>
                  </span>
                  <span>
                    {"Used"}:{" "}
                    <strong className="text-foreground">{balance.used}</strong>
                  </span>
                  <span>
                    {"Remaining"}:{" "}
                    <strong className="text-foreground">
                      {balance.remaining ?? "Unlimited"}
                    </strong>
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {canApply && (
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>{"Apply For Leave"}</DialogTitle>
            </DialogHeader>
            <form onSubmit={submitLeave} className="space-y-4 pt-2">
              <div className="space-y-1">
                <Label required>{"Leave Type"}</Label>
                <Select value={leaveTypeId} onValueChange={(value) => value && setLeaveTypeId(value)}>
                  <SelectTrigger className="h-10 w-full text-sm">
                    <SelectValue placeholder={"Leave Type"}>
                      {getLocalizedLeaveTypeName(
                        leaveData.leaveTypes.find((type) => type.id === leaveTypeId),
                        t
                      )}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent className="max-h-60">
                    {leaveData.leaveTypes
                      .filter((type) => type.isActive)
                      .map((type) => (
                        <SelectItem key={type.id} value={type.id}>
                          {getLocalizedLeaveTypeName(type, t)}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label required>{"Start Date"}</Label>
                  <DatePicker
                    ariaLabel={"Start Date"}
                    value={startDate}
                    onChange={setStartDate}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label required>{"End Date"}</Label>
                  <DatePicker
                    ariaLabel={"End Date"}
                    value={endDate}
                    onChange={setEndDate}
                    required
                  />
                </div>
              </div>
              <div className="flex items-center gap-4 text-sm">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={startHalfDay}
                    onChange={(event) => setStartHalfDay(event.target.checked)}
                  />
                  {"Start Half Day"}
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={endHalfDay}
                    onChange={(event) => setEndHalfDay(event.target.checked)}
                  />
                  {"End Half Day"}
                </label>
              </div>
              <div className="space-y-1">
                <Label>{"Reason"}</Label>
                <Input
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  maxLength={500}
                />
              </div>
              <DialogFooter className="pt-2">
                <Button type="submit" disabled={pending || !leaveTypeId}>
                  {pending ? "Saving" : "Apply Leave"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsDialogOpen(false)}
                >
                  {"Cancel"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      )}

      <section className="space-y-3">
        <h2 className="text-base font-semibold">{"Leave History"}</h2>
        <div className="space-y-3">
          {leaveData.applications.length === 0 ? (
            <TableEmptyState title={"No Leave Applications Recorded"} />
          ) : (
            leaveData.applications.map((application) => {
              const remaining = leaveData.balances.find(
                (balance) => balance.leaveTypeId === application.leaveTypeId
              )?.remaining;
              const exceedsBalance =
                application.status === "PENDING" &&
                remaining !== null &&
                remaining !== undefined &&
                Number(application.requestedDays) > Number(remaining);

              return (
                <article
                  key={application.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-200/80 bg-white p-4 shadow-xs dark:border-zinc-800 dark:bg-zinc-900"
                >
                  {exceedsBalance && (
                    <p className="w-full text-sm font-medium text-amber-700">
                      {"Balance Exceeded Warning"}
                    </p>
                  )}
                  <div>
                    <p className="text-sm font-semibold">
                      {getLocalizedLeaveTypeName(application.leaveType, t)} ·{" "}
                      {application.requestedDays} {"Days"}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {formatDateOnly(application.startDate, {
                        calendar: preference,
                        locale,
                      })}{" "}
                      –{" "}
                      {formatDateOnly(application.endDate, {
                        calendar: preference,
                        locale,
                      })}
                    </p>
                    {application.reason && (
                      <p className="mt-1 text-xs text-stone-600 dark:text-zinc-400">
                        {application.reason}
                      </p>
                    )}
                  </div>
                  <span
                    className={cn(
                      "self-start rounded-full border px-2.5 py-0.5 text-center text-xs font-semibold sm:self-auto",
                      application.status === "APPROVED" &&
                        "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400",
                      application.status === "PENDING" &&
                        "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-400",
                      application.status === "REJECTED" &&
                        "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-400"
                    )}
                  >
                    {t(`leaveStatus.${application.status}`)}
                  </span>
                </article>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}
