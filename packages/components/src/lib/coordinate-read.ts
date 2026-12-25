/*
 * Reads files with coordinates that somebody brings: the text of a survey or
 * drawing program, of the controller of a GNSS receiver, or of a globe. The
 * files that lib/coordinate-file writes read back as they were. Nothing here
 * converts one system into another or knows which plane the metres are on: the
 * application asks for that, and for what it wants to draw from the points
 * (`shapeOfPoints`).
 *
 * What a line does not say is not guessed: a line that holds no point is
 * listed in `unread`, and `order` says "unsure" when nothing tells east from
 * north.
 */

import type { CoordinatePoint, CoordinateSystem } from "./coordinate-file";
import type { MapGeometry, MapPosition } from "./map-shapes";
import { unzip } from "./zip";

/** What the file turned out to be. "text" is every table of points: TXT, CSV, NCN and their like. */
export type CoordinateSource = "text" | "gsi" | "sdr" | "kml" | "kmz" | "geojson";

/** Which of two numbers comes first in a line: Y, the east ("yx"), or X, the north ("xy"). */
export type CoordinateOrder = "yx" | "xy";

/** What a file with coordinates holds. */
export type CoordinateContent = {
  source: CoordinateSource;
  system: CoordinateSystem;
  /** The single points, in the order of the file. */
  points: CoordinatePoint[];
  /** The lines and the areas, which only KML and GeoJSON know. */
  shapes: { name: string; geometry: MapGeometry }[];
  /** How the numbers of a line were taken; "unsure" when they could be either, and then as `order` said or "yx". */
  order: CoordinateOrder | "unsure";
  /** The lines that hold no point, counted from 1. */
  unread: { line: number; text: string }[];
};

/** The largest file that is read, and the most points. */
export const coordinateLimits = { bytes: 20 * 1024 * 1024, points: 200_000 } as const;

const tooMany = () =>
  new Error(
    `Dosyada çok fazla nokta var. En çok ${coordinateLimits.points.toLocaleString("tr-TR")} nokta okunur.`,
  );

/** The endings that a file field offers, as its `accept`. */
export const coordinateFileTypes = ".txt,.ncn,.csv,.asc,.xyz,.pnt,.gsi,.sdr,.kml,.kmz,.geojson,.json";

/* ---------------------------------------------------------------- Tables */

/** One number: with a decimal sign, or in groups of thousands. "585580.2,4402475.5" are two. */
const oneNumber = /^[+-]?(?:\d+[.,]?|\d*[.,]\d+|\d{1,3}(?:\.\d{3})+(?:,\d*)?|\d{1,3}(?:,\d{3})+(?:\.\d*)?)$/;

/** "4402475.579", "4.402.475,579", "4402475,579": the last sign between digits is the decimal one. */
function numberOf(text: string): number | null {
  const word = text.trim();
  if (!oneNumber.test(word)) return null;
  const last = Math.max(word.lastIndexOf("."), word.lastIndexOf(","));
  if (last < 0) return Number(word);
  const sign = word[last] as string;
  const other = sign === "." ? "," : ".";
  // The same sign twice only parts thousands: 4.402.475
  const parts = word.split(sign).length > 2;
  const plain = parts
    ? word.replaceAll(sign, "").replace(other, ".")
    : word.replaceAll(other, "").replace(sign, ".");
  const value = Number(plain);
  return Number.isFinite(value) ? value : null;
}

/** The sign between the columns: a tab or a semicolon when there is one, then a comma, and otherwise spaces. */
function cellsOf(line: string): string[] {
  const sign = line.includes("\t") ? "\t" : line.includes(";") ? ";" : null;
  if (sign) {
    // A column at the left may be empty, but a line that a tab only moves in has its columns inside.
    const cells = line.split(sign).map((cell) => cell.trim());
    if (cells.filter(Boolean).length > 1 || line === line.trim()) return cells;
  }
  const spaced = line.trim().split(/\s+/);
  // "1, 585580.286, 4402475.579" is parted by commas; "1 585580,286 4402475,579" has them inside its numbers.
  const inside =
    !spaced.some((cell) => /^,|,$/.test(cell)) &&
    (spaced.length > 2 || (spaced.length === 2 && spaced.every((cell) => numberOf(cell) !== null)));
  if (line.includes(",") && !inside) {
    return line.split(",").map((cell) => cell.trim().replace(/^"(.*)"$/, "$1"));
  }
  return spaced;
}

