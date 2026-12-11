"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useMemo, useRef } from "react";
import type L from "leaflet";
import { latLngBounds } from "leaflet";
import { MapContainer, TileLayer, CircleMarker, Popup, useMap } from "react-leaflet";
import { Phone, Route } from "lucide-react";
import Link from "next/link";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

export interface LiveRepPin {
  userId: string;
  name: string;
  photoUrl?: string | null;
  phone?: string | null;
  vanName?: string | null;
  status: string;
  lastPingAt?: string | null;
  lat: number | null;
  lng: number | null;
  distanceMeters: number;
  visitsCount: number;
  salesCount: number;
}

export interface LiveSalePin {
  id: string;
  number: string;
  customerName: string;
  soldById: string;
  soldByName: string;
  total: string;
  paymentMethod: string;
  soldAt: string;
  lat: number;
  lng: number;
}

type ValidRepPin = LiveRepPin & { lat: number; lng: number };

const STALE_THRESHOLD_MS = 15 * 60 * 1000;

export function isRepPingStale(status: string, lastPingAt?: string | null): boolean {
  if (status !== "ACTIVE" || !lastPingAt) return false;
  const ts = new Date(lastPingAt).getTime();
  if (Number.isNaN(ts)) return false;
  return Date.now() - ts > STALE_THRESHOLD_MS;
}

function getInitials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] ?? "")
    .join("")
    .toUpperCase();
}

