import { describe, expect, it } from "vitest";
import {
  type CoordinateFormat,
  coordinateFile,
  coordinateFormats,
  coordinatePoints,
} from "./coordinate-file";
import { readCoordinates, shapeOfPoints } from "./coordinate-read";
import type { MapGeometry } from "./map-shapes";
import { zip } from "./zip";

const read = (text: string, order?: "yx" | "xy") => readCoordinates(new Blob([text]), { order });

const metres: MapGeometry = {
  type: "Polygon",
  coordinates: [
    [
      [585580.286, 4402475.579],
      [585590, 4402475.5],
      [585590, 4402480],
      [585580.286, 4402475.579],
    ],
  ],
};
const globe: MapGeometry = {
  type: "Polygon",
  coordinates: [
    [
      [36.991234567, 39.75],
      [37, 39.75],
      [37, 39.76],
      [36.991234567, 39.75],
    ],
  ],
};

describe("readCoordinates", () => {
  it.each(Object.keys(coordinateFormats) as CoordinateFormat[])(
    "reads back what it writes: %s",
    async (format) => {
      const { system } = coordinateFormats[format];
      const geometry = system === "projected" ? metres : globe;
      const content = await readCoordinates(await coordinateFile(format, { title: "Parsel <7>", geometry }));
      expect(content.system).toBe(system);
      expect(content.unread).toEqual([]);
      if (format === "geojson" || format.startsWith("km")) {
        expect(content.shapes).toEqual([{ name: "Parsel <7>", geometry }]);
      }
      if (format !== "geojson") {
        expect(content.points.map(({ name, x, y }) => ({ name, x, y }))).toEqual(coordinatePoints(geometry));
      }
    },
  );

  it("finds the order of the columns by the size of the numbers", async () => {
    expect(await read("P1 4402475.579 585580.286 1250.10 AGAC")).toMatchObject({
      order: "xy",
      points: [{ name: "P1", x: 585580.286, y: 4402475.579, z: 1250.1, code: "AGAC" }],
    });
    // Local numbers say nothing, so the choice counts.
    expect(await read("1;100,5;200,25", "xy")).toMatchObject({ order: "unsure" });
    expect((await read("1;1000,5;2000,25", "xy")).points).toEqual([{ name: "1", x: 2000.25, y: 1000.5 }]);
  });

  it.each([
    ["1 585580,286 4402475,579"],
    ["1, 585580.286, 4402475.579"],
    ['"1",585580.286,4402475.579'],
    ["1\t585.580,286\t4.402.475,579"],
    ["1 ,585580.286 ,4402475.579"],
    ["585580,286 4402475,579"],
    ["\t585580.286\t4402475.579"],
    ["\t1 585580.286 4402475.579"],
  ])("understands the signs of numbers and columns: %s", async (line) => {
    expect((await read(line)).points).toEqual([{ name: "1", x: 585580.286, y: 4402475.579 }]);
  });

  it("numbers places without a name, passes over a heading, and lists what is no point", async () => {
    const content = await read("Y X\n585580.286 4402475.579\nburada bir not\n585590 4402480\n");
    expect(content.points.map(({ name }) => name)).toEqual(["1", "2"]);
    expect(content.unread).toEqual([{ line: 3, text: "burada bir not" }]);
  });

  it.each([
    ["585580.286 4402475.579 1250.10", { name: "1", x: 585580.286, y: 4402475.579, z: 1250.1 }],
    ["4402475 585580 1250", { name: "1", x: 585580, y: 4402475, z: 1250 }],
    ["585580.286 4402475.579 AGAC", { name: "1", x: 585580.286, y: 4402475.579, code: "AGAC" }],
    ["\t585580.286\t4402475.579\t1250.10", { name: "1", x: 585580.286, y: 4402475.579, z: 1250.1 }],
    ["36.991234 39.750000 1250", { name: "1", x: 36.991234, y: 39.75, z: 1250 }],
    // A name that is a number, even one as large as a place or with decimals.
    ["100001 585580.286 4402475.579", { name: "100001", x: 585580.286, y: 4402475.579 }],
    ["12.10 585580.286 4402475.579 7", { name: "12.10", x: 585580.286, y: 4402475.579, z: 7 }],
  ])("tells a line without a name from one with it: %s", async (line, point) => {
    expect(await read(line)).toMatchObject({ points: [point], unread: [] });
    expect((await read(line)).points).toEqual([point]);
  });

  it("takes a decimal number for a coordinate only when every line begins with one", async () => {
    expect((await read("12.10 100.5 200.25\nA 101.5 201.25")).points.map(({ name }) => name)).toEqual([
      "12.10",
      "A",
    ]);
  });

  it("lists a line whose numbers cannot be parted", async () => {
    const content = await read("1 585580.286 4402475.579\n2 585580.286,4402475.579");
    expect(content.points).toHaveLength(1);
    expect(content.unread).toEqual([{ line: 2, text: "2 585580.286,4402475.579" }]);
  });

  it("does not take the points of a road for an archive", async () => {
    expect(await read("PK1 585580 4402475")).toMatchObject({ source: "text", points: [{ name: "PK1" }] });
  });

  it("reads the shorter words of an older controller", async () => {
    expect(await read("110001+0000A110 81..00+00005387 82..00-00000992 83..00+00032881")).toMatchObject({
      source: "gsi",
      points: [{ name: "A110", x: 5.387, y: -0.992, z: 32.881 }],
    });
  });

  it("reads the stations and points of a survey, the east first when its heading says so", async () => {
    const field = (value: string) => value.padEnd(16);
    const point = `08TP${"00000009".padStart(16)}${field("510.50400000")}${field("908.83800000")}${field("19.69900000")}11`;
    const heading = "00NMSDR33 V04-04.02     01-Jan-26 00:00 2111";
    expect((await read(`${heading}11\n10NMJOB\n${point}`)).points).toEqual([
      { name: "9", x: 908.838, y: 510.504, z: 19.699, code: "11" },
    ]);
    expect((await read(`${heading}21\n${point}`)).points[0]).toMatchObject({ x: 510.504, y: 908.838 });
  });

  it("reads a KML of another program: prefixes, comments, CDATA, holes and several parts", async () => {
    const ring = (places: string) => `<k:LinearRing><k:coordinates>${places}</k:coordinates></k:LinearRing>`;
    const content =
      await read(`<?xml version="1.0"?><!-- <Point/> --><k:kml xmlns:k="a>b"><k:Placemark id='1'>
      <k:name><![CDATA[Bahçe & Ev]]></k:name><k:MultiGeometry><k:Point><k:coordinates>37,39.7,1250</k:coordinates></k:Point>
      <k:Polygon><k:innerBoundaryIs>${ring("2,2 3,2 3,3 2,2")}</k:innerBoundaryIs><k:outerBoundaryIs>${ring("0,0 9,0 9,9 0,0")}</k:outerBoundaryIs></k:Polygon>
      </k:MultiGeometry></k:Placemark></k:kml>`);
    expect(content.points).toEqual([{ name: "Bahçe & Ev", x: 37, y: 39.7, z: 1250 }]);
    expect(content.shapes).toEqual([
      {
        name: "Bahçe & Ev",
        geometry: {
          type: "Polygon",
          coordinates: [
            [
              [0, 0],
              [9, 0],
              [9, 9],
              [0, 0],
            ],
            [
              [2, 2],
              [3, 2],
              [3, 3],
              [2, 2],
            ],
          ],
        },
      },
    ]);
  });

  it("reads GeoJSON with metres and passes over what is no geometry", async () => {
    const content = await read(
      JSON.stringify({
        type: "GeometryCollection",
        geometries: [metres, { type: "Point", coordinates: ["a"] }, null],
      }),
    );
    expect(content).toMatchObject({
      system: "projected",
      points: [],
      shapes: [{ name: "", geometry: metres }],
    });
  });

  it("reads the old Turkish code page", async () => {
    // "ağaç" in windows-1254
    const line = [...new TextEncoder().encode("1 585580 4402475 0 a"), 0xf0, 0x61, 0xe7];
    expect((await readCoordinates(new Blob([new Uint8Array(line)]))).points[0]?.code).toBe("ağaç");
  });

  it("says what is wrong with a file", async () => {
    await expect(read("")).rejects.toThrow("Dosyada okunabilen bir koordinat yok.");
    await expect(read("{")).rejects.toThrow("Dosya geçerli bir GeoJSON değil.");
    const archive = await zip([{ name: "a.txt", content: "a" }]);
    await expect(readCoordinates(new Blob([archive]))).rejects.toThrow("KMZ dosyasının içinde KML yok.");
    const kmz = await zip([{ name: "doc.kml", content: "<kml/>".repeat(200) }]);
    // The packed content begins after the header of the entry and its name.
    kmz.fill(0xff, 30 + "doc.kml".length, 30 + "doc.kml".length + 8);
    await expect(readCoordinates(new Blob([kmz]))).rejects.toThrow("Arşiv bozuk");
  });
});

