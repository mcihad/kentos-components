/*
 * The one place OpenLayers (`ol`) is imported. common/map-view loads this file
 * on first use, so the library is a chunk of its own and costs nothing until a
 * map appears. Its own controls and style sheet are not used: what stands on
 * the map is drawn by the component with the kit's parts.
 */

// kit-lint-ignore-file ol-import: this is the kit's OpenLayers build.
import Feature from "ol/Feature";
import GeoJSON from "ol/format/GeoJSON";
import type Geometry from "ol/geom/Geometry";
import LineString from "ol/geom/LineString";
import MultiLineString from "ol/geom/MultiLineString";
import MultiPolygon from "ol/geom/MultiPolygon";
import Point from "ol/geom/Point";
import Polygon from "ol/geom/Polygon";
import DoubleClickZoom from "ol/interaction/DoubleClickZoom";
import { defaults as interactions } from "ol/interaction/defaults";
import PointerInteraction from "ol/interaction/Pointer";
import TileLayer from "ol/layer/Tile";
import VectorLayer from "ol/layer/Vector";
import OlMap from "ol/Map";
import type MapBrowserEvent from "ol/MapBrowserEvent";
import { fromLonLat, getPointResolution, toLonLat, transformExtent } from "ol/proj";
import VectorSource from "ol/source/Vector";
import XYZ from "ol/source/XYZ";
import CircleStyle from "ol/style/Circle";
import Fill from "ol/style/Fill";
import RegularShape from "ol/style/RegularShape";
import Stroke from "ol/style/Stroke";
import Style from "ol/style/Style";
import Text from "ol/style/Text";
import { getUid } from "ol/util";
import View from "ol/View";
import { tokenColors, withAlpha } from "./chart-theme";
import {
  focusExtent,
  geometryExtent,
  isFaint,
  type MapBox,
  type MapExtent,
  type MapLayer,
  type MapMark,
  type MapPlace,
  type MapShape,
  type MapWindow,
  northEdge,
  surrounds,
  wayFromUnder,
} from "./map-shapes";
import {
  attracted,
  cornersNextTo,
  type MapSketch,
  type MapSketchPlace,
  metersAlong,
  metersBetween,
  metersText,
  nearestOnLine,
  withCorner,
  withMovedPlace,
  withoutPlace,
  withPlace,
} from "./map-sketch";
import { type TagColor, tagColors } from "./tag-color";

/** The appearance as a map needs it: resolved colours and type. */
export type MapPaint = {
  primary: string;
  /** Letters on the primary colour. */
  onPrimary: string;
  /** The colours that shapes and layers name. */
  tones: Readonly<Record<TagColor, string>>;
  context: string;
  /** Under lines and around points: white in light and dark, against any ground. */
  casing: string;
  text: string;
  /** Words in the colour of the institution, which a dark ground needs lighter than its fills. */
  brandText: string;
  halo: string;
  fontFamily: string;
  /** The small text size in pixels, never under 12. */
  fontSize: number;
};

/** Reads the tokens in effect at `element` into what a canvas understands. */
export function readMapPaint(element: HTMLElement): MapPaint {
  const { color, done } = tokenColors(element);
  const root = getComputedStyle(element.ownerDocument.documentElement);
  const paint: MapPaint = {
    primary: color("--primary"),
    onPrimary: color("--primary-foreground"),
    tones: Object.fromEntries(tagColors.map((name) => [name, color(`--tag-${name}`)])) as Record<
      TagColor,
      string
    >,
    context: color("--text-muted"),
    casing: color("--media-fg"),
    text: color("--text-strong"),
    brandText: color("--text-brand"),
    halo: color("--surface-card"),
    fontFamily: getComputedStyle(element).fontFamily,
    fontSize: Math.max(12, Math.round((Number.parseFloat(root.fontSize) || 16) * 0.8)),
  };
  done();
  return paint;
}

/** The ground under the shapes. */
export type MapTiles = { url: string; maxZoom?: number };

/** A drawn map, as the component drives it. */
export type MapSurface = {
  /** Puts these shapes in place of the ones drawn. */
  draw: (shapes: readonly MapShape[]) => void;
  /** Puts these layers in place of the ones drawn; one whose list of shapes is the same is left as it is. */
  layers: (layers: readonly MapLayer[]) => void;
  /** Marks the shape that somebody chose, and draws it itself while neither the shapes nor a layer do. */
  mark: (shape: MapShape | null) => void;
  /**
   * Says what the card covers. The map moves so far that the chosen shape, or the last place of a sketch, does not lie whole
   * under it, until somebody moves the map or it goes elsewhere.
   */
  card: (box: MapBox | null) => void;
  /** What somebody draws by hand. While there is a sketch, a press puts a place and chooses no shape. */
  sketch: (sketch: MapSketch | null) => void;
  /** The first look: at a place, or else at the shapes, and without any at `home`. */
  open: (place: MapPlace | undefined, home: MapExtent | null) => void;
  /** What a map without shapes shows and comes back to, once the application knows it. */
  home: (extent: MapExtent | null) => void;
  /** Goes to a part of the ground, such as where a search found something, or exactly to where a map stood before. */
  go: (goal: MapExtent | MapPlace) => void;
  /** Shows the primary shapes: at once, or on the way of so many milliseconds. */
  focus: (duration?: number) => void;
  /** It stands where the reader works now, so a new size does not take it to the shapes either. */
  stay: () => void;
  /** Where the reader took the map by hand, for a map that follows in its place; null while it stands where the application put it. */
  left: () => MapPlace | null;
  /** One step closer (1) or farther (-1). */
  zoomBy: (steps: number) => void;
  paint: (paint: MapPaint) => void;
  /** Call when the box of the map changed its size. */
  resize: () => void;
  destroy: () => void;
};

// A single point opens at this zoom, which shows its building and street.
const pointZoom = 18;
const defaultMaxZoom = 19;
// What a map without shapes shows: Turkey.
const emptyExtent: MapExtent = [25.6, 35.8, 44.9, 42.2];

const tileClass = "ol-layer kit-map-tiles";

const largest = <T>(parts: readonly T[], size: (part: T) => number): T | undefined =>
  parts.reduce<T | undefined>((best, part) => (best && size(best) >= size(part) ? best : part), undefined);

/** The longest line of a drawing of lines. */
const courseOf = (geometry: Geometry | undefined): LineString | undefined =>
  geometry instanceof MultiLineString
    ? largest(geometry.getLineStrings(), (part) => part.getLength())
    : geometry instanceof LineString
      ? geometry
      : undefined;

/** One place for the words of a shape, however many parts it has: inside its largest area, or halfway along its longest line. */
function middleOf(geometry: Geometry | undefined): Point | undefined {
  if (geometry instanceof Polygon) return geometry.getInteriorPoint();
  if (geometry instanceof MultiPolygon) {
    return largest(geometry.getPolygons(), (part) => part.getArea())?.getInteriorPoint();
  }
  const line = courseOf(geometry);
  return line && new Point(line.getCoordinateAt(0.5));
}

/**
 * `middle` is the place of the label of a line or an area, and `edge` that of an area `around` others: the parcel of a
 * building, or a neighborhood whose streets the layers show. `rank` is highest for the first shape.
 */
type Labelled = { shape: MapShape; rank: number; around: boolean; middle?: Point; edge?: Point };

const isCornered = (mark: MapMark | undefined) =>
  mark === "square" || mark === "diamond" || mark === "triangle" || mark === "bowtie";

/** A mark that tells its thing apart from the plain round ones, also from far away. */
const isOwnSign = (mark: MapMark | undefined) => isCornered(mark) || mark === "gauge";

const toneOf = (paint: MapPaint, name: TagColor | undefined) => (name ? paint.tones[name] : paint.primary);

/** One of several things that the map is about, each with its number in a disc: a list beside the map has the same discs. */
const isNumbered = (shape: MapShape): shape is MapShape & { label: string } =>
  shape.mark === "number" && isPoint(shape) && !!shape.label;

