"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  checkInFieldDayAction,
  checkOutFieldDayAction,
} from "@/features/field/actions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { TableEmptyState } from "@/components/shared/TableEmptyState";
import { toast } from "sonner";
import {
  MapPin,
  LogIn,
  LogOut,
  PlusCircle,
  Wallet,
  Activity,
  Landmark,
  CheckSquare,
  AlertCircle,
  DollarSign,
  ArrowRight,
  Navigation,
  RotateCcw,
  PackagePlus,
} from "lucide-react";
import {
  formatFieldMoney,
  signedFieldMoneyToCents,
} from "@/features/field/sale-totals";

type GpsStatus = "off" | "waiting" | "active" | "paused" | "offline";

interface ScreenWakeLock {
  release: () => Promise<void>;
}

type NavigatorWithWakeLock = Omit<Navigator, "wakeLock"> & {
  wakeLock?: {
    request: (type: "screen") => Promise<ScreenWakeLock>;
  };
};

function distanceMeters(
  first: GeolocationPosition,
  second: GeolocationPosition
): number {
  const radians = (degrees: number) => (degrees * Math.PI) / 180;
  const latitudeDifference = radians(
    second.coords.latitude - first.coords.latitude
  );
  const longitudeDifference = radians(
    second.coords.longitude - first.coords.longitude
  );
  const value =
    Math.sin(latitudeDifference / 2) ** 2 +
    Math.cos(radians(first.coords.latitude)) *
      Math.cos(radians(second.coords.latitude)) *
      Math.sin(longitudeDifference / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value));
}

interface SalesDashboardProps {
  fieldDay: {
    id: string;
    status: string;
    distanceMeters: number;
    visits: Array<{
      id: string;
      outcome: string | null;
      customer: { id: string; businessName: string; phone: string };
    }>;
    dayCloseStatus: string | null;
  } | null;
  vanName: string | null;
  pendingIssues: number;
  pendingReturns: number;
  rejectedRemittances: number;
  pendingRemittances: number;
  todaySalesTotal: string;
  todaySalesCount: number;
  cashHeld: string;
  pingIntervalSeconds?: number;
}

