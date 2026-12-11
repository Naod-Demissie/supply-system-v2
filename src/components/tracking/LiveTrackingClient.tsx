"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useState } from "react";
import { MapPin, RefreshCw } from "lucide-react";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button, buttonVariants } from "@/components/ui/button";
import { TableEmptyState } from "@/components/shared/TableEmptyState";
import { TableFilterToolbar } from "@/components/shared/TableFilterToolbar";
import { TableSelectFilter } from "@/components/shared/TableSelectFilter";
import type { LiveRepPin, LiveSalePin } from "./LiveMapCanvas";

const LiveMapCanvas = dynamic(
  () => import("./LiveMapCanvas").then((m) => m.LiveMapCanvas),
  { ssr: false, loading: () => <div className="h-[440px] rounded-lg border bg-muted/40" /> }
);

type StatusFilter = "ALL" | "ACTIVE" | "COMPLETED" | "OFF_DUTY";

const STALE_THRESHOLD_MS = 15 * 60 * 1000;

function getInitials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] ?? "")
    .join("")
    .toUpperCase();
}

function isStale(status: string, lastPingAt?: string | null): boolean {
  if (status !== "ACTIVE" || !lastPingAt) return false;
  const ts = new Date(lastPingAt).getTime();
  if (Number.isNaN(ts)) return false;
  return Date.now() - ts > STALE_THRESHOLD_MS;
}

function formatRelativePing(lastPingAt: string): string {
  const ts = new Date(lastPingAt).getTime();
  if (Number.isNaN(ts)) return "";
  const diffMin = Math.max(0, Math.floor((Date.now() - ts) / 60000));
  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHours = Math.floor(diffMin / 60);
  return `${diffHours}h ago`;
}

