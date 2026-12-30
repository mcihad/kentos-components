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
import MultiPoint from "ol/geom/MultiPoint";
import MultiPolygon from "ol/geom/MultiPolygon";
import Point from "ol/geom/Point";
import Polygon from "ol/geom/Polygon";
import DoubleClickZoom from "ol/interaction/DoubleClickZoom";
import { defaults as interactions } from "ol/interaction/defaults";
import PointerInteraction from "ol/interaction/Pointer";
import Layer from "ol/layer/Layer";
import TileLayer from "ol/layer/Tile";
import VectorLayer from "ol/layer/Vector";
import OlMap, { type FrameState } from "ol/Map";
import type MapBrowserEvent from "ol/MapBrowserEvent";
import { fromLonLat, getPointResolution, toLonLat, transformExtent } from "ol/proj";
import VectorSource from "ol/source/Vector";
import XYZ from "ol/source/XYZ";
import CircleStyle from "ol/style/Circle";
import Fill from "ol/style/Fill";
import Icon from "ol/style/Icon";
import RegularShape from "ol/style/RegularShape";
import Stroke from "ol/style/Stroke";
import Style from "ol/style/Style";
import Text from "ol/style/Text";
import { getUid } from "ol/util";
import View from "ol/View";
import { tokenColors, withAlpha } from "./chart-theme";
import {
  arrowImage,
  type FlowArrow,
  type FlowRun,
  flowArrowAt,
  flowArrowAtEnd,
  flowArrows,
  flowRuns,
  flowShift,
  flowTime,
} from "./map-flow";
import { iconImage, iconLines, iconName, type MapPictogram, patternFill } from "./map-looks";
import {
  focusExtent,
  geometryExtent,
  type MapBox,
  type MapExtent,
  type MapLayer,
  type MapMark,
  type MapPlace,
  type MapShape,
  type MapWindow,
  northEdge,
  placeAbove,
  surrounds,
  wayFromUnder,
} from "./map-shapes";
import {
  attracted,
  cornerBeside,
  cornersNextTo,
  isOnePoint,
  type MapSketch,
  type MapSketchPlace,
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

/** The tiles of the ground under the shapes. */
export type MapTiles = {
  url: string;
  maxZoom?: number;
  /** Pictures from above, on which thin lines need a rim. */
  picture?: boolean;
};

/** A drawn map, as the component drives it. */
export type MapSurface = {
  /** Puts this ground under the shapes, or none. The map stays where it is. */
  ground: (tiles: MapTiles | null) => void;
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
/** The grounds whose servers show their tiles and let nobody read them again. */
const shownOnly = new Set<string>();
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

/** Which way a line runs halfway along it, in radians. */
function angleOf(geometry: Geometry): number {
  const line = courseOf(geometry);
  const [[x = 0, y = 0], [toX = 0, toY = 0]] = [
    line?.getCoordinateAt(0.45) ?? [],
    line?.getCoordinateAt(0.55) ?? [],
  ];
  return Math.atan2(toY - y, toX - x);
}

/**
 * `middle` is the place of the label of a line or an area, and `edge` that of an area `around` others: the parcel of a
 * building, or a neighborhood whose streets the layers show. `angle` is that of a line at its label, and `rank` is highest for
 * the first shape.
 */
type Labelled = {
  shape: MapShape;
  rank: number;
  around: boolean;
  middle?: Point;
  edge?: Point;
  angle?: number;
};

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
  { label, color }: MapShape & { label: string },
  { colour, zIndex, marked }: { colour: string; zIndex: number; marked: boolean },
): Style[] {
  // White digits need more contrast than a colour of the map has, so a disc in one of them is light with dark digits.
  const filled = !color;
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
 * A stroke of the thing itself, on a light rim that lifts it off the streets. One that is no longer in use has no rim, which
 * would make it the brightest line of a dark map, and lies under the others.
 */
function ownStrokes(paint: MapPaint, { color, look }: MapShape, width: number, rim: number): Style[] {
  const colour = toneOf(paint, color);
  const stroke = (color: string, width: number, zIndex: number, lineDash?: number[]) =>
    new Style({ stroke: new Stroke({ color, width, lineDash }), zIndex });
  const under = withAlpha(paint.casing, 0.9);
  // The round ends of the dashes would close the gaps of a wide line.
  const dash = Math.max(1, width / 4);
  return look === "broken"
    ? [stroke(under, width, 3), stroke(withAlpha(colour, 0.5), width, 4, [8 * dash, 6 * dash])]
    : [stroke(under, width + 2 * rim, 3), stroke(colour, width, 5)];
}

/** The rim under a thin line, white unless it says so, which it needs to be seen on a picture from above. */
const rimOf = ({ casing }: Pick<MapPaint, "casing">, width: number, zIndex: number, strength = 1) =>
  new Style({ stroke: new Stroke({ color: withAlpha(casing, 0.85 * strength), width: width + 2 }), zIndex });

/** Whether a shape is a line that the map is about, and not one of its surroundings. */
const isOwnLine = (shape: MapShape) => isLine(shape) && shape.tone !== "context";

/** The areas of the map and what lies around them, which lie under its layers. */
function groundStyles(
  paint: MapPaint,
  { shape }: Labelled,
  { marked, picture }: { marked: boolean; picture: boolean },
): Style[] {
  if (isPoint(shape) || isOwnLine(shape)) return [];
  if (shape.tone !== "context") return ownStrokes(paint, shape, 2, 1);
  // What lies around the thing itself is only an outline of dashes.
  const [color, width] = marked ? [paint.primary, 2] : [paint.context, 1.25];
  const dashes = new Style({ stroke: new Stroke({ color, width, lineDash: [5, 4] }), zIndex: 1 });
  // The dashes are light at night, and would be one white line with a white rim: theirs is that of their words.
  return picture ? [rimOf({ casing: paint.halo }, width, 0), dashes] : [dashes];
}

// As many lines are a network, and no street.
const networkLines = 40;

/**
 * How wide the lines that the map is about are, and their rims. From far away those of a whole network are thinner, or they
 * would flow into one another.
 */
function widthOf({ look }: MapShape, resolution: number, network: boolean): [width: number, rim: number] {
  const isBold = look === "bold";
  if (!network || resolution < 3) return isBold ? [7, 1.5] : [4, 1];
  if (resolution < 8) return isBold ? [5, 1] : [3, 0.5];
  return isBold ? [resolution < 16 ? 3.5 : 2.5, 0.75] : [2.5, 0];
}

/** The lines that the map is about. The chosen one is wider. */
function lineStyles(
  paint: MapPaint,
  { shape }: { shape: MapShape },
  { resolution, network, marked = false }: { resolution: number; network: boolean; marked?: boolean },
): Style[] {
  if (!isOwnLine(shape)) return [];
  const [width, rim] = widthOf(shape, resolution, network);
  return marked ? ownStrokes(paint, shape, width + 5, 1) : ownStrokes(paint, shape, width, rim);
}

/** The pictures of arrows are sharp also when they are turned. */
const arrowRatio = () => Math.max(2, window.devicePixelRatio);

/** The arrows of these colours, each picture and each way that one points made once. */
function arrowsOf(paint: MapPaint) {
  const made = new Map<string, Icon>();
  const steps = 72;
  return (
    { x, y, angle }: FlowArrow,
    { color, direction }: Pick<MapShape, "color" | "direction">,
    size: number,
    zIndex: number,
  ) => {
    const turn = Math.round((angle / (2 * Math.PI)) * steps) % steps;
    const key = `${color}/${direction}/${size}/${turn}`;
    const look = { size, colour: toneOf(paint, color), rim: paint.casing, filled: direction === "known" };
    const image =
      made.get(key) ??
      new Icon({
        img: arrowImage(look, arrowRatio()),
        scale: 1 / arrowRatio(),
        rotation: (-turn / steps) * 2 * Math.PI,
        declutterMode: "none",
      });
    made.set(key, image);
    return new Style({ geometry: new Point([x, y]), image, zIndex });
  };
}

/**
 * The arrows on the lines that the map is about: a canvas of their own over these lines, so that nothing else is drawn again
 * while they glide.
 */
function flowOn(paint: () => MapPaint) {
  const canvas = document.createElement("canvas");
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%";
  // The layers above would draw into a bare canvas, and each frame of the arrows would wipe them away.
  const box = document.createElement("div");
  box.style.cssText = "position:absolute;inset:0;pointer-events:none";
  box.append(canvas);
  type Flow = { run: FlowRun; shape: MapShape };
  let flows: readonly Flow[] = [];
  let seen: FrameState | null = null;
  /** When they began to glide, and the next frame of that. */
  let since = Number.NEGATIVE_INFINITY;
  let next = 0;
  const pictures = new Map<string, HTMLCanvasElement>();
  const pictureOf = ({ color, direction }: MapShape, size: number) => {
    // The map may stand on another screen now.
    const key = `${color}/${direction}/${size}/${arrowRatio()}`;
    const known = pictures.get(key);
    if (known) return known;
    const { casing } = paint();
    const look = { size, colour: toneOf(paint(), color), rim: casing, filled: direction === "known" };
    const picture = arrowImage(look, arrowRatio());
    pictures.set(key, picture);
    return picture;
  };
  const show = () => {
    const context = canvas.getContext("2d");
    if (!seen?.extent || !context) return;
    const { size, pixelRatio, viewState, extent } = seen;
    const { resolution, center } = viewState;
    const [width = 0, height = 0] = size;
    const [across, down] = [Math.round(width * pixelRatio), Math.round(height * pixelRatio)];
    if (canvas.width !== across || canvas.height !== down) [canvas.width, canvas.height] = [across, down];
    else {
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.clearRect(0, 0, across, down);
    }
    // From far away only the long ways have arrows: on every side street they would lie over one another.
    const [arrow, least] = resolution < 3 ? [15, 40] : resolution < 8 ? [12, 60] : [10, 90];
    const shift = flowShift(performance.now() - since);
    const [x = 0, y = 0] = center;
    const [west = 0, south = 0, east = 0, north = 0] = extent;
    const aside = arrow * resolution;
    for (const { run, shape } of flows) {
      const picture = pictureOf(shape, arrow);
      const side = picture.width / arrowRatio();
      for (const { x: atX, y: atY, angle, strength } of flowArrows(run, {
        spacing: 6 * arrow * resolution,
        size: arrow * resolution,
        least: least * resolution,
        shift,
        box: [west - aside, south - aside, east + aside, north + aside],
      })) {
        const [cos, sin] = [Math.cos(angle) * pixelRatio, -Math.sin(angle) * pixelRatio];
        const left = ((atX - x) / resolution + width / 2) * pixelRatio;
        const top = (height / 2 - (atY - y) / resolution) * pixelRatio;
        context.globalAlpha = strength;
        context.setTransform(cos, sin, -sin, cos, left, top);
        context.drawImage(picture, -side / 2, -side / 2, side, side);
      }
    }
    context.globalAlpha = 1;
  };
  const glide = () => {
    show();
    next = performance.now() - since < flowTime ? requestAnimationFrame(glide) : 0;
  };
  const layer = new Layer({
    visible: false,
    render: (frame) => {
      seen = frame;
      show();
      return box;
    },
  });
  return {
    layer,
    /** Puts the arrows of these lines in place of the others, and lets them glide a little. */
    draw(shapes: readonly (readonly [MapShape, Geometry])[]) {
      flows = shapes.flatMap(([shape, geometry]) => {
        const lines =
          geometry instanceof MultiLineString
            ? geometry.getCoordinates()
            : geometry instanceof LineString
              ? [geometry.getCoordinates()]
              : [];
        return shape.direction ? flowRuns(lines).map((run) => ({ run, shape })) : [];
      });
      layer.setVisible(flows.length > 0);
      cancelAnimationFrame(next);
      if (flows.length === 0 || still()) return;
      since = performance.now();
      next = requestAnimationFrame(glide);
    },
    /** The colours are others now. */
    paint() {
      pictures.clear();
      layer.changed();
    },
    destroy: () => cancelAnimationFrame(next),
  };
}

/** How wide words are about, in pixels: measuring them would take longer than drawing them. */
const widthOfWords = (paint: MapPaint, words: string) => words.length * paint.fontSize * 0.6;

/** How far from the middle of a line its label stands, so that none of its words lies on it: above it, or right of a steep one. */
function besideLine(paint: MapPaint, label: string, angle: number): { offsetX: number; offsetY: number } {
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const isSteep = Math.abs(cos) < 0.2;
  const side = (isSteep ? -sin : cos) < 0 ? -1 : 1;
  const away = (widthOfWords(paint, label) * Math.abs(sin) + paint.fontSize * Math.abs(cos)) / 2 + 10;
  return { offsetX: -sin * side * away, offsetY: -cos * side * away };
}

/** The points of the map and every label, which stand over its layers. */
function topStyles(
  paint: MapPaint,
  { shape, rank, around, middle, edge: north, angle = 0 }: Labelled,
  inSight: (edge: Point) => Point,
  { marked, layered }: { marked: boolean; layered: boolean },
): Style[] {
  const edge = around || layered ? north : undefined;
  const context = shape.tone === "context";
  const own = toneOf(paint, shape.color);
  const colour = context && !marked ? paint.context : shape.look === "broken" ? withAlpha(own, 0.5) : own;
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
          ...(isLine(shape)
            ? besideLine(paint, shape.label, angle)
            : { offsetY: isPoint(shape) ? paint.fontSize + 12 : edge ? -paint.fontSize + 2 : 0 }),
          declutterMode: context ? "declutter" : "obstacle",
        }),
        zIndex: context ? 10 : 11,
      }),
    );
  }
  return list;
}

