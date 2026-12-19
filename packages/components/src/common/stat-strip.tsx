import { ArrowDownRightIcon, ArrowRightIcon, ArrowUpRightIcon } from "lucide-react";
import type * as React from "react";
import { cn } from "../lib/utils";

/** How a figure moved since the period before. */
export type StatTrend = {
  /** Which way the figure moved; the arrow follows it. */
  direction: "up" | "down" | "flat";
  /** The change, such as "+6" or "%12". */
  text: React.ReactNode;
  /**
   * Whether the move is good or bad news; the colour follows this, not the
   * direction, because fewer late tasks is good. Default neutral.
   */
  tone?: "good" | "bad" | "neutral";
  /** What it is compared with, such as "geçen aya göre". */
  label?: React.ReactNode;
  /** The direction in words for screen readers; "Artış", "Azalış" or "Değişmedi" by default. */
  directionText?: string;
};

export type Stat = {
  label: string;
  value: React.ReactNode;
  note?: React.ReactNode;
  /** The change since the period before, beside the value. */
  trend?: StatTrend;
  /** A small chart at the foot of the card, such as a `Sparkline` of the figure. */
  chart?: React.ReactNode;
};

const trendIcons = { up: ArrowUpRightIcon, down: ArrowDownRightIcon, flat: ArrowRightIcon };
const trendWords = { up: "Artış", down: "Azalış", flat: "Değişmedi" };
const trendTones = {
  good: "text-status-success-fg",
  bad: "text-status-danger-fg",
  neutral: "text-muted-foreground",
};

/** The change of a stat: an arrow and the change in its tone, then what it is compared with. */
function Trend({ trend }: { trend: StatTrend }) {
  const Icon = trendIcons[trend.direction];
  return (
    <dd data-slot="stat-trend" className="mt-2 flex min-w-0 flex-wrap items-center gap-x-1.5 text-sm">
      <span
        className={cn(
          "inline-flex items-center gap-0.5 font-medium tabular",
          trendTones[trend.tone ?? "neutral"],
        )}
      >
        <Icon aria-hidden="true" className="size-4 shrink-0" />
        {/* The arrow is silent: its direction is said in words. */}
        <span className="sr-only">{trend.directionText ?? trendWords[trend.direction]}: </span>
        {trend.text}
      </span>
      {trend.label ? <span className="text-muted-foreground">{trend.label}</span> : null}
    </dd>
  );
}

/**
 * Columns by count, so that no row ends in a hole: a strip of cards with a gap at the end reads as
 * a card that failed to load. Phones hold two to a row, and an odd last card takes the whole row.
 */
function columns(n: number): string {
  if (n <= 1) return "grid-cols-1";
  if (n === 2) return "grid-cols-2";
  if (n === 3) return "grid-cols-2 sm:grid-cols-3 max-sm:[&>:last-child]:col-span-2";
  // Two by two until four fit side by side; three on a tablet would strand the fourth.
  if (n === 4) return "grid-cols-2 lg:grid-cols-4";
  // Three and two on a tablet, the second row's last card spanning what the first row's two fill.
  if (n === 5)
    return "grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 max-xl:[&>:last-child]:col-span-2 xl:[&>:last-child]:col-span-1";
  if (n === 6) return "grid-cols-2 sm:grid-cols-3 xl:grid-cols-6";
  return "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4";
}

/** Headline numbers, each on its own card (the design system's StatCard). */
export function StatStrip({ stats, className }: { stats: Stat[]; className?: string }) {
  return (
    <dl className={cn("grid gap-3", columns(stats.length), className)}>
      {stats.map((s) => (
        <div key={s.label} className="card flex min-w-0 flex-col px-4 py-3.5 sm:p-(--card-p)">
          <dt className="font-medium text-muted-foreground text-sm">{s.label}</dt>
          <dd className="mt-2 break-words font-semibold text-2xl text-strong leading-none tracking-(--tracking-tight) tabular lg:text-3xl">
            {s.value}
          </dd>
          {s.trend ? <Trend trend={s.trend} /> : null}
          {s.note ? <dd className="mt-2 text-muted-foreground text-sm">{s.note}</dd> : null}
          {s.chart ? (
            <dd data-slot="stat-chart" className="mt-auto pt-3">
              {s.chart}
            </dd>
          ) : null}
        </div>
      ))}
    </dl>
  );
}
