import {
  type ComponentProps,
  type CSSProperties,
  type ReactNode,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { rowsInView, sheetHeadings, sheetPlaces } from "../lib/sheet-layout";
import { cn } from "../lib/utils";
import { Skeleton } from "../ui/skeleton";

/*
 * An official table to read: many narrow columns with lines between them, headings in two levels, such as "Önceki yıl"
 * over "Ödenek" and "Harcama", and sums in bold. It fills its box and scrolls in it: the headings stay at the top, the
 * sum at the bottom and the pinned columns at the left. Only the rows in view are drawn, so thousands of them stay quick.
 * A list of records, which people sort, open and choose, is a DataTable; numbers that somebody types an EntryTable.
 *
 *   <SheetTable
 *     caption="Program sınıflandırması"
 *     columns={[
 *       { id: "code", header: "Kod", width: 72, pinned: true },
 *       { id: "name", header: "Açıklama", width: 280, grows: true, pinned: true },
 *       { id: "budget", group: "2026", header: "Ödenek", width: 120, align: "end" },
 *       { id: "spent", group: "2026", header: "Harcama", width: 120, align: "end" },
 *     ]}
 *     rows={[{ id: "2", cells: ["2", "Şehircilik", "1.200.000", "950.000"] }]}
 *     total={{ id: "total", cells: ["", "Toplam", "1.200.000", "950.000"] }}
 *     className="h-[32rem]"
 *   />
 */

export type SheetColumn = {
  id: string;
  header: string;
  /** The heading over this column and its neighbours with the same one. */
  group?: string;
  /**
   * In pixels, because the columns that stay in place stand on the sum of the widths before them. For text of the usual size:
   * whoever reads larger text gets wider columns.
   */
  width: number;
  /** Takes the room that the others leave. One column of a table. */
  grows?: boolean;
  align?: "start" | "center" | "end";
  /**
   * Stays at the left while the others scroll. Only the first ones can. Where they would take the room of the others, only the
   * pinned one that `grows` stays, after the ones before it have slid away; a phone begins with it when they fill its screen.
   */
  pinned?: boolean;
};

export type SheetRow = {
  id: string;
  /** One for each column, an empty text for nothing. When there are fewer, the last one takes the room of the columns that are left. */
  cells: readonly ReactNode[];
  /** `sum` adds up others, `heading` names what stands below it. */
  tone?: "sum" | "heading";
};

/** The height of a row, with one line or with two for its name. All rows have the same, so those out of view need no measuring. */
const lowRow = 32;
const highRow = 44;

/** The size of the text for which an application chooses the widths. */
const usualText = 14;

/** So many rows are drawn all together: a table of a page or two is quick, and the browser finds every word in it. */
const few = 200;

const aligned = { start: "text-start", center: "text-center", end: "text-end tabular" };

const line = "border-(--border-subtle) border-e border-b last:border-e-0";

export function SheetTable({
  caption,
  columns: given,
  rows,
  total,
  loading = false,
  empty = "Gösterilecek satır yok.",
  className,
  ...props
}: Omit<ComponentProps<"section">, "children"> & {
  /** The name of the table for a screen reader. */
  caption: string;
  columns: readonly SheetColumn[];
  rows: readonly SheetRow[];
  /** The sum of all rows, which stays at the bottom. */
  total?: SheetRow;
  /** Grey bars in place of the rows. The headings may stand already. */
  loading?: boolean;
  /** What stands in place of the rows when there are none. */
  empty?: ReactNode;
}) {
  const box = useRef<HTMLElement>(null);
  const [view, setView] = useState({ top: 0, height: 0, width: 0, slid: false, text: usualText });
  const columns =
    view.text === usualText
      ? given
      : given.map((column) => ({ ...column, width: Math.round((column.width * view.text) / usualText) }));
  const { widths, lefts, slides, start, wraps } = sheetPlaces(columns, view.width);
  const rowHeight = wraps ? highRow : lowRow;
  const layout = useRef({ slides, rowHeight });
  layout.current = { slides, rowHeight };
  useLayoutEffect(() => {
    const element = box.current;
    if (!element) return;
    const read = () =>
      setView((now) => {
        const step = 4 * layout.current.rowHeight;
        const next = {
          // A new view only every few rows: the ones around it are drawn already.
          top: Math.floor(element.scrollTop / step) * step,
          height: element.clientHeight,
          width: element.clientWidth,
          slid: element.scrollLeft > layout.current.slides,
          text: Number.parseFloat(getComputedStyle(element).fontSize),
        };
        return Object.entries(next).every(([key, value]) => now[key as keyof typeof now] === value)
          ? now
          : next;
      });
    read();
    const resized = new ResizeObserver(read);
    resized.observe(element);
    // Larger text makes the headings higher, although the box keeps its size.
    const head = element.querySelector("thead");
    if (head) resized.observe(head);
    element.addEventListener("scroll", read, { passive: true });
    return () => {
      resized.disconnect();
      element.removeEventListener("scroll", read);
    };
  }, []);

  // Again when the screen is turned, and not when only the rows change.
  useLayoutEffect(() => {
    if (box.current && start > 0) box.current.scrollLeft = start;
  }, [start]);

  const lastPinned = lefts.findLastIndex((left) => left !== undefined);
  const headings = sheetHeadings(columns);
  const hasGroups = columns.some(({ group }) => group !== undefined);
  const { from, to } =
    rows.length <= few || view.height === 0
      ? { from: 0, to: Math.min(rows.length, few) }
      : rowsInView({ top: view.top, height: view.height, rowHeight, count: rows.length });

  /** What a cell of a column has in every row: its side, and its place when it stays. */
  const placeOf = (at: number): { className: string; style?: CSSProperties } => {
    const left = lefts[at];
    return {
      className: cn(
        left !== undefined && "sticky z-[1]",
        at === lastPinned && view.slid && "shadow-[6px_0_8px_-6px_rgb(0_0_0/0.18)]",
      ),
      style: left === undefined ? undefined : { insetInlineStart: left },
    };
  };
  /** Whether the name of a row has two lines for the room that it lacks. */
  const isName = (at: number) => wraps && lefts[at] !== undefined;
  const rowOf = ({ id, cells, tone }: SheetRow, at: number) => (
    <tr
      key={id}
      aria-rowindex={at + (hasGroups ? 3 : 2)}
      data-tone={tone}
      className={cn("group/row", tone && "font-semibold text-strong")}
      style={{ height: rowHeight }}
    >
      {columns.slice(0, cells.length).map((column, index) => {
        const span = index === cells.length - 1 ? columns.length - index : 1;
        // A cell over several columns is wider than the box, so its words stay in view instead of the cell.
        const place = span > 1 ? undefined : placeOf(index);
        const cell = cells[index];
        return (
          <td
            key={column.id}
            colSpan={span > 1 ? span : undefined}
            title={typeof cell === "string" && column.align !== "end" ? cell || undefined : undefined}
            className={cn(
              line,
              // Clipped here, the cell would be the box in which its words stay, and they would slide away with it.
              span > 1 ? "text-start" : cn(!isName(index) && "truncate", aligned[column.align ?? "start"]),
              "bg-card group-hover/row:bg-(--table-row-hover)",
              roomOf(column),
              tone === "heading" && "bg-(--surface-sunken)",
              place?.className,
            )}
            style={place?.style}
          >
            {span > 1 ? (
              <div
                className="sticky w-fit truncate"
                style={{
                  insetInlineStart: (lefts[index] ?? 0) + 8,
                  maxWidth: view.width ? view.width - (lefts[index] ?? 0) - 24 : undefined,
                }}
              >
                {cell}
              </div>
            ) : isName(index) ? (
              // Only where every row is drawn may one be higher than the others.
              <div className={cn("[overflow-wrap:anywhere]", rows.length > few && "line-clamp-2")}>
                {cell}
              </div>
            ) : (
              cell
            )}
          </td>
        );
      })}
    </tr>
  );

  return (
    <section
      ref={box}
      aria-label={caption}
      aria-busy={loading || undefined}
      data-slot="table-container"
      // biome-ignore lint/a11y/noNoninteractiveTabindex: the keyboard scrolls the box, which has nothing else to focus.
      tabIndex={0}
      className={cn(
        "relative overflow-auto overscroll-contain bg-card text-sm outline-none focus-visible:shadow-(--focus-shadow)",
        className,
      )}
      {...props}
    >
      <table
        data-slot="sheet-table"
        aria-label={caption}
        aria-rowcount={rows.length + (hasGroups ? 2 : 1) + (total ? 1 : 0)}
        className="w-full table-fixed border-separate border-spacing-0"
        style={{ minWidth: widths.reduce((sum, width) => sum + width, 0) }}
      >
        <colgroup>
          {columns.map(({ id, grows }, at) => (
            // Before the view is measured the browser gives the room that is left to one column.
            <col key={id} style={grows && view.width === 0 ? undefined : { width: widths[at] }} />
          ))}
        </colgroup>
        <thead className="sticky top-0 z-[2]">
          <tr>
            {headings.map(({ from: first, span, group }) => {
              const column = columns[first] as SheetColumn;
              const place = placeOf(first);
              const last = placeOf(first + span - 1);
              return (
                <th
                  key={column.id}
                  scope={group === undefined ? "col" : "colgroup"}
                  colSpan={span > 1 ? span : undefined}
                  rowSpan={group === undefined && hasGroups ? 2 : undefined}
                  className={cn(
                    headClass,
                    group === undefined && sideOf(column),
                    group === undefined && roomOf(column),
                    place.className,
                    last.className,
                  )}
                  style={place.style}
                >
                  {group ?? column.header}
                </th>
              );
            })}
          </tr>
          {hasGroups ? (
            <tr>
              {columns.map((column, at) => {
                if (column.group === undefined) return null;
                const place = placeOf(at);
                return (
                  <th
                    key={column.id}
                    scope="col"
                    className={cn(headClass, sideOf(column), roomOf(column), place.className)}
                    style={place.style}
                  >
                    {column.header}
                  </th>
                );
              })}
            </tr>
          ) : null}
        </thead>
        <tbody>
          {loading ? (
            <Waiting columns={columns} />
          ) : (
            <>
              {from > 0 ? (
                <tr aria-hidden style={{ height: from * rowHeight }}>
                  <td colSpan={columns.length} />
                </tr>
              ) : null}
              {rows.slice(from, to).map((row, at) => rowOf(row, from + at))}
              {to < rows.length ? (
                <tr aria-hidden style={{ height: (rows.length - to) * rowHeight }}>
                  <td colSpan={columns.length} />
                </tr>
              ) : null}
            </>
          )}
        </tbody>
        {total && !loading && rows.length > 0 ? (
          <tfoot className="sticky bottom-0 z-[2] [&_td]:border-t [&_td]:border-t-(--border-default) [&_td]:bg-(--table-header-bg)">
            {rowOf({ tone: "sum", ...total }, rows.length)}
          </tfoot>
        ) : null}
      </table>
      {!loading && rows.length === 0 ? (
        // As wide as what is in view, so the words do not slide away with the columns.
        <div
          className="sticky start-0 grid min-h-40 place-items-center p-6 text-center text-muted-foreground text-sm"
          style={{ width: view.width || undefined }}
        >
          {empty}
        </div>
      ) : null}
    </section>
  );
}

const headClass = cn(
  line,
  "h-8 border-b-(--border-default) bg-(--table-header-bg) px-2 py-1.5 text-center align-middle font-medium text-muted-foreground text-xs leading-tight [overflow-wrap:anywhere]",
);

/** What stands in the middle of a narrow column, such as a code, keeps clear of its lines anyway. */
const roomOf = ({ align }: SheetColumn) => (align === "center" ? "px-1" : "px-2");

/** A name stands over its texts, and everything else in the middle of its column. */
const sideOf = ({ align = "start" }: SheetColumn) => (align === "start" ? "text-start" : undefined);

function Waiting({ columns }: { columns: readonly SheetColumn[] }) {
  return Array.from({ length: 8 }, (_, row) => (
    // biome-ignore lint/suspicious/noArrayIndexKey: the bars are all the same.
    <tr key={row} aria-hidden style={{ height: lowRow }}>
      {columns.map(({ id }) => (
        <td key={id} className={cn(line, "px-2")}>
          <Skeleton className="h-3 w-full" />
        </td>
      ))}
    </tr>
  ));
}