/** Where valves or stops stand close together, a disc hides those after it whole, with their numbers. */
function numberStyles(
  paint: MapPaint,
  { label, color, look }: MapShape & { label: string },
  { colour, zIndex, marked }: { colour: string; zIndex: number; marked: boolean },
): Style[] {
  // White digits need more contrast than a colour of the map has, so a disc in one of them is light with dark digits.
  const filled = !color && !isFaint(look);
  const disc = (radius: number, fill: string, rim: string) =>
    new Style({
      image: new CircleStyle({
        radius,
        fill: new Fill({ color: fill }),
        stroke: new Stroke({ color: rim, width: 2 }),
        // Always drawn, and no label over it.
        declutterMode: "obstacle",
      }),
      zIndex,
    });
  const radius = Math.round(paint.fontSize * 0.8) + (marked ? 1 : 0);
  return [
    ...(marked ? [disc(radius + 4, paint.casing, colour)] : []),
    filled ? disc(radius, colour, paint.casing) : disc(radius, paint.halo, colour),
    new Style({
      text: new Text({
        text: label,
        font: `700 ${label.length > 2 ? paint.fontSize - 4 : paint.fontSize - 1}px ${paint.fontFamily}`,
        fill: new Fill({ color: filled ? paint.onPrimary : paint.text }),
        // The middle of a digit is a little above that of its line.
        offsetY: 1,
        overflow: true,
        declutterMode: "obstacle",
      }),
      zIndex,
    }),
  ];
}

/**
 * What a point with a mark is drawn with, the lowest first. A ring is hollow, so a line ends at it, and a mark with corners
 * or a hand reaches a little farther out.
 */
function pointImages(
  mark: MapMark | undefined,
  radius: number,
  colour: string,
  rim: string,
  width: number,
  declutterMode: "obstacle" | "none",
): (CircleStyle | RegularShape)[] {
  if (mark === "bowtie") {
    // Two triangles whose tips meet in the point, over the rim of both, which would part the tips if it lay on them.
    const reach = radius * 1.1;
    const halves = (fill: string, stroke?: Stroke) =>
      [-1, 1].map(
        (side) =>
          new RegularShape({
            fill: new Fill({ color: fill }),
            stroke,
            declutterMode,
            points: 3,
            radius: reach,
            angle: (-side * Math.PI) / 2,
            displacement: [side * reach, 0],
          }),
      );
    return [...halves(rim, new Stroke({ color: rim, width: 2 * width })), ...halves(colour)];
  }
  if (mark === "gauge") {
    // A disc with room for its hand, which goes from the middle up to the right. It covers a valve that stands there whole.
    const disc = radius * 1.75;
    const hand = disc * 0.4;
    const angle = Math.PI / 4;
    return [
      new CircleStyle({
        fill: new Fill({ color: colour }),
        stroke: width > 0 ? new Stroke({ color: rim, width }) : undefined,
        declutterMode,
        radius: disc,
      }),
      new RegularShape({
        stroke: new Stroke({ color: rim, width: disc * 0.3, lineCap: "round", lineJoin: "round" }),
        declutterMode,
        // Two corners make a line, turned about its own middle.
        points: 2,
        radius: hand,
        angle,
        displacement: [hand * Math.sin(angle), hand * Math.cos(angle)],
      }),
    ];
  }
  const hollow = mark === "ring";
  const look = {
    fill: new Fill({ color: hollow ? rim : colour }),
    stroke: width > 0 ? new Stroke({ color: hollow ? colour : rim, width }) : undefined,
    declutterMode,
  };
  if (!isCornered(mark)) return [new CircleStyle({ ...look, radius })];
  return [
    new RegularShape({
      ...look,
      points: mark === "triangle" ? 3 : 4,
      radius: radius * 1.3,
      angle: mark === "square" ? Math.PI / 4 : 0,
    }),
  ];
}

const isPoint = ({ geometry }: MapShape) => geometry.type === "Point" || geometry.type === "MultiPoint";
const isLine = ({ geometry }: MapShape) =>
  geometry.type === "LineString" || geometry.type === "MultiLineString";
/** How many lines the shapes have together. */
const lineCount = (shapes: readonly MapShape[]) =>
  shapes.reduce(
    (count, { geometry }) => count + (geometry.type === "MultiLineString" ? geometry.coordinates.length : 1),
    0,
  );

/**
 * A stroke of the thing itself. What is certain lies over what is not, on a light rim that lifts it off the streets. A pale
 * one has no rim, which would make it the brightest line of a dark map.
 */
function ownStrokes(paint: MapPaint, { color, look }: MapShape, width: number, rim: number): Style[] {
  const colour = toneOf(paint, color);
  const stroke = (color: string, width: number, zIndex: number, lineDash?: number[]) =>
    new Style({ stroke: new Stroke({ color, width, lineDash }), zIndex });
  const under = withAlpha(paint.casing, 0.9);
  // The round ends of the dashes would close the gaps of a wide line.
  const dash = Math.max(1, width / 4);
  return isFaint(look)
    ? [
        stroke(under, width, 3),
        stroke(withAlpha(colour, 0.5), width, 4, look === "broken" ? [8 * dash, 6 * dash] : undefined),
      ]
    : [stroke(under, width + 2 * rim, 3), stroke(colour, width, 5)];
}

/** Whether a shape is a line that the map is about, and not one of its surroundings. */
const isOwnLine = (shape: MapShape) => isLine(shape) && shape.tone !== "context";

/** The areas of the map and what lies around them, which lie under its layers. */
function groundStyles(paint: MapPaint, { shape }: Labelled, { marked }: { marked: boolean }): Style[] {
  if (isPoint(shape) || isOwnLine(shape)) return [];
  if (shape.tone !== "context") return ownStrokes(paint, shape, 2, 1);
  // What lies around the thing itself is only an outline of dashes.
  const [color, width] = marked ? [paint.primary, 2] : [paint.context, 1.25];
  return [new Style({ stroke: new Stroke({ color, width, lineDash: [5, 4] }), zIndex: 1 })];
}

// As many lines are a network, and no street.
const networkLines = 40;

/**
 * The lines that the map is about. From far away those of a whole network are thin, or they would flow into one another. The
 * chosen one is twice as wide.
 */
function lineStyles(
  paint: MapPaint,
  { shape }: { shape: MapShape },
  { resolution, network, marked = false }: { resolution: number; network: boolean; marked?: boolean },
): Style[] {
  if (!isOwnLine(shape)) return [];
  const [width, rim] = !network || resolution < 3 ? [4, 1] : resolution < 8 ? [3, 0.5] : [2.5, 0];
  return marked ? ownStrokes(paint, shape, width * 2, 1) : ownStrokes(paint, shape, width, rim);
}

/** The points of the map and every label, which stand over its layers. */
function topStyles(
  paint: MapPaint,
  { shape, rank, around, middle, edge: north }: Labelled,
  inSight: (edge: Point) => Point,
  { marked, layered }: { marked: boolean; layered: boolean },
): Style[] {
  const edge = around || layered ? north : undefined;
  const context = shape.tone === "context";
  const own = toneOf(paint, shape.color);
  const colour = context && !marked ? paint.context : isFaint(shape.look) ? withAlpha(own, 0.5) : own;
  // The images of one zIndex lie under all of its texts, so each disc has its own, over the labels of the other shapes. The
  // chosen one lies over them all.
  if (isNumbered(shape))
    return numberStyles(paint, shape, { colour, marked, zIndex: marked ? 1000 : 20 + rank });
  const list: Style[] = [];
  if (isPoint(shape)) {
    const radius = (context ? 4 : 7) + (marked ? 2 : 0);
    // Always drawn, and no label over it.
    const images = pointImages(shape.mark, radius, colour, paint.casing, context ? 2 : 3, "obstacle");
    list.push(...images.map((image) => new Style({ image, zIndex: context ? 1 : 3 })));
  }
  if (shape.label) {
    list.push(
      new Style({
        // Asked again for each frame, because the edge may lie outside the map by then.
        geometry: edge ? () => inSight(edge) : middle,
        text: new Text({
          text: shape.label,
          font: `${context ? 500 : 600} ${paint.fontSize}px ${paint.fontFamily}`,
          fill: new Fill({ color: context ? paint.context : shape.color ? paint.text : paint.brandText }),
          stroke: new Stroke({ color: paint.halo, width: 4 }),
          overflow: true,
          // Over the line of an area around others, and else beside a point or a line.
          offsetY: isPoint(shape)
            ? paint.fontSize + 12
            : isLine(shape)
              ? -paint.fontSize
              : edge
                ? -paint.fontSize + 2
                : 0,
          declutterMode: context ? "declutter" : "obstacle",
        }),
        zIndex: context ? 10 : 11,
      }),
    );
  }
  return list;
}

