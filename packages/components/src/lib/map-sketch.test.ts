import { describe, expect, it } from "vitest";
import type { MapShape } from "./map-shapes";
import {
  attracted,
  bearingBetween,
  cornerBeside,
  cornersNextTo,
  crossesItself,
  isOnePoint,
  metersAlong,
  metersBetween,
  metersText,
  nearestOnLine,
  squareMetersOf,
  squareMetersText,
  withCorner,
  withMovedPlace,
  withoutPlace,
  withoutTwins,
  withPlace,
} from "./map-sketch";

// One metre to the north and to the east at 40 degrees, by the tables of the ellipsoid: a degree is 111,035 and 85,394 metres.
const [north, east] = [1 / 111_034.61, 1 / 85_393.66];
const [longitude, latitude] = [32.85, 40];
/** A place so many metres to the east and to the north of the middle of the tests. */
const at = (x: number, y: number) => [longitude + x * east, latitude + y * north] as const;
const point = (id: string, x: number, y: number): MapShape => ({
  id,
  geometry: { type: "Point", coordinates: at(x, y) },
});
const line = (id: string, ...places: readonly (readonly [number, number])[]): MapShape => ({
  id,
  geometry: { type: "LineString", coordinates: places.map(([x, y]) => at(x, y)) },
});

describe("lengths on the ground", () => {
  it("measures between two places", () => {
    expect(metersBetween(at(0, 0), at(100, 0))).toBeCloseTo(100, 2);
    expect(metersBetween(at(0, 0), at(0, 100))).toBeCloseTo(100, 2);
    expect(metersBetween(at(0, 0), at(300, 400))).toBeCloseTo(500, 1);
  });

  it("measures along a line, and a single place has no length", () => {
    expect(metersAlong([at(0, 0), at(30, 0), at(30, 40)])).toBeCloseTo(70, 2);
    expect(metersAlong([at(0, 0)])).toBe(0);
    expect(metersAlong([])).toBe(0);
  });

  it("writes a length as people say it", () => {
    expect([0, 0.349, 9.99, 9.996, 54.23, 999.9, 999.96, 1254].map(metersText)).toEqual([
      "0,00 m",
      "0,35 m",
      "9,99 m",
      "10,0 m",
      "54,2 m",
      "999,9 m",
      "1,00 km",
      "1,25 km",
    ]);
  });
});

describe("areas on the ground", () => {
  const field = [at(0, 0), at(40, 0), at(40, 25), at(0, 25)];

  it("measures what lies within the corners, whichever way they go around", () => {
    expect(squareMetersOf(field)).toBeCloseTo(1000, 1);
    expect(squareMetersOf([...field].reverse())).toBeCloseTo(1000, 1);
    expect(squareMetersOf([...field, at(0, 0)])).toBeCloseTo(1000, 1);
    expect([squareMetersOf([]), squareMetersOf(field.slice(0, 2))]).toEqual([0, 0]);
  });

  it("writes an area as people say it", () => {
    expect([8.44, 99.96, 1250, 99_999, 125_000].map(squareMetersText)).toEqual([
      "8,4 m²",
      "100 m²",
      "1.250 m²",
      "99.999 m²",
      "12,5 ha",
    ]);
  });

  it("notices edges that cross, touch, or run back", () => {
    const [a, b, c, d] = field as [
      ReturnType<typeof at>,
      ReturnType<typeof at>,
      ReturnType<typeof at>,
      ReturnType<typeof at>,
    ];
    expect(crossesItself(field)).toBe(false);
    expect(crossesItself([a, b, c])).toBe(false);
    expect(crossesItself([a, c, b, d])).toBe(true);
    // A corner on the opposite edge, one that repeats another, and three in a row.
    expect(crossesItself([a, b, c, at(20, 0), d])).toBe(true);
    expect(crossesItself([a, b, b, c])).toBe(true);
    expect(crossesItself([a, b, at(20, 0)])).toBe(true);
  });
});

describe("bearingBetween", () => {
  it("turns from the north to the east, as a compass does", () => {
    const ways = [
      [0, 10],
      [10, 10],
      [10, 0],
      [0, -10],
      [-10, 0],
    ] as const;
    expect(ways.map(([x, y]) => Math.round(bearingBetween(at(0, 0), at(x, y))))).toEqual([
      0, 45, 90, 180, 270,
    ]);
  });
});

describe("nearestOnLine", () => {
  const corner = [at(0, 0), at(100, 0), at(100, 50)];

  it("finds the place on a side with its way from the beginning", () => {
    const found = nearestOnLine(corner, at(40, 3));
    expect(found?.distance).toBeCloseTo(3, 2);
    expect(found?.along).toBeCloseTo(40, 2);
    expect(found?.length).toBeCloseTo(150, 2);
    expect(metersBetween(found?.at ?? [0, 0], at(40, 0))).toBeLessThan(0.001);
  });

  it("stops at an end, and takes a corner as it is", () => {
    expect(nearestOnLine(corner, at(-20, 5))).toMatchObject({ at: at(0, 0), along: 0 });
    expect(nearestOnLine(corner, at(110, -10))?.at).toEqual(at(100, 0));
    expect(nearestOnLine(corner, at(100, 80))?.along).toBeCloseTo(150, 2);
  });

  it("knows no place on a line without corners, and one on a line that is only a place", () => {
    expect(nearestOnLine([], at(0, 0))).toBeNull();
    expect(nearestOnLine([at(5, 0), at(5, 0)], at(0, 0))).toMatchObject({ at: at(5, 0), length: 0 });
  });

  it("names the corner behind the place, before which another one comes in", () => {
    const next = [at(-9, 0), at(40, 3), at(100, 0), at(104, 20), at(100, 90)].map(
      (place) => nearestOnLine(corner, place)?.next,
    );
    expect(next).toEqual([1, 1, 1, 2, 2]);
    expect(nearestOnLine([at(5, 0)], at(0, 0))?.next).toBe(0);
  });
});