type Pair = { name: string; first: number; second: number; z?: number; code?: string };

/** The point of a line, whose first cell is its name unless it is `nameless`. */
function pairOf(cells: readonly string[], at: number, nameless: boolean): Pair | null {
  const [name, ...rest] = nameless || cells.length === 2 ? ["", ...cells] : cells;
  const [first, second, z] = [0, 1, 2].map((index) => numberOf(rest[index] ?? "")) as (number | null)[];
  if (typeof first !== "number" || typeof second !== "number") return null;
  const code = rest
    .slice(typeof z === "number" ? 3 : 2)
    .join(" ")
    .trim();
  return {
    name: name || `${at}`,
    first,
    second,
    ...(typeof z === "number" ? { z } : {}),
    ...(code ? { code } : {}),
  };
}

/** Whether two numbers are the east and the north of a place in metres, in either order. No height and no name looks so. */
function isPlace(one: number | null, other: number | null): boolean {
  if (one === null || other === null) return false;
  const [small, large] = [Math.abs(one), Math.abs(other)].sort((a, b) => a - b) as [number, number];
  return small >= 100_000 && small < 1_000_000 && large >= 1_000_000;
}

/**
 * How a line of three or more cells begins: "place" when only its first two numbers can be the coordinates, as in "Y X Z",
 * "decimals" when its first cell has decimals, as hardly a name does, and otherwise "name".
 */
function beginningOf(cells: readonly string[]): "place" | "decimals" | "name" {
  const [first, second, third] = [0, 1, 2].map((index) => numberOf(cells[index] ?? "")) as [
    number | null,
    number | null,
    number | null,
  ];
  if (first === null || second === null || isPlace(second, third)) return "name";
  if (isPlace(first, second)) return "place";
  return /[.,]\d{2,}$/.test(cells[0] ?? "") ? "decimals" : "name";
}

/**
 * Metres to the east have at most six digits before the point in every zone, and those to the north seven from 9° on, so
 * a file nearly always says itself which is which.
 */
function orderOf(pairs: readonly Pair[]): CoordinateOrder | "unsure" {
  const large = (value: number) => Math.abs(value) >= 1_000_000;
  if (pairs.length === 0) return "unsure";
  if (pairs.every(({ first, second }) => !large(first) && large(second))) return "yx";
  if (pairs.every(({ first, second }) => large(first) && !large(second))) return "xy";
  return "unsure";
}

type Read = Omit<CoordinateContent, "source">;

function placed(pairs: readonly Pair[], unread: Read["unread"], asked: CoordinateOrder | undefined): Read {
  const found = orderOf(pairs);
  // What somebody chose counts, unless the numbers themselves say otherwise.
  const taken = found === "unsure" ? (asked ?? "yx") : found;
  const points = pairs.map(
    ({ name, first, second, z, code }): CoordinatePoint => ({
      name,
      x: taken === "yx" ? first : second,
      y: taken === "yx" ? second : first,
      ...(z === undefined ? {} : { z }),
      ...(code === undefined ? {} : { code }),
    }),
  );
  return { system: systemOf(points), points, shapes: [], order: found, unread };
}

/** Numbers that fit on a globe are degrees: no plane of a survey has its places a few metres from the equator. */
const systemOf = (points: readonly { x: number; y: number }[]): CoordinateSystem =>
  points.every(({ x, y }) => Math.abs(x) <= 180 && Math.abs(y) <= 180) ? "geographic" : "projected";

const linesOf = (text: string) =>
  text.split(/\r\n|\r|\n/).map((line, at) => ({ line: at + 1, text: line.trim(), whole: line }));

