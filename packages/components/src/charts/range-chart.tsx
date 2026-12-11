import { type ComponentProps, type ReactNode, useMemo, useState } from "react";
import { RangeBrush } from "../common/range-brush";
import { verticalFade } from "../lib/chart-theme";
import { formatNumber } from "../lib/format";
import { cn } from "../lib/utils";
import { ChartData, type ChartTheme, EChart, type EChartsOption } from "./echart";

/*
 * The whole at a glance, to pick a part of it: how many complaints came in
 * each week, how many buildings there are of each age. Drag over the bars
 * and hand what is chosen to a list or to a larger chart. ECharts draws the
 * bars; common/range-brush is the hand on them.
 *
 *   <RangeChart label="Başvuru dönemi" unit="başvuru" bars={weeks} value={period} onValueChange={setPeriod} />
 */

/** One bar of a `RangeChart`: a day, a month, a price band. */
export type RangeChartBar = {
  /** Identifies it: "2026-03". */
  key: string;
  /** In words: "Mart 2026". */
  label: string;
  value: number;
  /** Under the bar, on a few of them: "Mar". */
  tick?: ReactNode;
};

/** The first and the last bar chosen, by key. */
export type RangeChartValue = { from: string; to: string };

/** The bars a value takes in; all of them without one. */
export function barsBetween(bars: readonly RangeChartBar[], value: RangeChartValue | null): RangeChartBar[] {
  if (!value) return [...bars];
  const from = bars.findIndex((b) => b.key === value.from);
  const to = bars.findIndex((b) => b.key === value.to);
  return from < 0 || to < 0 ? [...bars] : bars.slice(from, to + 1);
}

/** A small chart of the whole with a brush to pick a part of it. */
export function RangeChart({
  bars,
  value,
  onValueChange,
  onValueCommit,
  label,
  unit = "",
  kind = bars.length > 120 ? "area" : "bar",
  height = "5rem",
  minBars = 1,
  maxBars,
  formatValue = formatNumber,
  formatRange = (from, to) => (from.key === to.key ? from.label : `${from.label} – ${to.label}`),
  keyHeading = "Aralık",
  tableText,
  clearable,
  disabled,
  className,
  ...props
}: Omit<ComponentProps<"div">, "children" | "onChange"> & {
  bars: readonly RangeChartBar[];
  /** Null is everything. */
  value: RangeChartValue | null;
  onValueChange: (value: RangeChartValue | null) => void;
  /** When the pointer is let go: the time to ask the server. */
  onValueCommit?: (value: RangeChartValue | null) => void;
  /** What is chosen ("Başvuru dönemi"). */
  label: string;
  /** What is counted ("başvuru"). */
  unit?: string;
  /** An area reads better than very many bars (the default above 120). */
  kind?: "bar" | "area";
  height?: string;
  /** Fewest and most bars in the choice. */
  minBars?: number;
  maxBars?: number;
  formatValue?: (value: number) => string;
  formatRange?: (from: RangeChartBar, to: RangeChartBar) => string;
  /** Heading of the bars' column in the table of numbers. */
  keyHeading?: string;
  tableText?: string;
  clearable?: boolean;
  disabled?: boolean;
}) {
  const [pointed, setPointed] = useState<number | null>(null);
  const option = useMemo(
    () =>
      (theme: ChartTheme): EChartsOption => ({
        grid: { left: 0, right: 0, top: 4, bottom: 0, containLabel: false },
        tooltip: { show: false },
        xAxis: { type: "category", data: bars.map((b) => b.key), show: false, boundaryGap: true },
        yAxis: { type: "value", min: 0, show: false },
        series:
          kind === "bar"
            ? {
                type: "bar",
                silent: true,
                barCategoryGap: "16%",
                data: bars.map((b) => b.value),
                itemStyle: { color: theme.palette[0], borderRadius: [2, 2, 0, 0] },
              }
            : {
                type: "line",
                silent: true,
                symbol: "none",
                data: bars.map((b) => b.value),
                lineStyle: { color: theme.palette[0], width: 1.5 },
                areaStyle: { color: verticalFade(theme.palette[0] as string, 0.5, 0.12) },
              },
      }),
    [bars, kind],
  );
  const table = useMemo(
    () => ({
      head: [keyHeading, unit || label],
      rows: bars.map((b) => [b.label, formatValue(b.value)]),
    }),
    [bars, keyHeading, unit, label, formatValue],
  );

  const from = value ? bars.findIndex((b) => b.key === value.from) : -1;
  const to = value ? bars.findIndex((b) => b.key === value.to) : -1;
  const span = from < 0 || to < 0 ? null : ([from, to + 1] as const);
  const chosen = barsBetween(bars, value);
  const first = chosen[0];
  const last = chosen[chosen.length - 1];
  const under = pointed === null ? undefined : bars[pointed];
  const words = (range: string, n: number) => `${range}: ${formatValue(n)}${unit ? ` ${unit}` : ""}`;

  const rangeOf = (next: readonly [number, number] | null): RangeChartValue | null => {
    const a = next && bars[next[0]];
    const b = next && bars[next[1] - 1];
    return a && b ? { from: a.key, to: b.key } : null;
  };
  // The scale counts the edges between bars: the last bar chosen ends where the next begins.
  const format = (edge: number, end: 0 | 1) => bars[edge - end]?.label ?? "";

  return (
    <div data-slot="range-chart" className={cn("grid w-full min-w-0 gap-1", className)} {...props}>
      <RangeBrush
        label={label}
        min={0}
        max={bars.length}
        step={1}
        snapOut
        minSpan={minBars}
        maxSpan={maxBars}
        value={span}
        onValueChange={(next) => onValueChange(rangeOf(next))}
        onValueCommit={(next) => onValueCommit?.(rangeOf(next))}
        onPoint={(n) => setPointed(n === null ? null : Math.min(bars.length - 1, Math.floor(n)))}
        format={format}
        summary={
          under
            ? words(under.label, under.value)
            : first && last
              ? words(
                  formatRange(first, last),
                  chosen.reduce((sum, b) => sum + b.value, 0),
                )
              : ""
        }
        ticks={bars.flatMap((b, i) => (b.tick === undefined ? [] : [{ value: i, label: b.tick }]))}
        height={height}
        clearable={clearable}
        disabled={disabled}
      >
        <EChart label={label} option={option} height="100%" className="h-full" />
      </RangeBrush>
      <ChartData label={label} table={table} text={tableText} />
    </div>
  );
}
