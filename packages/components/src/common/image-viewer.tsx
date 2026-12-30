import {
  ChevronLeftIcon,
  ChevronRightIcon,
  ImageOffIcon,
  XIcon,
  ZoomInIcon,
  ZoomOutIcon,
} from "lucide-react";
import { Dialog as DialogPrimitive } from "radix-ui";
import {
  type ComponentProps,
  type ReactNode,
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { usePortalContainer } from "../lib/fullscreen";
import { cn } from "../lib/utils";
import { Skeleton } from "../ui/skeleton";
import { Spinner } from "./spinner";

/*
 * A full-screen photo viewer on Radix Dialog (focus trap, scroll lock, Esc).
 * Phones: swipe sideways to change the picture, pinch or double-tap to zoom,
 * drag to pan when zoomed. Every gesture has a button: previous / next on the
 * sides, zoom in / out and close on top (M9). Desktop: arrow keys, + / -, 0,
 * the mouse wheel and a double click. The picture moves with transform only.
 *
 *   <ImageViewer images={photos} index={index} onIndexChange={setIndex} open={open} onOpenChange={setOpen} />
 *   <ImageGallery images={photos} maxVisible={6} />
 *   <ImagePreview image={{ src: "/pafta.png", alt: "Pafta" }} />
 *
 * The maths (fit, clamp, zoom around a point, pinch, swipe, double tap) lives
 * in plain functions below so it is tested without a browser.
 *
 * Colours: a photo is judged on a dark ground whatever the theme, so the
 * viewer uses the `--media-*` tokens, which stay dark in light and dark mode.
 */

type Point = { x: number; y: number };
type Dimensions = { width: number; height: number };

/** Where the picture is: `scale` ≥ 1 and the offset in px from the stage centre. */
export type ViewTransform = { scale: number; x: number; y: number };

/** What limits a view: the picture's fitted size, the stage, the largest zoom. */
export type ViewBounds = { content: Dimensions; box: Dimensions; maxScale: number };

/** The two fingers when a pinch starts: the view then, their distance and midpoint (from the stage centre). */
export type PinchStart = { view: ViewTransform; distance: number; midpoint: Point };

/** A finished tap, for double-tap detection. */
export type ViewerTap = { x: number; y: number; time: number };

const identity: ViewTransform = { scale: 1, x: 0, y: 0 };

// `+ 0` turns -0 into 0 so results compare cleanly.
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value)) + 0;

/** The size a picture takes when fitted inside a box (`object-contain`): scaled up or down, never cropped. */
export function containSize(natural: Dimensions, box: Dimensions): Dimensions {
  if (natural.width <= 0 || natural.height <= 0 || box.width <= 0 || box.height <= 0) {
    return { width: 0, height: 0 };
  }
  const ratio = Math.min(box.width / natural.width, box.height / natural.height);
  return { width: natural.width * ratio, height: natural.height * ratio };
}

/** Keeps a view legal: scale within 1…max, and no pan past the picture's edge (none while it fits the stage). */
export function clampView(view: ViewTransform, bounds: ViewBounds): ViewTransform {
  const scale = clamp(view.scale, 1, Math.max(1, bounds.maxScale));
  const limitX = Math.max(0, (bounds.content.width * scale - bounds.box.width) / 2);
  const limitY = Math.max(0, (bounds.content.height * scale - bounds.box.height) / 2);
  return { scale, x: clamp(view.x, -limitX, limitX), y: clamp(view.y, -limitY, limitY) };
}

/** Zooms to `scale` keeping the picture point under `focal` (from the stage centre) where it is. */
export function zoomAt(view: ViewTransform, scale: number, focal: Point, bounds: ViewBounds): ViewTransform {
  const target = clamp(scale, 1, Math.max(1, bounds.maxScale));
  const ratio = target / (view.scale || 1);
  return clampView(
    {
      scale: target,
      x: focal.x - (focal.x - view.x) * ratio,
      y: focal.y - (focal.y - view.y) * ratio,
    },
    bounds,
  );
}

/** The next zoom level for the buttons and keys: ×1.5 steps, snapping back to 1 and up to the maximum. */
export function stepScale(scale: number, direction: 1 | -1, maxScale: number): number {
  const next = direction > 0 ? scale * 1.5 : scale / 1.5;
  if (next < 1.05) return 1;
  return next > maxScale * 0.98 ? maxScale : next;
}