function readTable(text: string, order?: CoordinateOrder): Read {
  const rows = linesOf(text)
    .filter((row) => row.text !== "")
    .map(({ line, text: said, whole }) => {
      const cells = cellsOf(whole);
      while (cells.at(-1) === "") cells.pop();
      return { line, text: said, cells, beginning: cells.length > 2 ? beginningOf(cells) : undefined };
    });
  // A first cell with decimals is a coordinate only when every line has one: "12.10" may be the name of a point.
  const nameless = rows.every(
    ({ cells, beginning }) => beginning !== "name" || (!pairOf(cells, 0, false) && !pairOf(cells, 0, true)),
  );
  const pairs: Pair[] = [];
  const unread: Read["unread"] = [];
  for (const [at, { line, text: said, cells, beginning }] of rows.entries()) {
    const isNameless = beginning === "place" || (nameless && beginning === "decimals");
    const pair = pairOf(cells, pairs.length + 1, isNameless);
    if (pair) {
      if (pairs.length === coordinateLimits.points) throw tooMany();
      pairs.push(pair);
    } else if (at > 0 || /\d{3}/.test(said)) {
      // Only the first line may be the names of the columns.
      unread.push({ line, text: said });
    }
  }
  return placed(pairs, unread, order);
}

/* ---------------------------------------------------------------- Controllers */

/** Millimetres, their tenths or hundredths, by the last sign before the value. Feet are not read. */
const gsiUnits: Readonly<Record<string, number>> = { "0": 1000, "6": 10_000, "8": 100_000, ".": 1000 };

function readGsi(text: string): Read {
  const points: CoordinatePoint[] = [];
  const unread: Read["unread"] = [];
  for (const row of linesOf(text)) {
    if (row.text === "") continue;
    const words = new Map(
      [...row.text.matchAll(/(?:^\*?|\s)(\d{2})([\d.]{4})([+-])(\S+)/g)].map(
        ([, index, info, sign, value]) => [
          index as string,
          { info: info as string, sign: sign as string, value: value as string },
        ],
      ),
    );
    // 81 to 83 are the place of the point, 84 to 86 that of the instrument.
    const metres = (index: string) => {
      const word = words.get(index);
      const unit = word && gsiUnits[word.info.slice(-1)];
      if (!word || !unit || !/^\d+$/.test(word.value)) return undefined;
      return (Number(word.value) / unit) * (word.sign === "-" ? -1 : 1);
    };
    const name = words.get("11")?.value.replace(/^0+(?=.)/, "");
    const [x, y, z] = [
      metres("81") ?? metres("84"),
      metres("82") ?? metres("85"),
      metres("83") ?? metres("86"),
    ];
    if (name === undefined || x === undefined || y === undefined) {
      unread.push({ line: row.line, text: row.text });
      continue;
    }
    if (points.length === coordinateLimits.points) throw tooMany();
    points.push({ name, x, y, ...(z === undefined ? {} : { z }) });
  }
  return { system: "projected", points, shapes: [], order: "yx", unread };
}

function readSdr(text: string): Read {
  const pairs: Pair[] = [];
  const unread: Read["unread"] = [];
  let order: CoordinateOrder = "xy";
  for (const [at, whole] of text.split(/\r\n|\r|\n/).entries()) {
    const record = whole.slice(0, 2);
    // The fifth digit of the heading says whether the north or the east comes first.
    if (record === "00") order = whole.trimEnd().at(-2) === "2" ? "yx" : "xy";
    // 02 is a station, 08 a point.
    if (record !== "02" && record !== "08") continue;
    const field = (index: number) => whole.slice(4 + index * 16, 20 + index * 16).trim();
    const [first, second, z] = [numberOf(field(1)), numberOf(field(2)), numberOf(field(3))];
    if (first === null || second === null) {
      unread.push({ line: at + 1, text: whole.trim() });
      continue;
    }
    if (pairs.length === coordinateLimits.points) throw tooMany();
    const code = record === "08" ? field(4) : "";
    pairs.push({
      name: field(0).replace(/^0+(?=.)/, "") || `${pairs.length + 1}`,
      first,
      second,
      ...(z === null ? {} : { z }),
      ...(code ? { code } : {}),
    });
  }
  const points = pairs.map(
    ({ first, second, name, z, code }): CoordinatePoint => ({
      name,
      x: order === "yx" ? first : second,
      y: order === "yx" ? second : first,
      ...(z === undefined ? {} : { z }),
      ...(code === undefined ? {} : { code }),
    }),
  );
  return { system: "projected", points, shapes: [], order, unread };
}

