import { type ComponentProps, type CSSProperties, type ReactNode, useId } from "react";
import { formatNumber, formatPercent } from "../lib/format";
import { type MapPattern, type MapPictogram, mapPatterns } from "../lib/map-looks";
import type { MapMark } from "../lib/map-shapes";
import type { TagColor } from "../lib/tag-color";
import { cn } from "../lib/utils";
import { useKitWords } from "../lib/words";
import { MapSign } from "./map-sign";

/*
 * What a whole is made of, in the colours, patterns and pictograms of a map: the
 * ground of a park by its surfaces, or its benches and lamps by their number.
 * ShareStrip shows it at a glance as one strip, and ShareList says it in rows.
 * Give both the same `parts` in the same order.
 *
 *   <ShareStrip label="Zemini" parts={ground} />
 *   <ShareList title="Zemin" parts={ground} total={park.area} noteTitle="Adet" valueTitle="Alan" />
 */

/** One part of a whole. */
export type SharePart = {
  id: string;
  label: string;
  value: number;
  /** The value in words, "1.240 m²"; the number itself by default. */
  valueText?: string;
  /** A second number, quieter, such as of how many areas the part consists. */
  note?: ReactNode;
  /** What the map calls it by: see `MapSign`. */
  color?: TagColor;
  mark?: MapMark;
  pattern?: MapPattern;
  icon?: MapPictogram;
  /** Nobody knows what it is, such as the ground that nobody has drawn: pale, without a colour. */
  unknown?: boolean;
};

const sumOf = (parts: readonly SharePart[]) => parts.reduce((sum, { value }) => sum + value, 0);

const saidValue = ({ value, valueText }: SharePart) => valueText ?? formatNumber(value);

const colorOf = ({ color, unknown }: SharePart): CSSProperties =>
  unknown ? { color: "var(--text-muted)" } : { color: color ? `var(--tag-${color})` : "var(--primary)" };

