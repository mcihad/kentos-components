import type { GeoPoint } from "./photo";

/*
 * A day's route (çöp toplama, sayaç okuma, evde bakım) as data: stops in
 * order, each done, skipped or still to visit. The stop to go to is the
 * first one still pending.
 */

/** Where a stop stands. */
export type RouteStopStatus = "pending" | "done" | "skipped";

/** One stop of a route. */
export type RouteStop = {
  id: string;
  /** Who or what is there: "Konteyner 14", "Fatma Yıldız". */
  title: string;
  /** One line: "Atatürk Mah. 12. Sok. No: 4". */
  address?: string;
  status: RouteStopStatus;
  location?: GeoPoint;
  /** National or E.164 number; offers "Ara". */
  phone?: string;
  /** Planned time of arrival. */
  planned?: Date;
  /** When it was done or skipped. */
  finishedAt?: Date;
  /** Metres from the stop before it. */
  distance?: number;
  /** A remark; the reason of a skipped stop. */
  note?: string;
};

/** How far a route has come. */
export type RouteSummary = {
  total: number;
  done: number;
  skipped: number;
  /** Still to visit. */
  left: number;
  /** Metres still to go: the `distance` of the pending stops. */
  distance: number;
};

/** The stop to go to next: the first pending one, if any. */
export function currentStop<T extends RouteStop>(stops: readonly T[]): T | undefined {
  return stops.find((s) => s.status === "pending");
}

/** Counts a route's stops and the distance left. */
export function routeSummary(stops: readonly RouteStop[]): RouteSummary {
  const summary: RouteSummary = { total: stops.length, done: 0, skipped: 0, left: 0, distance: 0 };
  for (const stop of stops) {
    if (stop.status === "done") summary.done++;
    else if (stop.status === "skipped") summary.skipped++;
    else {
      summary.left++;
      summary.distance += stop.distance ?? 0;
    }
  }
  return summary;
}

/**
 * The route with a pending stop moved `by` places among the pending ones
 * (-1 earlier, 1 later); finished stops keep their places. The same array
 * when it cannot move.
 */
export function moveStop<T extends RouteStop>(stops: readonly T[], id: string, by: number): readonly T[] {
  const places = stops.flatMap((s, i) => (s.status === "pending" ? [i] : []));
  const from = places.findIndex((i) => stops[i]?.id === id);
  const to = Math.min(Math.max(from + by, 0), places.length - 1);
  if (from < 0 || from === to) return stops;
  const pending = places.map((i) => stops[i] as T);
  pending.splice(to, 0, ...pending.splice(from, 1));
  const next = [...stops];
  for (const [k, place] of places.entries()) next[place] = pending[k] as T;
  return next;
}

/** Metres between two places in a straight line (as the crow flies, not by road). */
export function distanceBetween(a: GeoPoint, b: GeoPoint): number {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.min(1, Math.sqrt(h)));
}

const kmFmt = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 1 });

/** "350 m", "1,2 km", "24 km". */
export function formatDistance(metres: number): string {
  const rounded = Math.round(metres / 10) * 10;
  if (rounded < 1000) return `${metres < 10 ? Math.round(metres) : rounded} m`;
  const km = metres / 1000;
  return `${kmFmt.format(km < 10 ? km : Math.round(km))} km`;
}

/**
 * A link that opens turn-by-turn directions to a stop in the phone's maps:
 * by its location, else by its address; undefined with neither.
 */
export function directionsUrl(stop: Pick<RouteStop, "location" | "address">): string | undefined {
  const to = stop.location ? `${stop.location.lat},${stop.location.lng}` : stop.address?.trim();
  if (!to) return undefined;
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(to)}`;
}
