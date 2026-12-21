import {
  type ComponentProps,
  type ComponentType,
  type PointerEvent,
  type ReactNode,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { segmentLayout } from "../lib/segment-layout";
import { cn } from "../lib/utils";

/*
 * Two to five choices in one track, all in sight. Native radio buttons, so
 * arrow keys move the choice and Tab leaves it; with a finger or a mouse the
 * chosen one can also be dragged along the track. Labels are never cut: when
 * they do not fit side by side the track breaks into even rows. The track
 * and the chosen segment have the same corners, --radius-md, like an input.
 *
 *   <Segmented label="Görünüm" value={view} onValueChange={setView}
 *     options={[{ value: "list", label: "Liste" }, { value: "map", label: "Harita" }]} />
 */

/** One choice of a `Segmented`. */
export type SegmentedOption<T extends string> = {
  value: T;
  label: string;
  icon?: ComponentType<{ className?: string }>;
  /** After the label: how many there are. */
  count?: ReactNode;
  /** The thumb's colour when the choice is a verdict: approve, reject. */
  tone?: "success" | "danger";
  disabled?: boolean;
};

/** Pixels between two segments. */
const gap = 2;

/**
 * 4px over the control of its size, at every density and on touch screens,
 * so the chosen segment reads well.
 */
const sizes = {
  sm: "[--segmented-h:calc(max(var(--control-h-sm),2.25rem)_+_4px)] [--segmented-px:0.625rem] text-xs md:[--segmented-h:calc(var(--control-h-sm)_+_4px)] [&_svg]:size-3.5",
  default:
    "[--segmented-h:calc(max(var(--control-h-md),2.5rem)_+_4px)] [--segmented-px:0.75rem] text-sm md:[--segmented-h:calc(var(--control-h-md)_+_4px)] [&_svg]:size-4",
  lg: "[--segmented-h:calc(max(var(--control-h-lg),2.75rem)_+_4px)] [--segmented-px:1rem] text-md md:[--segmented-h:calc(var(--control-h-lg)_+_4px)] [&_svg]:size-4.5",
} as const;

const toneClass = {
  solid: "bg-primary",
  quiet: "bg-(--surface-card) shadow-(--shadow-sm) dark:bg-foreground/15",
  success: "bg-(--status-success-solid)",
  danger: "bg-(--status-danger-solid)",
} as const;

/** A track of mutually exclusive choices; a little taller than an input of its size. */
export function Segmented<T extends string>({
  value,
  onValueChange,
  onChange,
  options,
  label,
  size = "default",
  variant = "solid",
  iconsOnly = false,
  name,
  required = false,
  disabled = false,
  id,
  className,
  ref,
  ...props
}: Omit<ComponentProps<"fieldset">, "onChange" | "children"> & {
  /** Null while nothing is chosen yet. */
  value: T | null;
  onValueChange?: (value: T) => void;
  /** @deprecated Use `onValueChange`. */
  onChange?: (value: T) => void;
  options: readonly SegmentedOption<T>[];
  /** Accessible name of the group. */
  label: string;
  size?: keyof typeof sizes;
  /** `"quiet"`: a raised thumb in place of the accent, for switches of a view in a toolbar. */
  variant?: "solid" | "quiet";
  /** Draws only the icons; the labels become tooltips and accessible names. */
  iconsOnly?: boolean;
  /** Name of the radio buttons in a form. */
  name?: string;
  required?: boolean;
}) {
  const auto = useId();
  const track = useRef<HTMLFieldSetElement | null>(null);
  const thumb = useRef<HTMLSpanElement>(null);
  // Where the thumb is dragged to; it is chosen when it is let go.
  const [over, setOver] = useState<T | null>(null);
  const drag = useRef<{ pointer: number; x: number; y: number; moved: boolean } | null>(null);
  const shown = over ?? value;
  const chosen = options.find((o) => o.value === shown);
  const target = options.some((o) => o.value === value) ? value : null;
  const key = options.map((o) => `${o.value} ${o.label} ${o.count ?? ""}`).join("|");

  function choose(next: T) {
    onValueChange?.(next);
    onChange?.(next);
  }

  // Written to the DOM directly: measuring and sliding never render.
  const place = useRef((_jump?: boolean) => {});
  place.current = (jump = false) => {
    const bar = thumb.current;
    const segment = track.current?.querySelector<HTMLElement>("[data-shown]");
    if (!bar) return;
    if (!segment?.offsetWidth) {
      bar.style.opacity = "0";
      return;
    }
    // From nowhere it appears in place; it only slides from one choice to another.
    const still = jump || bar.style.opacity !== "1";
    if (still) bar.style.transition = "none";
    bar.style.width = `${segment.offsetWidth}px`;
    bar.style.height = `${segment.offsetHeight}px`;
    bar.style.translate = `${segment.offsetLeft}px ${segment.offsetTop}px`;
    bar.style.opacity = "1";
    if (track.current) track.current.dataset.thumb = "";
    if (still) {
      bar.getBoundingClientRect();
      bar.style.transition = "";
    }
  };

  // biome-ignore lint/correctness/useExhaustiveDependencies: new labels, sizes are measured again.
  useLayoutEffect(() => {
    const el = track.current;
    if (!el) return;
    const measure = () => {
      if (!el.clientWidth) return;
      el.dataset.layout = "measure";
      // Laid out sizes, not boxes on the screen: a dialog measures itself while it grows.
      const width = (part: Element) => Number.parseFloat(getComputedStyle(part).width);
      const style = getComputedStyle(el);
      const edges = [style.paddingLeft, style.paddingRight, style.borderLeftWidth, style.borderRightWidth];
      const room = edges.reduce((left, edge) => left - Number.parseFloat(edge), width(el));
      const widths = [...el.querySelectorAll("label")].map(width);
      // A tight label has half the room on either side.
      const first = el.querySelector("label");
      const slack = first ? Number.parseFloat(getComputedStyle(first).paddingLeft) : 0;
      const { mode, columns } = segmentLayout(widths, room, { gap, slack });
      el.dataset.layout = mode;
      el.style.setProperty("--segmented-columns", String(columns));
    };
    let last = "";
    const resized = () => {
      measure();
      // The thumb jumps when the track changed; what a choice does below it does not stop the slide.
      const now = `${el.dataset.layout} ${el.offsetWidth} ${el.offsetHeight}`;
      place.current(now !== last);
      last = now;
    };
    measure();
    last = `${el.dataset.layout} ${el.offsetWidth} ${el.offsetHeight}`;
    const observer = new ResizeObserver(resized);
    observer.observe(el);
    // A track as wide as its labels does not grow with the room it gets.
    if (el.parentElement) observer.observe(el.parentElement);
    // A font that has loaded, another text size.
    for (const text of el.querySelectorAll("label > span")) observer.observe(text);
    return () => observer.disconnect();
  }, [key, size, iconsOnly]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: the thumb follows the choice.
  useLayoutEffect(() => place.current(), [shown, key, size, iconsOnly]);

  function under(event: PointerEvent): T | null {
    let nearest: T | null = null;
    let least = Number.POSITIVE_INFINITY;
    track.current?.querySelectorAll<HTMLElement>("label").forEach((segment, i) => {
      const option = options[i];
      if (!option || option.disabled) return;
      const box = segment.getBoundingClientRect();
      const dx = Math.max(box.left - event.clientX, 0, event.clientX - box.right);
      const dy = Math.max(box.top - event.clientY, 0, event.clientY - box.bottom);
      if (dx + dy < least) {
        least = dx + dy;
        nearest = option.value;
      }
    });
    return nearest;
  }

  return (
    <fieldset
      // biome-ignore lint/a11y/noNoninteractiveElementToInteractiveRole: ARIA in HTML allows it, and only a radiogroup may be invalid or required.
      role="radiogroup"
      data-slot="segmented"
      data-variant={variant}
      data-swipe-ignore
      aria-label={label}
      aria-required={required || undefined}
      disabled={disabled}
      // The label of a form field chooses nothing until there is a choice to go to.
      id={target === null ? id : undefined}
      className={cn(
        "group/segmented relative isolate flex min-w-0 touch-pan-y touch-pinch-zoom flex-wrap gap-0.5 rounded-md border bg-(--surface-muted) p-[2px] disabled:cursor-not-allowed disabled:opacity-60 aria-invalid:border-(--input-border-invalid)",
        sizes[size],
        className,
      )}
      {...props}
      ref={(element) => {
        track.current = element;
        if (typeof ref === "function") return ref(element);
        if (ref) ref.current = element;
      }}
      onPointerDown={(event) => {
        props.onPointerDown?.(event);
        if (disabled || event.button !== 0 || !event.isPrimary) return;
        // Only the chosen one is dragged: a press beside it is a press.
        if (!(event.target as Element).closest("[data-shown]")) return;
        drag.current = { pointer: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
      }}
      onPointerMove={(event) => {
        props.onPointerMove?.(event);
        const d = drag.current;
        if (!d || d.pointer !== event.pointerId) return;
        // Let go outside the track, before it was a drag.
        if (!(event.buttons & 1)) {
          drag.current = null;
          return;
        }
        if (!d.moved && Math.hypot(event.clientX - d.x, event.clientY - d.y) < 8) return;
        if (!d.moved) {
          d.moved = true;
          event.currentTarget.setPointerCapture(event.pointerId);
        }
        setOver(under(event));
      }}
      onPointerUp={(event) => {
        props.onPointerUp?.(event);
        const d = drag.current;
        drag.current = null;
        if (!d?.moved) return;
        setOver(null);
        const next = under(event);
        if (next !== null && next !== value) choose(next);
      }}
      onPointerCancel={(event) => {
        props.onPointerCancel?.(event);
        drag.current = null;
        setOver(null);
      }}
    >
      <span
        ref={thumb}
        aria-hidden
        data-slot="segmented-thumb"
        className={cn(
          "pointer-events-none absolute top-0 left-0 -z-10 rounded-md opacity-0 transition-[translate,width,height,background-color] duration-(--duration-base) ease-(--ease-out)",
          toneClass[chosen?.tone ?? variant],
        )}
      />
      {options.map((o) => {
        const on = o.value === shown;
        const off = disabled || o.disabled;
        const Icon = o.icon;
        const bare = iconsOnly && Icon !== undefined;
        return (
          <label
            key={o.value}
            data-shown={on || undefined}
            title={bare ? o.label : undefined}
            className={cn(
              // A line between two that are not chosen.
              "before:absolute before:top-1/4 before:-left-[1.5px] before:h-1/2 before:w-px before:bg-(--border-strong) before:transition-opacity before:duration-(--duration-fast) before:content-[''] first-of-type:before:hidden data-shown:before:opacity-0 [[data-shown]+&]:before:opacity-0 group-data-[layout=wrap]/segmented:before:hidden",
              // As high as the track allows in one row (1px edge + 2px inset off each side, which the
              // hit area reaches back over); a finger's height each in several.
              "relative inline-flex h-[calc(var(--segmented-h)-6px)] min-w-0 flex-auto cursor-pointer select-none items-center justify-center gap-1.5 rounded-md px-(--segmented-px) font-medium transition-colors duration-(--duration-fast) after:absolute after:inset-x-0 after:-inset-y-[3px] after:-z-1 after:content-[''] has-[:focus-visible]:shadow-(--focus-shadow) [&_svg]:shrink-0",
              "group-data-[layout=measure]/segmented:flex-none group-data-[layout=equal]/segmented:flex-1 group-data-[layout=tight]/segmented:px-[calc(var(--segmented-px)/2)] group-data-[layout=wrap]/segmented:h-(--segmented-h) group-data-[layout=wrap]/segmented:basis-[calc((100%-(var(--segmented-columns)-1)*2px)/var(--segmented-columns)-0.5px)] group-data-[layout=wrap]/segmented:px-[calc(var(--segmented-px)/2)] group-data-[layout=wrap]/segmented:after:inset-0",
              on
                ? cn(
                    "forced-colors:outline-2",
                    o.tone ? "text-white" : variant === "solid" ? "text-primary-foreground" : "text-strong",
                    // Before the thumb is there (a page drawn on the server), its colour is the label's own.
                    toneClass[o.tone ?? variant],
                    "group-data-[thumb]/segmented:bg-transparent group-data-[thumb]/segmented:shadow-none dark:group-data-[thumb]/segmented:bg-transparent",
                  )
                : "text-muted-foreground pointer-fine:hover:text-foreground",
              off && "cursor-not-allowed",
              // The whole track fades when it is disabled.
              o.disabled && !disabled && "opacity-50",
            )}
          >
            <input
              type="radio"
              id={o.value === target ? id : undefined}
              name={name ?? auto}
              value={o.value}
              checked={o.value === value}
              required={required}
              disabled={off}
              onChange={() => choose(o.value)}
              className="sr-only"
            />
            {Icon ? <Icon className="shrink-0" /> : null}
            <span className={bare ? "sr-only" : "truncate"}>{o.label}</span>
            {o.count !== undefined && o.count !== null ? (
              <span className="font-normal tabular">{o.count}</span>
            ) : null}
          </label>
        );
      })}
    </fieldset>
  );
}
