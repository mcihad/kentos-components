/*
 * What somebody draws on a map by hand: its places, what they go onto, and how
 * long it is on the ground. No map library here, so an application can count
 * and test its own drawings without one; `lib/map.ts` draws them.
 */
import type { MapGeometry, MapMark, MapPosition, MapShape } from "./map-shapes";
import type { TagColor } from "./tag-color";

/** A place that somebody put on the map. */
export type MapSketchPlace = {
  /** The longitude and the latitude. */
  at: readonly [number, number];
  /** The shape onto which it went: exactly its point, its end, or a place on its line. */
  on?: MapShape;
};

/**
 * What somebody draws on the map. The application keeps it, as it keeps the value of a field: it begins with a sketch without
 * places, and gives each change back.
 */
export type MapSketch = {
  /** A point has one place, which the next press takes elsewhere. A line has a corner for each press. */
  kind: "point" | "line";
  places: readonly MapSketchPlace[];
  /**
   * The line has both of its ends, such as one that only takes another course, so a press goes on with it no more. Pulling
   * it between two corners makes another one there, and a press on a corner between the ends takes that one away.
   */
  whole?: boolean;
  /**
   * The corners of the line are points that the map shows already, such as those that somebody measured, and whoever draws
   * picks them: only what `joins` accepts becomes a corner. A press takes a point in, where the line passes it or else at the
   * end, and a second one takes it out again. Pulling the line, or one of its corners, onto a point takes that one in there.
   * So a line that is there already changes in the same way, and `whole` says nothing beside this.
   */
  picks?: boolean;
  /** Whether a place near this shape goes exactly onto it. Without it no shape attracts. */
  joins?: (shape: MapShape) => boolean;
  /** Where a point stood that comes to another place now. The lines that it joins and that end there follow it. */
  from?: readonly [number, number];
  /**
   * The line runs one way, from its first place to its last, as in a shape: an arrow in the middle of each stretch between two
   * corners shows it while somebody draws.
   */
  direction?: MapShape["direction"];
  /** Its colour, by the names of `lib/tag-color`; without it the primary colour. */
  color?: TagColor;
  /** How a point looks (default `dot`). */
  mark?: MapMark;
};

type Place = readonly [number, number, ...number[]];

// The ellipsoid of WGS 84: its radius at the equator, and the square of its eccentricity.
const equator = 6_378_137;
const eccentricity = 0.00669437999014;

/** The metres of a degree to the east and to the north at a latitude. */
function degreeAt(latitude: number): readonly [east: number, north: number] {
  const angle = (latitude * Math.PI) / 180;
  const flat = 1 - eccentricity * Math.sin(angle) ** 2;
  const across = (equator / Math.sqrt(flat)) * (Math.PI / 180);
  return [across * Math.cos(angle), (across * (1 - eccentricity)) / flat];
}

/** The metres between two places of a town, exact to a few millimetres on a kilometre. */
export function metersBetween([x1, y1]: Place, [x2, y2]: Place): number {
  const [east, north] = degreeAt((y1 + y2) / 2);
  return Math.hypot((x2 - x1) * east, (y2 - y1) * north);
}

/** Which way another place lies from one, in degrees from the north as on a compass: 90 is the east, and 270 the west. */
export function bearingBetween([x1, y1]: Place, [x2, y2]: Place): number {
  const [east, north] = degreeAt((y1 + y2) / 2);
  const angle = Math.atan2((x2 - x1) * east, (y2 - y1) * north);
  return ((angle * 180) / Math.PI + 360) % 360;
}

/** How long a line is on the ground, in metres. */
export function metersAlong(line: readonly Place[]): number {
  return line.reduce(
    (length, place, at) => (at === 0 ? 0 : length + metersBetween(line[at - 1] as Place, place)),
    0,
  );
}

