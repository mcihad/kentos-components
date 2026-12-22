import { CircleAlertIcon, TriangleAlertIcon } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { useId } from "react";
import { formatPercent } from "../lib/format";
import { clampNumber } from "../lib/range";
import { cn } from "../lib/utils";

/*
 * How full something is: a quota, an appropriation, a water tank. Unlike
 * Progress it is not work under way but a level, and changes its colour (and
 * says so in words) past the limits it is given.
 *
 *   <Meter label="Akaryakıt ödeneği" value={spent} max={budget}
 *     levels={[{ from: 0.8, tone: "warning", label: "Sınıra yaklaştı" }, { from: 1, tone: "danger", label: "Aşıldı" }]} />
 */

export type MeterTone = "brand" | "success" | "warning" | "danger";

/** From this part of the whole (0.8 is 80%) the meter has this colour and note. */
export type MeterLevel = { from: number; tone: MeterTone; label?: string };

/** The level a part of the whole stands at; undefined below them all. */
export function meterLevel(ratio: number, levels: readonly MeterLevel[]): MeterLevel | undefined {
  let found: MeterLevel | undefined;
  for (const level of levels) {
    if (ratio >= level.from && (!found || level.from >= found.from)) found = level;
  }
  return found;
}

const barTone: Record<MeterTone, string> = {
  brand: "bg-(--brand-bg)",
  success: "bg-(--status-success-solid)",
  warning: "bg-(--status-warning-solid)",
  danger: "bg-(--status-danger-solid)",
};

const textTone: Record<MeterTone, string> = {
  brand: "text-muted-foreground",
  success: "text-(--status-success-fg)",
  warning: "text-(--status-warning-fg)",
  danger: "text-(--status-danger-fg)",
};

const heights = { sm: "h-1.5", default: "h-2.5", lg: "h-4" } as const;

/** A bar that shows how much of a whole is used. */
export function Meter({
  label,
  value,
  min = 0,
  max = 100,
  levels = [],
  valueText,
  hint,
  target,
  targetLabel,
  size = "default",
  className,
  ...props
}: Omit<ComponentProps<"div">, "children"> & {
  label: ReactNode;
  value: number;
  min?: number;
  /** The whole; a value above it fills the bar and is written as it is (%112). */
  max?: number;
  /** Limits past which the colour changes; give each a `label`, colour alone tells too little. */
  levels?: readonly MeterLevel[];
  /** The value in words, "640 / 800 m³"; the percentage by default. */
  valueText?: string;
  /** A line under the bar. */
  hint?: ReactNode;
  /** A mark on the bar: where the value should be by now. */
  target?: number;
  targetLabel?: string;
  size?: keyof typeof heights;
}) {
  const id = useId();
  const ratio = max > min ? (value - min) / (max - min) : 0;
  const level = meterLevel(ratio, levels);
  const tone = level?.tone ?? "brand";
  const text = valueText ?? formatPercent(ratio);
  const Icon = tone === "danger" ? CircleAlertIcon : tone === "warning" ? TriangleAlertIcon : null;
  const mark =
    target === undefined || max <= min ? null : clampNumber((target - min) / (max - min), 0, 1) * 100;
  const spoken = [text, level?.label, mark === null ? null : targetLabel].filter(Boolean).join(", ");
  return (
    <div
      data-slot="meter"
      data-tone={tone}
      className={cn("grid w-full min-w-0 gap-1.5", className)}
      {...props}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 text-sm">
        <span id={id} className="min-w-0 font-medium">
          {label}
        </span>
        <span className="ml-auto font-medium tabular">{text}</span>
      </div>
      <div className="relative">
        {/* biome-ignore lint/a11y/useSemanticElements: the browsers' own <meter> cannot be drawn alike. */}
        <div
          role="meter"
          aria-labelledby={id}
          aria-valuemin={min}
          aria-valuemax={max}
          aria-valuenow={clampNumber(value, min, max)}
          aria-valuetext={spoken}
          className={cn("overflow-hidden rounded-full bg-(--surface-active)", heights[size])}
        >
          {/* As long as the track and slid out of it on the left: a transform moves on the GPU, a width does not. */}
          <div
            className={cn(
              "h-full w-full rounded-full transition-[transform,background-color] duration-(--duration-base) ease-(--ease-out)",
              barTone[tone],
            )}
            style={{ transform: `translate3d(${(clampNumber(ratio, 0, 1) - 1) * 100}%, 0, 0)` }}
          />
        </div>
        {mark === null ? null : (
          <span
            aria-hidden
            data-slot="meter-target"
            title={targetLabel}
            className="-translate-x-1/2 -inset-y-1 absolute w-0.5 rounded-full bg-foreground ring-2 ring-(--surface-card)"
            style={{ left: `${mark}%` }}
          />
        )}
      </div>
      {level?.label || hint || (mark !== null && targetLabel) ? (
        <div className="flex flex-wrap justify-between gap-x-3 gap-y-0.5 text-muted-foreground text-xs">
          {level?.label ? (
            <span className={cn("inline-flex items-center gap-1 font-medium", textTone[tone])}>
              {Icon ? <Icon aria-hidden className="size-3.5 shrink-0" /> : null}
              {level.label}
            </span>
          ) : null}
          {hint ? <span>{hint}</span> : null}
          {mark !== null && targetLabel ? (
            <span className="inline-flex items-center gap-1.5">
              <span aria-hidden className="h-3 w-0.5 rounded-full bg-foreground" />
              {targetLabel}
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