/**
 * A shape of a layer as it is drawn, with the looks of its layer: its size on the ground, how much room it has for a
 * pictogram, what it looks like, where its label stands once it has one, and the way that its line runs once it shows it.
 */
type Drawn = {
  shape: MapShape;
  width: number;
  room: number;
  looks: string;
  middle?: Point;
  /** The place above an area, for a layer with `labelsAbove`. */
  above?: Point;
  run?: FlowRun;
};

const looksKey = ({ color, mark, look, pattern, icon }: MapShape) =>
  [color, mark, look, pattern, iconName(icon)].join("/");

/**
 * From farther away a layer gets simpler in steps: its lines are thinner, or those of a town would flow into one another, and
 * its points are dots without a rim. A sign of its own stays, for what is rare.
 */
const stepOf = (resolution: number) => (resolution <= 1.5 ? 0 : resolution < 8 ? 1 : 2);
type Step = ReturnType<typeof stepOf>;

/** How wide a line of a layer is at each step: one of many, one in a colour of its own, such as a pipe, and one that hides it. */
const layerLines = { plain: [2, 2, 2], coloured: [3, 2.5, 2.5], bold: [5, 4, 2.5] } as const;

// The pictogram of an area with the least that the area measures around it, and that of a point with its disc, in pixels. A
// point has one from so close by, in metres for a pixel, and its name only from closer still, because the pictogram says it.
const areaIcon = { size: 19, least: 32 };
const pointIcon = { size: 12, disc: 9.5, from: 0.3, named: 0.1 };

