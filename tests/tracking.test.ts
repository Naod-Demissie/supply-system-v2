import { describe, it, expect } from "vitest";
import {
  haversineMeters,
  computeFilteredDistanceMeters,
} from "@/server/services/tracking.service";

describe("tracking.service", () => {
  it("computes haversine distance between two Addis Ababa points", () => {
    // Bole to Meskel Square (~4-5 km)
    const d = haversineMeters(9.0105, 38.7612, 8.9985, 38.7865);
    expect(d).toBeGreaterThan(2500);
    expect(d).toBeLessThan(4000);
  });

  it("filters out low-accuracy noise (>200m) and unrealistic GPS jumps", () => {
    const baseTime = new Date("2026-03-01T08:00:00Z");
    const pings = [
      { lat: 9.0, lng: 38.75, accuracy: 15, recordedAt: baseTime },
      // Noisy ping (>200m accuracy)
      {
        lat: 9.05,
        lng: 38.8,
        accuracy: 350,
        recordedAt: new Date(baseTime.getTime() + 10_000),
      },
      // Teleport jump (>55 m/s in 10 seconds)
      {
        lat: 9.2,
        lng: 38.95,
        accuracy: 10,
        recordedAt: new Date(baseTime.getTime() + 10_000),
      },
      // Realistic move ~111m in 60 seconds (~1.85 m/s)
      {
        lat: 9.001,
        lng: 38.75,
        accuracy: 10,
        recordedAt: new Date(baseTime.getTime() + 60_000),
      },
    ];

    const res = computeFilteredDistanceMeters(pings);
    expect(res.accepted).toHaveLength(2);
    expect(res.distanceMeters).toBeGreaterThan(90);
    expect(res.distanceMeters).toBeLessThan(130);
  });
});