export function LiveTrackingClient({ tileUrl }: { tileUrl: string }) {
  const [reps, setReps] = useState<LiveRepPin[]>([]);
  const [sales, setSales] = useState<LiveSalePin[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(false);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<Date | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedRepId, setSelectedRepId] = useState<string | null>(null);
  const [focusTrigger, setFocusTrigger] = useState(0);

  const fetchReps = useCallback(async () => {
    try {
      const res = await fetch("/api/tracking/live");
      if (!res.ok) {
        setError(true);
        return;
      }
      const json = (await res.json()) as { reps?: LiveRepPin[]; sales?: LiveSalePin[] };
      if (json.reps) {
        setReps(json.reps);
        setSales(json.sales ?? []);
        setLastUpdatedAt(new Date());
        setError(false);
      }
    } catch {
      setError(true);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const handleManualRefresh = () => {
    setRefreshing(true);
    void fetchReps();
  };

  useEffect(() => {
    let cancelled = false;
    const poll = async () => {
      try {
        const res = await fetch("/api/tracking/live");
        if (!res.ok) {
          if (!cancelled) setError(true);
          return;
        }
        const json = (await res.json()) as { reps?: LiveRepPin[]; sales?: LiveSalePin[] };
        if (!cancelled && json.reps) {
          setReps(json.reps);
          setSales(json.sales ?? []);
          setLastUpdatedAt(new Date());
          setError(false);
        }
      } catch {
        if (!cancelled) setError(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void poll();
    const timer = setInterval(() => {
      void poll();
    }, 30000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, []);

  const counts = useMemo(() => {
    let active = 0;
    let completed = 0;
    let offDuty = 0;
    for (const r of reps) {
      if (r.status === "ACTIVE") active += 1;
      else if (r.status === "COMPLETED") completed += 1;
      else offDuty += 1;
    }
    return { all: reps.length, active, completed, offDuty };
  }, [reps]);

  const filteredReps = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return reps.filter((r) => {
      if (statusFilter !== "ALL" && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        (r.vanName?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [reps, statusFilter, searchQuery]);

  const filteredSales = useMemo(() => {
    const visibleRepIds = new Set(filteredReps.map((r) => r.userId));
    return sales.filter((s) => visibleRepIds.has(s.soldById));
  }, [sales, filteredReps]);
  const handleFocusRep = (userId: string) => {
    setSelectedRepId(userId);
    setFocusTrigger((n) => n + 1);
  };

  const hasActiveFilter = statusFilter !== "ALL" || searchQuery.trim().length > 0;
  const resetFilters = () => {
    setStatusFilter("ALL");
    setSearchQuery("");
  };

  return (
    <div className="space-y-6">
      <TableFilterToolbar
        search={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Search rep or van..."
        isFiltered={hasActiveFilter}
        onReset={resetFilters}
        isLoading={refreshing}
        actionComponent={
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center sm:gap-3">
            {lastUpdatedAt ? (
              <span className="text-muted-foreground text-xs whitespace-nowrap">
                {`Updated ${lastUpdatedAt.toLocaleTimeString()}`}
              </span>
            ) : null}
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={refreshing}
              onClick={handleManualRefresh}
              className="w-full sm:w-auto"
            >
              <RefreshCw
                className={`mr-1.5 size-3.5 ${refreshing ? "animate-spin" : ""}`}
              />
              {"Refresh"}
            </Button>
          </div>
        }
      >
        <TableSelectFilter
          label="Status"
          value={statusFilter}
          options={[
            { value: "ALL", label: `All (${counts.all})` },
            { value: "ACTIVE", label: `Active (${counts.active})` },
            { value: "COMPLETED", label: `Completed (${counts.completed})` },
            { value: "OFF_DUTY", label: `Off Duty (${counts.offDuty})` },
          ]}
          onValueChange={(v) => setStatusFilter((v as StatusFilter) || "ALL")}
        />
      </TableFilterToolbar>

      {error ? (
        <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          {"Could not refresh live tracking data."}
        </div>
      ) : null}

      <LiveMapCanvas
        reps={filteredReps}
        sales={filteredSales}
        tileUrl={tileUrl}
        selectedRepId={selectedRepId}
        focusTrigger={focusTrigger}
      />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            {`Sales Representatives (${filteredReps.length})`}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground">{"Loading field activity..."}</p>
          ) : reps.length === 0 ? (
            <TableEmptyState title={"No active sales representatives found."} />
          ) : filteredReps.length === 0 ? (
            <TableEmptyState title={"No sales representatives match your filters."} />
          ) : (
            <div className="divide-y text-sm">
              {filteredReps.map((r) => {
                const hasLocation = typeof r.lat === "number" && typeof r.lng === "number";
                const stale = isStale(r.status, r.lastPingAt);
                const isSelected = selectedRepId === r.userId;

                return (
                  <div
                    key={r.userId}
                    className={`flex flex-col gap-3 py-3 transition-colors sm:flex-row sm:items-center sm:justify-between ${
                      isSelected ? "bg-muted/40 -mx-2 rounded-md px-2" : ""
                    }`}
                  >
                    <div className="flex min-w-0 items-start justify-between gap-3 sm:items-center">
                      <div className="flex min-w-0 items-center gap-3">
                        <Avatar className="size-10 shrink-0">
                          <AvatarImage src={r.photoUrl ?? undefined} alt={r.name} />
                          <AvatarFallback>{getInitials(r.name)}</AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <p className="font-medium">
                            {r.name}
                            {r.vanName ? (
                              <span className="ml-2 text-xs font-normal text-muted-foreground">
                                • {r.vanName}
                              </span>
                            ) : null}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {"Visits"}: {r.visitsCount} • {"Sales"}: {r.salesCount} •{" "}
                            {(r.distanceMeters / 1000).toFixed(1)} km
                            {r.lastPingAt
                              ? ` • ${"Last ping"}: ${formatRelativePing(r.lastPingAt)}`
                              : ` • ${"No GPS location yet"}`}
                          </p>
                        </div>
                      </div>
                      <Badge
                        variant={r.status === "ACTIVE" ? "default" : "outline"}
                        className={`shrink-0 sm:hidden ${
                          r.status === "ACTIVE"
                            ? stale
                              ? "bg-amber-500 text-white hover:bg-amber-500"
                              : "bg-emerald-600 text-white hover:bg-emerald-600"
                            : r.status === "COMPLETED"
                            ? "border-blue-500/40 text-blue-600 dark:text-blue-400"
                            : "text-muted-foreground"
                        }`}
                      >
                        {r.status === "ACTIVE"
                          ? stale
                            ? "Stale GPS"
                            : "Active"
                          : r.status === "COMPLETED"
                          ? "Completed"
                          : "Off Duty"}
                      </Badge>
                    </div>
                    <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
                      <Badge
                        variant={r.status === "ACTIVE" ? "default" : "outline"}
                        className={`hidden sm:inline-flex ${
                          r.status === "ACTIVE"
                            ? stale
                              ? "bg-amber-500 text-white hover:bg-amber-500"
                              : "bg-emerald-600 text-white hover:bg-emerald-600"
                            : r.status === "COMPLETED"
                            ? "border-blue-500/40 text-blue-600 dark:text-blue-400"
                            : "text-muted-foreground"
                        }`}
                      >
                        {r.status === "ACTIVE"
                          ? stale
                            ? "Stale GPS"
                            : "Active"
                          : r.status === "COMPLETED"
                          ? "Completed"
                          : "Off Duty"}
                      </Badge>
                      {hasLocation ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => handleFocusRep(r.userId)}
                          className="w-full sm:w-auto"
                        >
                          <MapPin className="mr-1 size-3.5" />
                          {"Locate on map"}
                        </Button>
                      ) : null}
                      <Link
                        href={`/tracking/${r.userId}`}
                        className={buttonVariants({
                          size: "sm",
                          variant: "outline",
                          className: "w-full sm:w-auto",
                        })}
                      >
                        {"Route Playback"}
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
