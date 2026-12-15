import type { ComponentProps, ReactNode } from "react";
import { cn } from "../lib/utils";

/*
 * A handful of records that a table would be too much for: API keys, open
 * sessions, members, linked accounts. Each row names the record, says a line
 * about it and keeps its controls at the end; where the row is too narrow
 * the controls go under the text.
 *
 *   <RecordList aria-label="Erişim anahtarları">
 *     <RecordRow
 *       title="Üretim sunucuları"
 *       badge={<Badge variant="secondary">CI</Badge>}
 *       description="izk_live_8f2a…, son kullanım 3 dk önce"
 *       actions={<Button variant="ghost" size="sm">İptal et</Button>}
 *     />
 *   </RecordList>
 *
 * Sorting, columns or paging: DataTable.
 */

/** A bordered list of `RecordRow`s, for a few records with their actions. */
export function RecordList({
  flush = false,
  className,
  ...props
}: ComponentProps<"ul"> & {
  /** Without a frame of its own, for a list that fills a titled card edge to edge. */
  flush?: boolean;
}) {
  return (
    <ul
      data-slot="record-list"
      className={cn(
        "w-full min-w-0 divide-y",
        flush
          ? "[--record-edge:var(--card-p)]"
          : "overflow-clip rounded-lg border bg-card [--record-edge:--spacing(4)]",
        className,
      )}
      {...props}
    />
  );
}

/** One record: its name, a line about it, and its controls at the end of the row. */
export function RecordRow({
  leading,
  title,
  badge,
  description,
  actions,
  className,
  children,
  ...props
}: Omit<ComponentProps<"li">, "title"> & {
  /** Before the text: an avatar, an icon. */
  leading?: ReactNode;
  title: ReactNode;
  /** Beside the title: a status, a type. */
  badge?: ReactNode;
  /** Muted text under the title. */
  description?: ReactNode;
  /** Buttons, a switch, a select; under the text where the row is narrow. */
  actions?: ReactNode;
  /** More about the record, under the row (a warning). */
  children?: ReactNode;
}) {
  return (
    <li
      data-slot="record-row"
      className={cn("flex min-w-0 items-start gap-3 px-(--record-edge) py-3", className)}
      {...props}
    >
      {leading ? (
        <span data-slot="record-row-leading" className="flex min-h-10 shrink-0 items-center">
          {leading}
        </span>
      ) : null}
      <div className="min-w-0 flex-1">
        <div className="flex min-h-10 flex-wrap items-center gap-x-4 gap-y-2">
          <div className="min-w-0 flex-[1_1_11rem]">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span
                data-slot="record-row-title"
                className="min-w-0 break-words font-medium text-sm text-strong leading-snug"
              >
                {title}
              </span>
              {badge}
            </div>
            {description ? (
              <div className="mt-0.5 text-muted-foreground text-sm leading-snug">{description}</div>
            ) : null}
          </div>
          {actions ? (
            <div
              data-slot="record-row-actions"
              className="ml-auto flex max-w-full flex-wrap items-center justify-end gap-2"
            >
              {actions}
            </div>
          ) : null}
        </div>
        {children ? <div className="mt-2">{children}</div> : null}
      </div>
    </li>
  );
}
