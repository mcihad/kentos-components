/*
 * Files with the coordinates of a drawing: its corners as numbered points, for
 * a text editor, a drawing program, the controller of a GNSS receiver or a
 * globe, and the drawing itself as GeoJSON. Made in the browser, without a
 * library. lib/coordinate-read reads the same files back.
 *
 * Surveyors' files hold metres on a plane, those of a globe longitude and
 * latitude. This file converts nothing: `coordinateFormats[format].system` says
 * which of the two a format takes, and the application brings the drawing in it.
 */

import type { MapGeometry, MapPosition } from "./map-shapes";
import { foldText } from "./search";
import { zip } from "./zip";

/** A numbered point. */
export type CoordinatePoint = {
  /** Its number or name. */
  name: string;
  /** To the right: east in metres, or the longitude. Turkish survey maps call it Y. */
  x: number;
  /** Upwards: north in metres, or the latitude. Turkish survey maps call it X. */
  y: number;
  /** The height in metres. */
  z?: number;
  /** What the point is, as a controller keeps it. */
  code?: string;
};

/** "projected" are metres on a plane, such as TUREF / TM36; "geographic" longitude and latitude in WGS 84. */
export type CoordinateSystem = "projected" | "geographic";

/** A kind of file. */
export type CoordinateFormat =
  "txt" | "ncn" | "csv-yx" | "csv-xy" | "gsi" | "sdr" | "kml" | "kmz" | "geojson-points" | "geojson";

/** What a format is: its ending, the coordinates it takes, and whom it is for. */
export type CoordinateFormatInfo = {
  extension: string;
  system: CoordinateSystem;
  /** For people and drawing programs, for the controller of a receiver, for a globe or a map, or the drawing whole. */
  group: "points" | "device" | "map" | "shape";
  /** Added to the name of the file where two formats share an ending. */
  suffix?: string;
};

/** Every format, in the order of a menu. */
export const coordinateFormats: Readonly<Record<CoordinateFormat, CoordinateFormatInfo>> = {
  txt: { extension: "txt", system: "projected", group: "points" },
  ncn: { extension: "ncn", system: "projected", group: "points" },
  "csv-yx": { extension: "csv", system: "projected", group: "device", suffix: "yx" },
  "csv-xy": { extension: "csv", system: "projected", group: "device", suffix: "xy" },
  gsi: { extension: "gsi", system: "projected", group: "device" },
  sdr: { extension: "sdr", system: "projected", group: "device" },
  kml: { extension: "kml", system: "geographic", group: "map" },
  kmz: { extension: "kmz", system: "geographic", group: "map" },
  "geojson-points": { extension: "geojson", system: "geographic", group: "map", suffix: "noktalar" },
  geojson: { extension: "geojson", system: "geographic", group: "shape" },
};

const samePlace = (one: MapPosition | undefined, other: MapPosition | undefined) =>
  one !== undefined && other !== undefined && one[0] === other[0] && one[1] === other[1];

/** A ring whose last position is its first one, as a closed area needs it. */
const closed = (ring: readonly MapPosition[]): readonly MapPosition[] =>
  ring.length === 0 || samePlace(ring[0], ring.at(-1)) ? ring : [...ring, ring[0] as MapPosition];

/** The parts of a geometry as runs of positions, each ring of an area closed. */
function runsOf(geometry: MapGeometry): readonly (readonly MapPosition[])[] {
  switch (geometry.type) {
    case "Point":
      return [[geometry.coordinates]];
    case "MultiPoint":
    case "LineString":
      return [geometry.coordinates];
    case "MultiLineString":
      return geometry.coordinates;
    case "Polygon":
      return geometry.coordinates.map(closed);
    case "MultiPolygon":
      return geometry.coordinates.flat().map(closed);
  }
}

/**
 * The corners of a drawing, numbered from 1 through all its parts. A ring ends where it begins, so its first point comes
 * again as the last one, with a number of its own: a controller refuses two points of one name.
 */
export function coordinatePoints(geometry: MapGeometry): CoordinatePoint[] {
  return runsOf(geometry)
    .flat()
    .map(([x, y, z], at) => ({ name: `${at + 1}`, x, y, ...(z === undefined ? {} : { z }) }));
}

/** Metres with millimetres, with a point before them in every language. */
const metres = (value: number) => value.toFixed(3);
const height = ({ z = 0 }: CoordinatePoint) => metres(z);

/** Survey programs read lines that end as those of Windows. */
const lines = (rows: readonly string[]) => rows.map((row) => `${row}\r\n`).join("");