/**
 * A shape of a layer as it is drawn, with the colour and the mark of its layer: its size on the ground, what it looks like,
 * and where its label stands once it has one.
 */
type Drawn = { shape: MapShape; width: number; looks: string; middle?: Point };

const looksKey = ({ color, mark, look }: MapShape) => `${color ?? ""}/${mark ?? ""}/${look ?? ""}`;

// Farther out than this the points of a layer are dots without a rim. A sign of its own stays, for what is rare.
const pointResolution = 1.5;

/**
 * How the shapes of one layer look. A layer may have thousands, and they are drawn again for each frame of a move, so
 * its few styles are made once for each colour, mark, and look, and a label only where its shape has room for it.
 */
function layerStyles(paint: MapPaint, solid: boolean) {
  const stylesOf = ({ color, mark, look }: MapShape) => {
    const colour = toneOf(paint, color);
    // What is not certain, or no longer in use, is paler, and a colour of its own needs less help to be seen than ours.
    const strength = isFaint(look) ? 0.45 : 1;
    const dash = look === "broken" ? [5, 4] : undefined;
    const area = (line: number, width: number, fill: number, zIndex: number) =>
      new Style({
        stroke: new Stroke({ color: withAlpha(colour, line * strength), width, lineDash: dash }),
        // Without a fill the ground shows through as it is; `within` finds the area under the pointer.
        fill: fill > 0 ? new Fill({ color: withAlpha(colour, fill * strength) }) : undefined,
        zIndex,
      });
    const line = (alpha: number, width: number, zIndex: number) =>
      new Style({
        stroke: new Stroke({ color: withAlpha(colour, alpha * strength), width, lineDash: dash }),
        zIndex,
      });
    const point = (radius: number, zIndex: number) =>
      pointImages(mark, radius, withAlpha(colour, strength), paint.casing, 1.5, "none").map(
        (image) => new Style({ image, zIndex }),
      );
    return {
      plain: {
        area: [solid ? area(0.7, 1, 0.2, 1) : area(0.6, 1.25, 0, 1)],
        // A line as wide as the one under it would mix its colour with that one at the edges.
        line: [look === "bold" ? line(1, 3, 2) : line(color ? 0.85 : 0.45, 2, 2)],
        point: point(4, 3),
      },
      active: {
        area: [area(1, 2.5, solid ? 0.4 : 0, 5)],
        line: [line(1, 4, 5)],
        point: point(6, 6),
      },
      dot: isOwnSign(mark)
        ? point(4, 3)
        : pointImages("dot", 1.5, withAlpha(colour, strength), paint.casing, 0, "none").map(
            (image) => new Style({ image, zIndex: 3 }),
          ),
    };
  };
  const made = new Map<string, ReturnType<typeof stylesOf>>();
  const styled = ({ shape, looks }: Drawn) => {
    const known = made.get(looks);
    if (known) return known;
    const styles = stylesOf(shape);
    made.set(looks, styles);
    return styles;
  };
  const text = (label: string, along: boolean) =>
    new Text({
      text: label,
      font: `500 ${paint.fontSize}px ${paint.fontFamily}`,
      fill: new Fill({ color: paint.text }),
      stroke: new Stroke({ color: paint.halo, width: along ? 5 : 3 }),
      // The name of a street runs along it, and comes again on a long one.
      placement: along ? "line" : "point",
      repeat: along ? 500 : undefined,
      overflow: !along,
    });
  /** The number of a door above its point, plain words without a plate. */
  const number = (label: string) =>
    new Text({
      text: label,
      font: `600 ${paint.fontSize}px ${paint.fontFamily}`,
      fill: new Fill({ color: paint.text }),
      stroke: new Stroke({ color: paint.halo, width: 2.5 }),
      offsetY: -paint.fontSize + 1,
      overflow: true,
    });
  const kindOf = (shape: MapShape) => (isPoint(shape) ? "point" : isLine(shape) ? "line" : "area");
  return {
    /** The shape without its label. */
    own(drawn: Drawn, resolution: number, lively: boolean): Style[] {
      const { plain, active, dot } = styled(drawn);
      const kind = kindOf(drawn.shape);
      if (lively) return active[kind];
      return kind === "point" && resolution > pointResolution ? dot : plain[kind];
    },
    /** The label of the shape, where there is room for it. */
    label({ shape, width, middle }: Drawn, feature: Feature, resolution: number): Style[] {
      const { label } = shape;
      if (!label) return [];
      const kind = kindOf(shape);
      const words = label.length * paint.fontSize * 0.6;
      const fits = kind === "point" ? resolution < 0.8 : width / resolution > words;
      if (!fits) return [];
      return [
        new Style({
          geometry: kind === "area" ? middle : (feature.getGeometry() as Geometry),
          // The number of a door stands on a plate, as on its wall, and covers its point.
          text: kind === "point" ? number(label) : text(label, kind === "line"),
          zIndex: 10,
        }),
      ];
    },
  };
}

/** The shapes of a layer, and over them the labels of its lines, which hold the same shapes. */
function layerPair(): { layer: VectorLayer; labels: VectorLayer } {
  const source = new VectorSource<Feature>();
  return {
    layer: new VectorLayer({ source, declutter: true }),
    labels: new VectorLayer({ source, declutter: true }),
  };
}

const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const isTouch = ({ originalEvent }: MapBrowserEvent) =>
  (originalEvent as PointerEvent).pointerType === "touch";

/** How near in pixels a press has to come to what attracts it. A finger covers more than the tip of a mouse. */
const reachOf = (event: MapBrowserEvent) => (isTouch(event) ? 20 : 10);

/** Two presses within so many milliseconds are a double one. */
const doublePress = 400;

/** What somebody holds of a sketch: one of its places, or one that comes in at an index. */
type Held = { index: number; isNew: boolean; place: MapSketchPlace };

