"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { approveDayCloseAction } from "@/features/field-workflow/actions";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TableEmptyState } from "@/components/shared/TableEmptyState";
import { StaffAvatar } from "@/components/shared/StaffAvatar";
import { toast } from "sonner";
import { useCalendarPreference } from "@/components/shared/useCalendarPreference";
import { formatDateOnly } from "@/lib/calendar/date-utils";
import { formatETB } from "@/lib/money";

interface DayCloseRow {
  id: string;
  date: string;
  cashSales: string;
  cashCollections: string;
  expectedCash: string;
  remittedCash: string;
  cashVariance: string;
  status: string;
  user: { name: string; photoUrl?: string | null };
}

export function DayClosesClient({
  dayCloses,
  canApprove,
}: {
  dayCloses: DayCloseRow[];
  canApprove: boolean;
}) {
  const router = useRouter();
  const locale = "en" as "en" | "am";
  const calendarPreference = useCalendarPreference();
  const [busyId, setBusyId] = useState<string | null>(null);

  const handleApprove = async (dayCloseId: string) => {
    setBusyId(dayCloseId);
    try {
      const res = await approveDayCloseAction({ dayCloseId });
      if (res?.serverError) {
        toast.error(res.serverError);
        return;
      }
      toast.success("Day close approved");
      router.refresh();
    } catch {
      toast.error("Failed to approve day close");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Card>
      <CardContent className="p-0">
        {dayCloses.length === 0 ? (
          <TableEmptyState title={"No day close submissions yet."} />
        ) : (
          <>
            <div className="hidden overflow-x-auto rounded-lg border md:block">
              <table className="w-full min-w-[58rem] text-sm">
                <thead className="border-b bg-muted/40 text-left text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">{"Date"}</th>
                    <th className="px-4 py-3">{"Sales Rep"}</th>
                    <th className="px-4 py-3 text-right">
                      {"Expected Cash"}
                    </th>
                    <th className="px-4 py-3 text-right">{"Remitted"}</th>
                    <th className="px-4 py-3 text-right">{"Variance"}</th>
                    <th className="px-4 py-3">{"Status"}</th>
                    <th className="px-4 py-3 text-right">
                      {"Action"}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {dayCloses.map((dc) => (
                    <tr key={dc.id} className="hover:bg-muted/30">
                      <td className="px-4 py-3">
                        {formatDateOnly(new Date(dc.date), {
                          calendar: calendarPreference,
                          locale,
                          style: "short",
                        })}
                      </td>
                      <td className="px-4 py-3 font-medium">
                        <div className="flex items-center gap-2">
                          <StaffAvatar
                            name={dc.user.name}
                            photoUrl={dc.user.photoUrl}
                            size="sm"
                          />
                          <span>{dc.user.name}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {formatETB(dc.expectedCash, locale)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {formatETB(dc.remittedCash, locale)}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold">
                        {formatETB(dc.cashVariance, locale)}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="outline">{dc.status}</Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {dc.status === "SUBMITTED" && canApprove ? (
                          <Button
                            size="sm"
                            disabled={busyId === dc.id}
                            onClick={() => handleApprove(dc.id)}
                          >
                            {"Approve"}
                          </Button>
                        ) : (
                          "—"
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="space-y-3 p-3 md:hidden">
              {dayCloses.map((dc) => (
                <div
                  key={dc.id}
                  className="space-y-3 rounded-lg border bg-card p-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <StaffAvatar
                          name={dc.user.name}
                          photoUrl={dc.user.photoUrl}
                          size="sm"
                        />
                        <p className="font-medium">{dc.user.name}</p>
                      </div>
                      <p className="text-muted-foreground mt-1 text-xs">
                        {formatDateOnly(new Date(dc.date), {
                          calendar: calendarPreference,
                          locale,
                          style: "short",
                        })}
                      </p>
                    </div>
                    <Badge variant="outline">{dc.status}</Badge>
                  </div>
                  <dl className="grid grid-cols-2 gap-3 border-t pt-2 sm:grid-cols-3">
                    <div className="min-w-0">
                      <dt className="text-muted-foreground text-xs">
                        {"Expected Cash"}
                      </dt>
                      <dd className="break-words text-sm font-medium">
                        {formatETB(dc.expectedCash, locale)}
                      </dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-muted-foreground text-xs">
                        {"Remitted"}
                      </dt>
                      <dd className="break-words text-sm font-medium">
                        {formatETB(dc.remittedCash, locale)}
                      </dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-muted-foreground text-xs">
                        {"Variance"}
                      </dt>
                      <dd className="break-words text-sm font-semibold">
                        {formatETB(dc.cashVariance, locale)}
                      </dd>
                    </div>
                  </dl>
                  {dc.status === "SUBMITTED" && canApprove && (
                    <div className="border-t pt-2">
                      <Button
                        size="sm"
                        className="w-full sm:w-auto"
                        disabled={busyId === dc.id}
                        onClick={() => handleApprove(dc.id)}
                      >
                        {"Approve"}
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
