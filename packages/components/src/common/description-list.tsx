import type { ComponentProps, CSSProperties, ReactNode } from "react";
import { cn } from "../lib/utils";

/*
 * Label–value pairs (a <dl>): record details, settings summaries, the side
 * panel of an issue. Empty values show a dash.
 *
 * Layouts:
 *   rows    label column and value column; the value goes under its label
 *           where less than 14rem is left for it (phones, small drawers).
 *           `divided` draws a rule between rows. `labelWidth` sets the
 *           label column.
 *   inline  label on the left, value pushed right: narrow side panels.
 *   grid    label above value in up to 2–4 columns: headline figures, summaries.
 *   record  the facts of one record, dozens of them: rows of a label and its
 *           value between hairlines, as many beside each other as fit, up to
 *           `columns`, and fewer where that fills the rows: styles/facts.css.
 *           In a narrow list (a phone, a drawer) the label stands above its
 *           value, two facts beside each other.
 *
 *   <DescriptionList layout="rows" divided>
 *     <DescriptionItem label="Proje">e-Belediye</DescriptionItem>
 *     <DescriptionItem label="DSN" mono>https://…</DescriptionItem>
 *   </DescriptionList>
 */

// As many columns as fit, by the width of the list itself: in a drawer or beside another card it is narrow on a wide
// screen. Never more than the number: each is wider than the share it would have with one column more.
const gridColumns = {
  2: "grid-cols-[repeat(auto-fill,minmax(min(100%,max(12rem,calc(100%/3+1px))),1fr))]",
  3: "grid-cols-[repeat(auto-fill,minmax(min(100%,max(8rem,calc(100%/4+1px))),1fr))]",
  4: "grid-cols-[repeat(auto-fill,minmax(min(100%,max(8rem,calc(100%/5+1px))),1fr))]",
} as const;

export function DescriptionList({
  layout = "rows",
  divided = false,
  columns = 2,
  labelWidth,
  className,
  style,
  ...props
}: ComponentProps<"dl"> & {
  layout?: "rows" | "inline" | "grid" | "record";
  /** A rule between the rows; a record always has one. */
  divided?: boolean;
  /** The most columns of a grid and of a record; fewer where the list itself is narrow (a phone: two, or one in a grid of 2). */
  columns?: 2 | 3 | 4;
  /** Width of the label column: 10rem in rows, and in a record up to 12.5rem where its columns are wide. */
  labelWidth?: string;
}) {
  const record = layout === "record";
  const label = labelWidth ?? (record ? "var(--fact-label)" : "10rem");
  const list = (
    <dl
      data-slot="description-list"
      data-layout={layout}
      data-columns={record ? columns : undefined}
      style={{ "--dl-label": label, ...style } as CSSProperties}
      className={cn(
        "group/dl min-w-0 text-sm",
        layout === "rows" && (divided ? "divide-y" : "grid gap-3 sm:gap-2"),
        layout === "inline" && (divided ? "divide-y" : "grid gap-2.5"),
        layout === "grid" && ["grid gap-x-6 gap-y-4", gridColumns[columns]],
        record && [
          // The room of a row above its text and below it is not that of the list: it starts and ends at its text.
          "-my-2",
          // Every fact has its hairline above it, and the edge of the list cuts off those of the first row, however many
          // facts stand in it. The other edges let a focus ring out.
          "fact-grid [clip-path:inset(1px_-0.5rem_-0.5rem)]",
        ],
        !record && className,
      )}
      {...props}
    />
  );
  // The columns of a record go by the width of the list, which only a box around it can tell.
  return record ? <div className={cn("@container/facts min-w-0", className)}>{list}</div> : list;
}