/** The drawing by hand on an open map: it draws the sketch over everything else, and gives each change of it back. */
function sketchOn(
  map: OlMap,
  {
    target,
    paint,
    near,
    light,
    onChange,
    onEnd,
    onCancel,
  }: {
    target: HTMLElement;
    paint: () => MapPaint;
    /** The drawn shapes in a box of the map that somebody could press, or `all` of them. */
    near: (box: [number, number, number, number], all?: boolean) => readonly Feature[];
    /** Lights up the shape onto which the next place goes, and shows what a press does by the pointer. */
    light: (feature: Feature | null, cursor: string) => void;
    /** The places after a step, and whether it put the last one there. */
    onChange: (places: readonly MapSketchPlace[], isNewLast: boolean) => void;
    onEnd: () => void;
    onCancel: () => void;
  },
) {
  const view = map.getView();
  let sketch: MapSketch | null = null;
  /** Where a press would put the next place, while the pointer is over the map or somebody uses the keys. */
  let next: MapSketchPlace | null = null;
  /** The place that somebody takes elsewhere now, or a corner that they pull out of the line. */
  let held: Held | null = null;
  /** Whether somebody draws with the keys, and the next place is the middle of the map. */
  let byKeys = false;

  const layer = new VectorLayer({
    source: new VectorSource<Feature>(),
    // Over the labels of the shapes.
    zIndex: 110,
    updateWhileAnimating: true,
    updateWhileInteracting: true,
  });
  map.addLayer(layer);

  const shapeOf = (feature: Feature) =>
    ((feature.get("labelled") ?? feature.get("drawn")) as { shape: MapShape }).shape;
  const pointOf = ({ at }: MapSketchPlace) => fromLonLat([...at]);
  /** The shapes around a place that the sketch joins, with their drawings. */
  const joinable = ([x = 0, y = 0]: number[], reach: number) => {
    const { joins } = sketch ?? {};
    if (!joins) return new Map<MapShape, Feature>();
    return new Map(
      near([x - reach, y - reach, x + reach, y + reach])
        .map((feature) => [shapeOf(feature), feature] as const)
        .filter(([shape]) => joins(shape)),
    );
  };
  /** The next corners of the lines that follow the point. */
  const following = (from: readonly [number, number]) => {
    const around = fromLonLat([...from]);
    return cornersNextTo(from, [...joinable(around, 1).keys()]);
  };
  /** So many pixels around a place, in metres on the ground. */
  const metersOf = (pixels: number, coordinate: number[]) =>
    pixels * getPointResolution(view.getProjection(), view.getResolution() ?? 1, coordinate, "m");
  /** Where a place at a pixel goes: onto what attracts it, or where it is. */
  const settle = (pixel: number[], reach: number): { place: MapSketchPlace; feature: Feature | null } => {
    const coordinate = map.getCoordinateFromPixel(pixel);
    const at = toLonLat(coordinate) as [number, number];
    const resolution = view.getResolution() ?? 1;
    const { from } = sketch ?? {};
    const found = joinable(coordinate, reach * resolution);
    // What the point leaves behind, or takes along, would only hold it back.
    const others = [...found.keys()].filter(
      (shape) =>
        !from ||
        (cornersNextTo(from, [shape]).length === 0 &&
          !(shape.geometry.type === "Point" && metersBetween(shape.geometry.coordinates, from) < 0.15)),
    );
    const place = attracted(at, others, metersOf(reach, coordinate));
    return { place: place ?? { at }, feature: (place?.on && found.get(place.on)) ?? null };
  };

  const placesNow = (): readonly MapSketchPlace[] => {
    const places = sketch?.places ?? [];
    if (!held) return places;
    return (held.isNew ? withCorner : withMovedPlace)(places, held.index, held.place);
  };

  const show = () => {
    const source = layer.getSource() as VectorSource<Feature>;
    source.clear(true);
    if (!sketch) return;
    const { kind, from, mark, color, whole } = sketch;
    const look = paint();
    const colour = toneOf(look, color);
    const add = (geometry: Geometry, styles: Style[]) => {
      const feature = new Feature(geometry);
      feature.setStyle(styles);
      source.addFeature(feature);
    };
    const line = (places: readonly number[][], sure: boolean) =>
      add(new LineString([...places]), [
        new Style({
          stroke: new Stroke({ color: withAlpha(look.casing, 0.9), width: sure ? 6 : 4 }),
          zIndex: 1,
        }),
        new Style({
          stroke: new Stroke({ color: colour, width: sure ? 4 : 2, lineDash: sure ? undefined : [6, 6] }),
          zIndex: 2,
        }),
      ]);
    // One that went onto something is filled, and one that stands alone is hollow.
    const corner = (place: MapSketchPlace, radius: number) =>
      add(new Point(pointOf(place)), [
        new Style({
          image: new CircleStyle({
            radius,
            fill: new Fill({ color: place.on ? colour : look.casing }),
            stroke: new Stroke({ color: place.on ? look.casing : colour, width: 2.5 }),
          }),
          zIndex: 3,
        }),
      ]);
    const places = placesNow();
    const last = places.at(-1);
    const ahead = held ? null : next;
    let words: string | undefined;
    let where: MapSketchPlace | undefined;
    if (kind === "line") {
      if (places.length > 1) line(places.map(pointOf), true);
      if (last && ahead && !whole) line([pointOf(last), pointOf(ahead)], false);
      places.forEach((place, at) => {
        corner(place, at === places.length - 1 ? 6 : 5);
      });
      if (ahead) corner(ahead, 4.5);
      const measured = ahead && !whole ? [...places, ahead] : places;
      where = held?.place ?? measured.at(-1);
      if (measured.length > 1) words = metersText(metersAlong(measured.map(({ at }) => at)));
    } else {
      where = last ?? ahead ?? undefined;
      if (where && from) {
        for (const other of following(from)) line([fromLonLat([...other]), pointOf(where)], false);
        words = metersText(metersBetween(from, where.at));
      }
      if (where) {
        const sure = last ? colour : withAlpha(colour, 0.75);
        const images = pointImages(mark, 8, sure, look.casing, 3, "none");
        add(
          new Point(pointOf(where)),
          images.map((image) => new Style({ image, zIndex: 3 })),
        );
      }
      if (last && ahead) corner(ahead, 4.5);
    }
    if (!words || !where) return;
    // The name of a point stands right above it, and the words of the sketch above that name.
    const [x = 0, y = 0] = pointOf(where);
    const reach = 4 * (view.getResolution() ?? 1);
    const isNamed = near([x - reach, y - reach, x + reach, y + reach], true)
      .map(shapeOf)
      .some(({ geometry, label }) => geometry.type === "Point" && label !== undefined);
    add(new Point([x, y]), [
      new Style({
        text: new Text({
          text: words,
          font: `600 ${look.fontSize}px ${look.fontFamily}`,
          fill: new Fill({ color: look.text }),
          stroke: new Stroke({ color: look.halo, width: 4 }),
          offsetY: -look.fontSize * (isNamed ? 2.25 : 1) - 8,
          overflow: true,
        }),
        zIndex: 4,
      }),
    ]);
  };

  const change = (places: readonly MapSketchPlace[]) => {
    if (!sketch) return;
    const before = sketch.places;
    // The next press may come before the application has answered.
    sketch = { ...sketch, places };
    show();
    onChange(places, places.length >= before.length && places.at(-1) !== before.at(-1));
  };
  const far = (place: readonly [number, number], [x = 0, y = 0]: number[]) => {
    const [left = 0, top = 0] = map.getPixelFromCoordinate(fromLonLat([...place])) ?? [];
    return Math.hypot(left - x, top - y);
  };
  /** The place of the sketch at a pixel, the last one before those that lie under it. */
  const own = (pixel: number[], reach: number): number | undefined => {
    const places = sketch?.places ?? [];
    const near = places.map(({ at }, index) => ({ index, distance: far(at, pixel) }));
    return near
      .reverse()
      .sort((one, other) => one.distance - other.distance)
      .find(({ distance }) => distance <= reach)?.index;
  };
  const isLast = (index: number | undefined) =>
    sketch?.kind === "line" &&
    !sketch.whole &&
    index !== undefined &&
    index > 0 &&
    index === sketch.places.length - 1;
  /** What somebody takes hold of at a pixel: a place, where a point stood, or a new corner in a whole line. */
  const grip = (pixel: number[], reach: number): Held | null => {
    if (!sketch) return null;
    const { kind, places, from, whole } = sketch;
    const index = own(pixel, reach);
    const place = index === undefined ? undefined : places[index];
    if (index !== undefined && place) return { index, isNew: false, place };
    if (kind === "point") {
      const stands = from && places.length === 0 && far(from, pixel) <= reach;
      return stands ? { index: 0, isNew: true, place: { at: from } } : null;
    }
    if (!whole) return null;
    const coordinate = map.getCoordinateFromPixel(pixel);
    const passed = nearestOnLine(
      places.map(({ at }) => at),
      toLonLat(coordinate) as [number, number],
    );
    return passed && passed.distance <= metersOf(reach, coordinate)
      ? { index: passed.next, isNew: true, place: { at: passed.at } }
      : null;
  };

  /** A press changes a whole line only where it touches it: it puts a corner there, or takes one between the ends away. */
  const pressWhole = ({ places }: MapSketch, on: Held | null) => {
    if (!on) return;
    if (on.isNew) change(withCorner(places, on.index, on.place));
    else if (on.index > 0 && on.index < places.length - 1) change(withoutPlace(places, on.index));
  };
  const press = (pixel: number[], reach: number) => {
    if (!sketch) return;
    if (sketch.whole) return pressWhole(sketch, grip(pixel, reach));
    // The second press on the last corner says that the line is finished, and one on another corner says nothing.
    const index = sketch.kind === "line" ? own(pixel, reach) : undefined;
    if (isLast(index)) onEnd();
    else if (index === undefined) change(withPlace(sketch, settle(pixel, reach).place));
  };
  /** The last press of a pointer, and the place that it put. */
  let pressed: { pixel: number[]; when: number; put: MapSketchPlace | undefined } | null = null;
  /**
   * The second press of a double one means what the first one meant, also when the map has moved away under it: it finishes a
   * line whose corner the first one put, and puts nothing itself.
   */
  const pointed = (pixel: number[], reach: number) => {
    if (!sketch) return;
    const [before, when, last] = [pressed, performance.now(), sketch.places.at(-1)];
    const [x = 0, y = 0] = pixel;
    const isSecond =
      !sketch.whole &&
      before !== null &&
      when - before.when < doublePress &&
      Math.hypot(x - (before.pixel[0] ?? 0), y - (before.pixel[1] ?? 0)) <= reach;
    pressed = null;
    if (isSecond) {
      // The application may have taken the place of the first one back.
      if (last && last.at.join() === before.put?.at.join() && isLast(sketch.places.length - 1)) onEnd();
      return;
    }
    press(pixel, reach);
    const now = sketch.places.at(-1);
    pressed = { pixel, when, put: now === last ? undefined : now };
  };
  /** The pointer over a place where a press does nothing special. */
  const idle = () => (sketch && !sketch.whole ? "crosshair" : "");
  /** What a press at a pixel would do, as the pointer goes over the map. */
  const foresee = (pixel: number[], reach: number) => {
    if (!sketch) return;
    const on = grip(pixel, reach);
    next = null;
    if (on) {
      // The corner that a pull makes in a whole line shows before.
      if (sketch.whole && on.isNew) next = on.place;
      light(null, isLast(on.index) ? "pointer" : "move");
    } else if (sketch.whole) light(null, idle());
    else {
      const { place, feature } = settle(pixel, reach);
      next = place;
      light(feature, idle());
    }
    show();
  };
  const middle = () => {
    const [width = 0, height = 0] = map.getSize() ?? [];
    return [width / 2, height / 2];
  };
  const byHand = () => {
    byKeys = false;
    held = null;
    next = null;
    light(null, idle());
    show();
  };
  /** Takes what somebody holds to a pixel. */
  const carry = (what: Held, pixel: number[], reach: number) => {
    const { place, feature } = settle(pixel, reach);
    held = { ...what, place };
    light(feature, "move");
    show();
  };
  const drop = () => {
    const places = placesNow();
    held = null;
    next = null;
    light(null, idle());
    change(places);
  };

  // A place comes along with the pointer, and the map stays where it is.
  let taken: Held | null = null;
  /** Whatever comes along goes back to where it was. */
  const letGo = () => {
    taken = null;
    held = null;
    light(null, idle());
    show();
  };
  map.addInteraction(
    new PointerInteraction({
      handleDownEvent(event) {
        held = null;
        // The right button of a mouse opens a menu, and takes nothing along.
        const isMain = (event.originalEvent as PointerEvent).button === 0;
        taken = isMain ? grip(event.pixel, reachOf(event)) : null;
        return taken !== null;
      },
      handleDragEvent(event) {
        if (!taken) return;
        // The first of two fingers that zoom the map may lie on a place.
        if ((event.activePointers?.length ?? 1) > 1) letGo();
        else carry(taken, event.pixel, reachOf(event));
      },
      handleUpEvent() {
        taken = null;
        if (held) drop();
        return false;
      },
    }),
  );

  const foreseeMiddle = () => {
    if (!sketch || !byKeys || !map.getSize()) return;
    if (held) carry(held, middle(), 10);
    else foresee(middle(), 10);
  };
  view.on("change", foreseeMiddle);
  const focused = () => {
    // A press puts the focus here too, and then the pointer shows the next place.
    byKeys = target.matches(":focus-visible") && !target.hasAttribute("data-pointer-focus");
    foreseeMiddle();
  };
  /** A key means what stands in the middle now, so a map that still moves stops there. */
  const stop = () => {
    if (!view.getAnimating()) return;
    view.cancelAnimations();
    map.renderSync();
  };
  /** The keys take hold of a corner of a whole line, move the map under it, and let it go there. */
  const entered = () => {
    if (held) drop();
    else if (sketch?.whole) held = grip(middle(), 10);
    else press(middle(), 10);
  };
  const removed = (from: MapSketch) => {
    // The corner that somebody holds, wherever they have taken it, else the one in the middle.
    const on = held ?? (from.whole ? grip(middle(), 10) : null);
    held = null;
    if (from.whole) {
      if (on && !on.isNew) pressWhole(from, on);
    } else if (from.places.length > 0) change(from.places.slice(0, -1));
  };
  // A window around the map hears Escape before the key comes to the map, and would close as well.
  const claimed = (event: KeyboardEvent) => {
    if (sketch && event.key === "Escape" && event.target === target) event.preventDefault();
  };
  const keyed = (event: KeyboardEvent) => {
    if (!sketch) return;
    if (taken) {
      // While a pointer takes a place along, the only thing left to say is that it should not.
      if (event.key === "Escape") letGo();
      return;
    }
    byKeys = true;
    if (event.key === "Enter") {
      stop();
      entered();
    } else if (event.key === "Backspace" || event.key === "Delete") {
      stop();
      removed(sketch);
    } else if (event.key === "Escape") {
      // Only the last step ends, and nothing around the map.
      event.stopPropagation();
      if (held) held = null;
      else onCancel();
    } else return foreseeMiddle();
    event.preventDefault();
    foreseeMiddle();
  };
  target.addEventListener("focus", focused);
  target.addEventListener("blur", byHand);
  target.addEventListener("keydown", keyed);
  window.addEventListener("keydown", claimed, true);

  return {
    isOn: () => sketch !== null,
    /** Where the last place lies. A line that is there already has none, because nobody put its corners one after another. */
    last() {
      const place = sketch?.whole ? undefined : sketch?.places.at(-1);
      return place ? pointOf(place) : null;
    },
    show,
    press: pointed,
    foresee(pixel: number[], reach: number) {
      if (byKeys) held = null;
      byKeys = false;
      foresee(pixel, reach);
    },
    leave() {
      if (sketch && !byKeys && !taken) byHand();
    },
    set(to: MapSketch | null) {
      const isOther = to?.kind !== sketch?.kind || to?.whole !== sketch?.whole;
      sketch = to;
      if (!isOther) return show();
      next = null;
      letGo();
      foreseeMiddle();
    },
    destroy() {
      target.removeEventListener("focus", focused);
      target.removeEventListener("blur", byHand);
      target.removeEventListener("keydown", keyed);
      window.removeEventListener("keydown", claimed, true);
    },
  };
}

