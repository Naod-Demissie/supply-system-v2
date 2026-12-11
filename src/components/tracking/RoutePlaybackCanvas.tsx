"use client";

import "leaflet/dist/leaflet.css";
import Link from "next/link";
import { MapContainer, TileLayer, Polyline, CircleMarker, Popup } from "react-leaflet";

export interface RoutePlaybackData {
  pings: Array<{ lat: number; lng: number; recordedAt: string }>;
  visits: Array<{
    id: string;
    customerName: string;
    outcome: string | null;
    lat: number | null;
    lng: number | null;
    checkInAt: string;
  }>;
  sales?: Array<{
    id: string;
    number: string;
    customerName: string;
    total: string;
    paymentMethod: string;
    lat: number | null;
    lng: number | null;
    soldAt: string;
  }>;
}

export function RoutePlaybackCanvas({
  data,
  tileUrl,
}: {
  data: RoutePlaybackData;
  tileUrl: string;
}) {
  const path = data.pings.map((p) => [p.lat, p.lng] as [number, number]);
  const center: [number, number] =
    path.length > 0 ? path[0] : [9.0192, 38.7525];

  return (
    <MapContainer
      center={center}
      zoom={13}
      className="h-[420px] w-full rounded-lg border z-10"
    >
      <TileLayer attribution="&copy; OpenStreetMap contributors" url={tileUrl} />
      {path.length > 1 && (
        <Polyline positions={path} pathOptions={{ color: "#2F6B3F", weight: 4 }} />
      )}
      {data.visits
        .filter((v): v is typeof v & { lat: number; lng: number } => v.lat != null && v.lng != null)
        .map((v) => (
          <CircleMarker
            key={v.id}
            center={[v.lat, v.lng]}
            radius={8}
            pathOptions={{ color: "#C8372D", fillColor: "#F2A33A", fillOpacity: 0.9 }}
          >
            <Popup>
              <div className="text-xs">
                <p className="font-bold">{v.customerName}</p>
                <p>Outcome: {v.outcome ?? "OPEN"}</p>
                <p>{new Date(v.checkInAt).toLocaleTimeString()}</p>
              </div>
            </Popup>
          </CircleMarker>
        ))}
      {(data.sales ?? [])
        .filter((s): s is typeof s & { lat: number; lng: number } => s.lat != null && s.lng != null)
        .map((s) => (
          <CircleMarker
            key={`sale-${s.id}`}
            center={[s.lat, s.lng]}
            radius={7}
            pathOptions={{ color: "#6D28D9", fillColor: "#8B5CF6", fillOpacity: 0.9, weight: 2 }}
          >
            <Popup>
              <div className="text-xs space-y-0.5">
                <Link href={`/sales/${s.id}`} className="font-bold text-primary hover:underline">
                  {s.number}
                </Link>
                <p className="font-medium">{s.customerName}</p>
                <p>
                  {`ETB ${Number(s.total).toLocaleString("en-US", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}`}{" "}
                  • {s.paymentMethod}
                </p>
                <p className="text-muted-foreground">{new Date(s.soldAt).toLocaleTimeString()}</p>
              </div>
            </Popup>
          </CircleMarker>
        ))}
    </MapContainer>
  );
}