/** A whole as one strip: each part as wide as its share, filled as on the map. */
export function ShareStrip({
  label,
  parts,
  className,
  ...props
}: Omit<ComponentProps<"div">, "children"> & {
  /** What the whole is, for screen readers, which also hear every part with its share. */
  label: string;
  parts: readonly SharePart[];
}) {
  const id = useId();
  const total = sumOf(parts);
  const shown = parts.filter(({ value }) => value > 0);
  if (shown.length === 0) return null;
  const said = (part: SharePart) => `${part.label} ${formatPercent(part.value / total)}`;
  return (
    <div
      role="img"
      aria-label={`${label}: ${shown.map(said).join(", ")}`}
      data-slot="share-strip"
      className={cn(
        "flex h-10 w-full min-w-0 gap-0.5 overflow-hidden rounded-md forced-color-adjust-none",
        className,
      )}
      {...props}
    >
      {shown.map((part, at) => {
        const tile = part.pattern && !part.unknown ? mapPatterns[part.pattern] : undefined;
        const Icon = part.icon;
        // Not from the `id` of the part, which may hold a blank or a bracket that no `url()` takes.
        const pattern = `${id}-${at}`;
        return (
          <div
            key={part.id}
            data-slot="share-part"
            title={said(part)}
            // A part too small to see still shows that it is there.
            className="@container relative min-w-1 basis-0"
            style={{ flexGrow: part.value / total, ...colorOf(part) }}
          >
            <svg aria-hidden className="absolute inset-0 size-full">
              {tile ? (
                <pattern id={pattern} width={tile.size} height={tile.size} patternUnits="userSpaceOnUse">
                  <path
                    d={tile.lines}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={tile.width}
                    strokeLinecap="round"
                  />
                </pattern>
              ) : null}
              <rect width="100%" height="100%" fill="currentColor" fillOpacity={part.unknown ? 0.12 : 0.28} />
              {tile ? <rect width="100%" height="100%" fill={`url(#${pattern})`} /> : null}
            </svg>
            {Icon ? (
              <Icon
                aria-hidden
                strokeWidth={2.2}
                className="-translate-1/2 absolute top-1/2 left-1/2 hidden size-5 @min-[1.75rem]:block"
              />
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

/** The parts of a whole in rows: the sign of the map, the name, a bar beside the largest part, and the numbers. */
export function ShareList({
  title,
  parts,
  total,
  noteTitle,
  valueTitle,
  className,
  ...props
}: Omit<ComponentProps<"table">, "children" | "title"> & {
  /** What the rows are, "Zemin", at the head of their column. */
  title: string;
  parts: readonly SharePart[];
  /**
   * The whole, which adds the share of each part in percent, in a very narrow list below the value. Leave it out where
   * only the numbers count.
   */
  total?: number;
  /** What `note` counts, "Adet". The rows have none without it, and a narrow list leaves it out, as the bars. */
  noteTitle?: string;
  /** What `value` is, "Alan". Leave it out where the title says it. */
  valueTitle?: string;
}) {
  const say = useKitWords();
  const largest = Math.max(...parts.map(({ value }) => value), 0);
  // What nobody knows is as large as the signs above it: a field among areas, and a small ring among trees or benches.
  const isGround = parts.some(({ pattern, mark, unknown }) => !unknown && (pattern || mark === "area"));
  // As wide as the longest value, and in a wide list at least as wide as most are, so that the columns of several agree.
  const longest = Math.max(...parts.map((part) => saidValue(part).length), valueTitle?.length ?? 0);
  const head = "pb-1.5 text-right font-medium text-muted-foreground text-xs";
  return (
    <div className="@container">
      <table
        data-slot="share-list"
        // Fixed widths, so that the columns of several lists under each other stand in one line.
        className={cn("w-full table-fixed border-collapse text-left text-sm", className)}
        {...props}
      >
        <colgroup>
          <col className="w-10" />
          <col />
          <col className="w-3/10 @max-md:hidden" />
          {noteTitle ? <col className="w-16 @max-md:hidden" /> : null}
          <col
            className="w-(--share-value) @md:w-[max(6.5rem,var(--share-value))]"
            style={{ "--share-value": `calc(${longest}ch + 0.75rem)` } as CSSProperties}
          />
          {total ? <col className="w-14 @max-2xs:hidden @md:w-16" /> : null}
        </colgroup>
        <thead>
          <tr>
            <th scope="col" colSpan={2} className="pb-1.5 font-semibold">
              {title}
            </th>
            {/* The bar shows what the numbers beside it say. */}
            <td className="@max-md:hidden" />
            {noteTitle ? (
              <th scope="col" className={cn(head, "@max-md:hidden")}>
                {noteTitle}
              </th>
            ) : null}
            <th scope="col" className={cn(head, "pl-3")}>
              {valueTitle ?? <span className="sr-only">{title}</span>}
            </th>
            {total ? (
              <th scope="col" className={cn(head, "pl-3 @max-2xs:hidden")}>
                {say("Pay")}
              </th>
            ) : null}
          </tr>
        </thead>
        <tbody>
          {parts.map((part) => (
            <tr key={part.id} className="border-t">
              <td className="py-1.5 align-middle">
                <span className="grid w-8 place-items-center">
                  <MapSign
                    wide
                    muted={part.unknown}
                    dashed={part.unknown && isGround}
                    mark={!part.unknown ? part.mark : isGround ? "area" : "ring"}
                    color={part.color}
                    pattern={part.pattern}
                    icon={part.icon}
                  />
                </span>
              </td>
              <th scope="row" className="py-1.5 pr-3 align-middle font-normal leading-tight">
                <span className={cn("break-words", part.unknown && "text-muted-foreground")}>
                  {part.label}
                </span>
              </th>
              <td aria-hidden className="py-1.5 align-middle @max-md:hidden">
                <span
                  className="block h-1.5 min-w-0.5 rounded-full bg-current forced-color-adjust-none"
                  style={{
                    width: `${largest > 0 ? (part.value / largest) * 100 : 0}%`,
                    opacity: part.unknown ? 0.35 : undefined,
                    ...colorOf(part),
                  }}
                />
              </td>
              {noteTitle ? (
                <td className="whitespace-nowrap py-1.5 pl-3 text-right text-muted-foreground tabular @max-md:hidden">
                  {part.note}
                </td>
              ) : null}
              <td className="whitespace-nowrap py-1.5 pl-3 text-right font-medium tabular">
                {saidValue(part)}
                {/* A phone with the largest text has no room for both columns beside a name. */}
                {total ? (
                  <span className="hidden font-normal text-muted-foreground @max-2xs:block">
                    {formatPercent(part.value / total)}
                  </span>
                ) : null}
              </td>
              {total ? (
                <td className="whitespace-nowrap py-1.5 pl-3 text-right text-muted-foreground tabular @max-2xs:hidden">
                  {formatPercent(part.value / total)}
                </td>
              ) : null}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