/** Without letters that an old controller cannot show, for the fields of its files. */
const plain = (text: string) =>
  foldText(text)
    .toUpperCase()
    .replace(/[^A-Z0-9_./-]+/g, " ")
    .trim();

/** "Nokta no, Y, X" with tabs and a heading, so a spreadsheet takes it too. */
function txt(points: readonly CoordinatePoint[]): string {
  const heights = points.some(({ z }) => z !== undefined);
  return lines([
    ["Nokta no", "Y (sağa)", "X (yukarı)", ...(heights ? ["Z (kot)"] : [])].join("\t"),
    ...points.map((point) =>
      [point.name, metres(point.x), metres(point.y), ...(heights ? [height(point)] : [])].join("\t"),
    ),
  ]);
}

/** The point, Y, X and Z in columns, without a heading. */
function ncn(points: readonly CoordinatePoint[]): string {
  const width = points.reduce((most, { name }) => Math.max(most, name.length), 6);
  return lines(
    points.map((point) =>
      [
        point.name.replace(/\s+/g, "_").padEnd(width),
        metres(point.x).padStart(13),
        metres(point.y).padStart(13),
        height(point).padStart(10),
      ].join(" "),
    ),
  );
}

/** The name, both coordinates, the height and the code, as a controller names its columns; no heading. */
const csv = (points: readonly CoordinatePoint[], order: "yx" | "xy") =>
  lines(
    points.map((point) => {
      const pair = [metres(point.x), metres(point.y)];
      if (order === "xy") pair.reverse();
      return [plain(point.name), ...pair, height(point), plain(point.code ?? "")].join(",");
    }),
  );

/**
 * GSI-16: words of 24 characters, each with its index, a sign, 16 digits, and a space. 11 is the point with the number of
 * its line, 81 the east, 82 the north, 83 the height, all in millimetres.
 */
function gsi(points: readonly CoordinatePoint[]): string {
  const word = (index: string, value: number) => {
    const millimetres = Math.round(value * 1000);
    return `${index}..00${millimetres < 0 ? "-" : "+"}${`${Math.abs(millimetres)}`.padStart(16, "0")} `;
  };
  return lines(
    points.map((point, at) => {
      const line = `${(at % 9999) + 1}`.padStart(4, "0");
      const name = plain(point.name).replaceAll(" ", "").slice(-16).padStart(16, "0");
      return `*11${line}+${name} ${word("81", point.x)}${word("82", point.y)}${word("83", point.z ?? 0)}`;
    }),
  );
}

const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const two = (value: number) => `${value}`.padStart(2, "0");

/** SDR33: fields of 16 characters, the north before the east. The digits of the heading say gon, metre and that order. */
function sdr(title: string, points: readonly CoordinatePoint[], now: Date): string {
  const day = `${two(now.getDate())}-${months[now.getMonth()]}-${two(now.getFullYear() % 100)}`;
  const field = (value: string) => value.slice(0, 16).padEnd(16);
  return lines([
    `00NMSDR33 V04-04.02     ${day} ${two(now.getHours())}:${two(now.getMinutes())} 211111`,
    `10NM${field(plain(title) || "NOKTALAR")}121111`,
    ...points.map(
      (point) =>
        `08KI${plain(point.name).slice(-16).padStart(16)}${field(metres(point.y))}${field(metres(point.x))}${field(height(point))}${field(plain(point.code ?? ""))}`,
    ),
  ]);
}

/** About a tenth of a millimetre; a shorter number stays short. */
const degrees = (value: number) => `${Number(value.toFixed(9))}`;

