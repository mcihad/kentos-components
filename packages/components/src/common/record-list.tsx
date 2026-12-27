import { ChevronRightIcon } from "lucide-react";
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
 * A row that opens the record is one link: `renderLink`. One that only chooses
 * it, such as the place that the map beside the list then shows, is a button:
 * `onSelect` with `selected`. Low rows for a narrow place: `dense`.
 * Sorting, columns or paging: DataTable.
 */

/** A bordered list of `RecordRow`s, for a few records with their actions. */
export function RecordList({
  flush = false,
  dense = false,
  className,
  ...props
}: ComponentProps<"ul"> & {
  /** Without a frame of its own, for a list that fills a titled card edge to edge. */
  flush?: boolean;
  /** Low rows for a narrow place, such as the panel beside a map: a small sign, a name, a number at the end. */
  dense?: boolean;
}) {
  return (
    <ul
      data-slot="record-list"
      data-dense={dense || undefined}
      className={cn(
        "group/records w-full min-w-0 divide-y",
        // The height of the first line, and the room above and below the text: a dense row of one line is hardly higher than
        // a control of the chosen density, and a finger's on a phone.
        dense
          ? "[--record-line:1.25rem] [--record-py:calc((max(var(--control-h-md),2.5rem)-1.25rem)/2)] md:[--record-py:calc((var(--control-h-md)-1rem)/2)]"
          : "[--record-line:2.5rem] [--record-py:0.75rem]",
        flush
          ? "rounded-[inherit] [--record-edge:var(--card-p)]"
          : "overflow-clip rounded-lg border bg-card [--record-edge:--spacing(4)]",
        className,
      )}
      {...props}
    />
  );
}

/** What `renderLink` receives: spread it on the link element (a router link). */
export type RecordLinkProps = {
  className: string;
  children: ReactNode;
  /** Tells the row which link opens the record. */
  "data-row-open": "";
};

// The link or the button fills the row behind its content. A press on a text goes through to it; a button, a switch, or
// another link takes its own. The list cuts off what is drawn around a row, so the ring stands inside, with the corners of
// the list.
const pressedRow = cn(
  "relative isolate first:rounded-t-[inherit] last:rounded-b-[inherit]",
  "transition-colors duration-(--duration-fast) hover:bg-(--table-row-hover) has-[[data-row-open]:active]:bg-(--table-row-hover)",
  "has-[[data-row-open]:focus-visible]:shadow-(--focus-shadow-inset)",
  "[&>*]:pointer-events-none [&_:is(a,button,input,select,textarea,label,summary,[tabindex])]:pointer-events-auto",
);
// Without an outline of its own, as the ring of the row takes its place.
const opener = "outline-none after:absolute after:inset-0 after:-z-1";
// The chosen row, as in the list of an `AuditViewer`: tinted, with a bar at its start.
const chosenRow =
  "relative bg-(--surface-brand-subtle) before:absolute before:inset-y-0 before:left-0 before:w-0.5 before:bg-primary hover:bg-(--surface-brand-subtle) forced-colors:before:bg-[Highlight]";

/** One record: its name, a line about it, and its controls at the end of the row. */
export function RecordRow({
  leading,
  title,
  badge,
  trailing,
  description,
  actions,
  renderLink,
  onSelect,
  selected = false,
  className,
  children,
  ...props
}: Omit<ComponentProps<"li">, "title" | "onSelect"> & {
  /** Before the text: an avatar, an icon; the signs of a `dense` list stand in one column. */
  leading?: ReactNode;
  title: ReactNode;
  /** Beside the title: a status, a type. */
  badge?: ReactNode;
  /** A number at the end of the line of the title: how many there are, how far it is. */
  trailing?: ReactNode;
  /** Muted text under the title. */
  description?: ReactNode;
  /** Buttons, a switch, a select; under the text where the row is narrow. */
  actions?: ReactNode;
  /**
   * Makes the whole row one link to the record: `(props) => <Link to={…} {...props} />`. Its name is the title, which
   * then holds no link of its own; what stands on the row beside it still works.
   */
  renderLink?: (props: RecordLinkProps) => ReactNode;
  /** Makes the whole row one button that chooses the record, such as the place that a map beside the list then shows. */
  onSelect?: () => void;
  /** It is the chosen one. */
  selected?: boolean;
  /** More about the record, under the row (a warning). */
  children?: ReactNode;
}) {
  const name = (
    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
      <span
        data-slot="record-row-title"
        className="min-w-0 break-words font-medium text-sm text-strong leading-snug group-data-dense/records:leading-5"
      >
        {renderLink ? (
          renderLink({ className: opener, children: title, "data-row-open": "" })
        ) : onSelect ? (
          <button
            type="button"
            data-row-open=""
            aria-current={selected || undefined}
            onClick={onSelect}
            className={cn(opener, "text-left")}
          >
            {title}
          </button>
        ) : (
          title
        )}
      </span>
      {badge}
    </div>
  );
  return (
    <li
      data-slot="record-row"
      className={cn(
        "flex min-w-0 items-start gap-3 px-(--record-edge) py-(--record-py) group-data-dense/records:gap-2.5",
        (renderLink || onSelect) && pressedRow,
        selected && chosenRow,
        className,
      )}
      {...props}
    >
      {leading ? (
        <span
          data-slot="record-row-leading"
          className="flex min-h-(--record-line) shrink-0 items-center group-data-dense/records:w-5 group-data-dense/records:justify-center"
        >
          {leading}
        </span>
      ) : null}
      <div className="min-w-0 flex-1">
        <div className="flex min-h-(--record-line) flex-wrap items-center gap-x-4 gap-y-2">
          <div className="min-w-0 flex-[1_1_11rem]">
            {trailing === undefined || trailing === null ? (
              name
            ) : (
              <div className="flex items-baseline justify-between gap-3">
                {name}
                <span
                  data-slot="record-row-trailing"
                  className="shrink-0 text-muted-foreground text-sm tabular leading-snug group-data-dense/records:leading-5"
                >
                  {trailing}
                </span>
              </div>
            )}
            {description ? (
              <div className="mt-0.5 text-muted-foreground text-sm leading-snug group-data-dense/records:text-xs">
                {description}
              </div>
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
      {renderLink ? (
        <span className="-mr-1 flex min-h-(--record-line) shrink-0 items-center text-subtle">
          <ChevronRightIcon aria-hidden className="size-4" />
        </span>
      ) : null}
    </li>
  );
}
