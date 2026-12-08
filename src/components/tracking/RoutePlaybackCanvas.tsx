"use client";

import "leaflet/dist/leaflet.css";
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
    </MapContainer>
  );
}