// The label of a long line comes again after so many pixels.
const labelSpacing = 500;
// An arrow in a layer, how far before the end of its line it stands, and the room that it takes from the label.
const layerArrow = { size: 11, gap: 13, room: 24 };
// An arrow on a line that somebody draws, and how long a stretch between two corners is that has one.
const sketchArrow = { size: 15, least: 36 };

/** What the reader sees the map with: the lines of a pictogram, and how many pixels of the screen are one of the map. */
type Screen = { linesOf: (icon: MapPictogram) => string; ratio: number };

/** How a layer as a whole looks. */
type LayerLook = Pick<MapLayer, "solid" | "overview" | "quiet" | "dashed" | "labelsAbove">;
const layerLooks = [
  "solid",
  "overview",
  "quiet",
  "dashed",
  "labelsAbove",
] as const satisfies (keyof LayerLook)[];

/**
 * How the shapes of one layer look. A layer may have thousands, and they are drawn again for each frame of a move, so
 * its few styles are made once for each colour, mark, and look, and a label only where its shape has room for it.
 */
function layerStyles(
  paint: MapPaint,
  { solid = false, overview = false, quiet = false, dashed = false, labelsAbove = false }: LayerLook,
  picture: boolean,
  { linesOf, ratio }: Screen,
) {
  const arrow = arrowsOf(paint);
  /** The pictogram of a shape, with its middle on the place. */
  const signOf = ({ color, icon, look }: MapShape, isPoint: boolean, lively: boolean) => {
    const lines = icon && linesOf(icon);
    if (!lines) return undefined;
    const strength = (look === "broken" ? 0.6 : 1) * (quiet ? 0.5 : 1);
    const more = lively ? 2 : 0;
    const sharp = Math.max(2, ratio);
    return new Icon({
      img: iconImage(
        lines,
        {
          size: isPoint ? pointIcon.size + more : areaIcon.size + more,
          colour: toneOf(paint, color),
          rim: isPoint ? paint.casing : paint.halo,
          disc: isPoint ? pointIcon.disc + more : undefined,
        },
        sharp,
      ),
      scale: 1 / sharp,
      opacity: strength,
      // Trees and lamps stand where they stand, and no name lies over the sign of an area.
      declutterMode: isPoint ? "none" : "obstacle",
    });
  };
  const stylesOf = (shape: MapShape, step: Step) => {
    const { color, mark, look, pattern } = shape;
    const colour = toneOf(paint, color);
    const isBold = look === "bold";
    // What is no longer in use is paler, and a colour of its own needs less help to be seen than ours.
    const strength = (look === "broken" ? 0.45 : 1) * (quiet ? 0.5 : 1);
    const wide = layerLines[isBold ? "bold" : color ? "coloured" : "plain"][step];
    // The round ends of the dashes would close the gaps of a wide line.
    const dashOf = (width: number) => (look === "broken" ? [2.5 * width, 2 * width] : undefined);
    // The middle of a ring hides the line under it. In a layer that steps back it is as the surface around the map: white dots
    // would be the brightest thing on a dark ground.
    const rim = !quiet ? paint.casing : mark === "ring" ? paint.halo : withAlpha(paint.casing, 0.5);
    const area = (line: number, width: number, fill: number, zIndex: number) =>
      new Style({
        stroke: new Stroke({ color: withAlpha(colour, line * strength), width, lineDash: dashOf(2) }),
        // Without a fill the ground shows through as it is; `within` finds the area under the pointer.
        fill: fill > 0 ? new Fill({ color: withAlpha(colour, fill * strength) }) : undefined,
        zIndex,
      });
    const line = (alpha: number, width: number, zIndex: number) =>
      new Style({
        stroke: new Stroke({ color: withAlpha(colour, alpha * strength), width, lineDash: dashOf(width) }),
        zIndex,
      });
    const point = (radius: number, zIndex: number) =>
      // No label of a lower layer stands at a large point, such as the name that the point itself has already.
      pointImages(
        mark,
        radius,
        withAlpha(colour, strength),
        rim,
        isBold ? 3 : 1.5,
        isBold ? "obstacle" : "none",
      ).map((image) => new Style({ image, zIndex }));
    /**
     * An area with a look of its own on a light ground, so that neither the pattern of the lawn around it nor the streets show
     * through, only a picture from above a little. From farther away a pattern is only its colour: small signs would run into
     * one another.
     */
    const distinct = (line: number, width: number, fill: number, zIndex: number) => {
      const ground = withAlpha(paint.halo, (picture ? 0.3 : 0.65) * strength);
      const styles = area(line, width, fill, zIndex);
      if (pattern && step === 0) {
        const colours = {
          ground,
          fill: withAlpha(colour, fill * strength),
          line: withAlpha(colour, 0.55 * strength),
        };
        styles.setFill(new Fill({ color: patternFill(pattern, colours, ratio) }));
        return [styles];
      }
      return [new Style({ fill: new Fill({ color: ground }), zIndex }), styles];
    };
    // Neighbours share an edge: with one `zIndex` the ribbon of the later one covers the dashes of the earlier one there, whose
    // gaps the second dashes would fill otherwise.
    const divided = (lively: boolean) => [
      new Style({
        stroke: new Stroke({
          color: lively || !quiet ? paint.halo : withAlpha(paint.halo, strength),
          width: lively ? 6 : 4,
        }),
        zIndex: lively ? 4 : 1,
      }),
      new Style({
        stroke: new Stroke({
          color: withAlpha(colour, lively ? 1 : strength),
          width: lively ? 3 : 1.75,
          lineDash: lively ? undefined : [8, 5],
          lineCap: "butt",
        }),
        fill: lively ? new Fill({ color: withAlpha(colour, 0.1) }) : undefined,
        zIndex: lively ? 4 : 1,
      }),
    ];
    const isDistinct = pattern !== undefined || (solid && shape.icon !== undefined);
    const own = isBold ? 7 : 4;
    const isDot = step > 0 && !isBold && !isOwnSign(mark);
    const signs = [false, true].map((lively) => signOf(shape, isPoint(shape), lively));
    return {
      signs,
      plain: {
        area: dashed
          ? divided(isBold)
          : isBold
            ? [area(1, 2.5, 0.35, 4)]
            : isDistinct
              ? [
                  ...(picture ? [rimOf(paint, 1.25, 0, strength)] : []),
                  ...distinct(0.8, 1, picture ? 0.35 : 0.22, 1),
                ]
              : overview
                ? [...(picture ? [rimOf(paint, 2, 0, strength)] : []), area(1, 2, 0.25, 1)]
                : picture
                  ? [rimOf(paint, 1.5, 0, strength), area(1, 1.5, solid ? 0.2 : 0, 1)]
                  : [solid ? area(0.7, 1, 0.2, 1) : area(0.6, 1.25, 0, 1)],
        line: isBold
          ? [
              new Style({
                stroke: new Stroke({ color: withAlpha(paint.casing, 0.9), width: wide + 2 }),
                zIndex: 1,
              }),
              line(1, wide, 2),
            ]
          : quiet
            ? [line(color ? 0.85 : 0.45, 1.5, 2)]
            : picture
              ? [rimOf(paint, wide, 1, strength), line(1, wide, 2)]
              : [line(color ? 1 : 0.45, wide, 2)],
        point: isDot
          ? pointImages("dot", 1.5, withAlpha(colour, strength), rim, 0, "none").map(
              (image) => new Style({ image, zIndex: 3 }),
            )
          : point(own, 3),
      },
      active: {
        area: dashed
          ? divided(true)
          : [
              ...(picture ? [rimOf(paint, isBold ? 3.5 : 2.5, 4.5)] : []),
              ...(isDistinct && !isBold
                ? distinct(1, 2.5, 0.4, 5)
                : [area(1, isBold ? 3.5 : 2.5, isBold || solid || overview ? 0.4 : 0, 5)]),
            ],
        line: [line(1, wide + (isBold ? 3 : 2.5), 5)],
        point: point(own + 2, 6),
      },
    };
  };
  const made = [0, 1, 2].map(() => new Map<string, ReturnType<typeof stylesOf>>());
  const styled = ({ shape, looks }: Drawn, step: Step) => {
    const known = made[step]?.get(looks);
    if (known) return known;
    const styles = stylesOf(shape, step);
    made[step]?.set(looks, styles);
    return styles;
  };
  const text = (label: string, along: boolean, under = 0) =>
    new Text({
      text: label,
      font: `${dashed ? 600 : 500} ${paint.fontSize + (dashed ? 1 : 0)}px ${paint.fontFamily}`,
      // The name of a part of the town lies under everything in it, and steps back behind those names.
      fill: new Fill({ color: dashed ? paint.context : paint.text }),
      stroke: new Stroke({ color: paint.halo, width: along ? 5 : 3 }),
      offsetY: under,
      // The name of a street runs along it, and comes again on a long one.
      placement: along ? "line" : "point",
      repeat: along ? labelSpacing : undefined,
      overflow: !along,
    });
  /** The number of a door above its point, plain words without a plate. That of a large point stands below it. */
  const number = (label: string, isBold: boolean, room: number) =>
    new Text({
      text: label,
      font: `600 ${paint.fontSize}px ${paint.fontFamily}`,
      fill: new Fill({ color: paint.text }),
      stroke: new Stroke({ color: paint.halo, width: isBold ? 4 : 2.5 }),
      offsetY: isBold ? paint.fontSize + 12 : -paint.fontSize + 1 - room,
      overflow: true,
    });
  /** Whether a shape shows its pictogram: a point from close by, and an area with room around it. */
  const hasSign = ({ shape, room }: Drawn, resolution: number) =>
    shape.icon !== undefined &&
    shape.look !== "bold" &&
    (isPoint(shape) ? resolution < pointIcon.from : !isLine(shape) && room / resolution > areaIcon.least);
  const kindOf = (shape: MapShape) => (isPoint(shape) ? "point" : isLine(shape) ? "line" : "area");
  return {
    /** The shape without its label. */
    own(drawn: Drawn, resolution: number, lively: boolean): Style[] {
      const styles = styled(drawn, stepOf(resolution));
      const own = styles[lively ? "active" : "plain"][kindOf(drawn.shape)];
      const image = hasSign(drawn, resolution) ? styles.signs[Number(lively)] : undefined;
      if (!image) return own;
      // The disc of a point stands in the place of its mark.
      if (isPoint(drawn.shape)) return [new Style({ image, zIndex: lively ? 6 : 3 })];
      return drawn.middle
        ? [...own, new Style({ geometry: drawn.middle, image, zIndex: lively ? 9 : 8 })]
        : own;
    },
    /** The arrows of a line that runs one way, where it has room for them: at its end, and between the labels of a long one. */
    arrows(drawn: Drawn, feature: Feature, resolution: number, lively: boolean): Style[] {
      const { shape, width } = drawn;
      const { size, gap } = layerArrow;
      // Most are too short from far away, and only the others are measured.
      if (!shape.direction || quiet || width / resolution < size) return [];
      if (!drawn.run) {
        const course = courseOf(feature.getGeometry());
        drawn.run = course && flowRuns([course.getCoordinates()])[0];
      }
      const { run } = drawn;
      if (!run || run.length / resolution < 2 * gap) return [];
      const label = (1.4 * paint.fontSize + size) * resolution;
      const arrows = [flowArrowAtEnd(run, { size: size * resolution, gap: gap * resolution, label })];
      const step = labelSpacing * resolution;
      for (let along = step; along < run.length - step / 4; along += step) {
        arrows.push(flowArrowAt(run, along, size * resolution));
      }
      return arrows.map((place) => arrow(place, shape, size, lively ? 5 : 2));
    },
    /** The label of the shape, where there is room for it. */
    label(drawn: Drawn, feature: Feature, resolution: number): Style[] {
      const { shape, width, middle } = drawn;
      const { label, look, direction, icon } = shape;
      const kind = kindOf(shape);
      const isAbove = labelsAbove && kind === "area";
      // Somebody who looks at a few houses would find the name of the whole part of the town in any place among them.
      const isBeyond = dashed && stepOf(resolution) === 0;
      if (!label || isBeyond || (quiet && kind === "line")) return [];
      const words = widthOfWords(paint, label) + (direction ? 2 * layerArrow.room : 0);
      // What stepped back says its names only to somebody who comes close to it.
      const near = icon ? pointIcon.named : quiet ? 0.3 : 0.8;
      const isUnderSign = hasSign(drawn, resolution);
      // Above an area a name takes nothing from it, so it may be wider, but a tiny one among many has none.
      const room = isAbove ? 2 * width : width;
      const fits = kind === "point" ? look === "bold" || resolution < near : room / resolution > words;
      if (!fits) return [];
      if (isAbove && !drawn.above) {
        const [lon, lat] = placeAbove(shape.geometry) ?? [0, 0];
        drawn.above = new Point(fromLonLat([lon, lat]));
      }
      return [
        new Style({
          geometry: isAbove ? drawn.above : kind === "area" ? middle : (feature.getGeometry() as Geometry),
          // The number of a door stands on a plate, as on its wall, and covers its point.
          text:
            kind === "point"
              ? number(label, look === "bold", isUnderSign ? pointIcon.disc - 2 : 0)
              : text(
                  label,
                  kind === "line",
                  isAbove ? -paint.fontSize / 2 - 5 : isUnderSign ? areaIcon.size : 0,
                ),
          zIndex: 10,
        }),
      ];
    },
  };
}

