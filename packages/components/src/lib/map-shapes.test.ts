import { describe, expect, it } from "vitest";
import {
  focusExtent,
  geometryExtent,
  type MapShape,
  northEdge,
  placeAbove,
  sameShapes,
  scaleBar,
  surrounds,
  wayFromUnder,
} from "./map-shapes";

const square: MapShape = {
  id: "a",
  geometry: {
    type: "Polygon",
    coordinates: [
      [
        [32, 39],
        [33, 39],
        [33, 40],
        [32, 40],
        [32, 39],
      ],
    ],
  },
};
const around: MapShape = {
  id: "b",
  tone: "context",
  geometry: {
    type: "MultiPolygon",
    coordinates: [
      [
        [
          [30, 38],
          [35, 38],
          [35, 41],
          [30, 38],
        ],
      ],
    ],
  },
};
const door: MapShape = { id: "c", geometry: { type: "Point", coordinates: [32.5, 39.5] } };

describe("geometryExtent", () => {
  it("boxes every kind of geometry", () => {
    expect(geometryExtent([door.geometry])).toEqual([32.5, 39.5, 32.5, 39.5]);
    expect(geometryExtent([square.geometry, around.geometry])).toEqual([30, 38, 35, 41]);
    expect(
      geometryExtent([
        {
          type: "MultiLineString",
          coordinates: [
            [
              [1, 2],
              [3, 4],
            ],
          ],
        },
      ]),
    ).toEqual([1, 2, 3, 4]);
  });

  it("is nothing without positions", () => {
    expect(geometryExtent([])).toBeNull();
    expect(geometryExtent([{ type: "LineString", coordinates: [] }])).toBeNull();
  });
});

describe("focusExtent", () => {
  it("is the primary shapes, with or without the tone written", () => {
    expect(focusExtent([around, square])).toEqual([32, 39, 33, 40]);
  });

  it("is all of them when none is primary", () => {
    expect(focusExtent([around])).toEqual([30, 38, 35, 41]);
  });
});

describe("sameShapes", () => {
  it("compares by content", () => {
    expect(sameShapes([square, door], structuredClone([square, door]))).toBe(true);
    expect(sameShapes([square], [{ ...square, tone: "primary" }])).toBe(true);
  });

  it("notices another geometry, label, tone, appearance, order or number", () => {
    expect(sameShapes([door], [{ ...door, geometry: { type: "Point", coordinates: [1, 1] } }])).toBe(false);
    expect(sameShapes([door], [{ ...door, label: "4" }])).toBe(false);
    expect(sameShapes([door], [{ ...door, tone: "context" }])).toBe(false);
    expect(sameShapes([door], [{ ...door, color: "blue" }])).toBe(false);
    expect(sameShapes([door], [{ ...door, mark: "ring" }])).toBe(false);
    expect(sameShapes([door], [{ ...door, look: "bold" }])).toBe(false);
    expect(sameShapes([door], [{ ...door, direction: "known" }])).toBe(false);
    expect(sameShapes([square, door], [door, square])).toBe(false);
    expect(sameShapes([door], [])).toBe(false);
  });
});

describe("northEdge", () => {
  it("is the middle of the northernmost edge of the outer ring", () => {
    expect(northEdge(square.geometry)).toEqual([32.5, 40]);
  });

  it("is nothing for a point", () => {
    expect(northEdge(door.geometry)).toBeNull();
  });
});

describe("placeAbove", () => {
  const outline = (...ring: [number, number][]): MapShape["geometry"] => ({
    type: "Polygon",
    coordinates: [[...ring, ring[0] as [number, number]]],
  });

  it("is over the middle of the upper side of a square, and over the corner of one on its tip", () => {
    expect(placeAbove(square.geometry)).toEqual([32.5, 40]);
    expect(placeAbove(outline([0, 0], [4, 4], [0, 8], [-4, 4]))).toEqual([0, 8]);
  });

  it("is over the upper end of a long area that runs down the map", () => {
    const [x, y] = placeAbove(outline([0, 40], [2, 40], [42, 0], [40, 0])) ?? [];
    expect(y).toBe(40);
    expect(x).toBe(6);
  });

  it("belongs to the largest of several areas", () => {
    const [large, small] = [
      outline([0, 0], [8, 0], [8, 8], [0, 8]),
      outline([20, 0], [21, 0], [21, 20], [20, 20]),
    ];
    const coordinates = [small, large].flatMap((one) => (one.type === "Polygon" ? [one.coordinates] : []));
    expect(placeAbove({ type: "MultiPolygon", coordinates })).toEqual([4, 8]);
  });

  it("is nothing for a point", () => {
    expect(placeAbove(door.geometry)).toBeNull();
  });
});

describe("scaleBar", () => {
  it("shows a round distance that fits", () => {
    expect(scaleBar(1)).toEqual({ width: 50, label: "50 m" });
    expect(scaleBar(0.25)).toEqual({ width: 80, label: "20 m" });
    expect(scaleBar(30)).toEqual({ width: 67, label: "2 km" });
  });

  it("is nothing without a resolution", () => {
    expect(scaleBar(0)).toBeNull();
    expect(scaleBar(Number.NaN)).toBeNull();
  });
});

describe("surrounds", () => {
  it("knows the area around the primary shape from one beside it or inside it", () => {
    const beside: MapShape = { ...around, geometry: { type: "Point", coordinates: [34, 39.5] } };
    expect(surrounds(around, [square, around])).toBe(true);
    expect(surrounds(beside, [square, beside])).toBe(false);
    expect(surrounds({ ...door, tone: "context" }, [square])).toBe(false);
  });

  it("surrounds nothing while no shape is primary", () => {
    expect(surrounds(around, [around, { ...door, tone: "context" }])).toBe(false);
  });
});

describe("wayFromUnder", () => {
  // The card at the lower left of a map of 600 by 400 pixels, whose legend takes the top.
  const card = [12, 230, 312, 364] as const;
  const free = [16, 56, 584, 384] as const;
  const at = (x: number, y: number) => [x, y, x, y] as const;

  it("is the shorter way out from under a card", () => {
    expect(wayFromUnder(at(100, 250), card, free)).toEqual([0, -44]);
    expect(wayFromUnder(at(300, 350), card, free)).toEqual([36, 0]);
    // The disc of a point beside the card is half under it.
    expect(wayFromUnder(at(100, 222), card, free)).toEqual([0, -16]);
  });

  it("leaves what can be seen, whole or in part, and what is out of sight", () => {
    expect(wayFromUnder(at(100, 200), card, free)).toBeNull();
    expect(wayFromUnder([100, 100, 200, 300], card, free)).toBeNull();
    expect(wayFromUnder([0, 0, 600, 400], card, free)).toBeNull();
    expect(wayFromUnder(at(100, 900), card, free)).toBeNull();
  });

  it("goes up under a card as wide as the map, and nowhere when there is no room above it either", () => {
    const wide = [12, 130, 348, 274] as const;
    expect(wayFromUnder(at(180, 200), wide, [16, 56, 344, 294])).toEqual([0, -94]);
    expect(wayFromUnder(at(180, 200), [12, 70, 348, 274], [16, 56, 344, 294])).toBeNull();
  });
});