describe("attracted", () => {
  const main = line("main", [0, 0], [100, 0]);
  const shapes = [main, point("valve", 60, 1), point("tee", 63, 0)];

  it("prefers the nearest point to the line beside it", () => {
    expect(attracted(at(61, 0), shapes, 5)?.on?.id).toBe("valve");
    expect(attracted(at(62.4, 0), shapes, 5)).toEqual({ at: at(63, 0), on: shapes[2] });
  });

  it("goes onto the end of a line before a place on one", () => {
    expect(attracted(at(3, 2), shapes, 5)).toEqual({ at: at(0, 0), on: main });
    const found = attracted(at(30, 2), shapes, 5);
    expect(found?.on).toBe(main);
    expect(metersBetween(found?.at ?? [0, 0], at(30, 0))).toBeLessThan(0.001);
  });

  it("leaves a place alone where nothing is near, and in an area", () => {
    const area: MapShape = {
      id: "area",
      geometry: { type: "Polygon", coordinates: [[at(0, 0), at(9, 0), at(9, 9), at(0, 0)]] },
    };
    expect(attracted(at(30, 6), shapes, 5)).toBeNull();
    expect(attracted(at(1, 1), [area], 5)).toBeNull();
  });

  it("goes onto the corners and the edges of an area for the corner of another one", () => {
    const area: MapShape = {
      id: "area",
      geometry: { type: "Polygon", coordinates: [[at(0, 0), at(90, 0), at(90, 90), at(0, 0)]] },
    };
    expect(attracted(at(2, -2), [area], 5, true)).toEqual({ at: at(0, 0), on: area });
    const found = attracted(at(40, -3), [area], 5, true);
    expect(metersBetween(found?.at ?? [0, 0], at(40, 0))).toBeLessThan(0.001);
    expect(attracted(at(70, 30), [area], 5, true)).toBeNull();
  });
});

describe("cornersNextTo", () => {
  it("finds where the lines go on that end at a place, also with rounded coordinates", () => {
    const shapes = [
      line("one", [0, 0], [40, 0], [50, 10]),
      line("other", [80, 10], [50.05, 10.05]),
      line("past", [50, 0], [50, 90]),
    ];
    expect(cornersNextTo(at(50, 10), shapes)).toEqual([at(40, 0), at(80, 10)]);
  });
});

describe("the places of a sketch", () => {
  const [first, second] = [{ at: at(0, 0) }, { at: at(5, 0) }];

  it("moves a point and goes on with a line", () => {
    expect(withPlace({ kind: "point", places: [first] }, second)).toEqual([second]);
    expect(withPlace({ kind: "line", places: [first] }, second)).toEqual([first, second]);
    expect(withPlace({ kind: "area", places: [first] }, second)).toEqual([first, second]);
  });

  it("takes a corner in between two others, and one away", () => {
    const corner = { at: at(3, 3) };
    expect(withCorner([first, second], 1, corner)).toEqual([first, corner, second]);
    expect(withCorner([], 0, corner)).toEqual([corner]);
    expect(withoutPlace([first, corner, second], 1)).toEqual([first, second]);
  });

  it("changes only the place that somebody took elsewhere", () => {
    expect(withMovedPlace([first, second], 0, { at: at(1, 1) })).toEqual([{ at: at(1, 1) }, second]);
  });
});

describe("a line whose corners somebody picks", () => {
  const places = [at(0, 0), at(100, 0), at(100, 50)].map((place) => ({ at: place }));

  it("goes on to a point, and takes one in that it passes", () => {
    const into = (x: number, y: number, reach = 3) => cornerBeside(places, at(x, y), reach);
    expect(cornerBeside([], at(0, 0), 3)).toBe(0);
    expect(cornerBeside(places.slice(0, 1), at(1, 0), 3)).toBe(1);
    // Beside the first stretch, beside the second one, and too far from both.
    expect([into(40, 2), into(102, 25), into(40, 4), into(40, 4, 5)]).toEqual([1, 2, 3, 1]);
    // Right behind the last corner, and before the first one, the line does not pass anything.
    expect([into(100, 52), into(-2, 0)]).toEqual([3, 3]);
  });

  it("passes each point once, where it passed it last", () => {
    const order = [at(0, 0), at(20, 0), at(10, 0), at(20, 0.02), at(30, 0)].map((place) => ({ at: place }));
    const kept = (index: number) => withoutTwins(order, index).map((place) => order.indexOf(place));
    expect([kept(3), kept(1), kept(0)]).toEqual([
      [0, 2, 3, 4],
      [0, 1, 2, 4],
      [0, 1, 2, 3, 4],
    ]);
    expect(withoutTwins(order, 9)).toEqual(order);
  });

  it("knows a corner on its point although one of the two was rounded", () => {
    const [corner, rounded, neighbour] = [at(10, 0), at(10.03, 0.02), at(10.1, 0)].map((place) => ({
      at: place,
    }));
    expect([rounded, neighbour].map((other) => corner && other && isOnePoint(corner, other))).toEqual([
      true,
      false,
    ]);
  });
});