/** The view for two fingers: the zoom follows their distance, the pan their midpoint. */
export function pinchView(
  start: PinchStart,
  now: { distance: number; midpoint: Point },
  bounds: ViewBounds,
): ViewTransform {
  if (start.distance <= 0) return clampView(start.view, bounds);
  const scale = clamp(start.view.scale * (now.distance / start.distance), 1, Math.max(1, bounds.maxScale));
  const ratio = scale / (start.view.scale || 1);
  return clampView(
    {
      scale,
      x: now.midpoint.x - (start.midpoint.x - start.view.x) * ratio,
      y: now.midpoint.y - (start.midpoint.y - start.view.y) * ratio,
    },
    bounds,
  );
}

/**
 * Whether a finished sideways drag changes the picture: mostly horizontal,
 * and either a fifth of the width or a quick flick. Swiping right shows the
 * previous picture, left the next; `null` keeps the current one.
 */
export function swipeDecision(
  drag: { dx: number; dy: number; elapsed: number; width: number },
  has: { previous: boolean; next: boolean },
): "previous" | "next" | null {
  const across = Math.abs(drag.dx);
  if (across <= Math.abs(drag.dy)) return null;
  const far = across >= drag.width * 0.2;
  const flick = across >= 24 && across / Math.max(drag.elapsed, 1) >= 0.5;
  if (!far && !flick) return null;
  if (drag.dx > 0) return has.previous ? "previous" : null;
  return has.next ? "next" : null;
}

/** Whether `current` completes a double tap that began with `previous` (close in time and place). */
export function isDoubleTap(
  previous: ViewerTap | null,
  current: ViewerTap,
  { interval = 300, distance = 32 }: { interval?: number; distance?: number } = {},
): boolean {
  if (!previous) return false;
  const elapsed = current.time - previous.time;
  return (
    elapsed >= 0 &&
    elapsed <= interval &&
    Math.hypot(current.x - previous.x, current.y - previous.y) <= distance
  );
}

/** One picture of a viewer or gallery. */
export type ImageViewerImage = {
  src: string;
  /** Describes the picture for screen readers; also the gallery tile's name. */
  alt: string;
  /** Shown at the bottom of the viewer. */
  caption?: ReactNode;
  /** A smaller version for the `ImageGallery` tile (defaults to `src`). */
  thumbnail?: string;
};

type ViewerTexts = {
  title?: string | ((position: number, total: number) => string);
  closeLabel: string;
  previousLabel: string;
  nextLabel: string;
  zoomInLabel: string;
  zoomOutLabel: string;
  errorText: ReactNode;
  retryLabel: string;
  loadingLabel: string;
};

type Gesture =
  | { kind: "pan"; origin: Point; view: ViewTransform }
  | { kind: "swipe"; origin: Point; time: number; started: boolean }
  | { kind: "pinch"; start: PinchStart }
  | { kind: "ignore" };

const buttonClass =
  "grid size-10 shrink-0 place-items-center rounded-full text-(--media-fg) outline-none transition-colors duration-(--duration-fast) hover:bg-(--media-control-hover) focus-visible:ring-2 focus-visible:ring-(--media-ring) disabled:pointer-events-none disabled:opacity-35 [&_svg]:pointer-events-none [&_svg]:size-5";

function ViewerButton({ label, className, ...props }: ComponentProps<"button"> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      data-slot="image-viewer-button"
      className={cn(buttonClass, className)}
      {...props}
    />
  );
}

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const midpoint = (a: Point, b: Point): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