/** One label and value. */
export function DescriptionItem({
  label,
  action,
  chip,
  hint,
  mono = false,
  unbroken = false,
  span,
  className,
  children,
  ...props
}: Omit<ComponentProps<"div">, "children"> & {
  label: ReactNode;
  children?: ReactNode;
  /**
   * In a `record` or a `grid`: `full` gives a text of several lines a row to itself, and `narrow` does so only where two facts
   * of a record stand beside each other on a phone, such as for a number with a button.
   */
  span?: "full" | "narrow";
  /** A small button that belongs to the label, such as its chart; in a record it stands at the end of the label column. */
  action?: ReactNode;
  /**
   * A chip that belongs to the value, such as the law behind it. It stays on the line of the value and never breaks a word
   * of it: an `inline` one is only its icon where the value leaves too little room, and gone where not even that fits.
   */
  chip?: ReactNode;
  /** A muted line under the value (an explanation, a secondary value). */
  hint?: ReactNode;
  /** Monospace value: keys, hashes, URLs. */
  mono?: boolean;
  /** The value stays in one piece, such as an amount of money. In an `inline` row that is too narrow the label wraps before it. */
  unbroken?: boolean;
}) {
  const empty = children === null || children === undefined || children === "" || children === false;
  const value = empty ? (
    <span className="font-normal text-subtle">
      <span aria-hidden>—</span>
      <span className="sr-only">Yok</span>
    </span>
  ) : (
    children
  );
  // Before `span` the class alone said it.
  const whole = span === "full" || Boolean(className?.split(/\s+/).includes("col-span-full"));
  return (
    <div
      data-slot="description-item"
      data-span={whole ? "full" : span}
      className={cn(
        whole && "group-data-[layout=grid]/dl:col-span-full",
        // rows
        "group-data-[layout=rows]/dl:flex group-data-[layout=rows]/dl:flex-wrap group-data-[layout=rows]/dl:gap-x-5 group-data-[layout=rows]/dl:gap-y-0.5",
        "group-data-[layout=rows]/dl:in-[.divide-y]:py-2.5",
        // inline
        "group-data-[layout=inline]/dl:flex group-data-[layout=inline]/dl:items-baseline group-data-[layout=inline]/dl:justify-between group-data-[layout=inline]/dl:gap-4",
        "group-data-[layout=inline]/dl:in-[.divide-y]:py-2",
        // grid
        "group-data-[layout=grid]/dl:flex group-data-[layout=grid]/dl:min-w-0 group-data-[layout=grid]/dl:flex-col group-data-[layout=grid]/dl:gap-1",
        // record: a chip after the value becomes its icon where the column has no room for both (`tight` in tokens.css).
        "group-data-[layout=record]/dl:@container/fact group-data-[layout=record]/dl:-mt-px group-data-[layout=record]/dl:flex group-data-[layout=record]/dl:min-w-0 group-data-[layout=record]/dl:flex-col group-data-[layout=record]/dl:gap-0.5 group-data-[layout=record]/dl:border-t group-data-[layout=record]/dl:py-2",
        "@md/facts:group-data-[layout=record]/dl:flex-row @md/facts:group-data-[layout=record]/dl:items-baseline @md/facts:group-data-[layout=record]/dl:gap-3",
        className,
      )}
      {...props}
    >
      <dt
        className={cn(
          "text-muted-foreground group-data-[layout=grid]/dl:text-xs",
          unbroken ? "min-w-0" : "group-data-[layout=inline]/dl:shrink-0",
          // The label keeps its column; on a line of its own it has the whole line.
          "group-data-[layout=rows]/dl:min-w-0 group-data-[layout=rows]/dl:max-w-full group-data-[layout=rows]/dl:grow group-data-[layout=rows]/dl:shrink-0 group-data-[layout=rows]/dl:basis-(--dl-label)",
          "group-data-[layout=record]/dl:shrink-0 group-data-[layout=record]/dl:text-xs @md/facts:group-data-[layout=record]/dl:w-(--dl-label) @md/facts:group-data-[layout=record]/dl:text-sm",
          action &&
            "flex min-w-0 items-center gap-1 @md/facts:group-data-[layout=record]/dl:justify-between @md/facts:group-data-[layout=record]/dl:gap-2",
        )}
      >
        {action ? <span className="min-w-0">{label}</span> : label}
        {action}
      </dt>
      <dd
        className={cn(
          "min-w-0 break-words text-foreground group-data-[layout=inline]/dl:text-right",
          // With less than 14rem beside the label it goes under it. An address without a space does not make the list
          // wider (wrap-anywhere).
          "group-data-[layout=rows]/dl:wrap-anywhere group-data-[layout=rows]/dl:grow-999 group-data-[layout=rows]/dl:basis-56",
          "group-data-[layout=record]/dl:wrap-anywhere group-data-[layout=record]/dl:font-medium group-data-[layout=record]/dl:text-strong @md/facts:group-data-[layout=record]/dl:flex-1",
          // A smaller size on the line of its label: with the lower line of that size it would stand above it.
          mono && "font-mono text-xs leading-[inherit]",
          unbroken && "whitespace-nowrap group-data-[layout=inline]/dl:shrink-0",
        )}
      >
        {chip ? (
          // The value leaves room for an icon where it has several lines anyway, but a number is never cut for it. A word
          // breaks only where it is wider than the whole cell, whose width this box tells; beside a label that pushes the
          // value to the end, the value makes the width itself.
          <span className="@container/value block group-data-[layout=inline]/dl:[container-type:normal]">
            <span className="grid grid-cols-[fit-content(calc(100%-1.75rem))_minmax(0,1fr)] gap-2">
              <span className="wrap-break-word max-w-[100cqw]">{value}</span>
              {/* As high as the first line. Its width is not that of the chip, so the chip can go by it. */}
              <span
                data-slot="description-chip"
                className="@container/chip flex h-lh items-center *:@max-[1.2rem]/chip:hidden"
              >
                {chip}
              </span>
            </span>
          </span>
        ) : (
          value
        )}
        {hint ? (
          <span className="mt-0.5 block whitespace-normal font-normal text-muted-foreground text-xs">
            {hint}
          </span>
        ) : null}
      </dd>
    </div>
  );
}
