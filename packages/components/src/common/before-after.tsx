import { ChevronsLeftRightIcon, ExpandIcon, ImageOffIcon } from "lucide-react";
import {
  type ComponentProps,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  useRef,
  useState,
} from "react";
import { formatDate } from "../lib/format";
import { cn } from "../lib/utils";
import { ImageViewer } from "./image-viewer";

/*
 * Two photos of the same place, before and after a job (yol, park,
 * temizlik): one over the other with a divider to drag, or side by side.
 * A finger can drag anywhere on the picture and still scroll the page up
 * and down; the divider is a slider for the keyboard.
 *
 *   <BeforeAfter
 *     before={{ src: "/once.jpg", alt: "Çukurlu yol", time: start }}
 *     after={{ src: "/sonra.jpg", alt: "Asfaltlanmış yol", time: end }}
 *   />
 */

/** One of the two photos. */
export type BeforeAfterPhoto = {
  src: string;
  /** Describes the picture for screen readers. */
  alt: string;
  /** When it was taken, written beside its name. */
  time?: Date;
};

/** The texts of `BeforeAfter`. */
export type BeforeAfterLabels = {
  before: string;
  after: string;
  /** Accessible name of the divider. */
  slider: string;
  /** What the divider's position means, read by screen readers. */
  position: (percent: number) => string;
  enlarge: string;
  missing: Record<"before" | "after", string>;
  failed: string;
};

const defaultLabels: BeforeAfterLabels = {
  before: "Önce",
  after: "Sonra",
  slider: "Önce ve sonra fotoğrafı arasındaki çizgi",
  position: (percent) => `Önce %${percent}, sonra %${100 - percent}`,
  enlarge: "Fotoğrafları büyüt",
  missing: { before: "Önceki fotoğraf yok", after: "Sonraki fotoğraf henüz yok" },
  failed: "Fotoğraf yüklenemedi",
};

const clamp = (n: number) => Math.min(100, Math.max(0, n));

/** Where the divider goes for a pointer at `x`, in percent of the picture's width. */
export function dividerAt(x: number, box: { left: number; width: number }): number {
  return box.width > 0 ? clamp(((x - box.left) / box.width) * 100) : 50;
}

/** Where the divider goes for a key: arrows 2, Page Up/Down 10, Home and End; null for another key. */
export function dividerKey(key: string, at: number): number | null {
  switch (key) {
    case "ArrowLeft":
    case "ArrowDown":
      return clamp(at - 2);
    case "ArrowRight":
    case "ArrowUp":
      return clamp(at + 2);
    case "PageDown":
      return clamp(at - 10);
    case "PageUp":
      return clamp(at + 10);
    case "Home":
      return 0;
    case "End":
      return 100;
    default:
      return null;
  }
}

/**
 * A before and an after photo. `view="slide"` (default) lays one over the
 * other with a divider; `view="side"` puts them side by side, under each
 * other on phones: for photos from different angles and for print. With one
 * photo missing both places are shown, the empty one with `placeholder`.
 */