function ViewerBody({
  images,
  index,
  image,
  loop,
  maxZoom,
  onIndexChange,
  heading,
  ...texts
}: {
  images: readonly ImageViewerImage[];
  index: number;
  /** `images[index]`. */
  image: ImageViewerImage;
  loop: boolean;
  maxZoom: number;
  onIndexChange: (index: number) => void;
  heading: string;
} & Omit<ViewerTexts, "title">) {
  const count = images.length;
  const stage = useRef<HTMLDivElement>(null);
  const picture = useRef<HTMLImageElement | null>(null);
  const view = useRef<ViewTransform>(identity);
  const pointers = useRef(new Map<number, Point>());
  const gesture = useRef<Gesture | null>(null);
  const press = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const lastTap = useRef<ViewerTap | null>(null);
  const direction = useRef<1 | -1>(1);
  const [zoom, setZoom] = useState(1);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ key: string; status: "loaded" | "error" } | null>(null);

  const imageKey = `${index}:${attempt}:${image.src}`;
  const status = result?.key === imageKey ? result.status : "loading";
  const hasPrevious = loop ? count > 1 : index > 0;
  const hasNext = loop ? count > 1 : index < count - 1;
  const reserveCaption = images.some((item) => item.caption);

  // Moves the picture (transform only) and, for button-driven changes, eases it.
  const write = useCallback((next: ViewTransform, animate = false) => {
    view.current = next;
    const el = picture.current;
    if (!el) return;
    el.style.transition = animate ? "transform var(--duration-base) var(--ease-out)" : "none";
    el.style.transform = `translate3d(${next.x}px, ${next.y}px, 0) scale(${next.scale})`;
  }, []);
  // Mirrors the scale into state for the buttons; gestures call it once they end.
  const commit = useCallback(() => setZoom(view.current.scale), []);

  const bounds = useCallback((): ViewBounds | null => {
    const area = stage.current;
    const el = picture.current;
    if (!area || !el) return null;
    const box = { width: area.clientWidth, height: area.clientHeight };
    const natural = { width: el.naturalWidth, height: el.naturalHeight };
    const content = natural.width > 0 && natural.height > 0 ? containSize(natural, box) : box;
    return { content, box, maxScale: maxZoom };
  }, [maxZoom]);

  const toStage = useCallback((point: Point): Point => {
    const rect = stage.current?.getBoundingClientRect();
    if (!rect) return point;
    return { x: point.x - rect.left - rect.width / 2, y: point.y - rect.top - rect.height / 2 };
  }, []);

  const go = useCallback(
    (delta: 1 | -1) => {
      const next = loop ? (index + delta + count) % count : index + delta;
      if (next < 0 || next >= count || next === index) return;
      direction.current = delta;
      onIndexChange(next);
    },
    [count, index, loop, onIndexChange],
  );

  const zoomTo = useCallback(
    (scale: number, focal: Point = { x: 0, y: 0 }) => {
      const limits = bounds();
      if (!limits) return;
      write(zoomAt(view.current, scale, focal, limits), true);
      commit();
    },
    [bounds, commit, write],
  );

  // A new picture starts unzoomed (its element is new, so it has no transform yet).
  // biome-ignore lint/correctness/useExhaustiveDependencies: reset exactly when the picture changes
  useEffect(() => {
    view.current = identity;
    setZoom(1);
  }, [imageKey]);

  // Neighbours load ahead so a swipe shows the picture at once.
  const previousSrc = images[index - 1]?.src;
  const nextSrc = images[index + 1]?.src;
  useEffect(() => {
    for (const src of [previousSrc, nextSrc]) {
      if (src) new Image().src = src;
    }
  }, [previousSrc, nextSrc]);

  // Keyboard: ← → pictures, + − zoom, 0 resets (Esc is Radix's).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
      const scale = view.current.scale;
      if (e.key === "ArrowLeft") go(-1);
      else if (e.key === "ArrowRight") go(1);
      else if (e.key === "+" || e.key === "=") zoomTo(stepScale(scale, 1, maxZoom));
      else if (e.key === "-" || e.key === "_") zoomTo(stepScale(scale, -1, maxZoom));
      else if (e.key === "0") zoomTo(1);
      else return;
      e.preventDefault();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [go, maxZoom, zoomTo]);

  // Mouse wheel and trackpad pinch zoom around the cursor. Native listener:
  // React's wheel handler is passive and could not stop the browser's own zoom.
  useEffect(() => {
    const area = stage.current;
    if (!area) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const limits = bounds();
      if (!limits) return;
      const delta = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY;
      write(
        zoomAt(
          view.current,
          view.current.scale * Math.exp(-delta * 0.0025),
          toStage({ x: e.clientX, y: e.clientY }),
          limits,
        ),
      );
      commit();
    };
    area.addEventListener("wheel", onWheel, { passive: false });
    return () => area.removeEventListener("wheel", onWheel);
  }, [bounds, commit, toStage, write]);

  // A resized stage (rotation, window) may leave a zoomed picture past its edge.
  useEffect(() => {
    const area = stage.current;
    if (!area || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      const limits = bounds();
      if (limits && view.current.scale > 1) write(clampView(view.current, limits));
    });
    observer.observe(area);
    return () => observer.disconnect();
  }, [bounds, write]);

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if (pointers.current.size >= 2) return;
    const point = { x: e.clientX, y: e.clientY };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // A pointer that is already gone (or synthetic) still tracks.
    }
    pointers.current.set(e.pointerId, point);
    // A second pointer (at most two are tracked): a pinch starts.
    const [a, b] = pointers.current.values();
    if (a && b) {
      gesture.current = {
        kind: "pinch",
        start: { view: view.current, distance: distance(a, b), midpoint: toStage(midpoint(a, b)) },
      };
      press.current = null;
      return;
    }
    press.current = { ...point, moved: false };
    if (view.current.scale > 1.01) gesture.current = { kind: "pan", origin: point, view: view.current };
    else if (e.pointerType === "mouse") gesture.current = { kind: "ignore" };
    else gesture.current = { kind: "swipe", origin: point, time: e.timeStamp, started: false };
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!pointers.current.has(e.pointerId)) return;
    const point = { x: e.clientX, y: e.clientY };
    pointers.current.set(e.pointerId, point);
    const current = gesture.current;
    if (!current) return;
    if (press.current && distance(point, press.current) > 10) press.current.moved = true;
    const limits = bounds();
    if (current.kind === "pinch") {
      const [a, b] = pointers.current.values();
      if (!limits || !a || !b) return;
      write(
        pinchView(current.start, { distance: distance(a, b), midpoint: toStage(midpoint(a, b)) }, limits),
      );
    } else if (current.kind === "pan") {
      if (!limits) return;
      write(
        clampView(
          {
            scale: current.view.scale,
            x: current.view.x + point.x - current.origin.x,
            y: current.view.y + point.y - current.origin.y,
          },
          limits,
        ),
      );
    } else if (current.kind === "swipe") {
      const dx = point.x - current.origin.x;
      const dy = point.y - current.origin.y;
      if (!current.started) {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        if (Math.abs(dx) <= Math.abs(dy)) {
          gesture.current = { kind: "ignore" };
          return;
        }
        current.started = true;
      }
      // The picture follows the finger; at the first or last one it resists.
      const blocked = (dx > 0 && !hasPrevious) || (dx < 0 && !hasNext);
      write({ scale: 1, x: blocked ? dx * 0.3 : dx, y: 0 });
    }
  };

  const onPointerEnd = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!pointers.current.has(e.pointerId)) return;
    const ended = gesture.current;
    const cancelled = e.type === "pointercancel";
    pointers.current.delete(e.pointerId);
    if (ended?.kind === "pinch") {
      // One finger stays down: carry on as a pan, or settle at 1.
      const rest = [...pointers.current.values()][0];
      if (view.current.scale < 1.05) write(identity, true);
      gesture.current =
        rest && view.current.scale > 1.01
          ? { kind: "pan", origin: rest, view: view.current }
          : rest
            ? { kind: "ignore" }
            : null;
      commit();
      return;
    }
    gesture.current = null;
    const tap = press.current;
    press.current = null;
    if (ended?.kind === "swipe" && ended.started) {
      const area = stage.current;
      const dx = e.clientX - ended.origin.x;
      const dy = e.clientY - ended.origin.y;
      const decision = cancelled
        ? null
        : swipeDecision(
            { dx, dy, elapsed: e.timeStamp - ended.time, width: area?.clientWidth ?? 1 },
            { previous: hasPrevious, next: hasNext },
          );
      if (decision) go(decision === "next" ? 1 : -1);
      else write(identity, true);
      return;
    }
    if (ended?.kind === "pan") commit();
    if (cancelled || !tap || tap.moved) return;
    // A tap that stayed put: two in a row zoom in on the spot, or back out.
    const now = { x: e.clientX, y: e.clientY, time: e.timeStamp };
    if (isDoubleTap(lastTap.current, now)) {
      lastTap.current = null;
      if (view.current.scale > 1.05) zoomTo(1);
      else zoomTo(Math.min(2.5, maxZoom), toStage(now));
    } else {
      lastTap.current = now;
    }
  };

  const zoomed = zoom > 1.01;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div
        data-slot="image-viewer-header"
        className="flex shrink-0 items-center gap-1 pt-[max(0.5rem,env(safe-area-inset-top))] pr-[max(0.5rem,env(safe-area-inset-right))] pb-2 pl-[max(1rem,env(safe-area-inset-left))]"
      >
        <span aria-hidden className="tabular min-w-0 flex-1 font-medium text-sm">
          {count > 1 ? `${index + 1} / ${count}` : null}
        </span>
        <ViewerButton
          label={texts.zoomOutLabel}
          disabled={!zoomed}
          onClick={() => zoomTo(stepScale(view.current.scale, -1, maxZoom))}
        >
          <ZoomOutIcon />
        </ViewerButton>
        <ViewerButton
          label={texts.zoomInLabel}
          disabled={zoom >= maxZoom * 0.99 || status !== "loaded"}
          onClick={() => zoomTo(stepScale(view.current.scale, 1, maxZoom))}
        >
          <ZoomInIcon />
        </ViewerButton>
        <DialogPrimitive.Close asChild>
          <ViewerButton label={texts.closeLabel}>
            <XIcon />
          </ViewerButton>
        </DialogPrimitive.Close>
      </div>

      <div className="relative min-h-0 flex-1">
        <div
          ref={stage}
          data-slot="image-viewer-stage"
          data-zoomed={zoomed ? "" : undefined}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerEnd}
          onPointerCancel={onPointerEnd}
          className="absolute inset-0 touch-none select-none overflow-hidden data-[zoomed]:cursor-grab data-[zoomed]:active:cursor-grabbing"
        >
          <img
            key={imageKey}
            ref={picture}
            src={image.src}
            alt={image.alt}
            draggable={false}
            decoding="async"
            onLoad={() => setResult({ key: imageKey, status: "loaded" })}
            onError={() => setResult({ key: imageKey, status: "error" })}
            className={cn(
              "absolute inset-0 size-full object-contain will-change-transform",
              status !== "loaded" && "opacity-0",
              status === "loaded" && "motion-safe:fade-in-0 motion-safe:animate-in motion-safe:duration-200",
              status === "loaded" &&
                (direction.current > 0
                  ? "motion-safe:slide-in-from-right-6"
                  : "motion-safe:slide-in-from-left-6"),
            )}
          />
          {status === "loading" ? (
            <Spinner
              label={texts.loadingLabel}
              className="absolute top-1/2 left-1/2 size-8 -translate-x-1/2 -translate-y-1/2 text-(--media-fg-muted)"
            />
          ) : null}
          {status === "error" ? (
            <div
              role="status"
              data-slot="image-viewer-error"
              className="absolute inset-0 grid place-content-center justify-items-center gap-3 px-6 text-center"
            >
              <ImageOffIcon aria-hidden className="size-10 text-(--media-fg-muted)" />
              <p className="text-sm text-(--media-fg-muted)">{texts.errorText}</p>
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => setAttempt((n) => n + 1)}
                className="h-10 rounded-md border border-(--media-border) px-4 font-medium text-sm text-(--media-fg) outline-none hover:bg-(--media-control-hover) focus-visible:ring-2 focus-visible:ring-(--media-ring)"
              >
                {texts.retryLabel}
              </button>
            </div>
          ) : null}
        </div>
        {count > 1 ? (
          <>
            <ViewerButton
              label={texts.previousLabel}
              disabled={!hasPrevious}
              onClick={() => go(-1)}
              className="-translate-y-1/2 absolute top-1/2 left-[max(0.5rem,env(safe-area-inset-left))] bg-(--media-control)"
            >
              <ChevronLeftIcon />
            </ViewerButton>
            <ViewerButton
              label={texts.nextLabel}
              disabled={!hasNext}
              onClick={() => go(1)}
              className="-translate-y-1/2 absolute top-1/2 right-[max(0.5rem,env(safe-area-inset-right))] bg-(--media-control)"
            >
              <ChevronRightIcon />
            </ViewerButton>
          </>
        ) : null}
      </div>

      <div
        data-slot="image-viewer-caption"
        className={cn(
          "relative shrink-0 overflow-y-auto px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] text-center text-sm text-(--media-fg-muted)",
          reserveCaption ? "max-h-[30dvh] min-h-16" : "p-0 pb-[max(0.5rem,env(safe-area-inset-bottom))]",
        )}
      >
        {image.caption}
      </div>

      <p aria-live="polite" role="status" className="sr-only">
        {count > 1 ? `${heading}. ${image.alt}` : image.alt}
      </p>
    </div>
  );
}

