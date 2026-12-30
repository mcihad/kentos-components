/*
 * What `common/map-view` draws, and the plain arithmetic around it. No map
 * library here, so an application can build and test its shapes without one.
 */
import type { MapPattern, MapPictogram } from "./map-looks";
import type { TagColor } from "./tag-color";

/** A position in WGS 84: longitude, then latitude; a third number (height) is ignored. */
export type MapPosition = readonly [number, number, ...number[]];

/** A GeoJSON geometry in WGS 84. */
export type MapGeometry =
  | { type: "Point"; coordinates: MapPosition }
  | { type: "MultiPoint"; coordinates: readonly MapPosition[] }
  | { type: "LineString"; coordinates: readonly MapPosition[] }
  | { type: "MultiLineString"; coordinates: readonly (readonly MapPosition[])[] }
  | { type: "Polygon"; coordinates: readonly (readonly MapPosition[])[] }
  | { type: "MultiPolygon"; coordinates: readonly (readonly (readonly MapPosition[])[])[] };

/**
 * What stands for a layer in the legend and for each of its points on the map. A line and an area stand only in the legend, and a
 * bowtie is the sign of a valve on technical drawings. A gauge, a disc with a hand, stands where something is measured. A
 * number is only for the few things that the map is about, `shapes`: a disc with the label of the point in it, as beside its
 * name in a list.
 */
export type MapMark =
  "dot" | "ring" | "square" | "diamond" | "triangle" | "bowtie" | "gauge" | "number" | "line" | "area";

/** One drawing on the map. */
export type MapShape = {
  id: string;
  geometry: MapGeometry;
  /** Written at the shape. */
  label?: string;
  /** "primary" (default) is the thing itself, "context" what lies around it, such as its parcel. */
  tone?: "primary" | "context";
  /** Its colour, by the names of `lib/tag-color`. Without one it has that of its layer, and else the primary colour. */
  color?: TagColor;
  /** How its point looks. Without it as those of its layer, and else a dot. */
  mark?: MapMark;
  /** What its area is filled with, such as grass or slabs, which tells the kinds of a layer apart. From far away only its colour is left. */
  pattern?: MapPattern;
  /**
   * What it is as a pictogram, such as a swing: in the middle of an area that has room for it, and in the place of the mark of
   * a point from close by.
   */
  icon?: MapPictogram;
  /**
   * `bold` stands out among many others, such as the answer to a question on a map full of pipes: a wide line, and in a layer
   * a point as large as one of `shapes` or an area with a wide edge and a fill. `broken`, which is paler, is for what is no longer in use.
   */
  look?: "broken" | "bold";
  /**
   * Its line runs one way, from its first place to its last, such as the water in a sewer. Arrows on it show that: filled
   * where the way is `known`, and hollow where it is only `assumed`.
   */
  direction?: "known" | "assumed";
};

/**
 * Many shapes of one kind under one name, such as the parcels of a neighborhood: drawn thinner than the shapes of the
 * map, over them, and switched on and off by the reader.
 */
export type MapLayer = {
  id: string;
  /** Its name in the legend, "Parseller". */
  label: string;
  shapes: readonly MapShape[];
  /** Fills its areas, as a map does with buildings; without it they are only outlined. */
  solid?: boolean;
  /**
   * The map shows its areas from far away, where a thin outline is lost among the streets: a light fill and a wider
   * outline. The application says so only while nothing else is drawn in them.
   */
  overview?: boolean;
  /**
   * The names of its areas stand above them and over all other layers, because these fill the areas, such as the lawns and the
   * trees of a park. A name in the middle would lie under them.
   */
  labelsAbove?: boolean;
  /** The colour of its shapes and of its switch, by the names of `lib/tag-color`; without it the primary colour. */
  color?: TagColor;
  /** How its points look, so that two kinds of things in one colour stay apart, and what its switch shows (default `dot`). */
  mark?: MapMark;
  /** What its areas are filled with, where they do not say it themselves, and what stands in its switch. */
  pattern?: MapPattern;
  /** The pictogram of its areas or points, where they have none of their own. */
  icon?: MapPictogram;
  /**
   * Its areas divide the ground, such as neighborhoods: an outline of dashes on a light ribbon, which two neighbours share
   * without a double line. It belongs under all other layers.
   */
  dashed?: boolean;
  /** The kinds that its shapes show by their looks, for the key of the map. */
  kinds?: readonly MapKind[];
  /** Nobody can press its shapes, such as a network from far away, whose lines are no records. */
  still?: boolean;
  /**
   * Steps back behind what the map is about while that is an answer: thinner lines without labels and arrows, and points that
   * say their names only from close by.
   */
  quiet?: boolean;
  /** Switched off: not drawn, and its shapes need not be there. */
  hidden?: boolean;
  /** Its shapes are on the way. */
  loading?: boolean;
  /** A few words beside its name: how many there are, or why none is drawn, "yakınlaştırın". */
  note?: string;
};