/* ---------------------------------------------------------------- Globes and maps */

type Found = { name: string; geometry: MapGeometry };

/** Points apart from the rest, each with a name. */
function sorted(found: readonly Found[]): Read {
  const points: CoordinatePoint[] = [];
  const shapes: Found[] = [];
  let corners = 0;
  const add = (name: string, [x, y, z]: MapPosition) => {
    points.push({ name: name || `${points.length + 1}`, x, y, ...(z === undefined ? {} : { z }) });
  };
  for (const { name, geometry } of found) {
    if (geometry.type === "Point") add(name, geometry.coordinates);
    else if (geometry.type === "MultiPoint") for (const place of geometry.coordinates) add("", place);
    else {
      corners += JSON.stringify(geometry.coordinates).split("],").length;
      shapes.push({ name, geometry });
    }
    if (points.length + corners > coordinateLimits.points) throw tooMany();
  }
  return { system: "geographic", points, shapes, order: "yx", unread: [] };
}

const entities: Readonly<Record<string, string>> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };

const unescaped = (text: string) =>
  text.replace(/&(?:#(\d{1,7})|#x([\da-f]{1,6})|(\w+));/gi, (whole, decimal, hex, name) => {
    if (name) return entities[name as string] ?? whole;
    const code = decimal ? Number(decimal) : Number.parseInt(hex as string, 16);
    return code <= 0x10ffff ? String.fromCodePoint(code) : "";
  });

/** An element of a KML file with what is in it. */
type Node = { tag: string; text: string; inside: Node[] };

/** The elements of an XML text, without their attributes and prefixes. Enough for KML, and the same in a worker. */
function parseXml(text: string): Node {
  const root: Node = { tag: "", text: "", inside: [] };
  const open = [root];
  // A comment, a CDATA part, an instruction or a type, a tag, or what stands between them.
  const parts =
    /<!--[\s\S]*?-->|<!\[CDATA\[([\s\S]*?)\]\]>|<[?!][^>]*>|<(\/?)(?:[\w.-]+:)?([\w.-]+)(?:"[^"]*"|'[^']*'|[^>"'])*>|([^<]+)/g;
  for (const [whole, literal, end, tag, between] of text.matchAll(parts)) {
    const current = open.at(-1) as Node;
    if (literal !== undefined) current.text += literal;
    else if (between !== undefined) current.text += unescaped(between);
    else if (tag !== undefined && end) {
      // An end that no start waits for is passed over.
      const at = open.findLastIndex((node) => node.tag === tag);
      if (at > 0) open.length = at;
    } else if (tag !== undefined) {
      const node: Node = { tag, text: "", inside: [] };
      current.inside.push(node);
      if (!whole.endsWith("/>")) open.push(node);
    }
  }
  return root;
}

const child = (node: Node, tag: string) => node.inside.find((inner) => inner.tag === tag);

function placesOf(node: Node | undefined): MapPosition[] {
  return ((node && child(node, "coordinates")?.text.trim().split(/\s+/)) ?? [])
    .map((place) => place.split(",").map(Number))
    .filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y))
    .map(([x, y, z]) =>
      z && Number.isFinite(z) ? [x as number, y as number, z] : [x as number, y as number],
    );
}

function readKml(text: string): Read {
  const found: Found[] = [];
  const walk = (node: Node, name: string) => {
    const own = node.tag === "Placemark" ? (child(node, "name")?.text.trim() ?? "") : name;
    if (node.tag === "Point") {
      const [place] = placesOf(node);
      if (place) found.push({ name: own, geometry: { type: "Point", coordinates: place } });
    } else if (node.tag === "LineString" || node.tag === "LinearRing") {
      const places = placesOf(node);
      if (places.length > 1) found.push({ name: own, geometry: { type: "LineString", coordinates: places } });
    } else if (node.tag === "Polygon") {
      const rings = ["outerBoundaryIs", "innerBoundaryIs"]
        .flatMap((side) => node.inside.filter((inner) => inner.tag === side))
        .map((side) => placesOf(child(side, "LinearRing")))
        .filter((ring) => ring.length > 2);
      if (rings.length > 0) found.push({ name: own, geometry: { type: "Polygon", coordinates: rings } });
    } else {
      for (const inner of node.inside) walk(inner, own);
    }
  };
  walk(parseXml(text), "");
  return sorted(found);
}