/**
 * A full-screen picture viewer: counter, close and zoom on top, previous and
 * next on the sides, caption at the bottom. Swipe, pinch, double-tap and drag
 * on touch screens; arrow keys, + / - and the wheel on desktop.
 */
export function ImageViewer({
  images,
  index,
  onIndexChange,
  open,
  onOpenChange,
  loop = false,
  maxZoom = 4,
  title,
  closeLabel = "Kapat",
  previousLabel = "Önceki görsel",
  nextLabel = "Sonraki görsel",
  zoomInLabel = "Yakınlaştır",
  zoomOutLabel = "Uzaklaştır",
  errorText = "Görsel yüklenemedi",
  retryLabel = "Yeniden dene",
  loadingLabel = "Görsel yükleniyor",
  className,
  ...props
}: Omit<ComponentProps<typeof DialogPrimitive.Content>, "children" | "title"> &
  Partial<Omit<ViewerTexts, "title">> & {
    images: readonly ImageViewerImage[];
    /** Position of the shown picture (0-based). */
    index: number;
    onIndexChange: (index: number) => void;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    /** Previous on the first picture shows the last, and the reverse. */
    loop?: boolean;
    /** Largest zoom (default 4×). */
    maxZoom?: number;
    /** The hidden dialog title; default "Görsel 3 / 12", and of a single picture what it shows. */
    title?: ViewerTexts["title"];
  }) {
  const content = useRef<HTMLDivElement | null>(null);
  const container = usePortalContainer();
  const opener = useRef<HTMLElement | null>(null);
  const current = Math.min(Math.max(index, 0), images.length - 1);
  const image = images[current];
  // Undefined without pictures (the index is clamped to the list).
  if (!image) return null;
  const position = current + 1;
  const heading =
    typeof title === "function"
      ? title(position, images.length)
      : (title ?? (images.length > 1 ? `Görsel ${position} / ${images.length}` : image.alt));

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal container={container}>
        <DialogPrimitive.Overlay
          data-slot="image-viewer-overlay"
          className="fixed inset-0 z-50 bg-(--media-backdrop) data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0 motion-reduce:animate-none"
        />
        <DialogPrimitive.Content
          ref={content}
          data-slot="image-viewer"
          aria-describedby={undefined}
          // Focus the viewer itself, not a button, so the arrow keys work at once.
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
            content.current?.focus({ preventScroll: true });
          }}
          // Opened from state, not a Dialog.Trigger: hand focus back to what opened it.
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            if (opener.current?.isConnected) opener.current.focus({ preventScroll: true });
            opener.current = null;
          }}
          className={cn(
            "fixed inset-x-0 top-0 z-50 h-dvh text-(--media-fg) outline-none duration-200 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0 motion-reduce:animate-none",
            className,
          )}
          {...props}
        >
          <DialogPrimitive.Title className="sr-only">{heading}</DialogPrimitive.Title>
          <ViewerBody
            images={images}
            index={current}
            image={image}
            loop={loop}
            maxZoom={maxZoom}
            onIndexChange={onIndexChange}
            heading={heading}
            closeLabel={closeLabel}
            previousLabel={previousLabel}
            nextLabel={nextLabel}
            zoomInLabel={zoomInLabel}
            zoomOutLabel={zoomOutLabel}
            errorText={errorText}
            retryLabel={retryLabel}
            loadingLabel={loadingLabel}
          />
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