/** Without the signs that no XML may hold, and with the five that mean something in it written as numbers. */
const xml = (text: string) =>
  [...text]
    .filter((sign) => sign >= " " || sign === "\t")
    .join("")
    .replace(/[&<>"']/g, (sign) => `&#${sign.charCodeAt(0)};`);

const places = (run: readonly MapPosition[]) => run.map(([x, y]) => `${degrees(x)},${degrees(y)}`).join(" ");

function kmlGeometry(geometry: MapGeometry): string {
  const area = (rings: readonly (readonly MapPosition[])[]) =>
    `<Polygon>${rings
      .map((ring, at) => {
        const side = at === 0 ? "outerBoundaryIs" : "innerBoundaryIs";
        return `<${side}><LinearRing><coordinates>${places(closed(ring))}</coordinates></LinearRing></${side}>`;
      })
      .join("")}</Polygon>`;
  const line = (run: readonly MapPosition[]) =>
    `<LineString><coordinates>${places(run)}</coordinates></LineString>`;
  const point = (at: MapPosition) => `<Point><coordinates>${places([at])}</coordinates></Point>`;
  const all = (parts: readonly string[]) =>
    parts.length === 1 ? (parts[0] as string) : `<MultiGeometry>${parts.join("")}</MultiGeometry>`;
  switch (geometry.type) {
    case "Point":
      return point(geometry.coordinates);
    case "MultiPoint":
      return all(geometry.coordinates.map(point));
    case "LineString":
      return line(geometry.coordinates);
    case "MultiLineString":
      return all(geometry.coordinates.map(line));
    case "Polygon":
      return area(geometry.coordinates);
    case "MultiPolygon":
      return all(geometry.coordinates.map(area));
  }
}

/** The drawing, and in a folder of its own its points. A single point is its own drawing. */
function kml(title: string, geometry: MapGeometry, points: readonly CoordinatePoint[]): string {
  const mark = (name: string, inside: string) => `<Placemark><name>${xml(name)}</name>${inside}</Placemark>`;
  const corners = points.map(({ name, x, y }) =>
    mark(name, kmlGeometry({ type: "Point", coordinates: [x, y] })),
  );
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<kml xmlns="http://www.opengis.net/kml/2.2"><Document>',
    `<name>${xml(title)}</name>`,
    mark(title, kmlGeometry(geometry)),
    ...(geometry.type === "Point" ? [] : ["<Folder><name>Noktalar</name>", ...corners, "</Folder>"]),
    "</Document></kml>",
    "",
  ].join("\n");
}

/** Of the drawing whole, every ring closed as GeoJSON asks for it. */
function closedGeometry(geometry: MapGeometry): MapGeometry {
  if (geometry.type === "Polygon") return { ...geometry, coordinates: geometry.coordinates.map(closed) };
  if (geometry.type !== "MultiPolygon") return geometry;
  return { ...geometry, coordinates: geometry.coordinates.map((rings) => rings.map(closed)) };
}

const geojson = (features: readonly { name: string; geometry: MapGeometry }[]) =>
  `${JSON.stringify({
    type: "FeatureCollection",
    features: features.map(({ name, geometry }) => ({ type: "Feature", properties: { name }, geometry })),
  })}\n`;

/** The text of a file; that of a KMZ is the KML in it. `geometry` is in the system that the format takes. */
export function coordinateText(
  format: CoordinateFormat,
  { title, geometry }: { title: string; geometry: MapGeometry },
  now = new Date(),
): string {
  const points = coordinatePoints(geometry);
  switch (format) {
    case "txt":
      return txt(points);
    case "ncn":
      return ncn(points);
    case "csv-yx":
      return csv(points, "yx");
    case "csv-xy":
      return csv(points, "xy");
    case "gsi":
      return gsi(points);
    case "sdr":
      return sdr(title, points, now);
    case "kml":
    case "kmz":
      return kml(title, geometry, points);
    case "geojson-points":
      return geojson(
        points.map(({ name, x, y }) => ({ name, geometry: { type: "Point", coordinates: [x, y] } })),
      );
    case "geojson":
      return geojson([{ name: title, geometry: closedGeometry(geometry) }]);
  }
}

const types: Partial<Record<CoordinateFormat, string>> = {
  kml: "application/vnd.google-earth.kml+xml",
  "geojson-points": "application/geo+json",
  geojson: "application/geo+json",
};

/** Makes a file of a drawing, whose `geometry` is in the system that the format takes. */
export async function coordinateFile(
  format: CoordinateFormat,
  drawing: { title: string; geometry: MapGeometry },
  now = new Date(),
): Promise<Blob> {
  const text = coordinateText(format, drawing, now);
  if (format === "kmz") {
    return new Blob([await zip([{ name: "doc.kml", content: text }], now)], {
      type: "application/vnd.google-earth.kmz",
    });
  }
  // Only the heading of the text file has Turkish letters; a mark before the others would be part of the first point.
  return new Blob([format === "txt" ? `\uFEFF${text}` : text], {
    type: types[format] ?? "text/plain;charset=utf-8",
  });
}

/** The name of a file: "Ada 101 / Parsel 7" → "ada-101-parsel-7.ncn". */
export function coordinateFileName(title: string, format: CoordinateFormat): string {
  const { extension, suffix } = coordinateFormats[format];
  const slug = foldText(title)
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, 80)
    .replace(/^-|-$/g, "");
  return `${[slug || "koordinatlar", ...(suffix ? [suffix] : [])].join("-")}.${extension}`;
}