/** A length as a map writes it: "0,35 m", "54,2 m", and "1,25 km". */
export function metersText(meters: number): string {
  const [value, unit, digits] =
    meters < 9.995 ? [meters, "m", 2] : meters < 999.95 ? [meters, "m", 1] : [meters / 1000, "km", 2];
  const number = value.toLocaleString("tr-TR", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
  return `${number} ${unit}`;
}

/** Where a line passes a place. */
export type NearestOnLine = {
  at: readonly [number, number];
  /** Metres from the place to the line. */
  distance: number;
  /** Metres from the beginning of the line to there, and to its end. */
  along: number;
  length: number;
  /** The index of the corner that comes next on the line. */
  next: number;
};

/** The place of a line that lies nearest to another one; `null` for a line without a corner. */
export function nearestOnLine(line: readonly Place[], place: Place): NearestOnLine | null {
  const [first] = line;
  if (!first) return null;
  // Near one place the ground is flat, so everything is counted in metres from there.
  const [east, north] = degreeAt(place[1]);
  const x = (at: Place) => (at[0] - place[0]) * east;
  const y = (at: Place) => (at[1] - place[1]) * north;
  let best = {
    at: [first[0], first[1]] as const,
    distance: Math.hypot(x(first), y(first)),
    along: 0,
    next: Math.min(1, line.length - 1),
  };
  let length = 0;
  for (let at = 1; at < line.length; at++) {
    const [from, to] = [line[at - 1] as Place, line[at] as Place];
    const [dx, dy] = [x(to) - x(from), y(to) - y(from)];
    const own = dx * dx + dy * dy;
    const share = own === 0 ? 0 : Math.min(1, Math.max(0, -(x(from) * dx + y(from) * dy) / own));
    const distance = Math.hypot(x(from) + share * dx, y(from) + share * dy);
    if (distance < best.distance) {
      best = {
        // At a corner exactly the corner, and not what the arithmetic makes of it.
        at:
          share === 1
            ? [to[0], to[1]]
            : [from[0] + share * (to[0] - from[0]), from[1] + share * (to[1] - from[1])],
        distance,
        along: length + share * Math.sqrt(own),
        next: at,
      };
    }
    length += Math.sqrt(own);
  }
  return { ...best, length };
}

const linesOf = (geometry: MapGeometry): readonly (readonly MapPosition[])[] =>
  geometry.type === "LineString"
    ? [geometry.coordinates]
    : geometry.type === "MultiLineString"
      ? geometry.coordinates
      : [];

const pointsOf = (geometry: MapGeometry): readonly MapPosition[] =>
  geometry.type === "Point"
    ? [geometry.coordinates]
    : geometry.type === "MultiPoint"
      ? geometry.coordinates
      : [];

const endsOf = (geometry: MapGeometry): readonly MapPosition[] =>
  linesOf(geometry).flatMap((line) => {
    const [first, last] = [line[0], line.at(-1)];
    return first && last ? [first, last] : [];
  });

/**
 * Where a place goes that lies near something: onto the nearest point within `reach` metres, else onto the nearest end of a
 * line, and else onto the nearest line. `null` where nothing is so near. An area attracts nothing.
 */
export function attracted(
  place: readonly [number, number],
  shapes: readonly MapShape[],
  reach: number,
): MapSketchPlace | null {
  const nearest = (places: (shape: MapShape) => readonly (readonly [Place, number])[]) => {
    let best: (MapSketchPlace & { distance: number }) | null = null;
    for (const shape of shapes) {
      for (const [at, distance] of places(shape)) {
        if (distance <= reach && (!best || distance < best.distance)) {
          best = { at: [at[0], at[1]], on: shape, distance };
        }
      }
    }
    return best;
  };
  const measured = (at: MapPosition) => [at, metersBetween(place, at)] as const;
  const found =
    nearest(({ geometry }) => pointsOf(geometry).map(measured)) ??
    nearest(({ geometry }) => endsOf(geometry).map(measured)) ??
    nearest(({ geometry }) =>
      linesOf(geometry).flatMap((line) => {
        const passed = nearestOnLine(line, place);
        return passed ? [[passed.at, passed.distance] as const] : [];
      }),
    );
  return found && { at: found.at, on: found.on };
}

// The coordinates of a layer are often rounded to a few centimetres.
const samePlace = 0.15;

/** The next corners of the lines that end at a place: from there they go on when that end comes to another place. */
export function cornersNextTo(
  place: Place,
  shapes: readonly MapShape[],
): readonly (readonly [number, number])[] {
  return shapes.flatMap(({ geometry }) =>
    linesOf(geometry).flatMap((line) =>
      (
        [
          [line[0], line[1]],
          [line.at(-1), line.at(-2)],
        ] as const
      ).flatMap(([end, next]) =>
        end && next && metersBetween(end, place) <= samePlace ? [[next[0], next[1]] as const] : [],
      ),
    ),
  );
}

/** The places after a press: a point goes there, and a line goes on to there. */
export const withPlace = (
  { kind, places }: Pick<MapSketch, "kind" | "places">,
  place: MapSketchPlace,
): readonly MapSketchPlace[] => (kind === "point" ? [place] : [...places, place]);

/** The places after somebody took one of them elsewhere. */
export const withMovedPlace = (
  places: readonly MapSketchPlace[],
  index: number,
  place: MapSketchPlace,
): readonly MapSketchPlace[] => places.map((before, at) => (at === index ? place : before));

/** The places with another one before that at an index. */
export const withCorner = (
  places: readonly MapSketchPlace[],
  index: number,
  place: MapSketchPlace,
): readonly MapSketchPlace[] => [...places.slice(0, index), place, ...places.slice(index)];

/** The places without one of them. */
export const withoutPlace = (places: readonly MapSketchPlace[], index: number): readonly MapSketchPlace[] =>
  places.filter((_, at) => at !== index);

/**
 * Before which corner a point comes into a line: where the line passes it within `reach` metres, such as one that somebody
 * left out, and else after the last one, from which the line goes on to it.
 */
export function cornerBeside(
  places: readonly MapSketchPlace[],
  point: readonly [number, number],
  reach: number,
): number {
  const passed = nearestOnLine(
    places.map(({ at }) => at),
    point,
  );
  const isBeside =
    passed !== null && passed.distance <= reach && passed.along > 0 && passed.along < passed.length;
  return isBeside ? passed.next : places.length;
}

/** Whether two corners lie on one point: up to five centimetres apart, because their coordinates may be rounded. */
export const isOnePoint = (one: MapSketchPlace, other: MapSketchPlace): boolean =>
  metersBetween(one.at, other.at) <= 0.05;

/** The places of a line that passes each point once: the corner at an index says where it passes its point from now on. */
export const withoutTwins = (places: readonly MapSketchPlace[], index: number): readonly MapSketchPlace[] => {
  const newest = places[index];
  return places.filter((place, at) => at === index || !newest || !isOnePoint(place, newest));
};
