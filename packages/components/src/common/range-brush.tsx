import { XIcon } from "lucide-react";
import {
  type ComponentProps,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";
import { useFitLabels } from "../lib/fit-labels";
import {
  clampNumber,
  drawSpan,
  isWholeSpan,
  moveSpan,
  resizeSpan,
  type Span,
  spanPart,
  writeNumber,
} from "../lib/range";
import { cn } from "../lib/utils";
import { Button } from "../ui/button";

/*
 * A stretch picked by dragging over a picture of the whole: the months of a
 * year, the prices on offer. Drag over it to draw a stretch, drag the
 * stretch to push it along, drag an end to change its length. Up and down
 * swipes still scroll the page; the ends are sliders for the keyboard.
 * `children` is the picture. With bars drawn by ECharts: charts/range-chart.
 *
 *   <RangeBrush label="Saat" min={0} max={24} value={hours} onValueChange={setHours}>
 *     <Sparkline … />
 *   </RangeBrush>
 */

/** A label under the brush, at a point of its scale. */
export type RangeBrushTick = { value: number; label: ReactNode };

type Gesture = {
  pointer: number;
  mode: "draw" | "move" | "start" | "end";
  x: number;
  /** Where on the scale it began, and what was chosen then. */
  at: number;
  span: Span;
  before: Span | null;
  moved: boolean;
};

const cursors = { start: "ew-resize", end: "ew-resize", inside: "grab", outside: "crosshair" } as const;

/** A stretch of a scale, picked by dragging. No value is the whole scale. */
export function RangeBrush({
  min,
  max,
  step = 1,
  value: controlled,
  defaultValue = null,
  onValueChange,
  onValueCommit,
  onPoint,
  minSpan,
  maxSpan,
  snapOut = false,
  label,
  format = writeNumber,
  summary,
  ticks,
  height = "4.5rem",
  startLabel = "Başlangıç",
  endLabel = "Bitiş",
  wholeLabel = "Tümü",
  clearLabel = "Seçimi kaldır",
  clearable = true,
  disabled = false,
  className,
  children,
  ...props
}: Omit<ComponentProps<"div">, "defaultValue" | "onChange"> & {
  min: number;
  max: number;
  /** Smallest part of the scale (default 1); 0 for none. */
  step?: number;
  /** `[start, end]`; null is the whole scale. */
  value?: Span | null;
  defaultValue?: Span | null;
  onValueChange?: (value: Span | null) => void;
  /** When the pointer is let go: the time to ask the server. */
  onValueCommit?: (value: Span | null) => void;
  /** The point under a mouse that is not dragging; null when it leaves. */
  onPoint?: (value: number | null) => void;
  minSpan?: number;
  maxSpan?: number;
  /** A drawn stretch takes in every step it touches (bars), and a tap takes one. */
  snapOut?: boolean;
  /** What is chosen ("Dönem"): the heading and the accessible name. */
  label: string;
  /** A point of the scale in words; `end` is 1 where the stretch stops. */
  format?: (value: number, end: 0 | 1) => string;
  /** What to write beside the heading; by default both ends. */
  summary?: ReactNode;
  ticks?: readonly RangeBrushTick[];
  /** CSS height of the picture. */
  height?: string;
  startLabel?: string;
  endLabel?: string;
  wholeLabel?: string;
  clearLabel?: string;
  /** Whether the choice can go back to the whole scale with a button or a double click. */
  clearable?: boolean;
  disabled?: boolean;
  /** The picture: a chart as wide as the brush, with no room at its sides. */
  children?: ReactNode;
}) {
  const [inner, setInner] = useState<Span | null>(defaultValue);
  const value = controlled === undefined ? inner : controlled;
  const limits = { min, max, step, minSpan, maxSpan };
  const span: Span = value ?? [min, max];
  const whole = isWholeSpan(span, limits);
  const plot = useRef<HTMLDivElement>(null);
  const ends = useRef<(HTMLDivElement | null)[]>([]);
  const labels = useRef<HTMLDivElement>(null);
  useFitLabels(
    labels,
    ticks?.map((t) => `${t.value}${typeof t.label === "string" ? t.label : ""}`).join("|") ?? "",
    ticks?.[ticks.length - 1]?.value === max,
  );
  const gesture = useRef<Gesture | null>(null);
  const latest = useRef<Span | null>(value);
  latest.current = value;
  const [dragging, setDragging] = useState<Gesture["mode"] | null>(null);

  const percent = (n: number) => clampNumber(((n - min) / (max - min || 1)) * 100, 0, 100);

  function change(next: Span | null) {
    const said = next && isWholeSpan(next, limits) ? null : next;
    const now = latest.current;
    if (said?.[0] === now?.[0] && said?.[1] === now?.[1]) return;
    latest.current = said;
    if (controlled === undefined) setInner(said);
    onValueChange?.(said);
  }
  const commit = () => onValueCommit?.(latest.current);

  function pointOf(event: { clientX: number }) {
    const box = plot.current?.getBoundingClientRect() ?? { left: 0, width: 1 };
    const x = event.clientX - box.left;
    return { x, width: box.width, at: min + clampNumber(x / (box.width || 1), 0, 1) * (max - min) };
  }
  function partAt(event: PointerEvent, { x, width }: { x: number; width: number }) {
    const reach = event.pointerType === "mouse" ? 8 : 22;
    return spanPart(x, (percent(span[0]) / 100) * width, (percent(span[1]) / 100) * width, reach);
  }

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (disabled || event.button !== 0 || !event.isPrimary) return;
    const point = pointOf(event);
    const part = partAt(event, point);
    const mode = part === "start" || part === "end" ? part : part === "inside" && !whole ? "move" : "draw";
    gesture.current = {
      pointer: event.pointerId,
      mode,
      x: event.clientX,
      at: point.at,
      span,
      before: latest.current,
      moved: false,
    };
    onPoint?.(null);
    event.currentTarget.setPointerCapture(event.pointerId);
    // A mouse would start selecting text.
    if (event.pointerType === "mouse") event.preventDefault();
    if (mode === "start" || mode === "end")
      ends.current[mode === "start" ? 0 : 1]?.focus({ preventScroll: true });
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const point = pointOf(event);
    const g = gesture.current;
    if (!g) {
      if (event.pointerType === "mouse") onPoint?.(point.at);
      if (disabled || event.pointerType !== "mouse") return;
      const part = partAt(event, point);
      event.currentTarget.style.cursor = cursors[part === "inside" && whole ? "outside" : part];
      return;
    }
    if (event.pointerId !== g.pointer) return;
    // A finger wobbles, and may yet turn out to scroll the page.
    if (!g.moved && Math.abs(event.clientX - g.x) < (event.pointerType === "mouse" ? 3 : 8)) return;
    if (!g.moved) {
      g.moved = true;
      setDragging(g.mode);
      if (g.mode === "move") event.currentTarget.style.cursor = "grabbing";
    }
    const by = point.at - g.at;
    if (g.mode === "draw") change(drawSpan(g.at, point.at, limits, snapOut));
    else if (g.mode === "move") change(moveSpan(g.span, by, limits));
    else if (g.mode === "start") change(resizeSpan(g.span, 0, g.span[0] + by, limits));
    else change(resizeSpan(g.span, 1, g.span[1] + by, limits));
  }

  function finish(event: PointerEvent<HTMLDivElement>) {
    const g = gesture.current;
    if (!g || event.pointerId !== g.pointer) return;
    gesture.current = null;
    setDragging(null);
    if (g.moved) {
      commit();
      return;
    }
    if (g.mode !== "draw") return;
    // A tap: one bar, or the stretch brought there.
    if (whole && !snapOut) return;
    change(
      whole
        ? drawSpan(g.at, g.at, limits, true)
        : moveSpan(g.span, g.at - (g.span[0] + g.span[1]) / 2, limits),
    );
    commit();
  }

  function cancel() {
    const g = gesture.current;
    if (!g) return;
    gesture.current = null;
    setDragging(null);
    change(g.before);
  }

  // Escape while dragging, wherever the focus is.
  const cancelRef = useRef(cancel);
  cancelRef.current = cancel;
  useEffect(() => {
    if (!dragging) return;
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      cancelRef.current();
    };
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, [dragging]);

  function clear() {
    change(null);
    commit();
  }

  function onEndKey(event: KeyboardEvent, end: 0 | 1) {
    if (disabled) return;
    const one = step > 0 ? step : (max - min) / 100;
    const arrows: Record<string, number> = {
      ArrowLeft: -one,
      ArrowDown: -one,
      ArrowRight: one,
      ArrowUp: one,
      PageDown: -one * 10,
      PageUp: one * 10,
    };
    const by = arrows[event.key];
    if (by === undefined && event.key !== "Home" && event.key !== "End") return;
    event.preventDefault();
    if (by !== undefined && event.shiftKey) change(moveSpan(span, by, limits));
    else
      change(
        resizeSpan(span, end, by !== undefined ? span[end] + by : event.key === "Home" ? min : max, limits),
      );
    commit();
  }

  return (
    // biome-ignore lint/a11y/useSemanticElements: two sliders of one value, not a form section.
    <div
      role="group"
      aria-label={label}
      data-slot="range-brush"
      data-dragging={dragging ?? undefined}
      className={cn("@container/brush grid w-full min-w-0 gap-2", className)}
      {...props}
    >
      {/* One line where there is room, two on a phone: never the one or the
          other by what is chosen, which would move the plot under the pointer. */}
      <div className="grid min-h-9 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 md:pointer-fine:min-h-8">
        <div className="grid min-w-0 gap-x-4 @md/brush:flex @md/brush:items-center @md/brush:justify-between">
          <span
            aria-hidden
            className={cn("font-medium text-sm", disabled ? "text-muted-foreground" : "text-strong")}
          >
            {label}
          </span>
          <span className="text-muted-foreground text-sm tabular @md/brush:text-right">
            {summary ?? (whole ? wholeLabel : `${format(span[0], 0)} – ${format(span[1], 1)}`)}
          </span>
        </div>
        {clearable && !disabled && !whole ? (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={clearLabel}
            title={clearLabel}
            onClick={() => {
              clear();
              // The button goes away; the focus stays in the brush.
              ends.current[0]?.focus({ preventScroll: true });
            }}
            className="-mr-1.5 text-muted-foreground"
          >
            <XIcon />
          </Button>
        ) : null}
      </div>
      <div className="px-2">
        {/* biome-ignore lint/a11y/noStaticElementInteractions: the ends inside are the sliders; this is their pointer area. */}
        <div
          ref={plot}
          data-slot="range-brush-plot"
          // In a sheet that closes with a swipe, a drag here is for the brush.
          data-swipe-ignore
          style={{ height }}
          className={cn("relative touch-pan-y select-none", disabled && "opacity-60")}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={finish}
          onPointerCancel={cancel}
          onPointerLeave={() => onPoint?.(null)}
          onDoubleClick={() => {
            if (clearable && !disabled) clear();
          }}
        >
          <div
            aria-hidden
            className={cn(
              "pointer-events-none absolute inset-0",
              !children && "rounded-md bg-(--surface-muted)",
            )}
          >
            {children}
          </div>
          <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 border-b" />
          {whole ? null : (
            <div aria-hidden className="pointer-events-none absolute inset-0">
              <div
                data-slot="range-brush-shade"
                className="absolute inset-y-0 left-0 bg-(--surface-card)/72"
                style={{ width: `${percent(span[0])}%` }}
              />
              <div
                data-slot="range-brush-shade"
                className="absolute inset-y-0 right-0 bg-(--surface-card)/72"
                style={{ width: `${100 - percent(span[1])}%` }}
              />
              <div
                data-slot="range-brush-window"
                className={cn(
                  "absolute inset-y-0 rounded-xs border border-(--border-brand) bg-(--brand-bg)/8 transition-colors duration-(--duration-fast)",
                  dragging === "move" && "bg-(--brand-bg)/14",
                )}
                style={{ left: `${percent(span[0])}%`, right: `${100 - percent(span[1])}%` }}
              />
            </div>
          )}
          {([0, 1] as const).map((end) => (
            <div
              key={end}
              ref={(element) => {
                ends.current[end] = element;
              }}
              role="slider"
              tabIndex={disabled ? -1 : 0}
              aria-label={`${label}: ${end === 0 ? startLabel : endLabel}`}
              aria-orientation="horizontal"
              aria-valuemin={min}
              aria-valuemax={max}
              aria-valuenow={span[end]}
              aria-valuetext={format(span[end], end)}
              aria-disabled={disabled || undefined}
              data-slot="range-brush-end"
              onKeyDown={(event) => onEndKey(event, end)}
              className="group/end pointer-events-none absolute inset-y-0 w-0 outline-none"
              style={{ left: `${percent(span[end])}%` }}
            >
              <span
                aria-hidden
                className={cn(
                  "absolute top-1/2 left-0 flex h-9 w-4 -translate-x-1/2 -translate-y-1/2 items-center justify-center gap-[2px] rounded-full border border-(--border-brand) bg-(--surface-card) shadow-(--shadow-md) transition-[scale] duration-(--duration-fast) before:h-3 before:w-px before:bg-(--text-brand) before:content-[''] after:h-3 after:w-px after:bg-(--text-brand) after:content-[''] group-focus-visible/end:shadow-(--focus-shadow) md:pointer-fine:h-7 md:pointer-fine:w-3",
                  dragging === (end === 0 ? "start" : "end") && "scale-110",
                )}
              />
            </div>
          ))}
        </div>
        {ticks?.length ? (
          <div
            ref={labels}
            aria-hidden
            data-slot="range-brush-ticks"
            className="relative mt-1.5 h-4 text-muted-foreground text-xs tabular"
          >
            {ticks.map((t) => {
              const p = percent(t.value);
              return (
                <span
                  key={t.value}
                  className="absolute top-0 whitespace-nowrap"
                  style={{ left: `${p}%`, transform: `translateX(${p <= 0 ? 0 : p >= 100 ? -100 : -50}%)` }}
                >
                  {t.label}
                </span>
              );
            })}
          </div>
        ) : null}
      </div>
    </div>
  );
}