export function SalesDashboard({
  fieldDay,
  vanName,
  pendingIssues,
  pendingReturns,
  rejectedRemittances,
  pendingRemittances,
  todaySalesTotal,
  todaySalesCount,
  cashHeld,
  pingIntervalSeconds = 20,
}: SalesDashboardProps) {
  const locale = "en";
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [gpsStatus, setGpsStatus] = useState<GpsStatus>("waiting");
  const wakeLockRef = useRef<ScreenWakeLock | null>(null);
  const supportsGeolocation = useSyncExternalStore(
    () => () => undefined,
    () => "geolocation" in navigator,
    () => false
  );
  const cashHeldCents = signedFieldMoneyToCents(cashHeld);
  const activeFieldDayId =
    fieldDay?.status === "ACTIVE" ? fieldDay.id : null;
  const dayCloseDue =
    fieldDay?.status === "COMPLETED" &&
    fieldDay.dayCloseStatus !== "SUBMITTED" &&
    fieldDay.dayCloseStatus !== "APPROVED";
  const remittanceDue = cashHeldCents > 0 && pendingRemittances === 0;
  const visibleGpsStatus = activeFieldDayId
    ? !supportsGeolocation
      ? "paused"
      : gpsStatus === "off"
      ? "waiting"
      : gpsStatus
    : "off";
  const gpsLabel =
    visibleGpsStatus === "active"
      ? "Tracking on"
      : visibleGpsStatus === "waiting"
        ? "Waiting for GPS"
        : visibleGpsStatus === "paused"
          ? "GPS paused"
          : visibleGpsStatus === "offline"
            ? "GPS unavailable"
            : "Off duty";

  useEffect(() => {
    if (!activeFieldDayId || !supportsGeolocation) return;

    let cancelled = false;
    let latestPosition: GeolocationPosition | null = null;
    let lastSentPosition: GeolocationPosition | null = null;
    let lastSentAt = 0;
    let sending = false;
    const intervalMilliseconds = Math.max(5, pingIntervalSeconds) * 1000;

    const sendPing = async (position: GeolocationPosition) => {
      if (cancelled || sending || position.coords.accuracy > 100) return;
      sending = true;
      try {
        const response = await fetch("/api/tracking/ping", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            pings: [
              {
                lat: position.coords.latitude,
                lng: position.coords.longitude,
                accuracy: position.coords.accuracy,
                speed: position.coords.speed,
                heading: position.coords.heading,
                recordedAt: new Date(position.timestamp).toISOString(),
              },
            ],
          }),
          keepalive: true,
        });
        if (!response.ok) {
          throw new Error(
            `Tracking ping failed with status ${response.status}`
          );
        }
        lastSentAt = Date.now();
        lastSentPosition = position;
        if (!cancelled) setGpsStatus("active");
      } catch (error) {
        console.error("Sales location ping failed", error);
        if (!cancelled) setGpsStatus("offline");
      } finally {
        sending = false;
      }
    };

    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        latestPosition = position;
        if (position.coords.accuracy > 100) {
          setGpsStatus("paused");
          return;
        }
        if (lastSentAt === 0) setGpsStatus("waiting");
        const movedEnough =
          lastSentPosition !== null &&
          distanceMeters(lastSentPosition, position) >= 25;
        if (lastSentAt === 0 || movedEnough) void sendPing(position);
      },
      (error) => {
        console.error("Sales geolocation failed", error);
        setGpsStatus(
          error.code === error.PERMISSION_DENIED ? "paused" : "offline"
        );
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 }
    );
    const timer = window.setInterval(() => {
      if (
        latestPosition &&
        latestPosition.coords.accuracy <= 100 &&
        Date.now() - lastSentAt >= intervalMilliseconds
      ) {
        void sendPing(latestPosition);
      }
    }, intervalMilliseconds);

    const acquireWakeLock = async () => {
      if (document.visibilityState !== "visible" || wakeLockRef.current) return;
      const wakeLock = (navigator as NavigatorWithWakeLock).wakeLock;
      if (!wakeLock) return;
      try {
        wakeLockRef.current = await wakeLock.request("screen");
      } catch (error) {
        console.error("Sales screen wake lock request failed", error);
      }
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void acquireWakeLock();
      } else {
        const currentLock = wakeLockRef.current;
        wakeLockRef.current = null;
        if (currentLock) void currentLock.release();
      }
    };
    void acquireWakeLock();
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      cancelled = true;
      navigator.geolocation.clearWatch(watchId);
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      const currentLock = wakeLockRef.current;
      wakeLockRef.current = null;
      if (currentLock) void currentLock.release();
    };
  }, [activeFieldDayId, pingIntervalSeconds, supportsGeolocation]);

  const getCoords = (
    required: boolean
  ): Promise<{ lat?: number; lng?: number }> =>
    new Promise((resolve, reject) => {
      if (!("geolocation" in navigator)) {
        if (required) reject(new Error("Geolocation is not available"));
        else resolve({});
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) =>
          resolve({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
          }),
        (error) => {
          if (required) reject(error);
          else resolve({});
        },
        { enableHighAccuracy: true, timeout: 15000 }
      );
    });

  const handleCheckIn = async () => {
    setBusy(true);
    try {
      const coords = await getCoords(true);
      if (coords.lat === undefined || coords.lng === undefined) {
        throw new Error("GPS coordinates are required");
      }
      const res = await checkInFieldDayAction({
        lat: coords.lat,
        lng: coords.lng,
      });
      if (res?.serverError) {
        toast.error(res.serverError);
        return;
      }
      setGpsStatus("waiting");
      toast.success("Checked in for today");
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error &&
          (error.message === "Geolocation is not available" ||
            error.message === "GPS coordinates are required")
          ? "Allow location access and make sure GPS is available to check in."
          : "Could not check in. Please try again."
      );
    } finally {
      setBusy(false);
    }
  };

  const handleCheckOut = async () => {
    if (!fieldDay) return;
    setBusy(true);
    try {
      const coords = await getCoords(false);
      const res = await checkOutFieldDayAction({
        fieldDayId: fieldDay.id,
        ...coords,
      });
      if (res?.serverError) {
        toast.error(res.serverError);
        return;
      }
      setGpsStatus("off");
      toast.success("Checked out for today");
      router.refresh();
    } catch {
      toast.error("Could not check out. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const hasPendingActions =
    pendingIssues > 0 ||
    pendingReturns > 0 ||
    rejectedRemittances > 0 ||
    pendingRemittances > 0 ||
    remittanceDue ||
    dayCloseDue;

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-muted-foreground text-xs font-semibold uppercase">
              {"Sales"}
            </CardTitle>
            <DollarSign className="text-muted-foreground h-4 w-4" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">ETB {todaySalesTotal}</div>
            <p className="text-muted-foreground mt-1 text-xs">
              {todaySalesCount} {"Today".toLowerCase()}
            </p>
          </CardContent>
        </Card>

        <Card className="shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-muted-foreground text-xs font-semibold uppercase">
              {"Cash in custody"}
            </CardTitle>
            <Wallet className="text-muted-foreground h-4 w-4" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              ETB {formatFieldMoney(cashHeldCents, locale)}
            </div>
            <Link
              href="/sales/remittances/submit"
              className="text-primary mt-1 flex items-center gap-1 text-xs hover:underline"
            >
              <span>{"Submit remittance"}</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          </CardContent>
        </Card>

        <Card className="shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-muted-foreground text-xs font-semibold uppercase">
              {"Visits"}
            </CardTitle>
            <MapPin className="text-muted-foreground h-4 w-4" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {fieldDay?.visits.length ?? 0}
            </div>
            <Link
              href="/customers"
              className="text-primary mt-1 flex items-center gap-1 text-xs hover:underline"
            >
              <span>{"Route customers"}</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          </CardContent>
        </Card>

        <Card className="shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-muted-foreground text-xs font-semibold uppercase">
              {"Distance"}
            </CardTitle>
            <Navigation className="text-muted-foreground h-4 w-4" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {((fieldDay?.distanceMeters ?? 0) / 1000).toFixed(1)} km
            </div>
            <p className="text-muted-foreground mt-1 truncate text-xs">
              {vanName ?? "No van assigned"}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Quick Action Bar */}
      <div className="flex flex-col flex-wrap items-center gap-2.5 sm:flex-row">
        <Link
          href="/sales/new"
          className={buttonVariants({
            size: "sm",
            className:
              "w-full justify-center text-xs font-semibold shadow-xs sm:w-auto",
          })}
        >
          <PlusCircle className="mr-1.5 h-3.5 w-3.5" />
          <span>{"New sale"}</span>
        </Link>
        <Link
          href="/sales/collections/new"
          className={buttonVariants({
            variant: "outline",
            size: "sm",
            className:
              "border-primary/60 bg-card text-foreground hover:border-primary hover:bg-primary/10 w-full justify-center text-xs font-semibold shadow-xs sm:w-auto",
          })}
        >
          <Wallet className="text-muted-foreground mr-1.5 h-3.5 w-3.5" />
          <span>{"Collect payment"}</span>
        </Link>
        <Link
          href="/sales/day-close"
          className={buttonVariants({
            variant: "outline",
            size: "sm",
            className:
              "border-primary/60 bg-card text-foreground hover:border-primary hover:bg-primary/10 w-full justify-center text-xs font-semibold shadow-xs sm:w-auto",
          })}
        >
          <CheckSquare className="text-muted-foreground mr-1.5 h-3.5 w-3.5" />
          <span>{"Day close"}</span>
        </Link>
        <Link
          href="/sales/remittances/submit"
          className={buttonVariants({
            variant: "outline",
            size: "sm",
            className:
              "border-primary/60 bg-card text-foreground hover:border-primary hover:bg-primary/10 w-full justify-center text-xs font-semibold shadow-xs sm:w-auto",
          })}
        >
          <Landmark className="text-muted-foreground mr-1.5 h-3.5 w-3.5" />
          <span>{"Submit remittance"}</span>
        </Link>
        <Link
          href="/sales/returns/new"
          className={buttonVariants({
            variant: "outline",
            size: "sm",
            className:
              "border-primary/60 bg-card text-foreground hover:border-primary hover:bg-primary/10 w-full justify-center text-xs font-semibold shadow-xs sm:w-auto",
          })}
        >
          <RotateCcw className="text-muted-foreground mr-1.5 h-3.5 w-3.5" />
          <span>{"New return"}</span>
        </Link>
        <Link
          href="/sales/requests/new"
          className={buttonVariants({
            variant: "outline",
            size: "sm",
            className:
              "border-primary/60 bg-card text-foreground hover:border-primary hover:bg-primary/10 w-full justify-center text-xs font-semibold shadow-xs sm:w-auto",
          })}
        >
          <PackagePlus className="text-muted-foreground mr-1.5 h-3.5 w-3.5" />
          <span>{"Request stock"}</span>
        </Link>
      </div>

      {/* Field Day Status */}
      <Card className="shadow-sm">
        <CardContent className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center">
          <div className="flex min-w-0 items-start gap-3 sm:items-center">
            <div className="text-muted-foreground shrink-0 p-2">
              <MapPin className="h-5 w-5" />
            </div>
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-semibold">{"Field day"}</p>
                {fieldDay?.status === "ACTIVE" && (
                  <Badge
                    variant="outline"
                    aria-live="polite"
                    className={
                      visibleGpsStatus === "active"
                        ? "border-primary/30 bg-primary/10 text-primary text-[11px]"
                        : visibleGpsStatus === "offline" ||
                            visibleGpsStatus === "paused"
                          ? "border-destructive/30 bg-destructive/10 text-destructive text-[11px]"
                          : "text-[11px]"
                    }
                  >
                    <Activity className="mr-1 h-3 w-3" />
                    {gpsLabel}
                  </Badge>
                )}
                {fieldDay && fieldDay.status !== "ACTIVE" && (
                  <Badge variant="secondary" className="text-[11px]">
                    {"Completed"}
                  </Badge>
                )}
              </div>
              <p className="text-muted-foreground truncate text-xs">
                {vanName ?? "No van assigned"}
                {fieldDay?.status === "ACTIVE"
                  ? ` • ${"Location is collected only while checked in."}`
                  : ""}
              </p>
            </div>
          </div>

          {!fieldDay ? (
            <Button
              onClick={handleCheckIn}
              disabled={busy}
              size="sm"
              className="w-full shrink-0 text-xs font-semibold shadow-xs sm:w-auto"
            >
              <LogIn className="mr-1.5 h-3.5 w-3.5" />
              {busy ? "Getting location…" : "Check in"}
            </Button>
          ) : fieldDay.status === "ACTIVE" ? (
            <Button
              onClick={handleCheckOut}
              disabled={busy}
              variant="outline"
              size="sm"
              className="border-primary/60 bg-card text-foreground hover:border-primary hover:bg-primary/10 w-full shrink-0 text-xs font-semibold shadow-xs sm:w-auto"
            >
              <LogOut className="text-muted-foreground mr-1.5 h-3.5 w-3.5" />
              {"Check out"}
            </Button>
          ) : null}
        </CardContent>
      </Card>

      {(hasPendingActions || fieldDay) && (
        <div
          className={
            hasPendingActions && fieldDay
              ? "grid grid-cols-1 gap-6 lg:grid-cols-2"
              : "grid grid-cols-1 gap-6"
          }
        >
          {hasPendingActions && (
            <Card className="shadow-sm">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-sm font-semibold">
                  <AlertCircle className="text-muted-foreground h-4 w-4" />
                  {"Needs your attention"}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {pendingIssues > 0 && (
                  <PendingAction
                    href="/inventory/issues"
                    label={((pendingIssues) === 1 ? `${pendingIssues} stock issue to confirm` : `${pendingIssues} stock issues to confirm`)}
                  />
                )}
                {pendingReturns > 0 && (
                  <PendingAction
                    href="/inventory/returns"
                    label={((pendingReturns) === 1 ? `${pendingReturns} stock return to acknowledge` : `${pendingReturns} stock returns to acknowledge`)}
                  />
                )}
                {rejectedRemittances > 0 && (
                  <PendingAction
                    href="/sales/remittances/submit"
                    label={((rejectedRemittances) === 1 ? `${rejectedRemittances} remittance needs attention` : `${rejectedRemittances} remittances need attention`)}
                  />
                )}
                {pendingRemittances > 0 && (
                  <PendingAction
                    href="/sales/remittances/submit"
                    label={((pendingRemittances) === 1 ? `${pendingRemittances} remittance pending review` : `${pendingRemittances} remittances pending review`)}
                  />
                )}
                {remittanceDue && (
                  <PendingAction
                    href="/sales/remittances/submit"
                    label={`Submit cash remittance (ETB ${formatFieldMoney(cashHeldCents, locale)})`}
                  />
                )}
                {dayCloseDue && (
                  <PendingAction
                    href="/sales/day-close"
                    label={"Submit today’s day close"}
                  />
                )}
              </CardContent>
            </Card>
          )}

          {fieldDay && (
            <Card className="shadow-sm">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-semibold">
                  {"Today’s visits"}
                </CardTitle>
                <Link
                  href="/customers"
                  className={buttonVariants({
                    variant: "ghost",
                    size: "sm",
                    className: "text-xs",
                  })}
                >
                  <span>{"Route customers"}</span>
                  <ArrowRight className="ml-1 h-3 w-3" />
                </Link>
              </CardHeader>
              <CardContent className="divide-y">
                {fieldDay.visits.length === 0 ? (
                  <TableEmptyState />
                ) : (
                  fieldDay.visits.map((v) => (
                    <Link
                      key={v.id}
                      href={`/sales/visits/${v.id}`}
                      className="flex items-center justify-between py-2.5 text-sm hover:underline"
                    >
                      <span className="flex items-center gap-2 font-medium">
                        <MapPin className="text-muted-foreground h-4 w-4" />
                        {v.customer.businessName}
                      </span>
                      <Badge variant="outline" className="text-[11px]">
                        {v.outcome ?? "Open"}
                      </Badge>
                    </Link>
                  ))
                )}
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}

function PendingAction({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="hover:bg-muted/50 flex items-center justify-between gap-3 rounded-md border px-3 py-2.5 text-sm font-medium transition-colors"
    >
      <span>{label}</span>
      <ArrowRight className="text-muted-foreground h-3.5 w-3.5 shrink-0" />
    </Link>
  );
}