async function readKmz(bytes: Uint8Array<ArrayBuffer>): Promise<Read> {
  const files = unzip(bytes, coordinateLimits.bytes) ?? [];
  // The main document is the first one at the top of the archive.
  const document =
    files.find(({ name }) => /^[^/]+\.kml$/i.test(name)) ?? files.find(({ name }) => /\.kml$/i.test(name));
  if (!document) throw new Error("KMZ dosyasının içinde KML yok.");
  return readKml(new TextDecoder().decode(await document.bytes()));
}

const isPosition = (value: unknown): value is MapPosition =>
  Array.isArray(value) && value.length >= 2 && value.every((part) => Number.isFinite(part));

/** How deep the lists of a geometry go, by its type. */
const depths: Readonly<Record<MapGeometry["type"], number>> = {
  Point: 0,
  MultiPoint: 1,
  LineString: 1,
  MultiLineString: 2,
  Polygon: 2,
  MultiPolygon: 3,
};

const isNested = (value: unknown, depth: number): boolean =>
  depth === 0
    ? isPosition(value)
    : Array.isArray(value) && value.length > 0 && value.every((part) => isNested(part, depth - 1));

function readGeoJson(text: string): Read {
  let whole: unknown;
  try {
    whole = JSON.parse(text);
  } catch {
    throw new Error("Dosya geçerli bir GeoJSON değil.");
  }
  const found: Found[] = [];
  const walk = (value: unknown, name: string) => {
    if (typeof value !== "object" || value === null) return;
    const { type, features, geometries, geometry, properties, coordinates } = value as Record<
      string,
      unknown
    >;
    if (Array.isArray(features)) for (const feature of features) walk(feature, "");
    else if (Array.isArray(geometries)) for (const part of geometries) walk(part, name);
    else if (type === "Feature") {
      const { name: own, ad, no } = (properties ?? {}) as Record<string, unknown>;
      walk(geometry, `${own ?? ad ?? no ?? ""}`);
    } else if (typeof type === "string" && type in depths) {
      if (isNested(coordinates, depths[type as MapGeometry["type"]])) {
        found.push({ name, geometry: { type, coordinates } as MapGeometry });
      }
    }
  };
  walk(whole, "");
  const read = sorted(found);
  // The standard knows only WGS 84, but older programs write metres.
  const places = [...read.points, ...read.shapes.flatMap(({ geometry }) => firstPlace(geometry))];
  return { ...read, system: systemOf(places) };
}

function firstPlace(geometry: MapGeometry): { x: number; y: number }[] {
  let place: unknown = geometry.coordinates;
  while (Array.isArray(place) && Array.isArray(place[0])) place = place[0];
  return isPosition(place) ? [{ x: place[0], y: place[1] }] : [];
}

/* ---------------------------------------------------------------- Files */

/** UTF-8, with or without a mark, or the old Turkish code page of Windows programs. */
function textOf(bytes: Uint8Array): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1254").decode(bytes);
  }
}

/**
 * Reads a file by what it holds, not by its ending. `order` says which number comes first where the file does not. Fails
 * with a Turkish message when it is too large, damaged, or holds nothing.
 */
