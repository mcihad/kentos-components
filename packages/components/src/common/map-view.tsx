import { LocateFixedIcon, MinusIcon, PlusIcon, XIcon } from "lucide-react";
import { type ComponentProps, type ReactNode, useEffect, useRef, useState } from "react";
import type { MapPaint, MapSurface } from "../lib/map";
import {
  type MapGeometry,
  type MapLayer,
  type MapShape,
  type MapWindow,
  sameShapes,
  scaleBar,
} from "../lib/map-shapes";
import { cn } from "../lib/utils";
import { useKitWords } from "../lib/words";
import { Button } from "../ui/button";
import { Skeleton } from "../ui/skeleton";
import { Spinner } from "./spinner";
import { ErrorState } from "./states";

/*
 * A few drawings on a street map: a building in its parcel, a street, a door,
 * a district. OpenLayers is behind it, loaded only when a map is shown
 * (lib/map.ts); no type of it is part of the props.
 *
 *   <MapView label="Binanın yeri" shapes={[{ id: "1", geometry, label: "12" }]} />
 *
 * The map opens on its primary shapes. Wheel, drag, pinch and double click
 * move it; with the focus on it, the arrows move and + and - zoom. It never
 * turns. The same shapes in a new array change nothing.
 *
 * What lies in a large thing, such as the parcels of a neighborhood, comes in
 * `layers`, which the reader switches on and off. `onMove` says what the map
 * shows, so an application can bring only that part.
 */

export type { MapGeometry, MapLayer, MapShape, MapWindow };

/** The ground under the shapes: a tile server and whom to credit for it. */
export type MapBase = {
  /** Address of a tile, with `{z}`, `{x}` and `{y}`. */
  url: string;
  /** Always shown on the map. */
  attribution: ReactNode;
  /** The closest zoom the server has tiles for (default 19). */
  maxZoom?: number;
};

function OpenStreetMapCredit() {
  const say = useKitWords();
  return (
    // The tile server wants to know who asks: no `noreferrer`.
    <a
      href="https://www.openstreetmap.org/copyright"
      target="_blank"
      rel="noopener"
      className="inline-block rounded-sm py-1 underline underline-offset-2 outline-none focus-visible:shadow-(--focus-shadow-inset)"
    >
      {say("© OpenStreetMap katkıda bulunanlar")}
    </a>
  );
}

/**
 * The street map of OpenStreetMap, the default ground. Its public tile server is for modest use
 * (operations.osmfoundation.org/policies/tiles); a busy application brings a `MapBase` of its own.
 */
export const openStreetMap: MapBase = {
  url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
  attribution: <OpenStreetMapCredit />,
  maxZoom: 19,
};

type Library = typeof import("../lib/map");

// Counts the changes a canvas cannot follow by itself: a different look on <html> (mode, accent, type, size) and web
// fonts that arrive.
function useLook(library: Library | null, box: HTMLElement | null) {
  const [look, setLook] = useState<MapPaint | null>(null);
  useEffect(() => {
    if (!library || !box) return;
    let last = "";
    const read = (force = false) => {
      const next = library.readMapPaint(box);
      const key = JSON.stringify(next);
      // Other things also touch <html>; only a different look redraws.
      if (key === last && !force) return;
      last = key;
      setLook(next);
    };
    read();
    const page = new MutationObserver(() => read());
    page.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class", "style", "data-theme"],
    });
    // A canvas keeps the fallback font if it was drawn before its font arrived.
    const arrived = () => read(true);
    document.fonts?.addEventListener("loadingdone", arrived);
    return () => {
      page.disconnect();
      document.fonts?.removeEventListener("loadingdone", arrived);
    };
  }, [library, box]);
  return look;
}

const noLayers: readonly MapLayer[] = [];