/**
 * A grid of picture tiles that opens the viewer at the tapped one. With
 * `maxVisible` the last tile shows how many more there are ("+3").
 */
export function ImageGallery({
  images,
  maxVisible,
  openLabel = (alt) => `Görseli aç: ${alt}`,
  moreLabel = (more) => `${more} görsel daha`,
  loop,
  maxZoom,
  className,
  ...props
}: Omit<ComponentProps<"div">, "children"> & {
  images: readonly ImageViewerImage[];
  /** Tiles shown; the rest are one tap away in the viewer. */
  maxVisible?: number;
  openLabel?: (alt: string) => string;
  moreLabel?: (more: number) => string;
  loop?: boolean;
  maxZoom?: number;
}) {
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const shown = maxVisible === undefined ? images : images.slice(0, Math.max(1, maxVisible));
  const hidden = images.length - shown.length;

  return (
    <div
      data-slot="image-gallery"
      // Three to a row on a phone, six at most, by the width of the gallery itself.
      className={cn(
        "grid grid-cols-[repeat(auto-fill,minmax(max(5rem,calc(100%/7+1px)),1fr))] gap-2",
        className,
      )}
      {...props}
    >
      {shown.map((image, i) => {
        const more = hidden > 0 && i === shown.length - 1 ? hidden : 0;
        return (
          <button
            // biome-ignore lint/suspicious/noArrayIndexKey: the list is positional; a picture has no id
            key={i}
            type="button"
            data-slot="image-gallery-tile"
            aria-label={more ? `${openLabel(image.alt)}, ${moreLabel(more)}` : openLabel(image.alt)}
            onClick={() => {
              setIndex(i);
              setOpen(true);
            }}
            className="relative aspect-square overflow-hidden rounded-md bg-(--surface-muted) outline-none transition-opacity duration-(--duration-fast) hover:opacity-90 focus-visible:shadow-(--focus-shadow)"
          >
            <img
              src={image.thumbnail ?? image.src}
              alt=""
              loading="lazy"
              decoding="async"
              draggable={false}
              className="size-full object-cover"
            />
            {more ? (
              <span
                aria-hidden
                className="absolute inset-0 grid place-items-center bg-(--media-scrim) font-semibold text-md text-(--media-fg)"
              >
                +{more}
              </span>
            ) : null}
          </button>
        );
      })}
      <ImageViewer
        images={images}
        index={index}
        onIndexChange={setIndex}
        open={open}
        onOpenChange={setOpen}
        loop={loop}
        maxZoom={maxZoom}
      />
    </div>
  );
}