/** One look on the map and what it means, in the key: "Çocuk oyun alanı" beside its pictogram. */
export type MapKind = Pick<MapShape, "color" | "mark" | "pattern" | "icon"> & { label: string };

/** Where a map stands: the longitude and the latitude in its middle, and how close it is. */
export type MapPlace = { center: readonly [number, number]; zoom: number };

/** What the reader sees of the ground. */
export type MapWindow = {
  extent: MapExtent;
  /** Metres that one pixel shows in the middle of the map. */
  metersPerPixel: number;
  /** To open the map there again, as with `defaultPlace`. */
  place: MapPlace;
};

/** West, south, east, north, in degrees. */
export type MapExtent = readonly [number, number, number, number];

/** Every position of a geometry, in one list. */
export function geometryPositions(geometry: MapGeometry): readonly MapPosition[] {
  switch (geometry.type) {
    case "Point":
      return [geometry.coordinates];
    case "MultiPoint":
    case "LineString":
      return geometry.coordinates;
    case "MultiLineString":
    case "Polygon":
      return geometry.coordinates.flat();
    case "MultiPolygon":
      return geometry.coordinates.flat(2);
  }
}

/** The box around geometries; `null` when they hold no position. */
export function geometryExtent(geometries: readonly MapGeometry[]): MapExtent | null {
  let west = Number.POSITIVE_INFINITY;
  let south = Number.POSITIVE_INFINITY;
  let east = Number.NEGATIVE_INFINITY;
  let north = Number.NEGATIVE_INFINITY;
  for (const geometry of geometries) {
    for (const [longitude, latitude] of geometryPositions(geometry)) {
      if (!Number.isFinite(longitude) || !Number.isFinite(latitude)) continue;
      west = Math.min(west, longitude);
      east = Math.max(east, longitude);
      south = Math.min(south, latitude);
      north = Math.max(north, latitude);
    }
  }
  return west <= east ? [west, south, east, north] : null;
}

/** What a map opens on: the primary shapes, or all of them when none is primary. */
export function focusExtent(shapes: readonly MapShape[]): MapExtent | null {
  const primary = shapes.filter((shape) => shape.tone !== "context");
  return (
    geometryExtent(primary.map((shape) => shape.geometry)) ??
    geometryExtent(shapes.map((shape) => shape.geometry))
  );
}

/** Whether one box lies in another. */
export function holds(outer: MapExtent, inner: MapExtent): boolean {
  return outer[0] <= inner[0] && outer[1] <= inner[1] && outer[2] >= inner[2] && outer[3] >= inner[3];
}

/** A box on the screen, in pixels from the corner of the map: left, top, right, bottom. */
export type MapBox = readonly [left: number, top: number, right: number, bottom: number];

// The mark of a point is as large around its place, and beside a box it needs a little more than that.
const markRoom = 12;
const besideRoom = 24;

/**
 * How far everything on a map has to move, to the right and down, so that a thing on it no longer lies whole under a box, such
 * as its own card: the shorter way, up or to the right, that stays in the `free` part of the map. Null when some of it can be
 * seen already, when it is out of sight anyway, and when there is no room beside the box.
 */
export function wayFromUnder(
  thing: MapBox,
  cover: MapBox,
  free: MapBox,
): [right: number, down: number] | null {
  const [left, top, right, bottom] = thing;
  const isInSight = right >= free[0] && bottom >= free[1] && left <= free[2] && top <= free[3];
  const isCovered =
    Math.max(left, free[0]) > cover[0] - markRoom &&
    Math.max(top, free[1]) > cover[1] - markRoom &&
    Math.min(right, free[2]) < cover[2] + markRoom &&
    Math.min(bottom, free[3]) < cover[3] + markRoom;
  if (!isInSight || !isCovered) return null;
  const up = Math.min(bottom, free[3]) + besideRoom - cover[1];
  const aside = cover[2] + besideRoom - Math.max(left, free[0]);
  const fitsAbove = cover[1] - besideRoom >= free[1];
  const fitsBeside = cover[2] + besideRoom <= free[2];
  if (fitsAbove && (up <= aside || !fitsBeside)) return [0, -up];
  return fitsBeside ? [aside, 0] : null;
}

/** A box with room on every side, as a share of its own size: 0.5 makes it twice as wide and high. */
export function widened([west, south, east, north]: MapExtent, share: number): MapExtent {
  const [x, y] = [(east - west) * share, (north - south) * share];
  return [
    Math.max(-180, west - x),
    Math.max(-90, south - y),
    Math.min(180, east + x),
    Math.min(90, north + y),
  ];
}