export function BeforeAfter({
  before,
  after,
  view = "slide",
  position: positionProp,
  defaultPosition = 50,
  onPositionChange,
  ratio = 4 / 3,
  zoomable = true,
  placeholder,
  labels,
  className,
  ...props
}: Omit<ComponentProps<"div">, "children"> & {
  before?: BeforeAfterPhoto;
  after?: BeforeAfterPhoto;
  view?: "slide" | "side";
  /** The divider's place, 0–100 (percent of the "before" photo showing). */
  position?: number;
  defaultPosition?: number;
  onPositionChange?: (position: number) => void;
  /** Width over height; the photos are cropped to it. */
  ratio?: number;
  /** Offers the photos full screen. */
  zoomable?: boolean;
  /** Shown in the place of a photo not taken yet: a "Fotoğraf çek" button. */
  placeholder?: ReactNode;
  /** Texts to change; the Turkish defaults for the rest. */
  labels?: Partial<BeforeAfterLabels>;
}) {
  const texts = { ...defaultLabels, ...labels };
  const [inner, setInner] = useState(defaultPosition);
  const at = clamp(positionProp ?? inner);
  const setAt = (next: number) => {
    if (positionProp === undefined) setInner(next);
    if (next !== at) onPositionChange?.(next);
  };
  const [failed, setFailed] = useState<readonly string[]>([]);
  const fail = (src: string) => setFailed((list) => (list.includes(src) ? list : [...list, src]));
  const [viewing, setViewing] = useState<number | null>(null);

  const usable = (photo?: BeforeAfterPhoto): photo is BeforeAfterPhoto =>
    !!photo && !failed.includes(photo.src);
  const slots = [
    { key: "before", photo: before, name: texts.before },
    { key: "after", photo: after, name: texts.after },
  ] as const;
  const caption = (name: string, photo: BeforeAfterPhoto) =>
    photo.time ? `${name} · ${formatDate(photo.time)}` : name;
  const images = slots.flatMap(({ photo, name }) =>
    usable(photo) ? [{ src: photo.src, alt: photo.alt, caption: caption(name, photo) }] : [],
  );
  const viewer = zoomable ? (
    <ImageViewer
      images={images}
      index={viewing ?? 0}
      onIndexChange={setViewing}
      open={viewing !== null}
      onOpenChange={(open) => setViewing(open ? (viewing ?? 0) : null)}
    />
  ) : null;

  if (view === "side" || !usable(before) || !usable(after)) {
    return (
      <div data-slot="before-after" data-view="side" className={cn("@container", className)} {...props}>
        <div className="grid gap-3 @md:grid-cols-2">
          {slots.map(({ key, photo, name }) => {
            const ok = usable(photo);
            const box = "relative grid w-full place-items-center overflow-hidden rounded-lg border";
            return (
              <figure key={key} className="grid min-w-0 content-start gap-1.5">
                {ok && zoomable ? (
                  <button
                    type="button"
                    style={{ aspectRatio: ratio }}
                    className={cn(
                      box,
                      "bg-(--surface-muted) outline-none focus-visible:shadow-(--focus-shadow)",
                    )}
                    aria-label={`${name}: ${photo.alt}. ${texts.enlarge}`}
                    onClick={() => setViewing(images.findIndex((image) => image.src === photo.src))}
                  >
                    <Photo photo={photo} decorative onFail={fail} />
                  </button>
                ) : ok ? (
                  <div style={{ aspectRatio: ratio }} className={cn(box, "bg-(--surface-muted)")}>
                    <Photo photo={photo} onFail={fail} />
                  </div>
                ) : (
                  <div
                    style={{ aspectRatio: ratio }}
                    className={cn(box, "border-dashed bg-(--surface-muted)")}
                  >
                    <div className="grid justify-items-center gap-2 p-4 text-center text-muted-foreground text-sm">
                      <ImageOffIcon aria-hidden className="size-6" />
                      {photo ? texts.failed : texts.missing[key]}
                      {photo ? null : placeholder}
                    </div>
                  </div>
                )}
                <figcaption className="text-muted-foreground text-xs">
                  <span className="font-medium text-foreground">{name}</span>
                  {photo?.time ? ` · ${formatDate(photo.time)}` : null}
                </figcaption>
              </figure>
            );
          })}
        </div>
        {viewer}
      </div>
    );
  }

  return (
    <div
      data-slot="before-after"
      data-view="slide"
      className={cn("@container relative", className)}
      {...props}
    >
      <Slide before={before} after={after} at={at} onMove={setAt} onFail={fail} ratio={ratio} texts={texts} />
      {zoomable ? (
        <button
          type="button"
          aria-label={texts.enlarge}
          // Opens at the photo that fills most of the frame.
          onClick={() => setViewing(at >= 50 ? 0 : 1)}
          className="absolute end-2 bottom-2 grid size-10 place-items-center rounded-full bg-(--media-scrim) text-(--media-fg) outline-none focus-visible:shadow-[0_0_0_2px_var(--media-ring)] md:size-8 md:pointer-coarse:size-10"
        >
          <ExpandIcon aria-hidden className="size-4" />
        </button>
      ) : null}
      {viewer}
    </div>
  );
}

function Photo({
  photo,
  decorative = false,
  onFail,
  className,
  ...props
}: Omit<ComponentProps<"img">, "src" | "alt"> & {
  photo: BeforeAfterPhoto;
  decorative?: boolean;
  onFail: (src: string) => void;
}) {
  return (
    <img
      src={photo.src}
      alt={decorative ? "" : photo.alt}
      draggable={false}
      onError={() => onFail(photo.src)}
      className={cn("absolute inset-0 size-full object-cover", className)}
      {...props}
    />
  );
}

