import { describe, expect, it } from "vitest";
import {
  currentStop,
  directionsUrl,
  distanceBetween,
  formatDistance,
  moveStop,
  type RouteStop,
  type RouteStopStatus,
  routeSummary,
} from "./route";

const stop = (id: string, status: RouteStopStatus = "pending", distance?: number): RouteStop => ({
  id,
  title: id,
  status,
  distance,
});
const ids = (stops: readonly RouteStop[]) => stops.map((s) => s.id).join("");

describe("routeSummary and currentStop", () => {
  const stops = [stop("a", "done", 500), stop("b", "skipped", 300), stop("c", "pending", 200), stop("d")];
  it("counts stops and the distance left", () => {
    expect(routeSummary(stops)).toEqual({ total: 4, done: 1, skipped: 1, left: 2, distance: 200 });
  });
  it("goes to the first pending stop", () => {
    expect(currentStop(stops)?.id).toBe("c");
    expect(currentStop([stop("a", "done")])).toBeUndefined();
  });
});

describe("moveStop", () => {
  const stops = [stop("a"), stop("b", "done"), stop("c"), stop("d")];
  it("moves among the pending stops, around the finished ones", () => {
    expect(ids(moveStop(stops, "c", -1))).toBe("cbad");
    expect(ids(moveStop(stops, "a", 1))).toBe("cbad");
    expect(ids(moveStop(stops, "a", 9))).toBe("cbda");
  });
  it("is the same list when nothing moves", () => {
    expect(moveStop(stops, "a", -1)).toBe(stops);
    expect(moveStop(stops, "d", 1)).toBe(stops);
    expect(moveStop(stops, "b", 1)).toBe(stops);
    expect(moveStop(stops, "x", 1)).toBe(stops);
  });
});

describe("distances", () => {
  it("measures between two places", () => {
    expect(distanceBetween({ lat: 40, lng: 29 }, { lat: 40, lng: 29 })).toBe(0);
    // Bursa – Ankara is about 325 km as the crow flies.
    const km = distanceBetween({ lat: 40.1826, lng: 29.0665 }, { lat: 39.9334, lng: 32.8597 }) / 1000;
    expect(km).toBeGreaterThan(315);
    expect(km).toBeLessThan(330);
  });
  it("writes metres and kilometres", () => {
    expect(formatDistance(4)).toBe("4 m");
    expect(formatDistance(347)).toBe("350 m");
    expect(formatDistance(998)).toBe("1 km");
    expect(formatDistance(1240)).toBe("1,2 km");
    expect(formatDistance(23_600)).toBe("24 km");
  });
});

describe("directionsUrl", () => {
  it("prefers the location, then the address", () => {
    expect(directionsUrl({ location: { lat: 40.1, lng: 29.2 }, address: "x" })).toBe(
      "https://www.google.com/maps/dir/?api=1&destination=40.1%2C29.2",
    );
    expect(directionsUrl({ address: "Çınar Sok. No: 4" })).toContain("%C3%87%C4%B1nar%20Sok.");
    expect(directionsUrl({ address: " " })).toBeUndefined();
  });
});
