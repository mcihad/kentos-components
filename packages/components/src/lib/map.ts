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
import { defaults as interactions } from "ol/interaction/defaults";
import TileLayer from "ol/layer/Tile";
import VectorLayer from "ol/layer/Vector";
import OlMap from "ol/Map";
import { fromLonLat, getPointResolution, transformExtent } from "ol/proj";
import VectorSource from "ol/source/Vector";
import XYZ from "ol/source/XYZ";
import CircleStyle from "ol/style/Circle";
import Fill from "ol/style/Fill";
import Stroke from "ol/style/Stroke";
import Style from "ol/style/Style";
import Text from "ol/style/Text";
import View from "ol/View";
import { tokenColors, withAlpha } from "./chart-theme";
import {
  focusExtent,
  geometryExtent,
  type MapExtent,
  type MapLayer,
  type MapShape,
  type MapWindow,
  northEdge,
  surrounds,
} from "./map-shapes";

/** The appearance as a map needs it: resolved colours and type. */
export type MapPaint = {
  primary: string;
  context: string;
  /** Under lines and around points: white in light and dark, against any ground. */
  casing: string;
  text: string;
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
    context: color("--text-muted"),
    casing: color("--media-fg"),
    text: color("--text-strong"),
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
  /** Marks the shape that somebody chose. */
  mark: (shape: MapShape | null) => void;
  /** Shows the primary shapes: at once, or on the way of so many milliseconds. */
  focus: (duration?: number) => void;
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
const emptyExtent = [25.6, 35.8, 44.9, 42.2];

const tileClass = "ol-layer kit-map-tiles";

const largest = <T>(parts: readonly T[], size: (part: T) => number): T | undefined =>
  parts.reduce<T | undefined>((best, part) => (best && size(best) >= size(part) ? best : part), undefined);

/** One place for the words of a shape, however many parts it has: inside its largest area, or halfway along its longest line. */
function middleOf(geometry: Geometry | undefined): Point | undefined {
  if (geometry instanceof Polygon) return geometry.getInteriorPoint();
  if (geometry instanceof MultiPolygon) {
    return largest(geometry.getPolygons(), (part) => part.getArea())?.getInteriorPoint();
  }
  const line =
    geometry instanceof MultiLineString
      ? largest(geometry.getLineStrings(), (part) => part.getLength())
      : geometry instanceof LineString
        ? geometry
        : undefined;
  return line && new Point(line.getCoordinateAt(0.5));
}

/**
 * `middle` is the place of the label of a line or an area, and `edge` that of an area `around` others: the parcel of a
 * building, or a neighborhood whose streets the layers show.
 */
type Labelled = { shape: MapShape; around: boolean; middle?: Point; edge?: Point };

const isPoint = ({ geometry }: MapShape) => geometry.type === "Point" || geometry.type === "MultiPoint";
const isLine = ({ geometry }: MapShape) =>
  geometry.type === "LineString" || geometry.type === "MultiLineString";

/** The lines and areas of the map, which lie under its layers. */
function groundStyles(paint: MapPaint, { shape }: Labelled, { marked }: { marked: boolean }): Style[] {
  if (isPoint(shape)) return [];
  const context = shape.tone === "context";
  const line = isLine(shape);
  const stroke = (color: string, width: number, zIndex: number, lineDash?: number[]) =>
    new Style({ stroke: new Stroke({ color, width, lineDash }), zIndex });
  if (context) {
    // What lies around the thing itself is only an outline of dashes.
    const outline = stroke(marked ? paint.primary : paint.context, marked ? 2 : 1.25, 1, [5, 4]);
    return [outline];
  }
  const width = line ? 4 : 2;
  const own = stroke(paint.primary, width, 4);
  return [stroke(withAlpha(paint.casing, 0.9), width + 2, 3), own];
}

/** The points of the map and every label, which stand over its layers. */
function topStyles(
  paint: MapPaint,
  { shape, around, middle, edge: north }: Labelled,
  inSight: (edge: Point) => Point,
  { marked, layered }: { marked: boolean; layered: boolean },
): Style[] {
  const edge = around || layered ? north : undefined;
  const context = shape.tone === "context";
  const colour = context && !marked ? paint.context : paint.primary;
  const list: Style[] = [];
  if (isPoint(shape)) {
    const circle = (radius: number, fill: string, rim: number) =>
      new CircleStyle({
        radius,
        fill: new Fill({ color: fill }),
        stroke: rim > 0 ? new Stroke({ color: paint.casing, width: rim }) : undefined,
        // Always drawn, and no label over it.
        declutterMode: "obstacle",
      });
    const radius = (context ? 4 : 7) + (marked ? 2 : 0);
    list.push(new Style({ image: circle(radius, colour, context ? 2 : 3), zIndex: context ? 1 : 3 }));
  }
  if (shape.label) {
    list.push(
      new Style({
        // Asked again for each frame, because the edge may lie outside the map by then.
        geometry: edge ? () => inSight(edge) : middle,
        text: new Text({
          text: shape.label,
          font: `${context ? 500 : 600} ${paint.fontSize}px ${paint.fontFamily}`,
          fill: new Fill({ color: context ? paint.context : paint.primary }),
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

/** A shape of a layer as it is drawn: its size on the ground, and where its label stands once it has one. */
type Drawn = { shape: MapShape; width: number; middle?: Point };

// Farther out than this the points of a layer are dots without a rim.
const pointResolution = 1.5;

/**
 * How the shapes of one layer look. A layer may have thousands, and they are drawn again for each frame of a move, so
 * its few styles are made once, and a label only where its shape has room for it.
 */
function layerStyles(paint: MapPaint, solid: boolean) {
  const area = (line: number, width: number, fill: number, zIndex: number) =>
    new Style({
      stroke: new Stroke({ color: withAlpha(paint.primary, line), width }),
      // Without a fill the ground shows through as it is; `within` finds the area under the pointer.
      fill: fill > 0 ? new Fill({ color: withAlpha(paint.primary, fill) }) : undefined,
      zIndex,
    });
  const line = (color: string, width: number, zIndex: number) =>
    new Style({ stroke: new Stroke({ color, width }), zIndex });
  const point = (radius: number, fill: string, rim: string, zIndex: number) =>
    new Style({
      image: new CircleStyle({
        radius,
        fill: new Fill({ color: fill }),
        stroke: new Stroke({ color: rim, width: 1.5 }),
        declutterMode: "none",
      }),
      zIndex,
    });
  const plain = {
    area: [solid ? area(0.7, 1, 0.2, 1) : area(0.6, 1.25, 0, 1)],
    line: [line(withAlpha(paint.primary, 0.45), 2, 2)],
    point: [point(4, paint.primary, paint.casing, 3)],
  };
  const active = {
    area: [area(1, 2.5, solid ? 0.4 : 0, 5)],
    line: [line(paint.primary, 4, 5)],
    point: [point(6, paint.primary, paint.casing, 6)],
  };
  const dot = [
    new Style({
      image: new CircleStyle({
        radius: 1.5,
        fill: new Fill({ color: paint.primary }),
        declutterMode: "none",
      }),
      zIndex: 3,
    }),
  ];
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
  return (
    { shape, width, middle }: Drawn,
    feature: Feature,
    resolution: number,
    lively: boolean,
  ): Style[] => {
    const kind = isPoint(shape) ? "point" : isLine(shape) ? "line" : "area";
    const base = lively ? active[kind] : kind === "point" && resolution > pointResolution ? dot : plain[kind];
    const { label } = shape;
    if (!label) return base;
    const words = label.length * paint.fontSize * 0.6;
    const fits = kind === "point" ? resolution < 0.8 : width / resolution > words;
    if (!fits) return base;
    return [
      ...base,
      new Style({
        geometry: kind === "area" ? middle : (feature.getGeometry() as Geometry),
        // The number of a door stands on a plate, as on its wall, and covers its point.
        text: kind === "point" ? number(label) : text(label, kind === "line"),
        zIndex: 10,
      }),
    ];
  };
}

const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Draws a map into `target`, which has a `tabindex` so the keys reach it. */
export function openMap(
  target: HTMLElement,
  options: {
    tiles: MapTiles;
    paint: MapPaint;
    /** What the reader sees, after each move. */
    onMove: (window: MapWindow) => void;
    /** The shape of a layer or of the surroundings that somebody pressed, or null beside all of them. */
    onPick: (shape: MapShape | null) => void;
    /** Whether the last tile failed to load. */
    onTiles: (failed: boolean) => void;
  },
): MapSurface {
  let paint = options.paint;
  let shapes: readonly MapShape[] = [];
  // Until the reader moves the map, a new size shows the shapes again.
  let moved = false;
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
    maxZoom,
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
  const isLively = (feature: Feature) => feature === under || shapeOf(feature).id === chosen?.id;

  const looksOf = (feature: Feature) => ({ marked: isLively(feature), layered: isLayered });

  // Hidden until the first look at the shapes, or it would ask for the tiles of a whole country first.
  const ground = new TileLayer({ source, className: tileClass, visible: false });
  const lowest = new VectorLayer({
    source: features,
    updateWhileAnimating: true,
    updateWhileInteracting: true,
    style: (feature) => groundStyles(paint, feature.get("labelled") as Labelled, looksOf(feature as Feature)),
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
    interactions: interactions({ altShiftDragRotate: false, pinchRotate: false }),
    layers: [ground, lowest, highest],
  });
  /** The layers by their id, with what each of them drew last. */
  const drawn = new Map<string, { layer: VectorLayer; from: MapLayer }>();
  const format = new GeoJSON();
  const read = (shape: MapShape) =>
    format.readGeometry(shape.geometry, {
      dataProjection: "EPSG:4326",
      featureProjection: view.getProjection(),
    }) as Geometry;

  const dress = (layer: VectorLayer, { solid = false }: MapLayer) => {
    const style = layerStyles(paint, solid);
    layer.setStyle((feature, resolution) => {
      const shape = feature.get("drawn") as Drawn;
      const geometry = feature.getGeometry() as Geometry;
      // The middle of an area takes a while to find, so only those that show a label look for it.
      if (shape.middle === undefined && !isPoint(shape.shape) && !isLine(shape.shape)) {
        if (shape.width / resolution > 12) shape.middle = middleOf(geometry);
      }
      return style(shape, feature as Feature, resolution, isLively(feature as Feature));
    });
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
    });
  };
  map.on("moveend", report);
  // The labels of the surroundings come back into sight once the map stands still.
  map.on("moveend", () => features.changed());
  // Says to whoever takes a picture that the shapes and their ground are on the canvas.
  map.on("rendercomplete", () => {
    if (shapes.length > 0 || drawn.size > 0) target.dataset.drawn = "";
  });

  const canChoose = (feature: Feature) => shapeOf(feature).tone !== "primary";
  /** The area around a place, of the highest layer that has one: an area without a fill has nothing to press in its middle. */
  const within = (coordinate: number[]): Feature | undefined => {
    const sources = [...drawn.values()]
      .filter(({ from }) => !from.hidden)
      .sort((a, b) => (b.layer.getZIndex() ?? 0) - (a.layer.getZIndex() ?? 0))
      .map(({ layer }) => layer.getSource() as VectorSource<Feature>);
    for (const held of [...sources, features]) {
      const found = held.getFeaturesAtCoordinate(coordinate).find(canChoose);
      if (found) return found;
    }
    return undefined;
  };
  /** The nearest shape that can be chosen, the points and lines before the areas under them. */
  const at = (pixel: number[]): Feature | null =>
    (map.forEachFeatureAtPixel(
      pixel,
      (feature) => (canChoose(feature as Feature) ? (feature as Feature) : undefined),
      { hitTolerance: 4, layerFilter: (layer) => layer !== ground },
    ) as Feature | undefined) ??
    within(map.getCoordinateFromPixel(pixel)) ??
    null;
  const redraw = (feature: Feature | null) => feature?.changed();
  const point = (feature: Feature | null) => {
    if (feature === under) return;
    const before = under;
    under = feature;
    target.style.cursor = feature ? "pointer" : "";
    redraw(before);
    redraw(feature);
  };
  map.on("pointermove", (event) => {
    // A finger points at nothing before it presses, and a drag moves the map.
    if (event.dragging || (event.originalEvent as PointerEvent).pointerType === "touch") return;
    point(at(event.pixel));
  });
  const left = () => point(null);
  target.addEventListener("pointerleave", left);
  // "singleclick" would wait for a second one.
  map.on("click", (event) => {
    const feature = at(event.pixel);
    options.onPick(feature ? shapeOf(feature) : null);
  });

  const taken = () => {
    moved = true;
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

  const focus = (duration = 0) => {
    moved = false;
    map.updateSize();
    const [width, height] = map.getSize() ?? [0, 0];
    // Without room nothing can be fitted; `resize` comes back to it.
    if (!width || !height) return;
    // Without a shape of its own the map opens on what its layers show.
    const extent =
      focusExtent(shapes) ??
      geometryExtent(
        [...drawn.values()].flatMap(({ from }) => from.shapes.map(({ geometry }) => geometry)),
      ) ??
      emptyExtent;
    const point = extent[0] === extent[2] && extent[1] === extent[3];
    // Room around the shapes, more on the right, where the buttons are; less in a small box.
    const room = (most: number, side: number, share: number) => Math.min(most, side * share);
    view.fit(transformExtent([...extent], "EPSG:4326", view.getProjection()), {
      padding: [room(48, height, 0.14), room(68, width, 0.18), room(48, height, 0.14), room(48, width, 0.12)],
      maxZoom: point ? Math.min(pointZoom, maxZoom) : maxZoom,
      duration: still() ? 0 : duration,
    });
    ground.setVisible(true);
    report();
  };

  return {
    draw(next) {
      shapes = next;
      delete target.dataset.drawn;
      point(null);
      features.clear();
      features.addFeatures(
        next.map((shape) => {
          const geometry = read(shape);
          const top = northEdge(shape.geometry);
          const labelled: Labelled = {
            around: shape.tone === "context" && surrounds(shape, next),
            shape: { ...shape, tone: shape.tone ?? "primary" },
            middle: middleOf(geometry),
            edge: top ? new Point(fromLonLat([top[0], top[1]])) : undefined,
          };
          return new Feature({ geometry, labelled });
        }),
      );
    },
    layers(next) {
      // Without a shape of its own the map opens on what comes first, and stays there when more comes.
      const opens =
        focusExtent(shapes) === null && [...drawn.values()].every(({ from }) => from.shapes.length === 0);
      let changed = false;
      for (const [id, { layer }] of drawn) {
        if (next.some((candidate) => candidate.id === id)) continue;
        map.removeLayer(layer);
        layer.dispose();
        drawn.delete(id);
      }
      next.forEach((from, order) => {
        const before = drawn.get(from.id);
        const layer =
          before?.layer ?? new VectorLayer({ source: new VectorSource<Feature>(), declutter: true });
        if (!before) map.addLayer(layer);
        layer.setZIndex(order + 1);
        layer.setVisible(!from.hidden);
        if (!before || before.from.solid !== from.solid) dress(layer, from);
        if (before?.from.shapes !== from.shapes) {
          changed = true;
          const held = layer.getSource() as VectorSource<Feature>;
          if (under && held.hasFeature(under)) point(null);
          held.clear(true);
          held.addFeatures(
            from.shapes.map((shape) => {
              const geometry = read(shape);
              const [west = 0, south = 0, east = 0, north = 0] = geometry.getExtent();
              // The name of a street runs along it, whichever way it goes.
              const width = isLine(shape) ? Math.max(east - west, north - south) : east - west;
              return new Feature({ geometry, drawn: { shape, width } satisfies Drawn });
            }),
          );
        }
        drawn.set(from.id, { layer, from });
      });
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
      chosen = shape;
      features.changed();
      for (const { layer } of drawn.values()) layer.changed();
    },
    focus,
    zoomBy(steps) {
      const zoom = view.getZoom();
      if (zoom === undefined) return;
      moved = true;
      view.cancelAnimations();
      view.animate({ zoom: view.getConstrainedZoom(zoom + steps), duration: still() ? 0 : 200 });
    },
    paint(next) {
      paint = next;
      features.changed();
      for (const { layer, from } of drawn.values()) dress(layer, from);
    },
    resize() {
      if (!moved) focus();
      else map.updateSize();
    },
    destroy() {
      window.removeEventListener("online", online);
      target.removeEventListener("pointerleave", left);
      target.removeEventListener("wheel", taken);
      target.removeEventListener("keydown", keyed);
      map.setTarget(undefined);
      map.dispose();
    },
  };
}