/** One or a few drawings on a street map, and in layers what lies in them. `label` names the map for screen readers. */
export function MapView({
  label,
  shapes,
  layers = noLayers,
  onLayerHiddenChange,
  onMove,
  details,
  layersLabel: ownLayersLabel,
  closeLabel: ownCloseLabel,
  base = openStreetMap,
  height,
  zoomInLabel: ownZoomInLabel,
  zoomOutLabel: ownZoomOutLabel,
  fitLabel: ownFitLabel,
  loadingLabel: ownLoadingLabel,
  tilesErrorText: ownTilesErrorText,
  errorText: ownErrorText,
  className,
  style,
  ...props
}: Omit<ComponentProps<"div">, "children"> & {
  label: string;
  /** What is drawn. Compared by content, so it need not be memoised. */
  shapes: readonly MapShape[];
  /** Many shapes of one kind each, the lowest first. Keep the list of `shapes` of a layer the same while nothing in it changes. */
  layers?: readonly MapLayer[];
  /** Somebody switched a layer off or on; without it the legend only names them. */
  onLayerHiddenChange?: (id: string, hidden: boolean) => void;
  /** What the map shows, after each move and when it opens. */
  onMove?: (window: MapWindow) => void;
  /** What a small card says about the shape of a layer or of the surroundings that somebody presses, such as its name and the way to its page. */
  details?: (shape: MapShape) => ReactNode;
  /** The ground (default `openStreetMap`). */
  base?: MapBase;
  /** CSS height; without it 20rem, or what `className` says. */
  height?: string;
  zoomInLabel?: string;
  zoomOutLabel?: string;
  /** Name of the button that shows the shapes again. */
  fitLabel?: string;
  loadingLabel?: string;
  /** Name of the legend. */
  layersLabel?: string;
  /** Name of the button that closes the card of a shape. */
  closeLabel?: string;
  /** Said on the map while its ground does not load. */
  tilesErrorText?: string;
  /** Shown instead of a map that cannot be loaded or drawn. */
  errorText?: string;
}) {
  const say = useKitWords();
  const zoomInLabel = ownZoomInLabel ?? say("Yakınlaştır");
  const zoomOutLabel = ownZoomOutLabel ?? say("Uzaklaştır");
  const fitLabel = ownFitLabel ?? say("Çizime dön");
  const layersLabel = ownLayersLabel ?? say("Katmanlar");
  const closeLabel = ownCloseLabel ?? say("Kapat");
  const loadingLabel = ownLoadingLabel ?? say("Harita yükleniyor");
  const tilesErrorText = ownTilesErrorText ?? say("Harita zemini yüklenemedi.");
  const errorText = ownErrorText ?? say("Harita gösterilemedi. Sayfayı yenileyin.");

  const [target, setTarget] = useState<HTMLDivElement | null>(null);
  const [library, setLibrary] = useState<Library | null>(null);
  const [failed, setFailed] = useState(false);
  const [surface, setSurface] = useState<MapSurface | null>(null);
  const [metersPerPixel, setMetersPerPixel] = useState(0);
  const [noTiles, setNoTiles] = useState(false);
  // The shapes that are drawn; they change only when their content does.
  const [drawn, setDrawn] = useState(shapes);
  const [chosen, setChosen] = useState<MapShape | null>(null);
  if (!sameShapes(drawn, shapes)) {
    setDrawn(shapes);
    setChosen(null);
  }
  const tell = useRef({ onMove, picks: false });
  tell.current = { onMove, picks: details !== undefined };
  const look = useLook(library, target);
  const lookRef = useRef(look);
  lookRef.current = look;
  const dressed = look !== null;

  useEffect(() => {
    let alive = true;
    import("../lib/map").then(
      (loaded) => alive && setLibrary(loaded),
      () => alive && setFailed(true),
    );
    return () => {
      alive = false;
    };
  }, []);

  const { url, maxZoom } = base;
  useEffect(() => {
    const paint = lookRef.current;
    if (!library || !target || !dressed || !paint) return;
    let opened: MapSurface;
    setNoTiles(false);
    try {
      opened = library.openMap(target, {
        tiles: { url, maxZoom },
        paint,
        onMove: (window) => {
          setMetersPerPixel(window.metersPerPixel);
          tell.current.onMove?.(window);
        },
        onPick: (shape) => setChosen(tell.current.picks ? shape : null),
        onTiles: setNoTiles,
      });
    } catch (error) {
      console.error(error);
      setFailed(true);
      return;
    }
    setSurface(opened);
    // Its size, also while a dialog opens or is resized.
    const size = new ResizeObserver(() => opened.resize());
    size.observe(target);
    return () => {
      size.disconnect();
      opened.destroy();
      setSurface(null);
    };
  }, [library, target, dressed, url, maxZoom]);

  useEffect(() => {
    if (surface && look) surface.paint(look);
  }, [surface, look]);

  useEffect(() => {
    if (!surface) return;
    try {
      surface.draw(drawn);
      surface.focus();
    } catch (error) {
      // A geometry that cannot be read costs only its own map.
      console.error(error);
      setFailed(true);
    }
  }, [surface, drawn]);

  // After the shapes, on which the map opens.
  useEffect(() => {
    if (!surface) return;
    try {
      surface.layers(layers);
    } catch (error) {
      console.error(error);
      setFailed(true);
    }
  }, [surface, layers]);

  useEffect(() => surface?.mark(chosen), [surface, chosen]);

  const scale = scaleBar(metersPerPixel);
  const ready = surface !== null && !failed;
  const controls = [
    { name: zoomInLabel, icon: PlusIcon, run: () => surface?.zoomBy(1) },
    { name: zoomOutLabel, icon: MinusIcon, run: () => surface?.zoomBy(-1) },
    { name: fitLabel, icon: LocateFixedIcon, run: () => surface?.focus(350) },
  ];

  return (
    <div
      data-slot="map-view"
      className={cn(
        "relative isolate h-80 min-w-0 overflow-hidden rounded-lg border bg-(--surface-muted)",
        className,
      )}
      style={height ? { height, ...style } : style}
      {...props}
    >
      {failed ? (
        <div className="relative grid h-full place-content-center overflow-auto">
          <ErrorState message={errorText} className="py-4" />
        </div>
      ) : (
        <div
          ref={setTarget}
          data-slot="map-view-canvas"
          role="application"
          aria-label={label}
          // biome-ignore lint/a11y/noNoninteractiveTabindex: the arrows and + - move the map.
          tabIndex={0}
          // A drag does not move the focus by itself; the keys should work after one.
          onPointerDown={(event) => event.currentTarget.focus({ preventScroll: true })}
          className={cn(
            "peer absolute inset-0 cursor-grab touch-none outline-none active:cursor-grabbing",
            // The shapes keep their colours in the high contrast themes of Windows.
            "forced-color-adjust-none",
            // At night the tiles are turned dark; hues are turned back, so water stays blue. Other ground, such as
            // aerial pictures, is only dimmed.
            url === openStreetMap.url
              ? "dark:[&_.kit-map-tiles]:filter-[invert(1)_hue-rotate(180deg)_brightness(0.95)_contrast(0.85)_saturate(0.6)]"
              : "dark:[&_.kit-map-tiles]:filter-[brightness(0.7)_saturate(0.8)]",
          )}
        />
      )}
      {ready ? (
        <>
          {/* One piece: a frame around three buttons, divided by hairlines. */}
          <div
            data-slot="map-view-controls"
            className={cn("absolute right-3 bottom-9 flex flex-col overflow-hidden", floating)}
          >
            {controls.map(({ name, icon: Icon, run }) => (
              <Button
                key={name}
                variant="ghost"
                size="icon"
                aria-label={name}
                title={name}
                onClick={run}
                className="rounded-none focus-visible:shadow-(--focus-shadow-inset)"
              >
                <Icon aria-hidden />
              </Button>
            ))}
          </div>
          <output
            data-slot="map-view-notice"
            // Clear of the buttons.
            className={cn(
              "pointer-events-none absolute right-16 left-2 flex",
              layers.length > 0 ? "bottom-9" : "top-2",
            )}
          >
            {noTiles ? (
              <span className="rounded-md border bg-card px-2 py-1 text-muted-foreground text-xs">
                {tilesErrorText}
              </span>
            ) : null}
          </output>
          {layers.length > 0 ? (
            <Legend label={layersLabel} layers={layers} onHiddenChange={onLayerHiddenChange} />
          ) : null}
        </>
      ) : null}
      {ready ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-1">
          {scale ? (
            <span
              data-slot="map-view-scale"
              className="mb-2 ml-3 grid shrink-0 justify-items-center whitespace-nowrap rounded-sm bg-card/75 px-1.5 pt-0.5 pb-1 text-foreground text-xs tabular"
            >
              {scale.label}
              <span
                aria-hidden
                className="block h-1 border-foreground/70 border-x border-b"
                style={{ width: scale.width }}
              />
            </span>
          ) : (
            <span />
          )}
          <div
            data-slot="map-view-attribution"
            className="pointer-events-auto min-w-0 rounded-tl-md bg-card/85 px-1.5 text-right text-foreground text-xs"
          >
            {base.attribution}
          </div>
        </div>
      ) : null}
      {ready && chosen && details ? (
        <div
          data-slot="map-view-details"
          className="fade-in-0 slide-in-from-bottom-2 absolute inset-x-3 bottom-9 flex animate-in items-start gap-2 rounded-xl border bg-card p-3.5 shadow-(--shadow-lg) duration-(--duration-fast) motion-reduce:animate-none sm:right-auto sm:max-w-96 sm:min-w-72"
        >
          <div className="min-w-0 flex-1">{details(chosen)}</div>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={closeLabel}
            title={closeLabel}
            onClick={() => setChosen(null)}
            className="-mt-1 -mr-1 shrink-0"
          >
            <XIcon aria-hidden />
          </Button>
        </div>
      ) : null}
      {ready || failed ? null : (
        <Skeleton role="status" aria-label={loadingLabel} className="absolute inset-0 rounded-none" />
      )}
      {/* Last, over the canvas and what stands on it, or they would hide the ring of the focus. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 rounded-[inherit] peer-focus-visible:shadow-(--focus-shadow-inset)"
      />
    </div>
  );
}

/** The frame of what floats on the map: the ground shows through it a little. */
const floating = "rounded-lg bg-card shadow-(--shadow-md)";

/** The names of the layers, each a switch. */
function Legend({
  label,
  layers,
  onHiddenChange,
}: {
  label: string;
  layers: readonly MapLayer[];
  onHiddenChange: ((id: string, hidden: boolean) => void) | undefined;
}) {
  return (
    <ul
      data-slot="map-view-layers"
      aria-label={label}
      className="absolute top-3 left-3 flex max-w-[calc(100%-1.5rem)] flex-wrap gap-1.5"
    >
      {layers.map(({ id, label: name, hidden = false, loading = false, note }) => (
        <li key={id}>
          <button
            type="button"
            role="switch"
            aria-checked={!hidden}
            disabled={!onHiddenChange}
            onClick={() => onHiddenChange?.(id, !hidden)}
            className={cn(
              "flex min-h-10 items-center gap-1.5 rounded-full px-3 text-sm shadow-(--shadow-sm) outline-none transition-colors duration-(--duration-fast) focus-visible:shadow-(--focus-shadow) md:min-h-7.5",
              hidden
                ? "bg-card/80 text-muted-foreground"
                : "bg-card font-medium text-foreground enabled:pointer-fine:hover:bg-(--surface-hover)",
            )}
          >
            <span
              aria-hidden
              className={cn(
                "size-2 rounded-full border-[1.5px] border-primary",
                hidden ? "border-muted-foreground" : "bg-primary",
              )}
            />
            {name}
            {loading ? (
              <Spinner className="size-3.5" />
            ) : hidden || !note ? null : (
              <span className="font-normal text-muted-foreground text-xs tabular">{note}</span>
            )}
          </button>
        </li>
      ))}
    </ul>
  );
}