describe("shapeOfPoints", () => {
  const points = [
    { name: "1", x: 0, y: 0 },
    { name: "2", x: 1, y: 0 },
    { name: "3", x: 1, y: 1 },
  ];

  it("closes an area once", () => {
    const area = {
      type: "Polygon",
      coordinates: [
        [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 0],
        ],
      ],
    };
    expect(shapeOfPoints(points, "Polygon")).toEqual(area);
    expect(shapeOfPoints([...points, { name: "4", x: 0, y: 0 }], "Polygon")).toEqual(area);
  });

  const square = (at: number, size: number): [number, number][] => [
    [at, at],
    [at + size, at],
    [at + size, at + size],
    [at, at + size],
    [at, at],
  ];
  const named = (places: readonly (readonly [number, number])[]) =>
    places.map(([x, y], at) => ({ name: `${at + 1}`, x, y }));

  it("parts the rings of an area again: its holes, an island in one, and a part beside it", () => {
    const [outer, hole, island] = [square(0, 100), square(10, 50), square(20, 10)];
    // It shares a side with the outer ring.
    const beside: [number, number][] = [
      [100, 0],
      [200, 0],
      [200, 100],
      [100, 100],
      [100, 0],
    ];
    expect(shapeOfPoints(named([...outer, ...hole]), "Polygon")).toEqual({
      type: "Polygon",
      coordinates: [outer, hole],
    });
    const parts: MapGeometry = { type: "MultiPolygon", coordinates: [[outer, hole], [island], [beside]] };
    expect(shapeOfPoints(coordinatePoints(parts), "Polygon")).toEqual(parts);
  });

  it("takes the end of a ring that comes twice once, and refuses points behind it that make no area", () => {
    const outer = square(0, 100);
    expect(shapeOfPoints(named([...outer, [0, 0]]), "Polygon")).toEqual({
      type: "Polygon",
      coordinates: [outer],
    });
    expect(shapeOfPoints(named([...outer, [300, 300], [400, 400]]), "Polygon")).toBeNull();
  });

  it("makes nothing of too few points", () => {
    expect(shapeOfPoints([], "Point")).toBeNull();
    expect(shapeOfPoints(points.slice(0, 1), "LineString")).toBeNull();
    expect(shapeOfPoints(points.slice(0, 2), "Polygon")).toBeNull();
    expect(shapeOfPoints(points.slice(0, 1), "Point")).toEqual({ type: "Point", coordinates: [0, 0] });
  });
});
