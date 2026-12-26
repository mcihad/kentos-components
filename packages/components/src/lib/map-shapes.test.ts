import { describe, expect, it } from "vitest";
import {
  focusExtent,
  geometryExtent,
  type MapShape,
  northEdge,
  sameShapes,
  scaleBar,
  surrounds,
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
    expect(sameShapes([door], [{ ...door, look: "pale" }])).toBe(false);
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
