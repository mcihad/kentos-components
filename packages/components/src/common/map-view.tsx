import {
  ChevronDownIcon,
  LayersIcon,
  LocateFixedIcon,
  MapIcon,
  MinusIcon,
  PlusIcon,
  SquareDashedIcon,
  SwatchBookIcon,
  XIcon,
} from "lucide-react";
import {
  type ComponentProps,
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { MapPaint, MapSurface } from "../lib/map";
import type { MapPattern, MapPictogram } from "../lib/map-looks";
import {
  type MapExtent,
  type MapGeometry,
  type MapKind,
  type MapLayer,
  type MapMark,
  type MapPlace,
  type MapShape,
  type MapWindow,
  sameShapes,
  scaleBar,
} from "../lib/map-shapes";
import type { MapSketch, MapSketchPlace } from "../lib/map-sketch";
import { useIsMobile } from "../lib/use-mobile";
import { cn } from "../lib/utils";
import { useKitWords } from "../lib/words";
import { Button } from "../ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover";
import { Skeleton } from "../ui/skeleton";
import { ActionMenu } from "./action-menu";
import { ActionSheet, ActionSheetContent, ActionSheetTrigger } from "./action-sheet";
import { type MapBase, noMapBase, openStreetMap, useMapBase } from "./map-base";
import { MapKey, namedLayers } from "./map-key";
import { MapSign } from "./map-sign";
import { Spinner } from "./spinner";
import { ErrorState } from "./states";

/*
 * A few drawings on a map: a building in its parcel, a street, a door,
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
 *
 * A map can also be a page of its own: it fills the page without a frame, its
 * layers have colours and marks, and the application keeps where it stands
 * (`defaultPlace`) and what is chosen (`selected`), such as in the address.
 *
 * The button with the layers changes the ground or takes it away, on all maps
 * at once. `MapBases` (common/map-base) names the grounds of an application.
 *
 * The kinds of a layer have patterns and pictograms of their own (`pattern`,
 * `icon`), and the layer names them in `kinds`, for the key that a button opens.
 *
 * With a `sketch` somebody draws on it: a press puts a point there, or the next
 * corner of a line, and near a shape that it joins exactly onto that one. The
 * application keeps the places and says in `card` what they mean.
 */

export type {
  MapBase,
  MapExtent,
  MapGeometry,
  MapKind,
  MapLayer,
  MapMark,
  MapPattern,
  MapPictogram,
  MapPlace,
  MapShape,
  MapSketch,
  MapSketchPlace,
  MapWindow,
};
export { openStreetMap };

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

const noShapes: readonly MapShape[] = [];
const noLayers: readonly MapLayer[] = [];

/**
 * Half of a phone is left for the map over its panel, so the card lies over the panel there, by the height that this tells it.
 * It is told straight at the element: a panel may come and go without a render of the map.
 */
function layOverPanel(card: HTMLElement, canvas: HTMLElement) {
  const next = canvas.parentElement?.nextElementSibling;
  const height = next instanceof HTMLElement && next.dataset.slot === "map-panel" ? next.offsetHeight : 0;
  card.style.setProperty("--map-panel-h", `${height}px`);
}

/** One or a few drawings on a street map, and in layers what lies in them. `label` names the map for screen readers. */
export function MapView({
  label,
  shapes = noShapes,
  layers = noLayers,
  onLayerHiddenChange,
  defaultPlace,
  home,
  target: goal,
  stays = false,
  onMove,
  selected,
  onSelectedChange,
  details,
  sketch = null,
  onSketchChange,
  onSketchEnd,
  onSketchCancel,
  card,
  maxZoom: closest,
  layersLabel: ownLayersLabel,
  closeLabel: ownCloseLabel,
  base: ownBase,
  height,
  zoomInLabel: ownZoomInLabel,
  zoomOutLabel: ownZoomOutLabel,
  fitLabel: ownFitLabel,
  loadingLabel: ownLoadingLabel,
  baseLabel: ownBaseLabel,
  keyLabel: ownKeyLabel,
  tilesErrorText: ownTilesErrorText,
  errorText: ownErrorText,
  className,
  style,
  ...props
}: Omit<ComponentProps<"div">, "children"> & {
  label: string;
  /** What is drawn. Compared by content, so it need not be memoised. */
  shapes?: readonly MapShape[];
  /** Many shapes of one kind each, the lowest first. Keep the list of `shapes` of a layer the same while nothing in it changes. */
  layers?: readonly MapLayer[];
  /** Somebody switched a layer off or on; without it the legend only names them. */
  onLayerHiddenChange?: (id: string, hidden: boolean) => void;
  /** Where the map opens, such as the `place` of the last `onMove`, before the reader left. Without it it opens on the shapes. */
  defaultPlace?: MapPlace;
  /** What a map without shapes opens on, and comes back to with the button that shows the shapes. */
  home?: MapExtent;
  /**
   * A part of the ground to go to, such as the street that a search found, or a place where the map stood before, exactly.
   * Another array or object goes there again.
   */
  target?: MapExtent | MapPlace;
  /**
   * Other `shapes` come from what the reader does on the map, such as the points of a boundary that they choose there one by
   * one, so it stays where they work instead of going to the new ones. The button that shows the shapes still goes there.
   */
  stays?: boolean;
  /** What the map shows, after each move and when it opens. */
  onMove?: (window: MapWindow) => void;
  /** The chosen shape, when the application keeps it. It is drawn even while no layer holds it. */
  selected?: MapShape | null;
  /** Somebody pressed a shape of a layer or of the surroundings, or beside all of them. */
  onSelectedChange?: (shape: MapShape | null) => void;
  /** What a small card says about the chosen shape, such as its name and the way to its page. */
  details?: (shape: MapShape) => ReactNode;
  /**
   * What somebody draws on the map now. While there is one, a press puts a place instead of choosing a shape, a place can be
   * dragged, and with the focus on the map Enter puts one in its middle, Backspace takes the last one back, and Escape ends it.
   */
  sketch?: MapSketch | null;
  /** The places after each step of whoever draws. */
  onSketchChange?: (places: readonly MapSketchPlace[]) => void;
  /** Somebody pressed the last corner of a line once more: it is finished. */
  onSketchEnd?: () => void;
  /** Somebody pressed Escape while drawing. */
  onSketchCancel?: () => void;
  /** Stands in the place of the card of a chosen shape, such as what a sketch is for and its buttons. */
  card?: ReactNode;
  /** How close the reader comes (default: as close as one of the grounds has tiles). Beyond its tiles a ground is only enlarged. */
  maxZoom?: number;
  /** A ground that only this map has, in place of those of the application (`MapBases`), such as a plan. */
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
  /** Name of the button that changes the ground or takes it away. */
  baseLabel?: string;
  /** Name of the button that opens the key of the map, which is there once a layer names its `kinds`. */
  keyLabel?: string;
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
  const baseLabel = ownBaseLabel ?? say("Altlık");
  const keyLabel = ownKeyLabel ?? say("Lejant");
  const tilesErrorText = ownTilesErrorText ?? say("Harita altlığı yüklenemedi.");
  const errorText = ownErrorText ?? say("Harita gösterilemedi. Sayfayı yenileyin.");

  const [target, setTarget] = useState<HTMLDivElement | null>(null);
  const [library, setLibrary] = useState<Library | null>(null);
  const [failed, setFailed] = useState(false);
  const [surface, setSurface] = useState<MapSurface | null>(null);
  const [metersPerPixel, setMetersPerPixel] = useState(0);
  const [noTiles, setNoTiles] = useState(false);
  // The shapes that are drawn; they change only when their content does.
  const [drawn, setDrawn] = useState(shapes);
  const [pressed, setPressed] = useState<MapShape | null>(null);
  if (!sameShapes(drawn, shapes)) {
    setDrawn(shapes);
    setPressed(null);
  }
  const chosen = selected === undefined ? pressed : selected;
  const choose = (shape: MapShape | null) => {
    setPressed(shape);
    onSelectedChange?.(shape);
  };
  const [steps, setSteps] = useState(0);
  const tell = useRef({
    onMove,
    onPick: (_: MapShape | null) => {},
    onSketch: (_: readonly MapSketchPlace[]) => {},
    onSketchEnd,
    onSketchCancel,
  });
  tell.current = {
    onMove,
    onSketch: (places) => {
      onSketchChange?.(places);
      // The map shows what the application makes of the step, also when it leaves everything as it was.
      setSteps((before) => before + 1);
    },
    onSketchEnd,
    onSketchCancel,
    // Without a card and without somebody who listens, a press does nothing.
    onPick: (shape) => (details || onSelectedChange ? choose(shape) : undefined),
  };
  // Where the map opens. A later `defaultPlace` does not change it, but another map in its place, such as one that comes
  // closer, goes on where the reader left this one, and leaves out the target that they moved on from.
  const start = useRef({ place: defaultPlace, home, goal, past: undefined as typeof goal });
  start.current.home = home;
  start.current.goal = goal;
  const isStaying = useRef(stays);
  isStaying.current = stays;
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

  // The canvas takes the lines of a pictogram from its element, which stands beside it out of sight.
  const icons = useIcons(shapes, layers);
  const parts = useRef(new Map<MapPictogram, Element>());
  const { bases, base, setBase } = useMapBase(ownBase);
  // The same over every ground, so that another one leaves the map in its place.
  const nearest = Math.max(closest ?? 0, ...bases.map(({ maxZoom = 19 }) => maxZoom));
  useEffect(() => {
    const paint = lookRef.current;
    if (!library || !target || !dressed || !paint) return;
    let opened: MapSurface;
    setNoTiles(false);
    try {
      opened = library.openMap(target, {
        maxZoom: nearest,
        paint,
        iconOf: (icon) => parts.current.get(icon) ?? null,
        onMove: (window) => {
          setMetersPerPixel(window.metersPerPixel);
          tell.current.onMove?.(window);
        },
        onPick: (shape) => tell.current.onPick(shape),
        onSketch: (places) => tell.current.onSketch(places),
        onSketchEnd: () => tell.current.onSketchEnd?.(),
        onSketchCancel: () => tell.current.onSketchCancel?.(),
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
      const left = opened.left();
      if (left) start.current = { ...start.current, place: left, past: start.current.goal };
      opened.destroy();
      setSurface(null);
    };
  }, [library, target, dressed, nearest]);

  useEffect(() => {
    if (surface && look) surface.paint(look);
  }, [surface, look]);

  /** A geometry that cannot be read costs only its own map, not the page around it. */
  const attempt = useCallback(
    (run: (on: MapSurface) => void) => {
      if (!surface) return;
      try {
        run(surface);
      } catch (error) {
        console.error(error);
        setFailed(true);
      }
    },
    [surface],
  );

  // Before the shapes, on which the map opens: as close as the ground has tiles.
  const url = base?.url;
  const tilesTo = base?.maxZoom;
  const picture = base?.picture;
  useEffect(
    () => attempt((on) => on.ground(url === undefined ? null : { url, maxZoom: tilesTo, picture })),
    [attempt, url, tilesTo, picture],
  );

  const opened = useRef<MapSurface | null>(null);
  useEffect(
    () =>
      attempt((on) => {
        on.draw(drawn);
        if (opened.current !== on) {
          opened.current = on;
          on.open(start.current.place, start.current.home ?? null);
        } else if (isStaying.current) on.stay();
        // Without shapes it stays where the reader is.
        else if (drawn.length > 0) on.focus();
      }),
    [attempt, drawn],
  );

  // After the shapes, on which the map opens.
  useEffect(() => attempt((on) => on.layers(layers)), [attempt, layers]);

  // Compared by content, like the shapes.
  const homeKey = home?.join();
  // biome-ignore lint/correctness/useExhaustiveDependencies: `home` changes with its content.
  useEffect(() => attempt((on) => on.home(home ?? null)), [attempt, homeKey]);
  useEffect(() => {
    if (goal && goal !== start.current.past) attempt((on) => on.go(goal));
  }, [attempt, goal]);
  useEffect(() => attempt((on) => on.mark(chosen)), [attempt, chosen]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: after each step, also when the sketch is the same.
  useEffect(() => attempt((on) => on.sketch(sketch)), [attempt, sketch, steps]);

  // The buttons of a card go with it, or are off after their press. The focus goes on at the map, where the keys go on, and not
  // at the top of the page. It has a ring there only if it had one before.
  const inCard = useRef<{ button: HTMLElement; byKeys: boolean } | null>(null);
  useLayoutEffect(() => {
    const had = inCard.current;
    if (!had || (had.button.isConnected && !had.button.matches(":disabled"))) return;
    inCard.current = null;
    const now = document.activeElement;
    if (!target || (now && now !== document.body && now !== had.button)) return;
    if (!had.byKeys) target.setAttribute("data-pointer-focus", "");
    target.focus({ preventScroll: true });
  });

  // The card stands in its place before anybody sees it.
  const [box, setBox] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => {
    if (box && target) layOverPanel(box, target);
  }, [box, target]);

  // The card must not hide what it is about, also once its content has come and it is higher, or the map is smaller.
  const isSketching = sketch !== null;
  useEffect(() => {
    if (!box || !target) return;
    // It speaks at once and at each new size. A panel that comes, goes, or grows takes room from the map, or gives some to the
    // part around both. The place is the one without the way that the card slides in.
    const size = new ResizeObserver(() => {
      layOverPanel(box, target);
      const { offsetLeft: left, offsetTop: top, offsetWidth, offsetHeight } = box;
      if (chosen || isSketching) surface?.card([left, top, left + offsetWidth, top + offsetHeight]);
    });
    for (const part of [box, target, target.parentElement?.parentElement]) if (part) size.observe(part);
    return () => {
      size.disconnect();
      surface?.card(null);
    };
  }, [surface, box, target, chosen, isSketching]);

  const said =
    card ??
    (chosen && details ? (
      <>
        {/* It floats, so only the heading beside it is shorter, and what follows has the whole width of the card. */}
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={closeLabel}
          title={closeLabel}
          onClick={() => choose(null)}
          className="-mt-1 -mr-1 float-right ml-2"
        >
          <XIcon aria-hidden />
        </Button>
        {details(chosen)}
      </>
    ) : null);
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
        "group/map-view relative isolate h-80 min-w-0 overflow-hidden rounded-lg border bg-(--surface-muted)",
        // On a phone the floating button of the page stands over the panel under the map, and not over the map. So does the
        // card of a chosen shape, which the map lets out.
        "has-[+[data-slot=map-panel]]:[--page-fab-room:initial] max-md:has-[+[data-slot=map-panel]]:z-10 max-md:has-[+[data-slot=map-panel]]:overflow-visible",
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
          // A drag does not move the focus by itself; the keys should work after one. Browsers take a focus by script for
          // that of a keyboard, so the mark of a press keeps the ring away until a key is used.
          onPointerDown={({ currentTarget }) => {
            currentTarget.setAttribute("data-pointer-focus", "");
            currentTarget.focus({ preventScroll: true });
          }}
          onKeyDown={({ currentTarget }) => currentTarget.removeAttribute("data-pointer-focus")}
          onBlur={({ currentTarget }) => currentTarget.removeAttribute("data-pointer-focus")}
          className={cn(
            "peer absolute inset-0 cursor-grab touch-none overflow-hidden rounded-[inherit] outline-none active:cursor-grabbing",
            // The shapes keep their colours in the high contrast themes of Windows.
            "forced-color-adjust-none",
            // At night the tiles are turned dark; hues are turned back, so water stays blue. Other ground, such as
            // aerial pictures, is only dimmed.
            base?.url === openStreetMap.url
              ? "dark:[&_.kit-map-tiles]:filter-[invert(1)_hue-rotate(180deg)_brightness(0.95)_contrast(0.85)_saturate(0.6)]"
              : "dark:[&_.kit-map-tiles]:filter-[brightness(0.7)_saturate(0.8)]",
          )}
        />
      )}
      {ready ? (
        <>
          {/* One piece: a frame around its buttons. */}
          <div
            data-slot="map-view-controls"
            // The card of a chosen shape takes their place on a phone, where two fingers zoom, unless it lies over a panel.
            className={cn(
              // The floating button of a phone stands under them, see `fills` of PageWrapper.
              "absolute right-3 bottom-(--page-fab-room,2.25rem) flex flex-col overflow-hidden",
              floating,
              said && "max-sm:hidden",
              said && "max-md:group-has-[+[data-slot=map-panel]]/map-view:flex",
            )}
          >
            <KeyButton label={keyLabel} closeLabel={closeLabel} layers={layers} />
            <ActionMenu
              title={baseLabel}
              side="left"
              entries={[
                {
                  type: "radio",
                  label: baseLabel,
                  value: base?.url ?? noMapBase,
                  onValueChange: setBase,
                  closes: true,
                  options: [
                    ...bases.map(({ url: value, label: name, icon = MapIcon }) => ({
                      value,
                      label: name ? say(name) : say("Harita"),
                      icon,
                    })),
                    { value: noMapBase, label: say("Altlık yok"), icon: SquareDashedIcon },
                  ],
                },
              ]}
            >
              <Button
                variant="ghost"
                size="icon"
                aria-label={baseLabel}
                title={baseLabel}
                className="rounded-none focus-visible:shadow-(--focus-shadow-inset)"
              >
                <LayersIcon aria-hidden />
              </Button>
            </ActionMenu>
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
              layers.length > 0 ? "bottom-(--page-fab-room,2.25rem)" : "top-2",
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
          {base ? (
            <div
              data-slot="map-view-attribution"
              className="pointer-events-auto min-w-0 rounded-tl-md bg-card/85 px-1.5 text-right text-foreground text-xs"
            >
              {base.attribution}
            </div>
          ) : null}
        </div>
      ) : null}
      {ready && said ? (
        // biome-ignore lint/a11y/noStaticElementInteractions: it only remembers which of its buttons has the focus.
        <div
          ref={setBox}
          data-slot="map-view-details"
          // A list that a field of the card opens lies elsewhere on the page.
          onFocus={({ currentTarget, target: button }) => {
            inCard.current = currentTarget.contains(button)
              ? { button, byKeys: button.matches(":focus-visible") }
              : null;
          }}
          onBlur={() => {
            inCard.current = null;
          }}
          className={cn(
            "fade-in-0 slide-in-from-bottom-2 absolute inset-x-3 bottom-(--page-fab-room,2.25rem) animate-in rounded-xl border bg-card p-3.5 shadow-(--shadow-lg) duration-(--duration-fast) motion-reduce:animate-none sm:right-auto sm:max-w-96 sm:min-w-72",
            "max-md:group-has-[+[data-slot=map-panel]]/map-view:bottom-[calc(0.75rem+env(safe-area-inset-bottom)-var(--map-panel-h,0px))]",
          )}
        >
          {said}
        </div>
      ) : null}
      <div hidden>
        {icons.map((Icon, at) => (
          <span
            // biome-ignore lint/suspicious/noArrayIndexKey: a component has no name that is its own, and the list only grows with what the map shows.
            key={at}
            ref={(element) => {
              const part = element?.firstElementChild;
              if (part) parts.current.set(Icon, part);
            }}
          >
            <Icon />
          </span>
        ))}
      </div>
      {ready || failed ? null : (
        <Skeleton role="status" aria-label={loadingLabel} className="absolute inset-0 rounded-none" />
      )}
      {/* Last, over the canvas and what stands on it, or they would hide the ring of the focus. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 rounded-[inherit] peer-focus-visible:peer-not-data-pointer-focus:shadow-(--focus-shadow-inset)"
      />
    </div>
  );
}

/** Every pictogram of the map once. */
function useIcons(shapes: readonly MapShape[], layers: readonly MapLayer[]): readonly MapPictogram[] {
  return useMemo(() => {
    const all = [...layers, ...shapes, ...layers.flatMap(({ shapes: held }) => held)];
    return [...new Set(all.flatMap(({ icon }) => icon ?? []))];
  }, [shapes, layers]);
}

/** The button with the key of the map, the first of the row of buttons, so that the others stay in their place when it comes. */
function KeyButton({
  label,
  closeLabel,
  layers,
}: {
  label: string;
  closeLabel: string;
  layers: readonly MapLayer[];
}) {
  const [open, setOpen] = useState(false);
  const isMobile = useIsMobile();
  if (namedLayers(layers).length === 0) return null;
  const button = (
    <Button
      variant="ghost"
      size="icon"
      aria-label={label}
      title={label}
      className="rounded-none focus-visible:shadow-(--focus-shadow-inset)"
    >
      <SwatchBookIcon aria-hidden />
    </Button>
  );
  if (isMobile) {
    return (
      <ActionSheet open={open} onOpenChange={setOpen}>
        <ActionSheetTrigger asChild>{button}</ActionSheetTrigger>
        <ActionSheetContent title={label} cancelLabel={closeLabel} bodyClassName="px-4 pb-2">
          <MapKey layers={layers} />
        </ActionSheetContent>
      </ActionSheet>
    );
  }
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{button}</PopoverTrigger>
      <PopoverContent
        side="left"
        align="end"
        sideOffset={8}
        aria-label={label}
        className="max-h-(--radix-popover-content-available-height) w-96 overflow-y-auto"
      >
        <MapKey layers={layers} />
      </PopoverContent>
    </Popover>
  );
}

/** The frame of what floats on the map: the ground shows through it a little. */
const floating = "rounded-lg bg-card shadow-(--shadow-md)";

/** The room for the menu at the end of the row of layers, with the space before it, in pixels. */
const menuRoom = 72;

/** How many of the names in the row stand in its frame whole, with the menu after them if those are not all. */
function wholeNames(frame: HTMLElement, row: HTMLElement): number {
  const { columnGap, paddingLeft, paddingRight } = getComputedStyle(row);
  const [gap = 0, ...edges] = [columnGap, paddingLeft, paddingRight].map(
    (value) => Number.parseFloat(value) || 0,
  );
  const names = Array.from(row.children, (name) => name.getBoundingClientRect().width);
  let end = edges.reduce((sum, edge) => sum + edge, 0) - gap;
  // Where each of them ends, when all stand in the row.
  const ends = names.map((width) => {
    end += width + gap;
    return end;
  });
  if (end <= frame.clientWidth) return names.length;
  return ends.filter((own) => own <= frame.clientWidth - menuRoom).length;
}

/** The sign of a layer in its switch: an area with its pattern, and else its mark, never one of the pictograms of its kinds. */
const LayerSign = ({
  layer: { mark, color, pattern, dashed },
  muted,
}: {
  layer: Pick<MapLayer, "mark" | "color" | "pattern" | "dashed">;
  muted: boolean;
}) => (
  <MapSign
    mark={mark ?? (dashed ? "area" : undefined)}
    color={color}
    pattern={pattern}
    dashed={dashed}
    muted={muted}
  />
);

/**
 * The names of the layers, each a switch, in one row over the map. As many as stand in it whole: none is cut off, and the
 * menu at the end has them all.
 */
function Legend({
  label,
  layers,
  onHiddenChange,
}: {
  label: string;
  layers: readonly MapLayer[];
  onHiddenChange: ((id: string, hidden: boolean) => void) | undefined;
}) {
  const row = useRef<HTMLUListElement>(null);
  const [shown, setShown] = useState(layers.length);
  useLayoutEffect(() => {
    const names = row.current;
    const frame = names?.parentElement;
    if (!names || !frame) return;
    const look = () => setShown(wholeNames(frame, names));
    const resize = new ResizeObserver(look);
    const watch = () => {
      resize.disconnect();
      for (const box of [frame, ...names.children]) resize.observe(box);
      look();
    };
    watch();
    const change = new MutationObserver(watch);
    change.observe(names, { childList: true });
    return () => {
      resize.disconnect();
      change.disconnect();
    };
  }, []);
  const unseen = layers.length - shown;
  return (
    // The map moves under the finger between the switches.
    <div className="pointer-events-none absolute inset-x-2 top-2 flex items-center gap-0.5">
      <ul
        ref={row}
        data-slot="map-view-layers"
        aria-label={label}
        className="relative flex shrink-0 gap-1.5 p-1"
      >
        {layers.map(({ id, label: name, hidden = false, loading = false, note, ...sign }, at) => (
          <li
            key={id}
            // It keeps its width out of sight, by which it comes back once there is room.
            className={cn("pointer-events-auto shrink-0", at >= shown && "invisible absolute top-1 left-1")}
          >
            <button
              type="button"
              role="switch"
              aria-checked={!hidden}
              disabled={!onHiddenChange}
              onClick={() => onHiddenChange?.(id, !hidden)}
              className={cn(
                "flex min-h-10 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-sm shadow-(--shadow-sm) outline-none transition-colors duration-(--duration-fast) focus-visible:shadow-(--focus-shadow) md:min-h-7.5",
                hidden
                  ? "bg-card/80 text-muted-foreground"
                  : "bg-card font-medium text-foreground enabled:pointer-fine:hover:bg-(--surface-hover)",
              )}
            >
              {/* One takes the place of the other, or the whole row would move with every step of the map. */}
              <span className="grid size-3.5 place-items-center">
                {loading ? <Spinner className="size-3.5" /> : <LayerSign layer={sign} muted={hidden} />}
              </span>
              {name}
              {hidden || !note ? null : (
                <span className="font-normal text-muted-foreground text-xs tabular">{note}</span>
              )}
            </button>
          </li>
        ))}
      </ul>
      {unseen > 0 ? (
        <ActionMenu
          title={label}
          entries={layers.map(({ id, label: name, hidden = false, ...sign }) => ({
            type: "checkbox",
            label: name,
            icon: () => <LayerSign layer={sign} muted={hidden} />,
            checked: !hidden,
            disabled: !onHiddenChange,
            onCheckedChange: (shown) => onHiddenChange?.(id, !shown),
          }))}
        >
          <button
            type="button"
            data-slot="map-view-layers-menu"
            aria-label={`${label}: +${unseen}`}
            title={label}
            className="pointer-events-auto flex min-h-10 shrink-0 items-center gap-0.5 rounded-full bg-card px-2.5 font-semibold text-muted-foreground text-xs shadow-(--shadow-sm) tabular outline-none transition-colors duration-(--duration-fast) hover:text-foreground focus-visible:shadow-(--focus-shadow) md:min-h-7.5"
          >
            +{unseen}
            <ChevronDownIcon aria-hidden className="size-4" />
          </button>
        </ActionMenu>
      ) : null}
    </div>
  );
}