export async function readCoordinates(
  file: Blob,
  options: { order?: CoordinateOrder } = {},
): Promise<CoordinateContent> {
  if (file.size > coordinateLimits.bytes) throw new Error("Dosya çok büyük. En çok 20 MB okunur.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const content = await contentOf(bytes, options.order);
  if (content.points.length === 0 && content.shapes.length === 0) {
    throw new Error("Dosyada okunabilen bir koordinat yok.");
  }
  return content;
}

async function contentOf(
  bytes: Uint8Array<ArrayBuffer>,
  order?: CoordinateOrder,
): Promise<CoordinateContent> {
  // The start of an archive. "PK1" is a point of a road.
  if ([0x50, 0x4b, 3, 4].every((byte, at) => bytes[at] === byte))
    return { source: "kmz", ...(await readKmz(bytes)) };
  const text = textOf(bytes);
  const start = text.trimStart();
  if (start.startsWith("<")) return { source: "kml", ...readKml(text) };
  if (start.startsWith("{")) return { source: "geojson", ...readGeoJson(text) };
  if (/^00(?:NM|RE)SDR/.test(start)) return { source: "sdr", ...readSdr(text) };
  if (/^\*?(?:11|41)[\d.]{4}[+-]/.test(start)) return { source: "gsi", ...readGsi(text) };
  return { source: "text", ...readTable(text, order) };
}

/** The rings in a row of places: each ends where it begins, and the last one is closed. */
function ringsOf(places: readonly MapPosition[]): MapPosition[][] {
  const rings: MapPosition[][] = [];
  let ring: MapPosition[] = [];
  const isStart = (place: MapPosition, of = ring) => of[0]?.[0] === place[0] && of[0]?.[1] === place[1];
  for (const place of places) {
    const ends = ring.length > 2 && isStart(place);
    ring.push(place);
    if (!ends) continue;
    rings.push(ring);
    ring = [];
  }
  const [first] = ring;
  // Some programs write the end of a ring twice.
  const isEndAgain = ring.length === 1 && first && isStart(first, rings.at(-1));
  if (first && !isEndAgain) rings.push([...ring, first]);
  return rings;
}

/** Where the outline of a ring crosses a line from west to east, from the west on. */
function crossings(ring: readonly MapPosition[], y: number): number[] {
  const found: number[] = [];
  for (const [at, [x1, y1]] of ring.entries()) {
    const [x2, y2] = ring[at + 1] ?? [x1, y1];
    if (y1 > y !== y2 > y) found.push(x1 + ((y - y1) / (y2 - y1)) * (x2 - x1));
  }
  return found.sort((a, b) => a - b);
}

/** A place inside a ring, not on its outline, where it may touch another one. */
function insideOf(ring: readonly MapPosition[]): MapPosition | null {
  const heights = [...new Set(ring.map(([, y]) => y))].sort((a, b) => a - b);
  const [low, high] = [heights[0], heights[1]];
  if (low === undefined || high === undefined) return null;
  const y = (low + high) / 2;
  const [west, east] = crossings(ring, y);
  return west === undefined || east === undefined ? null : [(west + east) / 2, y];
}

const holds = (ring: readonly MapPosition[], [x, y]: MapPosition) =>
  crossings(ring, y).filter((crossing) => crossing > x).length % 2 === 1;

/**
 * The drawing that points make in their order: single points, a line, or an area. A ring ends where it begins, or with the
 * last point, and the next point begins another one: a hole when it lies in the ring before it, and otherwise another part.
 * `null` when there are too few of them.
 */
export function shapeOfPoints(
  points: readonly CoordinatePoint[],
  type: "Point" | "LineString" | "Polygon",
): MapGeometry | null {
  const places = points.map(({ x, y }): MapPosition => [x, y]);
  const [first] = places;
  if (!first) return null;
  if (type === "Point") {
    return places.length === 1 ? { type, coordinates: first } : { type: "MultiPoint", coordinates: places };
  }
  if (type === "LineString") return places.length < 2 ? null : { type, coordinates: places };
  const rings = ringsOf(places);
  // A point or two behind a closed ring make no area, and leaving them out would say nothing about it.
  if (rings.some((ring) => ring.length < 4)) return null;
  const parts: MapPosition[][][] = [];
  for (const ring of rings) {
    const inside = insideOf(ring);
    const [outer, ...holes] = parts.at(-1) ?? [];
    const isHole = inside && outer && holds(outer, inside) && !holes.some((hole) => holds(hole, inside));
    if (isHole) parts.at(-1)?.push(ring);
    else parts.push([ring]);
  }
  const [only] = parts;
  return parts.length === 1 && only
    ? { type, coordinates: only }
    : { type: "MultiPolygon", coordinates: parts };
}
