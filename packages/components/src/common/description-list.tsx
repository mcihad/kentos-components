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
  labelWidth = "10rem",
  className,
  style,
  ...props
}: ComponentProps<"dl"> & {
  layout?: "rows" | "inline" | "grid";
  divided?: boolean;
  /** The most columns of the grid layout; fewer where the list itself is narrow (a phone: two, or one when 2). */
  columns?: 2 | 3 | 4;
  /** Width of the label column in the rows layout. */
  labelWidth?: string;
}) {
  return (
    <dl
      data-slot="description-list"
      data-layout={layout}
      style={{ "--dl-label": labelWidth, ...style } as CSSProperties}
      className={cn(
        "group/dl min-w-0 text-sm",
        layout === "rows" && (divided ? "divide-y" : "grid gap-3 sm:gap-2"),
        layout === "inline" && (divided ? "divide-y" : "grid gap-2.5"),
        layout === "grid" && ["grid gap-x-6 gap-y-4", gridColumns[columns]],
        className,
      )}
      {...props}
    />
  );
}

/** One label and value. */
export function DescriptionItem({
  label,
  hint,
  mono = false,
  className,
  children,
  ...props
}: Omit<ComponentProps<"div">, "children"> & {
  label: ReactNode;
  children?: ReactNode;
  /** A muted line under the value (an explanation, a secondary value). */
  hint?: ReactNode;
  /** Monospace value: keys, hashes, URLs. */
  mono?: boolean;
}) {
  const empty = children === null || children === undefined || children === "" || children === false;
  return (
    <div
      data-slot="description-item"
      className={cn(
        // rows
        "group-data-[layout=rows]/dl:flex group-data-[layout=rows]/dl:flex-wrap group-data-[layout=rows]/dl:gap-x-5 group-data-[layout=rows]/dl:gap-y-0.5",
        "group-data-[layout=rows]/dl:in-[.divide-y]:py-2.5",
        // inline
        "group-data-[layout=inline]/dl:flex group-data-[layout=inline]/dl:items-baseline group-data-[layout=inline]/dl:justify-between group-data-[layout=inline]/dl:gap-4",
        "group-data-[layout=inline]/dl:in-[.divide-y]:py-2",
        // grid
        "group-data-[layout=grid]/dl:flex group-data-[layout=grid]/dl:min-w-0 group-data-[layout=grid]/dl:flex-col group-data-[layout=grid]/dl:gap-1",
        className,
      )}
      {...props}
    >
      <dt
        className={cn(
          "text-muted-foreground group-data-[layout=grid]/dl:text-xs group-data-[layout=inline]/dl:shrink-0",
          // The label keeps its column; on a line of its own it has the whole line.
          "group-data-[layout=rows]/dl:min-w-0 group-data-[layout=rows]/dl:max-w-full group-data-[layout=rows]/dl:grow group-data-[layout=rows]/dl:shrink-0 group-data-[layout=rows]/dl:basis-(--dl-label)",
        )}
      >
        {label}
      </dt>
      <dd
        className={cn(
          "min-w-0 break-words text-foreground group-data-[layout=inline]/dl:text-right",
          // With less than 14rem beside the label it goes under it. An address without a space does not make the list
          // wider (wrap-anywhere).
          "group-data-[layout=rows]/dl:wrap-anywhere group-data-[layout=rows]/dl:grow-999 group-data-[layout=rows]/dl:basis-56",
          // A smaller size on the line of its label: with the lower line of that size it would stand above it.
          mono && "font-mono text-xs leading-[inherit]",
        )}
      >
        {empty ? (
          <span className="text-subtle">
            <span aria-hidden>—</span>
            <span className="sr-only">Yok</span>
          </span>
        ) : (
          children
        )}
        {hint ? <span className="mt-0.5 block text-muted-foreground text-xs">{hint}</span> : null}
      </dd>
    </div>
  );
}
