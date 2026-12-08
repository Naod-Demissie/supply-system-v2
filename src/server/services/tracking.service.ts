const EARTH_RADIUS_M = 6371000;

export function haversineMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_M * c;
}

export interface PingPoint {
  lat: number;
  lng: number;
  accuracy?: number | null;
  recordedAt: Date;
}

/**
 * Filters out low-accuracy GPS noise (>45m), stationary drift (<12m),
 * and unrealistic teleport jumps (>45 m/s) and computes total distance in meters.
 */
export function computeFilteredDistanceMeters<T extends PingPoint>(pings: T[]): {
  accepted: T[];
  distanceMeters: number;
} {
  const sorted = [...pings]
    .filter((p) => p.accuracy == null || p.accuracy <= 45)
    .sort((a, b) => a.recordedAt.getTime() - b.recordedAt.getTime());

  const accepted: T[] = [];
  let distanceMeters = 0;

  for (const p of sorted) {
    if (accepted.length === 0) {
      accepted.push(p);
      continue;
    }
    const prev = accepted[accepted.length - 1];
    const dist = haversineMeters(prev.lat, prev.lng, p.lat, p.lng);
    const dtSec = Math.max(
      1,
      (p.recordedAt.getTime() - prev.recordedAt.getTime()) / 1000
    );
    const speedMps = dist / dtSec;

    // Filter GPS jump spikes > 45 m/s (~162 km/h)
    if (speedMps > 45) continue;

    // Ignore stationary GPS drift under 12 meters so polylines don't spider-web
    if (dist < 12) continue;

    distanceMeters += dist;
    accepted.push(p);
  }

  return { accepted, distanceMeters: Math.round(distanceMeters) };
}
