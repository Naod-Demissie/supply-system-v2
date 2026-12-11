"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { DatePicker } from "@/components/shared/DatePicker";
import { RecordPageHeader } from "@/components/shared/RecordPageHeader";
import { TableEmptyState } from "@/components/shared/TableEmptyState";
import type { RoutePlaybackData } from "./RoutePlaybackCanvas";

const RoutePlaybackCanvas = dynamic(
  () => import("./RoutePlaybackCanvas").then((m) => m.RoutePlaybackCanvas),
  { ssr: false, loading: () => <div className="h-[420px] rounded-lg border bg-muted/40" /> }
);

export function RoutePlaybackClient({
  userId,
  userName,
  tileUrl,
}: {
  userId: string;
  userName: string;
  tileUrl: string;
}) {
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [data, setData] = useState<
    (RoutePlaybackData & { distanceMeters: number; status: string }) | null
  >(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetch(`/api/tracking/route?userId=${encodeURIComponent(userId)}&date=${date}`)
      .then((r) => r.json())
      .then((json) => {
        if (!cancelled) setData(json.fieldDay ?? null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [userId, date]);

  return (
    <div className="space-y-4">
      <RecordPageHeader
        backHref="/tracking"
        backLabel="Back to Live Tracking"
        actions={
          <DatePicker
            value={date}
            onChange={setDate}
            className="w-full sm:w-44"
            triggerClassName="sm:w-44"
          />
        }
      >
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Route Playback — {userName}
          </h1>
          <p className="text-sm text-muted-foreground">
            {data
              ? `${(data.distanceMeters / 1000).toFixed(1)} km • ${data.pings.length} GPS pings • ${data.visits.length} visits • ${(data.sales ?? []).length} sales`
              : "Select a date to view route"}
          </p>
        </div>
      </RecordPageHeader>

      {loading ? (
        <div className="h-[420px] rounded-lg border bg-muted/40" />
      ) : !data ? (
        <Card>
          <CardContent>
            <TableEmptyState title={`No field day recorded for ${date}.`} />
          </CardContent>
        </Card>
      ) : (
        <>
          <RoutePlaybackCanvas data={data} tileUrl={tileUrl} />
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Customer Visits</CardTitle>
            </CardHeader>
            <CardContent className="divide-y text-sm">
              {data.visits.length === 0 ? (
                <TableEmptyState title="No visits logged." />
              ) : (
                data.visits.map((v) => (
                  <div key={v.id} className="flex items-center justify-between py-2">
                    <div>
                      <p className="font-medium">{v.customerName}</p>
                      <p className="text-xs text-muted-foreground">
                        {new Date(v.checkInAt).toLocaleTimeString()}
                      </p>
                    </div>
                    <Badge variant="outline">{v.outcome ?? "OPEN"}</Badge>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Pinned Sales</CardTitle>
            </CardHeader>
            <CardContent className="divide-y text-sm">
              {(data.sales ?? []).length === 0 ? (
                <TableEmptyState title="No sales recorded." />
              ) : (
                (data.sales ?? []).map((s) => (
                  <div key={s.id} className="flex items-center justify-between py-2">
                    <div>
                      <p className="font-medium">
                        {s.number} • {s.customerName}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {new Date(s.soldAt).toLocaleTimeString()}
                        {s.lat != null && s.lng != null
                          ? ` • ${s.lat.toFixed(5)}, ${s.lng.toFixed(5)}`
                          : " • No GPS pin"}
                      </p>
                    </div>
                    <Badge variant="outline">
                      {`ETB ${Number(s.total).toLocaleString("en-US", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}`}
                    </Badge>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
