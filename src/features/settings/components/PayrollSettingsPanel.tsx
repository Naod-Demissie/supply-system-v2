"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { updatePayrollSettingsAction } from "@/features/staff/actions";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";

const WEEKDAYS = [
  "SUNDAY",
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
  "SATURDAY",
] as const;
type Weekday = (typeof WEEKDAYS)[number];

export function PayrollSettingsPanel({
  initialWeeklyOffDays,
  initialAbsentDaysAffectPay,
  canEdit,
}: {
  initialWeeklyOffDays: string[];
  initialAbsentDaysAffectPay: boolean;
  canEdit: boolean;
}) {
const t = (key: string) => key.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/^./, (c) => c.toUpperCase());
  const [weeklyOffDays, setWeeklyOffDays] = useState<Weekday[]>(
    WEEKDAYS.filter((day) => initialWeeklyOffDays.includes(day))
  );
  const [absentDaysAffectPay, setAbsentDaysAffectPay] = useState(
    initialAbsentDaysAffectPay
  );
  const [pending, startTransition] = useTransition();

  function toggleDay(day: Weekday, checked: boolean) {
    setWeeklyOffDays((current) =>
      checked ? [...new Set([...current, day])] : current.filter((value) => value !== day)
    );
  }

  function save() {
    startTransition(async () => {
      const result = await updatePayrollSettingsAction({
        weeklyOffDays,
        absentDaysAffectPay,
      });
      if (!result?.data?.success) {
        toast.error(result?.serverError || "Payroll Save Failed");
        return;
      }
      toast.success("Payroll Saved");
    });
  }

  return (
    <div className="space-y-6">
      <section className="space-y-3 rounded-xl border bg-card p-5">
        <h2 className="font-semibold">{"Weekly Off Days"}</h2>
        <p className="text-muted-foreground text-sm">{"Weekly Off Description"}</p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {WEEKDAYS.map((day) => (
            <label key={day} className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={weeklyOffDays.includes(day)}
                onChange={(event) => toggleDay(day, event.target.checked)}
                disabled={!canEdit || pending}
                className="size-4 accent-primary"
              />
              <span className="text-sm">{t(`weekdays.${day}`)}</span>
            </label>
          ))}
        </div>
      </section>
      <section className="flex items-start gap-3 rounded-xl border bg-card p-5">
        <Switch
          checked={absentDaysAffectPay}
          onCheckedChange={setAbsentDaysAffectPay}
          disabled={!canEdit || pending}
          aria-label={"Absent Days Affect Pay"}
        />
        <div className="space-y-1">
          <Label>{"Absent Days Affect Pay"}</Label>
          <p className="text-muted-foreground text-sm">{"Absent Pay Description"}</p>
        </div>
      </section>
      {canEdit && (
        <Button type="button" onClick={save} disabled={pending || weeklyOffDays.length === 0}>
          {pending ? "Saving Payroll" : "Save Payroll"}
        </Button>
      )}
    </div>
  );
}