/** The date beside a photo's name, where there is room for it. */
function TagDate({ time }: { time?: Date }) {
  return time ? <span className="hidden @md:inline"> · {formatDate(time)}</span> : null;
}

function Slide({
  before,
  after,
  at,
  onMove,
  onFail,
  ratio,
  texts,
}: {
  before: BeforeAfterPhoto;
  after: BeforeAfterPhoto;
  at: number;
  onMove: (position: number) => void;
  onFail: (src: string) => void;
  ratio: number;
  texts: BeforeAfterLabels;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const handle = useRef<HTMLDivElement>(null);
  const pointer = useRef<{ id: number; x: number; moved: boolean } | null>(null);
  const [dragging, setDragging] = useState(false);
  const moveTo = (x: number) => {
    const box = frame.current?.getBoundingClientRect();
    if (box) onMove(dividerAt(x, box));
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    pointer.current = { id: e.pointerId, x: e.clientX, moved: e.pointerType === "mouse" };
    e.currentTarget.setPointerCapture(e.pointerId);
    // A finger may be starting to scroll the page: it moves the divider only once it goes sideways or taps.
    if (e.pointerType === "mouse") {
      e.preventDefault();
      handle.current?.focus({ preventScroll: true });
      setDragging(true);
      moveTo(e.clientX);
    }
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const p = pointer.current;
    if (p?.id !== e.pointerId) return;
    if (!p.moved && Math.abs(e.clientX - p.x) < 6) return;
    p.moved = true;
    setDragging(true);
    moveTo(e.clientX);
  };
  const end = (e: PointerEvent<HTMLDivElement>, tap: boolean) => {
    if (pointer.current?.id !== e.pointerId) return;
    pointer.current = null;
    if (tap) moveTo(e.clientX);
    setDragging(false);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    const next = dividerKey(e.key, at);
    if (next === null) return;
    e.preventDefault();
    onMove(next);
  };

  const percent = Math.round(at);
  const tag =
    "pointer-events-none absolute top-2 max-w-[calc(50%-0.75rem)] truncate rounded-full bg-(--media-scrim) px-2.5 py-1 font-medium text-(--media-fg) text-xs transition-opacity duration-(--duration-fast)";
  return (
    <div
      ref={frame}
      data-slot="before-after-frame"
      style={{ aspectRatio: ratio }}
      className={cn(
        "relative w-full touch-pan-y select-none overflow-hidden rounded-lg border bg-(--surface-muted)",
        dragging ? "cursor-grabbing" : "cursor-ew-resize",
      )}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={(e) => end(e, true)}
      onPointerCancel={(e) => end(e, false)}
    >
      <Photo photo={after} onFail={onFail} />
      <Photo photo={before} onFail={onFail} style={{ clipPath: `inset(0 ${100 - at}% 0 0)` }} />
      {/* A name hides while its photo is nearly covered. */}
      <span className={cn(tag, "start-2", at < 15 && "opacity-0")}>
        {texts.before}
        <TagDate time={before.time} />
      </span>
      <span className={cn(tag, "end-2", at > 85 && "opacity-0")}>
        {texts.after}
        <TagDate time={after.time} />
      </span>
      <div
        ref={handle}
        role="slider"
        tabIndex={0}
        aria-label={texts.slider}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        aria-valuetext={texts.position(percent)}
        onKeyDown={onKeyDown}
        style={{ left: `${at}%` }}
        className="group/divider absolute inset-y-0 w-0 outline-none"
      >
        <span
          aria-hidden
          className="absolute inset-y-0 -left-px w-0.5 bg-(--media-fg) shadow-(--shadow-lg)"
        />
        <span
          aria-hidden
          className="absolute top-1/2 -left-5 grid size-10 -translate-y-1/2 place-items-center rounded-full border bg-card text-strong shadow-(--shadow-lg) group-focus-visible/divider:shadow-[0_0_0_3px_var(--focus-ring)]"
        >
          <ChevronsLeftRightIcon className="size-5" />
        </span>
      </div>
    </div>
  );
}