/** The shapes of a layer, and over them the labels of its lines and those above its areas, which hold the same shapes. */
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

/** How the words of a sketch look, such as the length of its line. */
const wordsOf = (look: MapPaint) => ({
  font: `600 ${look.fontSize}px ${look.fontFamily}`,
  fill: new Fill({ color: look.text }),
  stroke: new Stroke({ color: look.halo, width: 4 }),
});

/** What somebody holds of a sketch: one of its places, or one that comes in at an index. */
type Held = { index: number; isNew: boolean; place: MapSketchPlace };

/**
 * The drawing by hand on an open map, which gives each change of the sketch back. Its corners and its length lie over everything
 * else, and its line under the points and the names of the map, which stay readable.
 */
function sketchOn(
  map: OlMap,
  {
    target,
    course,
    paint,
    near,
    light,
    onChange,
    onEnd,
    onCancel,
  }: {
    target: HTMLElement;
    /** Where the line and its arrows, or the area, are drawn. */
    course: VectorSource<Feature>;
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
  let next: Held | null = null;
  /** The place that somebody takes elsewhere now, or a corner that they pull out of the line. */
  let held: Held | null = null;
  /** Whether somebody draws with the keys, and the next place is the middle of the map. */
  let byKeys = false;
  /** The arrows in the colours of now, because each step draws the sketch again. */
  let arrows: { of: MapPaint; arrow: ReturnType<typeof arrowsOf> } | null = null;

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
  const isArea = () => sketch?.kind === "area";
  /** The corners as they lie on the ground, and those of an area once more at its first one. */
  const courseOf = (places: readonly MapSketchPlace[]) =>
    (isArea() && places.length > 2 ? [...places, ...places.slice(0, 1)] : places).map(({ at }) => at);
  /** The next corners of the lines that follow the point. */
  const following = (from: readonly [number, number]) => {
    const around = fromLonLat([...from]);
    return cornersNextTo(from, [...joinable(around, 1).keys()]);
  };
  /** So many pixels around a place, in metres on the ground. */
  const metersOf = (pixels: number, coordinate: number[]) =>
    pixels * getPointResolution(view.getProjection(), view.getResolution() ?? 1, coordinate, "m");
  /** Where a place at a pixel goes: onto what attracts it, which may have to be a point, or where it is. */
  const settle = (
    pixel: number[],
    reach: number,
    pointsOnly = false,
  ): { place: MapSketchPlace; feature: Feature | null } => {
    const coordinate = map.getCoordinateFromPixel(pixel);
    const at = toLonLat(coordinate) as [number, number];
    const resolution = view.getResolution() ?? 1;
    const { from } = sketch ?? {};
    const found = joinable(coordinate, reach * resolution);
    // What the point leaves behind, or takes along, would only hold it back.
    const others = [...found.keys()].filter(
      (shape) =>
        (!pointsOnly || isPoint(shape)) &&
        (!from ||
          (cornersNextTo(from, [shape]).length === 0 &&
            !(shape.geometry.type === "Point" && metersBetween(shape.geometry.coordinates, from) < 0.15))),
    );
    const place = attracted(at, others, metersOf(reach, coordinate), isArea());
    return { place: place ?? { at }, feature: (place?.on && found.get(place.on)) ?? null };
  };

  const placesNow = (): readonly MapSketchPlace[] => {
    const places = sketch?.places ?? [];
    if (!held) return places;
    const now = (held.isNew ? withCorner : withMovedPlace)(places, held.index, held.place);
    return sketch?.picks ? withoutTwins(now, held.index) : now;
  };

  const show = () => {
    const source = layer.getSource() as VectorSource<Feature>;
    source.clear(true);
    course.clear(true);
    if (!sketch) return;
    const { kind, from, mark, color, direction, whole } = sketch;
    const look = paint();
    if (arrows?.of !== look) arrows = { of: look, arrow: arrowsOf(look) };
    const { arrow } = arrows;
    const colour = toneOf(look, color);
    const add = (geometry: Geometry, styles: Style[], to = source) => {
      const feature = new Feature(geometry);
      feature.setStyle(styles);
      to.addFeature(feature);
    };
    const line = (places: readonly number[][], sure: boolean) => {
      const casing = new Stroke({ color: withAlpha(look.casing, 0.9), width: sure ? 6 : 4 });
      const stroke = new Stroke({ color: colour, width: sure ? 4 : 2, lineDash: sure ? undefined : [6, 6] });
      const styles = [new Style({ stroke: casing, zIndex: 1 }), new Style({ stroke, zIndex: 2 })];
      add(new LineString([...places]), styles, course);
    };
    /** The way that the line runs, on each stretch of it that has room for an arrow between its corners. */
    const ways = (places: readonly number[][]) => {
      const { size } = sketchArrow;
      const stretches = places.slice(1).flatMap((to, at) => flowRuns([[places[at] ?? [], to]]));
      const feature = new Feature(new LineString([...places]));
      feature.setStyle((_, resolution) =>
        stretches
          .filter(({ length }) => length / resolution >= sketchArrow.least)
          .map((run) =>
            arrow(flowArrowAt(run, run.length / 2, size * resolution), { color, direction }, size, 3),
          ),
      );
      course.addFeature(feature);
    };
    // Those that went onto something are filled, and those that stand alone are hollow. A line may have hundreds, and each step
    // of the pointer draws them again, so all that look alike are one drawing.
    const corners = (places: readonly MapSketchPlace[], radius: number) => {
      for (const isOn of [false, true]) {
        const alike = places.filter(({ on }) => (on !== undefined) === isOn);
        if (alike.length === 0) continue;
        add(new MultiPoint(alike.map(pointOf)), [
          new Style({
            image: new CircleStyle({
              radius,
              fill: new Fill({ color: isOn ? colour : look.casing }),
              stroke: new Stroke({ color: isOn ? look.casing : colour, width: 2.5 }),
            }),
            zIndex: 3,
          }),
        ]);
      }
    };
    const places = placesNow();
    const last = places.at(-1);
    const ahead = held ? undefined : next?.place;
    // The next place ends the line, and does not only come in between its corners.
    const goesOn = ahead !== undefined && next?.index === places.length;
    let words: string | undefined;
    let where: MapSketchPlace | undefined;
    /** Fills an area as the layers of the map do, and says in its middle how large it is. */
    const fill = (corners: readonly MapSketchPlace[]) => {
      const area = new Polygon([[...corners, ...corners.slice(0, 1)].map(pointOf)]);
      add(area, [new Style({ fill: new Fill({ color: withAlpha(colour, 0.2) }) })], course);
      const text = new Text({
        ...wordsOf(look),
        text: squareMetersText(squareMetersOf(corners.map(({ at }) => at))),
        overflow: true,
      });
      add(area.getInteriorPoint(), [new Style({ text, zIndex: 4 })]);
    };
    if (kind !== "point") {
      const measured = goesOn ? [...places, ahead] : places;
      const [first] = places;
      const isFilled = kind === "area" && measured.length > 2;
      if (isFilled) fill(measured);
      if (places.length > 1)
        line(whole ? courseOf(places).map((at) => fromLonLat([...at])) : places.map(pointOf), true);
      if (last && goesOn) line([pointOf(last), pointOf(ahead)], false);
      // The edge that closes the area is there only once somebody says that it has all of its corners.
      const end = measured.at(-1);
      if (isFilled && !whole && first && end) line([pointOf(end), pointOf(first)], false);
      if (direction && kind === "line" && measured.length > 1) ways(measured.map(pointOf));
      corners(places.slice(0, -1), 5);
      corners(places.slice(-1), 6);
      if (ahead) corners([ahead], 4.5);
      where = held?.place ?? measured.at(-1);
      if (measured.length > 1 && !isFilled) words = metersText(metersAlong(measured.map(({ at }) => at)));
    } else {
      where = last ?? ahead;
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
      if (last && ahead) corners([ahead], 4.5);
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
          ...wordsOf(look),
          text: words,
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
  /** Whether a second press on a corner says that the drawing is finished: on the last one, and in an area also on the first. */
  const isLast = (index: number | undefined) => {
    if (!sketch || sketch.kind === "point" || sketch.whole || index === undefined) return false;
    const last = sketch.places.length - 1;
    return isArea() ? last > 1 && (index === last || index === 0) : last > 0 && index === last;
  };
  /**
   * What a press does to a line whose corners somebody picks: it takes one of them out, or a point in. Of two side by side it
   * means the nearer one, and beside all of them nothing. Only an end of the line lies on another line, so where that runs
   * through a corner, or crosses the line, the press does not mean it.
   */
  const picked = (
    pixel: number[],
    reach: number,
  ): { out: number } | { feature: Feature | null; into: Held } | null => {
    const places = sketch?.places ?? [];
    const { place, feature } = settle(pixel, reach);
    const isOnPoint = place.on !== undefined && isPoint(place.on);
    const index = own(pixel, reach);
    const corner = index === undefined ? undefined : places[index];
    const isNearer =
      corner && isOnPoint && !isOnePoint(corner, place) && far(place.at, pixel) < far(corner.at, pixel);
    if (index !== undefined && corner && !isNearer) return { out: index };
    if (!place.on) return null;
    const into = cornerBeside(places, place.at, metersOf(reach, pointOf(place)));
    if (!isOnPoint && into < places.length) return null;
    return { feature, into: { index: into, isNew: true, place } };
  };
  /** What somebody takes hold of at a pixel: a place, where a point stood, or a new corner in a line that takes some in. */
  const grip = (pixel: number[], reach: number): Held | null => {
    if (!sketch) return null;
    const { kind, places, from, whole, picks } = sketch;
    const index = own(pixel, reach);
    const place = index === undefined ? undefined : places[index];
    if (index !== undefined && place) return { index, isNew: false, place };
    if (kind === "point") {
      const stands = from && places.length === 0 && far(from, pixel) <= reach;
      return stands ? { index: 0, isNew: true, place: { at: from } } : null;
    }
    if (!whole && !picks) return null;
    const coordinate = map.getCoordinateFromPixel(pixel);
    const passed = nearestOnLine(courseOf(places), toLonLat(coordinate) as [number, number]);
    return passed && passed.distance <= metersOf(reach, coordinate)
      ? { index: passed.next, isNew: true, place: { at: passed.at } }
      : null;
  };

  /**
   * A press changes a whole line only where it touches it: it puts a corner there, or takes one between the ends away. An area
   * has no ends, and keeps three corners.
   */
  const pressWhole = ({ places }: MapSketch, on: Held | null) => {
    if (!on) return;
    const isBetween = isArea() ? places.length > 3 : on.index > 0 && on.index < places.length - 1;
    if (on.isNew) change(withCorner(places, on.index, on.place));
    else if (isBetween) change(withoutPlace(places, on.index));
  };
  const press = (pixel: number[], reach: number) => {
    if (!sketch) return;
    if (sketch.whole) return pressWhole(sketch, grip(pixel, reach));
    if (sketch.picks) {
      const on = picked(pixel, reach);
      if (!on) return;
      const { places } = sketch;
      return change(
        "out" in on ? withoutPlace(places, on.out) : withCorner(places, on.into.index, on.into.place),
      );
    }
    // The second press on the last corner says that the line is finished, and one on another corner says nothing.
    const index = sketch.kind === "point" ? undefined : own(pixel, reach);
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
      // The application may have taken the place of the first one back. A line whose corners somebody picks has no last one.
      const isEnd = last && last.at.join() === before.put?.at.join() && isLast(sketch.places.length - 1);
      if (isEnd && !sketch.picks) onEnd();
      return;
    }
    press(pixel, reach);
    const now = sketch.places.at(-1);
    pressed = { pixel, when, put: now === last ? undefined : now };
  };
  /** The pointer over a place where a press does nothing special. */
  const idle = () => (sketch && !sketch.whole && !sketch.picks ? "crosshair" : "");
  /** What a press at a pixel would do, as the pointer goes over the map. */
  const foresee = (pixel: number[], reach: number) => {
    if (!sketch) return;
    const { places, whole, picks } = sketch;
    const pick = picks ? picked(pixel, reach) : null;
    const on = pick ? null : grip(pixel, reach);
    next = null;
    if (pick) {
      if ("into" in pick) next = pick.into;
      light("into" in pick ? pick.feature : null, "pointer");
    } else if (on) {
      // The corner that a pull makes in a line shows before.
      if ((whole || picks) && on.isNew) next = on;
      light(null, !on.isNew && isLast(on.index) ? "pointer" : "move");
    } else if (whole || picks) light(null, idle());
    else {
      const { place, feature } = settle(pixel, reach);
      next = { index: places.length, isNew: true, place };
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
    const last = (sketch?.places.length ?? 0) - (what.isNew ? 0 : 1);
    const isBetween = what.index > 0 && what.index < last;
    const { place, feature } = settle(pixel, reach, sketch?.picks && isBetween);
    held = { ...what, place };
    light(feature, "move");
    show();
  };
  const drop = () => {
    const places = placesNow();
    // Beside all of the points nothing comes into a line whose corners somebody picks.
    const isNothing = sketch?.picks && !held?.place.on;
    held = null;
    next = null;
    light(null, idle());
    if (isNothing) show();
    else change(places);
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
        const reach = reachOf(event);
        // A point beside the line waits for its press, and does not take the line along.
        const pick = sketch?.picks ? picked(event.pixel, reach) : null;
        taken = isMain && !(pick && "into" in pick) ? grip(event.pixel, reach) : null;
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
    /** Where the last place lies. What is there already has none, because nobody put its corners one after another. */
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
    set(given: MapSketch | null) {
      // Only the corners of a line are points that somebody picks.
      const picks = given?.kind === "line" && given.picks === true;
      const to = given && { ...given, picks, whole: !picks && given.whole };
      const isOther = to?.kind !== sketch?.kind || to?.whole !== sketch?.whole || to?.picks !== sketch?.picks;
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
    /** How close the reader comes; beyond its tiles a ground is only enlarged. */
    maxZoom: number;
    paint: MapPaint;
    /** The drawn element of a pictogram, whose lines the map takes over. */
    iconOf: (icon: MapPictogram) => Element | null;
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
  let isPicture = false;
  let shapes: readonly MapShape[] = [];
  // Until the reader or the application moves the map, a new size shows the shapes again.
  let moved = false;
  // Whether it was the reader who moved it last.
  let byHand = false;
  /** Where to go as soon as the box has a size, such as in a tab that opens later. */
  let pending: MapExtent | null = null;
  /** How close the map goes to its shapes by itself: not beyond the tiles, and no closer over one ground than over another. */
  let closest = defaultMaxZoom;

  const features = new VectorSource<Feature>();
  const view = new View({
    center: fromLonLat([35, 39]),
    zoom: 5,
    maxZoom: options.maxZoom,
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

  // Hidden until the first look at the shapes, or it would ask for the tiles of a whole country first. Without a ground it
  // has no source, and is shown all the same.
  const ground = new TileLayer<XYZ>({ className: tileClass, visible: false });
  const lowest = new VectorLayer({
    source: features,
    updateWhileAnimating: true,
    updateWhileInteracting: true,
    style: (feature) =>
      groundStyles(paint, feature.get("labelled") as Labelled, {
        ...looksOf(feature as Feature),
        picture: isPicture,
      }),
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
  /** The line that somebody draws. */
  const course = new VectorSource<Feature>();
  const drawing = new VectorLayer({
    source: course,
    updateWhileAnimating: true,
    updateWhileInteracting: true,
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
  const flow = flowOn(() => paint);
  const map = new OlMap({
    target,
    view,
    controls: [],
    // A finger never lies quite still, and what it presses is still pressed.
    moveTolerance: 4,
    interactions: interactions({ altShiftDragRotate: false, pinchRotate: false }),
    layers: [ground, lowest, lines, stronger, drawing, flow.layer, highest],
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
   * The lines that the map is about, and the one that somebody draws, lie over the lines and areas of the layers, and under
   * their points, at which they end, and under the labels of the lines that they cover. Their arrows also lie over the points
   * of what steps back behind them, which would hide them otherwise.
   */
  const placeLines = () => {
    const levelOf = ({ layer }: { layer: VectorLayer }) => layer.getZIndex() ?? 0;
    const points = [...drawn.values()].filter(({ hasPoints }) => hasPoints);
    const others = [...drawn.values()].filter(({ hasPoints }) => !hasPoints);
    const under = (those: typeof points) => Math.min(80, ...those.map(levelOf)) - 0.5;
    const place = under(points);
    lines.setZIndex(place);
    stronger.setZIndex(place + 0.1);
    // An application may list points before lines, and a line that somebody draws must not vanish under those.
    drawing.setZIndex(Math.max(place, ...others.map(levelOf)) + 0.2);
    flow.layer.setZIndex(under(points.filter(({ from }) => !from.quiet)) + 0.2);
    for (const shown of drawn.values()) {
      // A name above an area belongs to all that fills it, so no other layer covers it.
      shown.labels.setZIndex(shown.from.labelsAbove ? 85 : Math.max(place, levelOf(shown)) + 0.25);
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

  /** A shape as a layer draws it, with the looks of the layer where it has none of its own. */
  const drawnOf = (
    shape: MapShape,
    { color, mark, pattern, icon }: Pick<MapLayer, "color" | "mark" | "pattern" | "icon"> = {},
  ) => {
    const geometry = read(shape);
    const [west = 0, south = 0, east = 0, north = 0] = geometry.getExtent();
    // The name of a street runs along it, whichever way it goes.
    const width = isLine(shape) ? Math.max(east - west, north - south) : east - west;
    const own = {
      ...shape,
      color: shape.color ?? color,
      mark: shape.mark ?? mark,
      pattern: shape.pattern ?? pattern,
      icon: shape.icon ?? icon,
    };
    const room = Math.min(east - west, north - south);
    return new Feature({
      geometry,
      drawn: { shape: own, width, room, looks: looksKey(own) } satisfies Drawn,
    });
  };

  const iconParts = new Map<MapPictogram, string>();
  const screen: Screen = {
    ratio: map.getPixelRatio(),
    linesOf(icon) {
      const known = iconParts.get(icon);
      if (known) return known;
      const element = options.iconOf(icon);
      const lines = element ? iconLines(element) : "";
      if (lines) iconParts.set(icon, lines);
      return lines;
    },
  };

  const dress = (layer: VectorLayer, from: LayerLook, labels?: VectorLayer) => {
    const style = layerStyles(paint, from, isPicture, screen);
    /** Whether the label of a shape lies in the layer of its own. */
    const isApart = (shape: MapShape) => isLine(shape) || (from.labelsAbove === true && !isPoint(shape));
    layer.setStyle((feature, resolution) => {
      const shape = feature.get("drawn") as Drawn;
      const geometry = feature.getGeometry() as Geometry;
      // The middle of an area takes a while to find, so only those that show a label look for it.
      if (shape.middle === undefined && !isPoint(shape.shape) && !isLine(shape.shape)) {
        if (shape.width / resolution > 12) shape.middle = middleOf(geometry);
      }
      const lively = isLively(feature as Feature);
      const own = [
        ...style.own(shape, resolution, lively),
        ...style.arrows(shape, feature as Feature, resolution, lively),
      ];
      if (labels && isApart(shape.shape)) return own;
      return [...own, ...style.label(shape, feature as Feature, resolution)];
    });
    labels?.setStyle((feature, resolution) => {
      const shape = feature.get("drawn") as Drawn;
      return isApart(shape.shape) ? style.label(shape, feature as Feature, resolution) : [];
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
  // Says to whoever takes a picture that the shapes and their ground are on the canvas, and to a test where the map stands,
  // because no place on a canvas has an element.
  map.on("rendercomplete", () => {
    const middle = view.getCenter();
    if (!middle || (shapes.length === 0 && drawn.size === 0)) return;
    const { center, zoom } = placeOf(middle);
    target.dataset.drawn = [...center, zoom].join(",");
  });

  // The map is about its primary shapes, so nobody has to choose them, unless they are several with their numbers.
  const canChoose = (feature: Feature) => shapeOf(feature).tone !== "primary" || isNumbered(shapeOf(feature));
  /** The layers whose shapes nobody can press. */
  const stills = new Set<unknown>();
  const distance = (feature: Feature, [x = 0, y = 0]: number[]) => {
    const [east = 0, north = 0] = feature.getGeometry()?.getClosestPoint([x, y]) ?? [];
    return Math.hypot(east - x, north - y);
  };
  /** So small on the screen that a press beside it means it all the same, such as a kiosk on a lawn. */
  const isTiny = (feature: Feature) => {
    const [west = 0, south = 0, east = 0, north = 0] = feature.getGeometry()?.getExtent() ?? [];
    return Math.max(east - west, north - south) / (view.getResolution() ?? 1) < 24;
  };
  /**
   * The area that somebody presses: of the highest layer that has one there, and of several in it the smallest. An area without
   * a fill has nothing to press in its middle, so its place counts and not what is drawn there. The edge of a large area
   * beside the place never takes the press from the area in which the place lies, as that of a park would from a neighborhood.
   */
  const areaAt = (place: number[], near: readonly Feature[]): Feature | undefined => {
    const isArea = (feature: Feature) => !isPoint(shapeOf(feature)) && !isLine(shapeOf(feature));
    const beside = near.filter(isArea);
    const sizeOf = (feature: Feature) => {
      const [west = 0, south = 0, east = 0, north = 0] = feature.getGeometry()?.getExtent() ?? [];
      return (east - west) * (north - south);
    };
    const layers = [...drawn.values()]
      .filter(({ from }) => !from.hidden && !from.still)
      .sort((a, b) => (b.layer.getZIndex() ?? 0) - (a.layer.getZIndex() ?? 0))
      .map(({ layer }) => layer);
    for (const held of [...[alone, ...layers].map((layer) => layer.getSource()), features]) {
      const source = held as VectorSource<Feature>;
      const around = source
        .getFeaturesAtCoordinate(place)
        .filter((feature) => canChoose(feature) && isArea(feature));
      const found =
        around.length > 0 ? around : beside.filter((one) => source.hasFeature(one) && isTiny(one));
      if (found.length > 0) return found.sort((one, other) => sizeOf(one) - sizeOf(other))[0];
    }
    return beside[0];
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
    return nearest(isPoint)[0] ?? line ?? areaAt(place, near) ?? null;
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
    course,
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
  const online = () => ground.getSource()?.refresh();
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
    // Room around the shapes, less in a small box: more on the right, where the buttons are, at the top under the names of the
    // layers, and at the bottom, where the label of a point stands over the names of the makers of the map.
    const room = (most: number, side: number, share: number) => Math.min(most, side * share);
    // A double press may still be on its way closer, and would end there after a step without motion.
    view.cancelAnimations();
    view.fit(transformExtent([...extent], "EPSG:4326", view.getProjection()), {
      padding: [
        drawn.size > 0 ? room(72, height, 0.2) : room(48, height, 0.14),
        room(68, width, 0.21),
        room(72, height, 0.18),
        room(48, width, 0.12),
      ],
      maxZoom: point ? Math.min(pointZoom, closest) : closest,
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

  /** Draws everything again, in other colours or over another kind of ground. */
  const repaint = () => {
    features.changed();
    stronger.changed();
    dress(alone, {});
    for (const { layer, labels, from } of drawn.values()) dress(layer, from, labels);
    flow.paint();
    sketching.show();
  };

  return {
    ground(tiles) {
      closest = Math.min(tiles?.maxZoom ?? defaultMaxZoom, defaultMaxZoom);
      options.onTiles(false);
      if (isPicture !== (tiles?.picture ?? false)) {
        isPicture = !isPicture;
        repaint();
      }
      if (!tiles) {
        ground.setSource(null);
        return;
      }
      /** `readable` asks for tiles that may be read again, so that the ground is on a picture of the page (lib/page-picture). */
      const lay = (readable: boolean) => {
        const source = new XYZ({
          url: tiles.url,
          maxZoom: tiles.maxZoom ?? defaultMaxZoom,
          // Tile servers such as OpenStreetMap's refuse a request that does not say where it comes from.
          referrerPolicy: "strict-origin-when-cross-origin",
          crossOrigin: readable ? "anonymous" : null,
        });
        let hasLoaded = false;
        source.on("tileloaderror", () => {
          // A tile of the ground before may still be on its way, and says nothing about this one.
          if (ground.getSource() !== source) return;
          if (!readable || hasLoaded) {
            options.onTiles(true);
            return;
          }
          // A server that lets nobody read its tiles refuses the first one already, and still shows them.
          shownOnly.add(tiles.url);
          lay(false);
        });
        source.on("tileloadend", () => {
          hasLoaded = true;
          if (ground.getSource() === source) options.onTiles(false);
        });
        ground.setSource(source);
      };
      lay(!shownOnly.has(tiles.url));
    },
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
            angle: isLine(shape) ? angleOf(geometry) : undefined,
            edge: top ? new Point(fromLonLat([top[0], top[1]])) : undefined,
          };
          return new Feature({ geometry, labelled });
        }),
      );
      flow.draw(
        features.getFeatures().map((feature) => [shapeOf(feature), feature.getGeometry() as Geometry]),
      );
      showChosen();
    },
    layers(next) {
      // Without a shape of its own the map opens on what comes first, and stays there when more comes.
      const opens =
        focusExtent(shapes) === null &&
        home === null &&
        [...drawn.values()].every(({ from }) => from.shapes.length === 0);
      const hadNames = drawn.size > 0;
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
        if (!before || layerLooks.some((look) => before.from[look] !== from[look])) {
          dress(layer, from, labels);
        }
        const isSame =
          before?.from.shapes === from.shapes &&
          (["color", "mark", "pattern", "icon"] as const).every((look) => before.from[look] === from[look]);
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
      // Their names at the top take room from the shapes.
      if (hadNames !== drawn.size > 0 && !moved && (focusExtent(shapes) ?? home)) focus();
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
      repaint();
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
      flow.destroy();
      map.setTarget(undefined);
      map.dispose();
    },
  };
}