/** Whether two lists draw the same: compared by content, so a new array of equal shapes changes nothing. */
export function sameShapes(one: readonly MapShape[], other: readonly MapShape[]): boolean {
  if (one === other) return true;
  if (one.length !== other.length) return false;
  return one.every((shape, at) => {
    const next = other[at] as MapShape;
    return (
      shape.id === next.id &&
      shape.label === next.label &&
      (shape.tone ?? "primary") === (next.tone ?? "primary") &&
      shape.color === next.color &&
      shape.mark === next.mark &&
      shape.pattern === next.pattern &&
      shape.icon === next.icon &&
      shape.look === next.look &&
      shape.direction === next.direction &&
      JSON.stringify(shape.geometry) === JSON.stringify(next.geometry)
    );
  });
}

/**
 * Whether a shape lies around a primary one, such as the parcel around its building. Its label stands at its edge then,
 * and in its middle otherwise, as that of a parcel beside another one: at the edge it would name the neighbour.
 */
export function surrounds(shape: MapShape, shapes: readonly MapShape[]): boolean {
  const own = geometryExtent([shape.geometry]);
  if (!own) return false;
  return shapes.some((other) => {
    if (other.tone === "context") return false;
    const box = geometryExtent([other.geometry]);
    return box !== null && holds(own, box);
  });
}

/**
 * Where the label of an area around others stands: the middle of its northernmost edge, so it does not fall on what
 * lies inside. `null` for points and lines.
 */
export function northEdge(geometry: MapGeometry): MapPosition | null {
  const rings =
    geometry.type === "Polygon"
      ? geometry.coordinates.slice(0, 1)
      : geometry.type === "MultiPolygon"
        ? geometry.coordinates.flatMap((polygon) => polygon.slice(0, 1))
        : [];
  let best: MapPosition | null = null;
  let height = Number.NEGATIVE_INFINITY;
  let width = 0;
  for (const ring of rings) {
    for (let at = 1; at < ring.length; at++) {
      const [x1, y1] = ring[at - 1] as MapPosition;
      const [x2, y2] = ring[at] as MapPosition;
      const middle = (y1 + y2) / 2;
      const length = Math.abs(x2 - x1);
      // Of edges at one height, the longer has more room for the words.
      if (middle > height || (middle === height && length > width)) {
        best = [(x1 + x2) / 2, middle];
        height = middle;
        width = length;
      }
    }
  }
  return best;
}

/** Twice the area of a ring, in the units of its positions. */
const spread = (ring: readonly MapPosition[]) =>
  Math.abs(
    ring.reduce((sum, [x, y], at) => {
      const [nextX, nextY] = ring[(at + 1) % ring.length] as MapPosition;
      return sum + x * nextY - nextX * y;
    }, 0),
  );

/**
 * Where a name stands above an area, or above the largest of several: as high as its highest place, and in the middle of its
 * top, so over the corner of a square on its tip, and over the upper end of a long one that runs down the map.
 */
export function placeAbove(geometry: MapGeometry): MapPosition | null {
  const polygons =
    geometry.type === "Polygon"
      ? [geometry.coordinates]
      : geometry.type === "MultiPolygon"
        ? geometry.coordinates
        : [];
  const rings = polygons.flatMap((polygon) => polygon.slice(0, 1)).filter((ring) => ring.length > 0);
  if (rings.length === 0) return null;
  const ring = rings.reduce((best, next) => (spread(next) > spread(best) ? next : best));
  const heights = ring.map(([, y]) => y);
  const [low, high] = [Math.min(...heights), Math.max(...heights)];
  const line = high - (high - low) / 4;
  let [west, east] = [Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY];
  const reach = (x: number) => {
    west = Math.min(west, x);
    east = Math.max(east, x);
  };
  ring.forEach(([x, y], at) => {
    if (y >= line) reach(x);
    const [nextX, nextY] = ring[(at + 1) % ring.length] as MapPosition;
    // The edge leaves the upper quarter, or comes into it, between its two corners.
    if (y >= line !== nextY >= line) reach(x + ((line - y) / (nextY - y)) * (nextX - x));
  });
  return [(west + east) / 2, high];
}

/** The scale bar for a map that shows `metersPerPixel`: a round distance of at most `maxWidth` pixels. */
export function scaleBar(metersPerPixel: number, maxWidth = 80): { width: number; label: string } | null {
  if (!(metersPerPixel > 0) || !Number.isFinite(metersPerPixel)) return null;
  const longest = metersPerPixel * maxWidth;
  const power = 10 ** Math.floor(Math.log10(longest));
  const meters = power * ([5, 2, 1].find((step) => step * power <= longest) ?? 1);
  const inKilometres = meters >= 1000;
  const number = (inKilometres ? meters / 1000 : meters).toLocaleString("tr-TR");
  return { width: Math.round(meters / metersPerPixel), label: `${number} ${inKilometres ? "km" : "m"}` };
}
