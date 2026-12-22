import { type ComponentProps, useMemo } from "react";
import { rulerTicks } from "../lib/ruler";
import { cn } from "../lib/utils";

/*
 * A ruler beside a drawing: a page, a plan, a label. It takes pixels and how
 * many of them a unit is, so it follows any zoom, and it can hold several
 * stretches that each begin at zero, as the bands of a report do. Place it with
 * `sticky` in the box that scrolls the drawing.
 *
 *   <Ruler segments={[{ start: 24, length: 720 }]} pixelsPerUnit={zoom * 3.78} highlight={[64, 180]} />
 */

/** A stretch of the drawing that is measured from its own beginning, in pixels. */
export type RulerSegment = { start: number; length: number };

/** The thickness of a ruler in pixels, for what stands beside it. */
export const RULER_SIZE = 20;

/** A horizontal or vertical ruler: ticks and numbers over the parts of a drawing it measures. */
export function Ruler({
  orientation = "horizontal",
  segments,
  length,
  pixelsPerUnit,
  highlight,
  className,
  style,
  ...props
}: Omit<ComponentProps<"div">, "children"> & {
  orientation?: "horizontal" | "vertical";
  segments: readonly RulerSegment[];
  /** The whole length in pixels, beyond the last stretch as well. */
  length: number;
  pixelsPerUnit: number;
  /** From and to in pixels: the thing in hand, shaded on the ruler. */
  highlight?: readonly [number, number] | null;
}) {
  const horizontal = orientation === "horizontal";
  // The marks of a stretch depend on nothing but its length, so a move of the highlight draws none of them again.
  const key = segments.map((segment) => `${segment.start}:${segment.length}`).join("|");
  // biome-ignore lint/correctness/useExhaustiveDependencies: key stands for the segments.
  const marks = useMemo(
    () => segments.map((segment) => ({ ...segment, ticks: rulerTicks(segment.length, pixelsPerUnit) })),
    [key, pixelsPerUnit],
  );
  const box = (start: number, size: number) =>
    horizontal ? { left: start, width: size } : { top: start, height: size };

  return (
    <div
      aria-hidden
      data-slot="ruler"
      data-orientation={orientation}
      style={{ ...(horizontal ? { width: length } : { height: length }), ...style }}
      className={cn(
        "relative shrink-0 select-none overflow-hidden bg-(--surface-muted) text-muted-foreground",
        horizontal ? "h-5 border-b" : "w-5 border-r",
        className,
      )}
      {...props}
    >
      {marks.map(({ start, length: size, ticks }) => (
        <div
          key={start}
          data-slot="ruler-segment"
          style={box(start, size)}
          className={cn("absolute bg-(--surface-card)", horizontal ? "inset-y-0" : "inset-x-0")}
        >
          <svg
            aria-hidden
            width={horizontal ? size : RULER_SIZE}
            height={horizontal ? RULER_SIZE : size}
            className="absolute inset-0 overflow-visible"
          >
            <path
              d={ticks
                .map((tick) => {
                  const from = RULER_SIZE - (tick.size === "major" ? 8 : tick.size === "middle" ? 6 : 3);
                  const at = Math.round(tick.at) + 0.5;
                  return horizontal ? `M${at} ${from}V${RULER_SIZE}` : `M${from} ${at}H${RULER_SIZE}`;
                })
                .join("")}
              className="fill-none stroke-(--border-strong)"
            />
          </svg>
          {ticks.map((tick) =>
            tick.label === null || tick.at > size - (horizontal ? 14 : 18) ? null : (
              <span
                key={tick.at}
                style={horizontal ? { left: tick.at + 3 } : { top: tick.at + 3 }}
                className={cn(
                  "absolute text-2xs tabular leading-none",
                  horizontal ? "top-0.5" : "left-0.5 [writing-mode:vertical-rl] rotate-180",
                )}
              >
                {tick.label}
              </span>
            ),
          )}
        </div>
      ))}
      {highlight ? (
        <div
          data-slot="ruler-highlight"
          style={box(highlight[0], Math.max(1, highlight[1] - highlight[0]))}
          className={cn(
            "absolute border-(--border-brand) bg-(--surface-brand-subtle) opacity-60",
            horizontal ? "inset-y-0 border-x" : "inset-x-0 border-y",
          )}
        />
      ) : null}
    </div>
  );
}