/**
 * One picture, whole and as large as its place, in a frame that lies close around it: a picture of a screen, a scanned page,
 * a map sheet. A press opens it in the viewer, where it can be zoomed. Without an `image` it keeps the place of one that
 * still loads.
 */
export function ImagePreview({
  image,
  maxHeight = "80svh",
  openLabel = (alt) => `Görseli büyüt: ${alt}`,
  maxZoom,
  className,
  ...props
}: Omit<ComponentProps<"div">, "children"> & {
  image: ImageViewerImage | undefined;
  /** CSS max-height of the picture, so that a high one does not push away what stands below it. */
  maxHeight?: string;
  openLabel?: (alt: string) => string;
  maxZoom?: number;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div
      data-slot="image-preview"
      className={cn("min-w-0 max-w-full", image ? "w-fit" : "w-full", className)}
      {...props}
    >
      {image ? (
        <>
          <button
            type="button"
            aria-label={openLabel(image.alt)}
            onClick={() => setOpen(true)}
            className="block max-w-full cursor-zoom-in overflow-hidden rounded-md border outline-none focus-visible:shadow-(--focus-shadow)"
          >
            <img
              src={image.src}
              alt=""
              decoding="async"
              draggable={false}
              className="block max-w-full"
              style={{ maxHeight }}
            />
          </button>
          <ImageViewer
            images={[image]}
            index={0}
            onIndexChange={() => undefined}
            open={open}
            onOpenChange={setOpen}
            maxZoom={maxZoom}
          />
        </>
      ) : (
        <Skeleton className="aspect-video w-full rounded-md" style={{ maxHeight }} />
      )}
    </div>
  );
}
