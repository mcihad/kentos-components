import { describe, expect, it } from "vitest";
import {
  type CoordinateFormat,
  coordinateFile,
  coordinateFileName,
  coordinateFormats,
  coordinatePoints,
  coordinateText,
} from "./coordinate-file";
import type { MapGeometry } from "./map-shapes";

// Invented corners, in metres and in degrees.
const parcel: MapGeometry = {
  type: "Polygon",
  coordinates: [
    [
      [585580.2861, 4402475.579],
      [585590, 4402475.5],
      [585590, 4402480],
      [585580.2861, 4402475.579],
    ],
  ],
};
const now = new Date(2026, 0, 2, 3, 4);
const text = (format: CoordinateFormat, geometry: MapGeometry = parcel) =>
  coordinateText(format, { title: "Ada 101 / Parsel 7 & Çeşme", geometry }, now);

describe("coordinatePoints", () => {
  it("numbers every corner and ends a ring where it begins", () => {
    const points = coordinatePoints(parcel);
    expect(points.map(({ name }) => name)).toEqual(["1", "2", "3", "4"]);
    expect(points[3]).toMatchObject({ x: points[0]?.x, y: points[0]?.y });
  });

  it("closes a ring that is still open", () => {
    const open: MapGeometry = {
      type: "Polygon",
      coordinates: [
        [
          [0, 0],
          [1, 0],
          [1, 1],
        ],
      ],
    };
    expect(coordinatePoints(open).at(-1)).toEqual({ name: "4", x: 0, y: 0 });
  });

  it("goes on counting through the parts, and closes no line", () => {
    const street: MapGeometry = {
      type: "MultiLineString",
      coordinates: [
        [
          [0, 0],
          [1, 0],
        ],
        [
          [5, 5],
          [6, 5],
        ],
      ],
    };
    expect(coordinatePoints(street).map(({ name, x }) => [name, x])).toEqual([
      ["1", 0],
      ["2", 1],
      ["3", 5],
      ["4", 6],
    ]);
  });
});

describe("coordinateText", () => {
  it("writes the text file with a heading and tabs", () => {
    expect(text("txt").split("\r\n").slice(0, 2)).toEqual([
      "Nokta no\tY (sağa)\tX (yukarı)",
      "1\t585580.286\t4402475.579",
    ]);
  });

  it("writes the point, Y, X and Z in columns", () => {
    expect(text("ncn").split("\r\n")[0]).toBe("1         585580.286   4402475.579      0.000");
  });

  it("writes both orders of columns for a controller, without a heading", () => {
    expect(text("csv-yx").split("\r\n")[0]).toBe("1,585580.286,4402475.579,0.000,");
    expect(text("csv-xy").split("\r\n")[0]).toBe("1,4402475.579,585580.286,0.000,");
  });

  it("writes words of 24 characters in millimetres", () => {
    const [first = ""] = text("gsi").split("\r\n");
    expect(first).toBe(
      "*110001+0000000000000001 81..00+0000000585580286 82..00+0000004402475579 83..00+0000000000000000 ",
    );
    expect(first.slice(1).length % 24).toBe(0);
  });

  it("writes fields of 16 characters, the north first", () => {
    const [heading, job, first] = text("sdr").split("\r\n");
    expect(heading).toBe("00NMSDR33 V04-04.02     02-Jan-26 03:04 211111");
    expect(job).toBe("10NMADA 101 / PARSEL121111");
    expect(first).toBe(
      `08KI               1${"4402475.579".padEnd(16)}${"585580.286".padEnd(16)}${"0.000".padEnd(16)}${" ".repeat(16)}`,
    );
  });

  it("writes the drawing and its points for a globe, with safe text", () => {
    const place: MapGeometry = {
      type: "MultiPolygon",
      coordinates: [
        [
          [
            [36.9, 39.7],
            [37, 39.7],
            [37, 39.8],
            [36.9, 39.7],
          ],
        ],
      ],
    };
    const kml = text("kml", place);
    expect(kml).toContain("<name>Ada 101 / Parsel 7 &#38; Çeşme</name>");
    expect(kml).toContain("<outerBoundaryIs><LinearRing><coordinates>36.9,39.7 37,39.7 37,39.8 36.9,39.7<");
    expect(kml.match(/<Point>/g)).toHaveLength(4);
    // A single point would only stand there twice.
    expect(text("kml", { type: "Point", coordinates: [36.9, 39.7] }).match(/<Point>/g)).toHaveLength(1);
  });

  it("writes GeoJSON of the points, or of the drawing with its rings closed", () => {
    const open: MapGeometry = {
      type: "Polygon",
      coordinates: [
        [
          [0, 0],
          [1, 0],
          [1, 1],
        ],
      ],
    };
    expect(JSON.parse(text("geojson-points", open)).features).toHaveLength(4);
    const [whole] = JSON.parse(text("geojson", open)).features;
    expect(whole.geometry.coordinates[0]).toEqual([
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 0],
    ]);
    expect(whole.properties.name).toBe("Ada 101 / Parsel 7 & Çeşme");
  });
});

describe("coordinateFile", () => {
  it("packs a KMZ, and marks only the text with Turkish letters", async () => {
    const bytes = async (format: CoordinateFormat) =>
      new Uint8Array(
        await (await coordinateFile(format, { title: "a", geometry: parcel }, now)).arrayBuffer(),
      );
    expect([...(await bytes("kmz")).slice(0, 2)]).toEqual([0x50, 0x4b]);
    expect([...(await bytes("txt")).slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    expect((await bytes("ncn"))[0]).toBe("1".charCodeAt(0));
  });

  it("gives every format a name of its own", () => {
    const names = (Object.keys(coordinateFormats) as CoordinateFormat[]).map((format) =>
      coordinateFileName("Ada 101 / Parsel 7", format),
    );
    expect(new Set(names).size).toBe(names.length);
    expect(names).toContain("ada-101-parsel-7.ncn");
    expect(coordinateFileName("—", "ncn")).toBe("koordinatlar.ncn");
  });
});
