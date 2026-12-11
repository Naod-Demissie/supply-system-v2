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
 * Filters out low-accuracy GPS noise (>30m), stationary drift (<10m),
 * unrealistic teleport jumps (>40 m/s), and 3-point triangle multipath spikes,
 * then computes total distance in meters.
 */
export function computeFilteredDistanceMeters<T extends PingPoint>(pings: T[]): {
  accepted: T[];
  distanceMeters: number;
} {
  const sorted = [...pings]
    .filter((p) => p.accuracy == null || p.accuracy <= 30)
    .sort((a, b) => a.recordedAt.getTime() - b.recordedAt.getTime());

  const pass1: T[] = [];
  for (const p of sorted) {
    if (pass1.length === 0) {
      pass1.push(p);
      continue;
    }
    const prev = pass1[pass1.length - 1];
    const dist = haversineMeters(prev.lat, prev.lng, p.lat, p.lng);
    const dtSec = Math.max(
      1,
      (p.recordedAt.getTime() - prev.recordedAt.getTime()) / 1000
    );
    const speedMps = dist / dtSec;

    if (speedMps > 40) continue;
    if (dist < 10) continue;

    pass1.push(p);
  }

  const accepted: T[] = [];
  for (let i = 0; i < pass1.length; i++) {
    const curr = pass1[i];
    if (accepted.length > 0 && i + 1 < pass1.length) {
      const prev = accepted[accepted.length - 1];
      const next = pass1[i + 1];
      const dPrevCurr = haversineMeters(prev.lat, prev.lng, curr.lat, curr.lng);
      const dCurrNext = haversineMeters(curr.lat, curr.lng, next.lat, next.lng);
      const dPrevNext = haversineMeters(prev.lat, prev.lng, next.lat, next.lng);

      if (dPrevCurr > 40 && dCurrNext > 40 && dPrevNext < 25) {
        continue;
      }
    }
    accepted.push(curr);
  }

  let distanceMeters = 0;
  for (let i = 1; i < accepted.length; i++) {
    distanceMeters += haversineMeters(
      accepted[i - 1].lat,
      accepted[i - 1].lng,
      accepted[i].lat,
      accepted[i].lng
    );
  }

  return { accepted, distanceMeters: Math.round(distanceMeters) };
}

/**
 * Accuracy-weighted 2D Kalman smoother for GPS traces.
 * Smooths 3-8m GPS lane wobble along the real path without fabricating roads,
 * and resets cleanly across signal outages (>180s or >300m).
 */
export function kalmanSmoothPings<T extends PingPoint>(
  pings: T[],
  qMetersPerSecond = 3.0
): T[] {
  if (pings.length <= 2) return pings;

  const result: T[] = [];
  let lat = pings[0].lat;
  let lng = pings[0].lng;
  let variance = Math.pow(Math.max(5, pings[0].accuracy ?? 12), 2);
  let lastTs = pings[0].recordedAt.getTime();

  result.push(pings[0]);

  for (let i = 1; i < pings.length; i++) {
    const p = pings[i];
    const ts = p.recordedAt.getTime();
    const dtSec = Math.max(0.5, (ts - lastTs) / 1000);
    const rawDist = haversineMeters(lat, lng, p.lat, p.lng);
    const acc = Math.max(4, p.accuracy ?? 12);

    if (dtSec > 180 || rawDist > 300) {
      lat = p.lat;
      lng = p.lng;
      variance = acc * acc;
      lastTs = ts;
      result.push(p);
      continue;
    }

    variance += dtSec * qMetersPerSecond * qMetersPerSecond;
    lastTs = ts;

    const measVariance = acc * acc;
    const k = variance / (variance + measVariance);

    lat += k * (p.lat - lat);
    lng += k * (p.lng - lng);
    variance = (1 - k) * variance;

    result.push({
      ...p,
      lat,
      lng,
    });
  }

  return result;
}