function getPinStyle(status: string, stale: boolean) {
  if (status === "ACTIVE") {
    return stale
      ? { color: "#B45309", fillColor: "#F59E0B", fillOpacity: 0.9 }
      : { color: "#047857", fillColor: "#10B981", fillOpacity: 0.9 };
  }
  if (status === "COMPLETED") {
    return { color: "#1D4ED8", fillColor: "#3B82F6", fillOpacity: 0.85 };
  }
  return { color: "#334155", fillColor: "#64748B", fillOpacity: 0.8 };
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

function MapViewportController({
  validReps,
  selectedRepId,
  focusTrigger,
  markerRefs,
}: {
  validReps: ValidRepPin[];
  selectedRepId?: string | null;
  focusTrigger?: number;
  markerRefs: React.MutableRefObject<Record<string, L.CircleMarker | null>>;
}) {
  const map = useMap();
  const hasFittedInitial = useRef(false);

  const repIdsKey = useMemo(
    () => validReps.map((r) => r.userId).join(","),
    [validReps]
  );

  useEffect(() => {
    if (validReps.length === 0) return;
    if (hasFittedInitial.current) return;
    hasFittedInitial.current = true;

    if (validReps.length === 1) {
      map.setView([validReps[0].lat, validReps[0].lng], 14);
      return;
    }

    const bounds = latLngBounds(validReps.map((r) => [r.lat, r.lng] as [number, number]));
    map.fitBounds(bounds, { padding: [40, 40], maxZoom: 15 });
  }, [map, repIdsKey, validReps]);

  useEffect(() => {
    if (!selectedRepId) return;
    const target = validReps.find((r) => r.userId === selectedRepId);
    if (!target) return;

    map.flyTo([target.lat, target.lng], Math.max(map.getZoom(), 15), {
      duration: 0.5,
    });
    const marker = markerRefs.current[target.userId];
    if (marker) {
      marker.openPopup();
    }
  }, [map, selectedRepId, focusTrigger, validReps, markerRefs]);

  return null;
}

export function LiveMapCanvas({
  reps,
  sales = [],
  tileUrl,
  selectedRepId,
  focusTrigger,
}: {
  reps: LiveRepPin[];
  sales?: LiveSalePin[];
  tileUrl: string;
  selectedRepId?: string | null;
  focusTrigger?: number;
}) {
  const markerRefs = useRef<Record<string, L.CircleMarker | null>>({});

  const validReps = useMemo(
    () =>
      reps.filter(
        (r): r is ValidRepPin =>
          typeof r.lat === "number" && typeof r.lng === "number"
      ),
    [reps]
  );

  const center: [number, number] =
    validReps.length > 0 ? [validReps[0].lat, validReps[0].lng] : [9.0192, 38.7525];

  return (
    <div className="relative">
      <MapContainer
        center={center}
        zoom={12}
        className="z-10 h-[440px] w-full rounded-lg border"
      >
        <TileLayer
          attribution="&copy; OpenStreetMap contributors"
          url={tileUrl}
        />
        <MapViewportController
          validReps={validReps}
          selectedRepId={selectedRepId}
          focusTrigger={focusTrigger}
          markerRefs={markerRefs}
        />
        {validReps.map((r) => {
          const stale = isRepPingStale(r.status, r.lastPingAt);
          const statusLabel =
            r.status === "ACTIVE"
              ? stale
                ? "Stale GPS"
                : "Active"
              : r.status === "COMPLETED"
              ? "Completed"
              : "Off Duty";

          return (
            <CircleMarker
              key={r.userId}
              ref={(el) => {
                markerRefs.current[r.userId] = el;
              }}
              center={[r.lat, r.lng]}
              radius={9}
              pathOptions={getPinStyle(r.status, stale)}
            >
              <Popup>
                <div className="min-w-[205px] space-y-2 text-xs">
                  <div className="flex items-start gap-2.5">
                    <Avatar className="size-10 shrink-0">
                      <AvatarImage src={r.photoUrl ?? undefined} alt={r.name} />
                      <AvatarFallback>{getInitials(r.name)}</AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 space-y-0.5">
                      <div className="font-bold leading-tight">{r.name}</div>
                      {r.vanName ? (
                        <div className="truncate text-[11px] text-muted-foreground">
                          {r.vanName}
                        </div>
                      ) : null}
                      <div className="text-[11px] font-medium">{statusLabel}</div>
                    </div>
                  </div>

                  <div className="space-y-0.5 border-t pt-1.5 text-[11px]">
                    <div>
                      {"Visits"}: {r.visitsCount} • {"Sales"}: {r.salesCount}
                    </div>
                    <div>
                      {"Distance"}: {(r.distanceMeters / 1000).toFixed(1)} km
                    </div>
                    {r.lastPingAt ? (
                      <div className="text-muted-foreground">
                        {"Last ping"}: {formatRelativePing(r.lastPingAt)}
                      </div>
                    ) : null}
                  </div>

                  <div className="flex items-center gap-3 border-t pt-1.5 text-[11px]">
                    {r.phone ? (
                      <a
                        href={`tel:${r.phone}`}
                        className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                      >
                        <Phone className="size-3" />
                        {"Call"}
                      </a>
                    ) : null}
                    <Link
                      href={`/tracking/${r.userId}`}
                      className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                    >
                      <Route className="size-3" />
                      {"Route Playback"}
                    </Link>
                  </div>
                </div>
              </Popup>
            </CircleMarker>
          );
        })}
        {sales.map((s) => (
          <CircleMarker
            key={`sale-${s.id}`}
            center={[s.lat, s.lng]}
            radius={7}
            pathOptions={{
              color: "#6D28D9",
              fillColor: "#8B5CF6",
              fillOpacity: 0.9,
              weight: 2,
            }}
          >
            <Popup>
              <div className="min-w-[190px] space-y-1 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <Link
                    href={`/sales/${s.id}`}
                    className="font-bold text-primary hover:underline"
                  >
                    {s.number}
                  </Link>
                  <span className="rounded bg-violet-100 px-1.5 py-0.5 text-[10px] font-semibold text-violet-700">
                    {"Sale"}
                  </span>
                </div>
                <div className="font-medium">{s.customerName}</div>
                <div className="text-[11px] text-muted-foreground">
                  {"Rep"}: {s.soldByName}
                </div>
                <div className="border-t pt-1 text-[11px]">
                  <span className="font-semibold">
                    {`ETB ${Number(s.total).toLocaleString("en-US", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}`}
                  </span>
                  {" • "}
                  {s.paymentMethod}
                </div>
                <div className="text-[11px] text-muted-foreground">
                  {new Date(s.soldAt).toLocaleTimeString()}
                </div>
              </div>
            </Popup>
          </CircleMarker>
        ))}
      </MapContainer>

      <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-emerald-500" />
          {"Active"}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-amber-500" />
          {"Stale GPS"}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-blue-500" />
          {"Completed"}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-slate-500" />
          {"Off Duty"}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-violet-500" />
          {"Sale Location"}
        </span>
      </div>
    </div>
  );
}
