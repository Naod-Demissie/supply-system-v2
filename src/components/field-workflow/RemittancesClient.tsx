"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { verifyCashRemittanceAction } from "@/features/field-workflow/actions";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TableEmptyState } from "@/components/shared/TableEmptyState";
import { StaffAvatar } from "@/components/shared/StaffAvatar";
import { toast } from "sonner";
import { useCalendarPreference } from "@/components/shared/useCalendarPreference";
import { formatDateOnly } from "@/lib/calendar/date-utils";
import { formatETB } from "@/lib/money";

interface RemittanceRow {
  id: string;
  number: string;
  amount: string;
  reference: string | null;
  depositedAt: string;
  status: string;
  submittedBy: { name: string; photoUrl?: string | null };
  bankAccount: { name: string; bankName: string | null };
}

export function RemittancesClient({
  remittances,
  canVerify,
}: {
  remittances: RemittanceRow[];
  canVerify: boolean;
}) {
  const router = useRouter();
  const locale = "en" as "en" | "am";
  const calendarPreference = useCalendarPreference();
  const [busyId, setBusyId] = useState<string | null>(null);

  const handleVerify = async (remittanceId: string, approved: boolean) => {
    setBusyId(remittanceId);
    try {
      const res = await verifyCashRemittanceAction({ remittanceId, approved });
      if (res?.serverError) {
        toast.error(res.serverError);
        return;
      }
      toast.success(approved ? "Remittance verified" : "Remittance rejected");
      router.refresh();
    } catch {
      toast.error("Failed to update remittance");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Card>
      <CardContent className="p-0">
        {remittances.length === 0 ? (
          <TableEmptyState title={"No cash remittances submitted yet."} />
        ) : (
          <>
            <div className="hidden overflow-x-auto rounded-lg border md:block">
              <table className="w-full min-w-[58rem] text-sm">
                <thead className="border-b bg-muted/40 text-left text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">{"Ref #"}</th>
                    <th className="px-4 py-3">{"Date"}</th>
                    <th className="px-4 py-3">{"Submitted By"}</th>
                    <th className="px-4 py-3">{"Bank Account"}</th>
                    <th className="px-4 py-3 text-right">{"Amount"}</th>
                    <th className="px-4 py-3">{"Status"}</th>
                    <th className="px-4 py-3 text-right">
                      {"Action"}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {remittances.map((r) => (
                    <tr key={r.id} className="hover:bg-muted/30">
                      <td className="px-4 py-3 font-medium">
                        {r.number}
                        {r.reference && (
                          <div className="text-muted-foreground text-xs">
                            {`Slip: ${r.reference}`}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {formatDateOnly(new Date(r.depositedAt), {
                          calendar: calendarPreference,
                          locale,
                          style: "short",
                        })}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <StaffAvatar
                            name={r.submittedBy.name}
                            photoUrl={r.submittedBy.photoUrl}
                            size="sm"
                          />
                          <span>{r.submittedBy.name}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        {r.bankAccount.bankName ?? "Bank"} —{" "}
                        {r.bankAccount.name}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold">
                        {formatETB(r.amount, locale)}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="outline">{r.status}</Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex justify-end gap-2">
                          <a
                            href={`/api/sales/remittances/${r.id}/pdf`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex h-8 items-center rounded-md border border-input bg-background px-2.5 text-xs font-medium hover:bg-accent"
                          >
                            PDF
                          </a>
                          {r.status === "PENDING" && canVerify && (
                            <>
                              <Button
                                size="sm"
                                disabled={busyId === r.id}
                                onClick={() => handleVerify(r.id, true)}
                              >
                                {"Verify"}
                              </Button>
                              <Button
                                size="sm"
                                variant="destructive"
                                disabled={busyId === r.id}
                                onClick={() => handleVerify(r.id, false)}
                              >
                                {"Reject"}
                              </Button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="space-y-3 p-3 md:hidden">
              {remittances.map((r) => (
                <div
                  key={r.id}
                  className="space-y-3 rounded-lg border bg-card p-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="break-all font-semibold">{r.number}</p>
                      {r.reference && (
                        <p className="text-muted-foreground mt-1 break-words text-xs">
                          {`Slip: ${r.reference}`}
                        </p>
                      )}
                      <p className="text-muted-foreground mt-1 text-xs">
                        {formatDateOnly(new Date(r.depositedAt), {
                          calendar: calendarPreference,
                          locale,
                          style: "short",
                        })}
                      </p>
                    </div>
                    <Badge variant="outline">{r.status}</Badge>
                  </div>
                  <dl className="grid gap-2 border-t pt-2 text-sm sm:grid-cols-2">
                    <div className="min-w-0">
                      <dt className="text-muted-foreground text-xs">
                        {"Submitted By"}
                      </dt>
                      <dd className="flex items-center gap-2 break-words font-medium">
                        <StaffAvatar
                          name={r.submittedBy.name}
                          photoUrl={r.submittedBy.photoUrl}
                          size="xs"
                        />
                        <span>{r.submittedBy.name}</span>
                      </dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-muted-foreground text-xs">
                        {"Bank Account"}
                      </dt>
                      <dd className="break-words font-medium">
                        {r.bankAccount.bankName ?? "Bank"} —{" "}
                        {r.bankAccount.name}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground text-xs">
                        {"Amount"}
                      </dt>
                      <dd className="font-semibold">
                        {formatETB(r.amount, locale)}
                      </dd>
                    </div>
                  </dl>
                  {r.status === "PENDING" && canVerify && (
                    <div className="flex flex-col gap-2 border-t pt-2 sm:flex-row sm:justify-end">
                      <Button
                        size="sm"
                        disabled={busyId === r.id}
                        onClick={() => handleVerify(r.id, true)}
                      >
                        {"Verify"}
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        disabled={busyId === r.id}
                        onClick={() => handleVerify(r.id, false)}
                      >
                        {"Reject"}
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