/** Draws a map into `target`, which has a `tabindex` so the keys reach it. */
export function openMap(
  target: HTMLElement,
  options: {
    tiles: MapTiles;
    /** How close the reader comes; beyond the tiles they are only enlarged. */
    maxZoom?: number;
    paint: MapPaint;
    /** What the reader sees, after each move. */
    onMove: (window: MapWindow) => void;
    /** The shape of a layer or of the surroundings that somebody pressed, or null beside all of them. */
    onPick: (shape: MapShape | null) => void;
    /** The places of the sketch after each step of whoever draws. */
    onSketch: (places: readonly MapSketchPlace[]) => void;
    /** Somebody says that the line is finished. */
    onSketchEnd: () => void;
    onSketchCancel: () => void;
    /** Whether the last tile failed to load. */
    onTiles: (failed: boolean) => void;
  },
): MapSurface {
  let paint = options.paint;
  let shapes: readonly MapShape[] = [];
  // Until the reader or the application moves the map, a new size shows the shapes again.
  let moved = false;
  // Whether it was the reader who moved it last.
  let byHand = false;
  /** Where to go as soon as the box has a size, such as in a tab that opens later. */
  let pending: MapExtent | null = null;
  const maxZoom = options.tiles.maxZoom ?? defaultMaxZoom;

  const source = new XYZ({
    url: options.tiles.url,
    maxZoom,
    // Tile servers such as OpenStreetMap's refuse a request that does not say where it comes from.
    referrerPolicy: "strict-origin-when-cross-origin",
  });
  source.on("tileloaderror", () => options.onTiles(true));
  source.on("tileloadend", () => options.onTiles(false));

  const features = new VectorSource<Feature>();
  const view = new View({
    center: fromLonLat([35, 39]),
    zoom: 5,
    maxZoom: Math.max(maxZoom, options.maxZoom ?? 0),
    enableRotation: false,
    constrainResolution: false,
  });
  // The shape under the pointer, and the one that somebody chose.
  let under: Feature | null = null;
  let chosen: MapShape | null = null;
  // Whether something is drawn over the shapes, which then leave it the room.
  let isLayered = false;
  const shapeOf = (feature: Feature): MapShape =>
    ((feature.get("labelled") ?? feature.get("drawn")) as { shape: MapShape }).shape;
  // While somebody draws, the drawing stands out, and not the shape that they chose for it.
  const isLively = (feature: Feature) =>
    feature === under || (!sketching.isOn() && shapeOf(feature).id === chosen?.id);

  const looksOf = (feature: Feature) => ({ marked: isLively(feature), layered: isLayered });

  // Hidden until the first look at the shapes, or it would ask for the tiles of a whole country first.
  const ground = new TileLayer({ source, className: tileClass, visible: false });
  const lowest = new VectorLayer({
    source: features,
    updateWhileAnimating: true,
    updateWhileInteracting: true,
    style: (feature) => groundStyles(paint, feature.get("labelled") as Labelled, looksOf(feature as Feature)),
  });
  // Whether the lines that the map is about are so many that they are a network.
  let isNetwork = false;
  const lines = new VectorLayer({
    source: features,
    updateWhileAnimating: true,
    updateWhileInteracting: true,
    style: (feature, resolution) =>
      lineStyles(paint, feature.get("labelled") as Labelled, { resolution, network: isNetwork }),
  });
  /** The chosen line where one that the map is about hides it, such as a pipe under the way of its water. It looks like that one. */
  const stronger = new VectorLayer({
    source: new VectorSource<Feature>(),
    updateWhileAnimating: true,
    updateWhileInteracting: true,
    style: (feature, resolution) =>
      sketching.isOn()
        ? []
        : lineStyles(paint, feature.get("drawn") as Drawn, { resolution, network: isNetwork, marked: true }),
  });
  const highest = new VectorLayer({
    source: features,
    zIndex: 100,
    declutter: true,
    updateWhileAnimating: true,
    updateWhileInteracting: true,
    style: (feature) =>
      topStyles(
        paint,
        feature.get("labelled") as Labelled,
        (edge) => inSight(edge, feature.getGeometry() as Geometry),
        looksOf(feature as Feature),
      ),
  });
  const map = new OlMap({
    target,
    view,
    controls: [],
    // A finger never lies quite still, and what it presses is still pressed.
    moveTolerance: 4,
    interactions: interactions({ altShiftDragRotate: false, pinchRotate: false }),
    layers: [ground, lowest, lines, stronger, highest],
  });
  /**
   * The layers by their id, with what each of them drew last, the ids of its shapes, and whether it has points. The labels of
   * its lines are a layer of their own, because the lines that the map is about lie between the two.
   */
  const drawn = new Map<
    string,
    {
      layer: VectorLayer;
      labels: VectorLayer;
      from: MapLayer;
      ids: ReadonlySet<string>;
      hasPoints: boolean;
    }
  >();
  /**
   * The lines that the map is about lie over the lines and areas of the layers, and under their points, at which they end, and
   * under the labels of the lines that they cover.
   */
  const placeLines = () => {
    const points = [...drawn.values()].filter(({ hasPoints }) => hasPoints);
    const place = Math.min(80, ...points.map(({ layer }) => layer.getZIndex() ?? 0)) - 0.5;
    lines.setZIndex(place);
    stronger.setZIndex(place + 0.1);
    for (const { layer, labels } of drawn.values()) {
      labels.setZIndex(Math.max(place, layer.getZIndex() ?? 0) + 0.25);
    }
  };
  placeLines();
  /** The chosen shape while nothing else draws it, such as one that a search found. */
  const alone = new VectorLayer({ source: new VectorSource<Feature>(), zIndex: 90, declutter: true });
  map.addLayer(alone);
  const format = new GeoJSON();
  const read = (shape: MapShape) =>
    format.readGeometry(shape.geometry, {
      dataProjection: "EPSG:4326",
      featureProjection: view.getProjection(),
    }) as Geometry;

  /** A shape as a layer draws it, with the colour and the mark of the layer where it has none of its own. */
  const drawnOf = (shape: MapShape, { color, mark }: Pick<MapLayer, "color" | "mark"> = {}) => {
    const geometry = read(shape);
    const [west = 0, south = 0, east = 0, north = 0] = geometry.getExtent();
    // The name of a street runs along it, whichever way it goes.
    const width = isLine(shape) ? Math.max(east - west, north - south) : east - west;
    const own = { ...shape, color: shape.color ?? color, mark: shape.mark ?? mark };
    return new Feature({ geometry, drawn: { shape: own, width, looks: looksKey(own) } satisfies Drawn });
  };

  const dress = (
    layer: VectorLayer,
    { solid = false, labels }: { solid?: boolean; labels?: VectorLayer },
  ) => {
    const style = layerStyles(paint, solid);
    layer.setStyle((feature, resolution) => {
      const shape = feature.get("drawn") as Drawn;
      const geometry = feature.getGeometry() as Geometry;
      // The middle of an area takes a while to find, so only those that show a label look for it.
      if (shape.middle === undefined && !isPoint(shape.shape) && !isLine(shape.shape)) {
        if (shape.width / resolution > 12) shape.middle = middleOf(geometry);
      }
      const own = style.own(shape, resolution, isLively(feature as Feature));
      if (labels && isLine(shape.shape)) return own;
      return [...own, ...style.label(shape, feature as Feature, resolution)];
    });
    labels?.setStyle((feature, resolution) => {
      const shape = feature.get("drawn") as Drawn;
      return isLine(shape.shape) ? style.label(shape, feature as Feature, resolution) : [];
    });
  };

  dress(alone, {});
  /**
   * The line that the map is about and that hides another one: the same on the ground, if not to the last corner. One that
   * only crosses it is near a single place of it.
   */
  const coverOf = (line: MapShape): MapShape | undefined => {
    const course = courseOf(read(line));
    if (!course) return undefined;
    const places = [0.1, 0.5, 0.9].map((part) => course.getCoordinateAt(part));
    const [west = 0, south = 0, east = 0, north = 0] = course.getExtent();
    const reach = 0.5 / getPointResolution(view.getProjection(), 1, [west, south], "m");
    const found = features
      .getFeaturesInExtent([west - reach, south - reach, east + reach, north + reach])
      .find((feature) => isOwnLine(shapeOf(feature)) && places.every((at) => distance(feature, at) < reach));
    return found && shapeOf(found);
  };
  const showChosen = () => {
    const id = chosen?.id;
    const isAbout = shapes.some((shape) => shape.id === id);
    const cover = chosen && !isAbout && isLine(chosen) ? coverOf(chosen) : undefined;
    // It looks like the line that hides it. Where no layer has it, `alone` adds its label.
    const seen = chosen && cover ? { ...chosen, color: cover.color, look: cover.look } : chosen;
    const over = stronger.getSource() as VectorSource<Feature>;
    over.clear(true);
    if (seen && cover) over.addFeature(drawnOf(seen));
    else over.changed();
    const isDrawn =
      isAbout || [...drawn.values()].some(({ from, ids }) => !from.hidden && id !== undefined && ids.has(id));
    const held = alone.getSource() as VectorSource<Feature>;
    if (under && held.hasFeature(under)) under = null;
    held.clear(true);
    if (seen && !isDrawn) held.addFeature(drawnOf(seen));
    else held.changed();
  };

  /** Another shape stands out now, so all of them are drawn again. */
  const dressAgain = () => {
    features.changed();
    alone.changed();
    stronger.changed();
    for (const { layer } of drawn.values()) layer.changed();
  };

  /** Where the label of a surrounding area stands: at its north edge, or below the top of the map when that is out of sight. */
  function inSight(edge: Point, area: Geometry): Point {
    const resolution = view.getResolution();
    const size = map.getSize();
    if (!resolution || !size) return edge;
    const [x = 0, y = 0] = edge.getCoordinates();
    const [, , , top = y] = view.calculateExtent(size);
    const seen = [x, Math.min(y, top - (paint.fontSize * 1.5 + 6) * resolution)];
    return area.intersectsCoordinate(seen) ? new Point(seen) : edge;
  }

  const placeOf = (center: number[]): MapPlace => ({
    center: toLonLat(center) as [number, number],
    zoom: view.getZoom() ?? 0,
  });

  const report = () => {
    const resolution = view.getResolution();
    const center = view.getCenter();
    const size = map.getSize();
    // Before the first look at the shapes nobody sees anything.
    if (!resolution || !center || !size?.[0] || !size[1] || !ground.getVisible()) return;
    options.onMove({
      extent: transformExtent(
        view.calculateExtent(size),
        view.getProjection(),
        "EPSG:4326",
      ) as unknown as MapExtent,
      metersPerPixel: getPointResolution(view.getProjection(), resolution, center, "m"),
      place: placeOf(center),
    });
  };
  map.on("moveend", report);
  // The labels of the surroundings come back into sight once the map stands still.
  map.on("moveend", () => features.changed());
  // Says to whoever takes a picture that the shapes and their ground are on the canvas.
  map.on("rendercomplete", () => {
    if (shapes.length > 0 || drawn.size > 0) target.dataset.drawn = "";
  });

  // The map is about its primary shapes, so nobody has to choose them, unless they are several with their numbers.
  const canChoose = (feature: Feature) => shapeOf(feature).tone !== "primary" || isNumbered(shapeOf(feature));
  /** The layers whose shapes nobody can press. */
  const stills = new Set<unknown>();
  /** The area around a place, of the highest layer that has one: an area without a fill has nothing to press in its middle. */
  const within = (coordinate: number[]): Feature | undefined => {
    const layers = [...drawn.values()]
      .filter(({ from }) => !from.hidden && !from.still)
      .sort((a, b) => (b.layer.getZIndex() ?? 0) - (a.layer.getZIndex() ?? 0))
      .map(({ layer }) => layer);
    for (const source of [...[alone, ...layers].map((layer) => layer.getSource()), features]) {
      const found = (source as VectorSource<Feature>).getFeaturesAtCoordinate(coordinate).find(canChoose);
      if (found) return found;
    }
    return undefined;
  };
  const distance = (feature: Feature, [x = 0, y = 0]: number[]) => {
    const [east = 0, north = 0] = feature.getGeometry()?.getClosestPoint([x, y]) ?? [];
    return Math.hypot(east - x, north - y);
  };
  /** The nearest shape that can be chosen: a point before the lines that meet there, and both before the area under them. */
  const at = (pixel: number[], hitTolerance: number): Feature | null => {
    const place = map.getCoordinateFromPixel(pixel);
    const near: Feature[] = [];
    const layers = new Map<Feature, unknown>();
    map.forEachFeatureAtPixel(
      pixel,
      (found, layer) => {
        const feature = found as Feature;
        if (!canChoose(feature)) return;
        near.push(feature);
        layers.set(feature, layer);
      },
      {
        hitTolerance,
        layerFilter: (layer) => layer !== ground && layer !== lines && !stills.has(layer),
      },
    );
    // Where two of a layer lie in one place, the map draws the label of the first, so that is the one that somebody means.
    const labelled = (one: Feature, other: Feature) =>
      layers.get(one) === layers.get(other) ? Number(getUid(one)) - Number(getUid(other)) : 0;
    // The mark of a point can cover that of its neighbour, and lines lie side by side, so the place decides between them, not
    // what lies on top.
    const nearest = (is: (shape: MapShape) => boolean) =>
      near
        .filter((feature) => is(shapeOf(feature)))
        .sort((one, other) => distance(one, place) - distance(other, place) || labelled(one, other));
    const along = nearest(isLine);
    // A street of the surroundings covers the pipes in it, which nobody could press then.
    const line = along.find((feature) => !features.hasFeature(feature)) ?? along[0];
    return nearest(isPoint)[0] ?? line ?? near[0] ?? within(place) ?? null;
  };
  const redraw = (feature: Feature | null) => feature?.changed();
  const point = (feature: Feature | null, cursor = feature ? "pointer" : "") => {
    target.style.cursor = cursor;
    if (feature === under) return;
    const before = under;
    under = feature;
    redraw(before);
    redraw(feature);
  };
  const sketching = sketchOn(map, {
    target,
    paint: () => paint,
    near: (box, all = false) =>
      [
        ...[...drawn.values()]
          .filter(({ from }) => !from.hidden && (all || !from.still))
          .map(({ layer }) => layer),
        alone,
        lowest,
      ].flatMap((layer) => (layer.getSource() as VectorSource<Feature>).getFeaturesInExtent(box)),
    light: point,
    onChange(places, isNewLast) {
      // A step at another place leaves the map where the reader took it.
      if (isNewLast) isFollowed = true;
      options.onSketch(places);
    },
    onEnd: options.onSketchEnd,
    onCancel: options.onSketchCancel,
  });
  const closer = map
    .getInteractions()
    .getArray()
    .find((interaction) => interaction instanceof DoubleClickZoom);
  map.on("pointermove", (event) => {
    // A finger points at nothing before it presses, and a drag moves the map.
    if (event.dragging || isTouch(event)) return;
    if (sketching.isOn()) sketching.foresee(event.pixel, reachOf(event));
    else point(at(event.pixel, 4));
  });
  const left = () => (sketching.isOn() ? sketching.leave() : point(null));
  target.addEventListener("pointerleave", left);
  // "singleclick" would wait for a second one.
  map.on("click", (event) => {
    if (sketching.isOn()) {
      sketching.press(event.pixel, reachOf(event));
      return;
    }
    // A finger covers more than a thin line.
    const feature = at(event.pixel, isTouch(event) ? 12 : 4);
    options.onPick(feature ? shapeOf(feature) : null);
  });

  /** What the card covers, and whether the map still keeps what it is about out from under it. */
  let card: MapBox | null = null;
  let isFollowed = false;
  /** What the card is about: the place that somebody put last, or the chosen shape. */
  const subject = () => {
    if (!sketching.isOn()) return chosen && read(chosen).getExtent();
    const last = sketching.last();
    return last && [...last, ...last];
  };
  const uncover = () => {
    const thing = subject();
    const resolution = view.getResolution();
    const center = view.getCenter();
    const size = map.getSize();
    // On its way somewhere it says so once it is there.
    if (!thing || !card || !isFollowed || !resolution || !center || !size || view.getAnimating()) return;
    const [[width = 0, height = 0], [x = 0, y = 0]] = [size, center];
    const [west = 0, south = 0, east = 0, north = 0] = thing;
    const across = (at: number) => (at - x) / resolution + width / 2;
    const down = (at: number) => height / 2 - (at - y) / resolution;
    const way = wayFromUnder(
      [across(west), down(north), across(east), down(south)],
      card,
      // The names of the layers stand at the top, and the buttons at the right, unless the card reaches there instead of them.
      [16, drawn.size > 0 ? 56 : 16, card[2] > width - 64 ? width - 16 : width - 64, height - 16],
    );
    if (!way) return;
    view.animate({
      center: [x - way[0] * resolution, y + way[1] * resolution],
      duration: still() ? 0 : 200,
    });
  };
  map.on("moveend", uncover);

  const taken = () => {
    moved = true;
    byHand = true;
    isFollowed = false;
  };
  map.on("pointerdrag", taken);
  map.on("dblclick", taken);
  target.addEventListener("wheel", taken, { passive: true });
  const keyed = (event: KeyboardEvent) => {
    if (event.key.startsWith("Arrow") || event.key === "+" || event.key === "-") taken();
  };
  target.addEventListener("keydown", keyed);
  // A tile that failed is not asked for again by itself.
  const online = () => source.refresh();
  window.addEventListener("online", online);

  /** What a map without shapes shows, if the application says so. */
  let home: MapExtent | null = null;

  /** Shows a part of the ground, or answers that the box has no size yet. */
  const show = (extent: MapExtent, duration: number): boolean => {
    map.updateSize();
    const [width, height] = map.getSize() ?? [0, 0];
    // Without room nothing can be fitted; `resize` comes back to it.
    if (!width || !height) return false;
    const point = extent[0] === extent[2] && extent[1] === extent[3];
    // Room around the shapes, more on the right, where the buttons are; less in a small box.
    const room = (most: number, side: number, share: number) => Math.min(most, side * share);
    // A double press may still be on its way closer, and would end there after a step without motion.
    view.cancelAnimations();
    view.fit(transformExtent([...extent], "EPSG:4326", view.getProjection()), {
      padding: [room(48, height, 0.14), room(68, width, 0.21), room(48, height, 0.14), room(48, width, 0.12)],
      maxZoom: point ? Math.min(pointZoom, maxZoom) : maxZoom,
      duration: still() ? 0 : duration,
    });
    ground.setVisible(true);
    report();
    return true;
  };

  const focus = (duration = 0) => {
    moved = false;
    byHand = false;
    pending = null;
    // Without a shape of its own the map opens on what its layers show.
    show(
      focusExtent(shapes) ??
        home ??
        geometryExtent(
          [...drawn.values()].flatMap(({ from }) => from.shapes.map(({ geometry }) => geometry)),
        ) ??
        emptyExtent,
      duration,
    );
  };

  return {
    draw(next) {
      shapes = next;
      isNetwork = lineCount(next.filter(isOwnLine)) > networkLines;
      delete target.dataset.drawn;
      point(null);
      features.clear();
      features.addFeatures(
        next.map((shape, order) => {
          const geometry = read(shape);
          const top = northEdge(shape.geometry);
          const labelled: Labelled = {
            rank: next.length - order,
            around: shape.tone === "context" && surrounds(shape, next),
            shape: { ...shape, tone: shape.tone ?? "primary" },
            middle: middleOf(geometry),
            edge: top ? new Point(fromLonLat([top[0], top[1]])) : undefined,
          };
          return new Feature({ geometry, labelled });
        }),
      );
      showChosen();
    },
    layers(next) {
      // Without a shape of its own the map opens on what comes first, and stays there when more comes.
      const opens =
        focusExtent(shapes) === null &&
        home === null &&
        [...drawn.values()].every(({ from }) => from.shapes.length === 0);
      let changed = false;
      for (const [id, { layer, labels }] of drawn) {
        if (next.some((candidate) => candidate.id === id)) continue;
        for (const gone of [layer, labels]) {
          map.removeLayer(gone);
          gone.dispose();
          stills.delete(gone);
        }
        drawn.delete(id);
      }
      next.forEach((from, order) => {
        const before = drawn.get(from.id);
        const { layer, labels } = before ?? layerPair();
        layer.setZIndex(order + 1);
        for (const each of [layer, labels]) {
          if (!before) map.addLayer(each);
          each.setVisible(!from.hidden);
          if (from.still) stills.add(each);
          else stills.delete(each);
        }
        if (!before || before.from.solid !== from.solid) dress(layer, { solid: from.solid, labels });
        const isSame =
          before?.from.shapes === from.shapes &&
          before.from.color === from.color &&
          before.from.mark === from.mark;
        if (!isSame) {
          changed = true;
          const held = layer.getSource() as VectorSource<Feature>;
          if (under && held.hasFeature(under)) point(null);
          held.clear(true);
          held.addFeatures(from.shapes.map((shape) => drawnOf(shape, from)));
        }
        const { ids, hasPoints } = isSame
          ? before
          : { ids: new Set(from.shapes.map(({ id }) => id)), hasPoints: from.shapes.some(isPoint) };
        drawn.set(from.id, { layer, labels, from, ids, hasPoints });
      });
      placeLines();
      showChosen();
      sketching.show();
      const covered = next.some(({ hidden, shapes: held }) => !hidden && held.length > 0);
      if (covered !== isLayered) {
        isLayered = covered;
        features.changed();
      }
      if (!changed) return;
      delete target.dataset.drawn;
      map.render();
      if (opens && !moved) focus();
    },
    mark(shape) {
      if (shape?.id !== chosen?.id) isFollowed = shape !== null;
      chosen = shape;
      uncover();
      showChosen();
      dressAgain();
    },
    card(box) {
      card = box;
      uncover();
    },
    sketch(next) {
      // Two quick presses are two corners, or the end of a line.
      closer?.setActive(next === null);
      const isOther = (next !== null) !== sketching.isOn();
      sketching.set(next);
      if (isOther) dressAgain();
      uncover();
    },
    open(place, start) {
      home = start;
      if (!place) {
        focus();
        return;
      }
      map.updateSize();
      view.setCenter(fromLonLat([...place.center]));
      view.setZoom(place.zoom);
      // It stands where somebody left it, so a new size does not take it elsewhere.
      moved = true;
      ground.setVisible(true);
      report();
    },
    home(extent) {
      if (JSON.stringify(extent) === JSON.stringify(home)) return;
      home = extent;
      if (!moved && focusExtent(shapes) === null) focus();
    },
    go(goal) {
      moved = true;
      byHand = false;
      isFollowed = false;
      if (!("center" in goal)) {
        pending = show(goal, 350) ? null : goal;
        return;
      }
      pending = null;
      view.cancelAnimations();
      view.animate({
        center: fromLonLat([...goal.center]),
        zoom: goal.zoom,
        duration: still() ? 0 : 350,
      });
      ground.setVisible(true);
    },
    focus(duration) {
      isFollowed = false;
      focus(duration);
    },
    stay() {
      // One that nobody has seen yet, such as in a closed tab, still opens on its shapes.
      if (ground.getVisible()) moved = true;
    },
    left() {
      const center = view.getCenter();
      return byHand && center ? placeOf(center) : null;
    },
    zoomBy(steps) {
      const zoom = view.getZoom();
      if (zoom === undefined) return;
      taken();
      view.cancelAnimations();
      view.animate({ zoom: view.getConstrainedZoom(zoom + steps), duration: still() ? 0 : 200 });
    },
    paint(next) {
      paint = next;
      features.changed();
      stronger.changed();
      dress(alone, {});
      for (const { layer, labels, from } of drawn.values()) dress(layer, { solid: from.solid, labels });
      sketching.show();
    },
    resize() {
      if (pending) pending = show(pending, 0) ? null : pending;
      else if (!moved) focus();
      else map.updateSize();
    },
    destroy() {
      window.removeEventListener("online", online);
      target.removeEventListener("pointerleave", left);
      target.removeEventListener("wheel", taken);
      target.removeEventListener("keydown", keyed);
      sketching.destroy();
      map.setTarget(undefined);
      map.dispose();
    },
  };
}
