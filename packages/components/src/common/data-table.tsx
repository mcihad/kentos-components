import {
  ArrowDownIcon,
  ArrowUpDownIcon,
  ArrowUpIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  Columns3Icon,
  InboxIcon,
  RotateCcwIcon,
} from "lucide-react";
import {
  type CSSProperties,
  Fragment,
  type MouseEvent,
  type ReactNode,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { formatNumber } from "../lib/format";
import { compareText } from "../lib/search";
import type { TableFileValue } from "../lib/table-file";
import { useIsMobile } from "../lib/use-mobile";
import { cn } from "../lib/utils";
import { Button } from "../ui/button";
import { Skeleton } from "../ui/skeleton";
import { ActionMenu, type MenuEntry } from "./action-menu";
import { OverflowTip } from "./overflow-tip";
import { Pagination, type PaginationProps } from "./pagination";
import { EmptyState } from "./states";
import { tdClass, thClass, trClass } from "./table";
import {
  TableExport,
  type TableExportHandler,
  type TableExportLoad,
  type TableExportScope,
} from "./table-export";

/*
 * A plain table for showing records, not a spreadsheet: sortable columns,
 * a column chooser, pagination, loading and empty states, row clicks, and a
 * card list on phones. Sorting and paging run in the browser, or on the
 * server with `manual` (the table then only reports what the user asked for).
 * A cell is one line, a long text whole under the pointer, and the footer
 * saves the records as a file.
 *
 *   <DataTable
 *     columns={[
 *       { id: "name", header: "Ad", value: (p) => p.name, sortable: true },
 *       { id: "events", header: "Olay", value: (p) => p.events, align: "end", sortable: true,
 *         cell: (p) => formatNumber(p.events) },
 *     ]}
 *     rows={projects}
 *     getRowId={(p) => p.id}
 *     pageSize={20}
 *     columnsStorageKey="projects-columns"
 *   />
 */

export type SortValue = string | number | bigint | Date | boolean | null | undefined;

/** The active sort: a column id and direction, or null for the data's own order. */
export type SortState = { id: string; desc: boolean } | null;

export type DataColumn<T> = {
  id: string;
  /** Header text; also the name in the column chooser and on phone cards. */
  header: string;
  /** What the column holds, for sorting and the default cell. */
  value?: (row: T) => SortValue;
  /** Custom cell; defaults to the value as text. */
  cell?: (row: T) => ReactNode;
  /**
   * What a saved file holds, when it is not the `value`, such as the word of a status whose `value` is its rank; null
   * leaves the column out of the file.
   */
  exportValue?: ((row: T) => TableFileValue) | null;
  sortable?: boolean;
  /** Numbers and dates read best aligned to the end. */
  align?: "start" | "center" | "end";
  /** CSS width, e.g. "8rem" or "20%". */
  width?: string;
  /** The least room its long texts get when the table is narrow (default "12rem"), such as more for a name that people pick by. */
  minWidth?: string;
  /** Whether the user may hide it (default true). */
  hideable?: boolean;
  /** Hidden until the user shows it. */
  hidden?: boolean;
  /**
   * Lets a long text run over several lines (desktop). By default a cell is one line: a text longer
   * than its column ends in "…" and shows in full under the pointer.
   */
  wrap?: boolean;
  /**
   * Where the column goes on phone cards: the title; a muted line under it
   * (subtitle); beside the title, e.g. a status badge or a code (trailing);
   * before everything at the row's start, e.g. a check box or an avatar
   * (leading); a labelled detail (default); a row of buttons under the card,
   * without a label (actions); or left out.
   */
  mobile?: MobileRole;
  className?: string;
};

/** What `renderLink` receives: spread it on the link element (a router link). */
export type RowLinkProps = {
  className: string;
  children: ReactNode;
  /** Tells the table which link opens the row. */
  "data-row-open": "";
};

export type MobileRole = "title" | "subtitle" | "trailing" | "leading" | "detail" | "actions" | "hidden";

/** How the columns lay out on a phone card (see DataColumn.mobile). */
export function mobileLayout<T>(columns: readonly DataColumn<T>[]) {
  const role = (c: DataColumn<T>): MobileRole => c.mobile ?? "detail";
  const title = columns.find((c) => role(c) === "title") ?? columns.find((c) => role(c) === "detail");
  const of = (r: MobileRole) => columns.filter((c) => c !== title && role(c) === r);
  return {
    title,
    subtitles: of("subtitle"),
    leading: of("leading"),
    trailing: of("trailing"),
    details: of("detail"),
    actions: of("actions"),
  };
}

/** Where a row of a tree table stands: how deep, whether rows hang below it, and whether they show. */
export type TreeRowInfo = { depth: number; branch: boolean; open: boolean };

/**
 * The rows of a tree in the order a tree table draws them: each row, then the rows below it while it is
 * expanded ("all" for every row). `order` arranges the rows of each level (the table's sort).
 */
export function treeRows<T>(
  rows: readonly T[],
  getSubRows: (row: T) => readonly T[] | undefined,
  getRowId: (row: T) => string,
  expanded: ReadonlySet<string> | "all",
  order: (rows: readonly T[]) => readonly T[] = (level) => level,
  depth = 0,
): { row: T; id: string; info: TreeRowInfo }[] {
  return order(rows).flatMap((row) => {
    const id = getRowId(row);
    const below = getSubRows(row) ?? [];
    const branch = below.length > 0;
    const open = branch && (expanded === "all" || expanded.has(id));
    const self = { row, id, info: { depth, branch, open } };
    return open ? [self, ...treeRows(below, getSubRows, getRowId, expanded, order, depth + 1)] : [self];
  });
}

/** How many rows a tree has on all its levels. */
export function countTreeRows<T>(
  rows: readonly T[],
  getSubRows: (row: T) => readonly T[] | undefined,
): number {
  return rows.reduce((sum, row) => sum + 1 + countTreeRows(getSubRows(row) ?? [], getSubRows), 0);
}

/** How a table saves its records as a file, for `exportable`. */
export type DataTableExport<T> = {
  /** The name of the file, without the day and the ending that it gets; the caption by default. */
  fileName?: string;
  /**
   * Loads every record of a list whose table has only a page of them (`manual`), with the same search,
   * filters and sort. Without it such a table saves the rows on the screen. Of a tree whose branches
   * load when they open it brings the records alone, and the file has no levels.
   */
  loadAll?: (load: TableExportLoad) => Promise<readonly T[]>;
  /** Columns that only the file has, before those of the table: what the screen shows by the place of a row. */
  columns?: readonly { header: string; value: (row: T) => TableFileValue }[];
  /** The most records that `loadAll` brings into one file. */
  maxRows?: number;
  /** Runs before the file is saved, in place of the handler of `TableExportProvider`. */
  onExport?: TableExportHandler;
};

/** What the rows of a tree table need to draw their place in it. */
type TreeDraw = {
  info: ReadonlyMap<string, TreeRowInfo>;
  toggle: (id: string, open: boolean) => void;
  togglesBranches: boolean;
  label: string;
};

function compare(a: SortValue, b: SortValue): number {
  if (a === b) return 0;
  if (a === null || a === undefined) return 1;
  if (b === null || b === undefined) return -1;
  if (a instanceof Date && b instanceof Date) return a.getTime() - b.getTime();
  if (typeof a === "bigint" || typeof b === "bigint") {
    const x = BigInt(a as bigint);
    const y = BigInt(b as bigint);
    return x < y ? -1 : x > y ? 1 : 0;
  }
  if (typeof a === "number" && typeof b === "number") return a - b;
  if (typeof a === "boolean" && typeof b === "boolean") return Number(a) - Number(b);
  return compareText(String(a), String(b));
}

function isEmpty(v: SortValue): boolean {
  return v === null || v === undefined || v === "";
}

function display(v: SortValue): ReactNode {
  if (v === null || v === undefined || v === "") return <span className="text-subtle">—</span>;
  if (v instanceof Date) return v.toLocaleString("tr-TR");
  if (typeof v === "boolean") return v ? "Evet" : "Hayır";
  return String(v);
}

function readHidden(key: string | undefined): string[] | null {
  if (!key) return null;
  try {
    const raw = localStorage.getItem(key);
    const v: unknown = raw ? JSON.parse(raw) : null;
    return Array.isArray(v) && v.every((x) => typeof x === "string") ? v : null;
  } catch {
    return null;
  }
}

const alignClass = { start: "text-left", center: "text-center", end: "text-right" } as const;

export type DataTableProps<T> = {
  columns: readonly DataColumn<T>[];
  rows: readonly T[];
  getRowId: (row: T) => string;
  /** What the table lists, for screen readers ("Projeler"). */
  caption?: string;
  /** Controlled sort; pair with onSortChange. */
  sort?: SortState;
  defaultSort?: SortState;
  onSortChange?: (sort: SortState) => void;
  /**
   * Server mode: rows arrive sorted and paged; the table does neither and
   * reports the user's choices through onSortChange and `pagination`.
   */
  manual?: boolean;
  /** Browser paging: rows per page (with pageSizes to let the user choose). */
  pageSize?: number;
  pageSizes?: readonly number[];
  /** Server paging: props for the Pagination under the table. */
  pagination?: PaginationProps;
  /**
   * Server lists read by cursor, which know whether more follows but not how
   * much: a button under the rows calls this. Leave it out on the last page.
   */
  onLoadMore?: () => void;
  /** The rows asked for with onLoadMore are on their way. */
  loadingMore?: boolean;
  /** Noun for the pagination summary and the "more" button ("proje"). */
  itemLabel?: string;
  /** First load: skeleton rows instead of the table body. */
  loading?: boolean;
  /** A new page or sort is loading: the rows dim and the controls wait. */
  refreshing?: boolean;
  /** Shown instead of the rows when there are none. */
  empty?: ReactNode;
  /** Shown instead of the table when loading failed. */
  error?: ReactNode;
  /** localStorage key remembering which columns the user hid. */
  columnsStorageKey?: string;
  /**
   * Controls in a row above the table (search, filters). A page usually puts them in the `filters` of
   * its `PageWrapper` instead, so the table only shows the rows.
   */
  toolbar?: ReactNode;
  /**
   * A narrow first column (desktop only; default on, off with `flush`, so the first column there lines
   * up with the card's title): its header holds the column chooser, and a mark in it shows the row
   * under the pointer or the focus when rows open something, and the current row. It is left out when
   * it would hold nothing. Turned off, the chooser goes back to the toolbar row.
   */
  indicator?: boolean;
  /**
   * The number of rows under a table without pages ("14 departman"), where it is the whole list. Leave
   * it off under a part of a list, such as the first ten. A pager counts by itself.
   */
  count?: boolean;
  /**
   * "Dışa aktar" in the footer (default on): saves the rows on the screen, or all that the list holds,
   * as an Excel, OpenOffice, CSV or text file with the columns that show. An object says how to load the
   * rest of a server's list; false where the rows are only for picking.
   */
  exportable?: boolean | DataTableExport<T>;
  /**
   * Tree rows: the rows under a row, drawn indented below it while it is expanded, with a toggle in the
   * first column. Sorting orders each level, browser paging counts the top rows, and the count all rows.
   */
  getSubRows?: (row: T) => readonly T[] | undefined;
  /** Controlled: the ids of the expanded rows; pair with onExpandedChange. */
  expanded?: readonly string[];
  defaultExpanded?: readonly string[];
  onExpandedChange?: (expanded: string[]) => void;
  /**
   * A click on a row with rows below it opens and closes them, and `onRowClick` is for the others: folders and what is
   * in them. Without it a branch opens as any row does, and only its toggle shows what is below.
   */
  togglesBranches?: boolean;
  /** The name of the toggle that shows the rows under a row, for screen readers ("Alt departmanlar"). */
  subRowsLabel?: string;
  /** The row that a panel beside the table shows: marked, and announced as the current one. */
  selectedRowId?: string | null;
  onRowClick?: (row: T) => void;
  /**
   * Rows that open a page: draws the row's title as a real link (the router's),
   * so it opens in a new tab and shows its address. The whole row follows it;
   * use it instead of onRowClick.
   */
  renderLink?: (row: T, props: RowLinkProps) => ReactNode;
  rowClassName?: (row: T) => string | undefined;
  /**
   * CSS max height (e.g. "32rem", "60svh"): the rows scroll inside the table
   * and the header row stays in place. Phones ignore it: the list scrolls
   * with the page.
   */
  maxHeight?: string;
  /**
   * The table fills its parent's height (a dialog, a panel; the parent needs a
   * height): toolbar and footer stay in place, the rows scroll between them
   * under a fixed header row. Phones ignore it: the list scrolls in its parent.
   */
  fill?: boolean;
  /** Without its own card frame, for a table that fills a titled card edge to edge. */
  flush?: boolean;
  /** Keeps the first column in place while a wide table scrolls sideways (default true). */
  freezeFirstColumn?: boolean;
  /**
   * Phones: a chevron at the end of a clickable row (default true). Turn it off
   * where a tap picks the row instead of opening something.
   */
  mobileChevron?: boolean;
  /** Fields a phone row shows before "N alan daha" (default 6). */
  mobileDetails?: number;
  /** Phones: leave a field without a value out of its row instead of showing a dash (default false). */
  mobileSkipEmpty?: boolean;
  /** Forces the phone (true) or desktop (false) layout. */
  mobile?: boolean;
  className?: string;
};

export function DataTable<T>({
  columns,
  rows,
  getRowId,
  caption,
  sort: sortProp,
  defaultSort = null,
  onSortChange,
  manual = false,
  pageSize,
  pageSizes,
  pagination,
  onLoadMore,
  loadingMore = false,
  itemLabel,
  loading = false,
  refreshing = false,
  empty,
  error,
  columnsStorageKey,
  toolbar,
  indicator,
  count = false,
  exportable = true,
  getSubRows,
  expanded: expandedProp,
  defaultExpanded = [],
  onExpandedChange,
  togglesBranches = false,
  subRowsLabel = "Alt satırlar",
  selectedRowId = null,
  onRowClick,
  renderLink,
  rowClassName,
  maxHeight,
  fill = false,
  flush = false,
  freezeFirstColumn = true,
  mobileChevron = true,
  mobileDetails = 6,
  mobileSkipEmpty = false,
  mobile,
  className,
}: DataTableProps<T>) {
  const isMobile = useIsMobile(mobile);
  const [innerSort, setInnerSort] = useState<SortState>(defaultSort);
  const sort = sortProp !== undefined ? sortProp : innerSort;
  const defaults = useMemo(() => columns.filter((c) => c.hidden).map((c) => c.id), [columns]);
  const [hidden, setHidden] = useState<string[]>(() => readHidden(columnsStorageKey) ?? defaults);
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(pageSize ?? 20);

  const saveHidden = (next: string[]) => {
    setHidden(next);
    if (!columnsStorageKey) return;
    try {
      localStorage.setItem(columnsStorageKey, JSON.stringify(next));
    } catch {
      // Not remembered; still applied.
    }
  };

  const visible = columns.filter((c) => !hidden.includes(c.id));
  const hideable = columns.filter((c) => c.hideable !== false);

  const setSort = (next: SortState) => {
    if (sortProp === undefined) setInnerSort(next);
    onSortChange?.(next);
    if (!manual) setPage(1);
  };
  // Click cycle: ascending, descending, back to the data's order.
  const cycle = (id: string) => {
    if (!sort || sort.id !== id) setSort({ id, desc: false });
    else if (!sort.desc) setSort({ id, desc: true });
    else setSort(null);
  };

  const order = useMemo(() => {
    const get = manual || !sort ? undefined : columns.find((c) => c.id === sort.id)?.value;
    if (!get) return (level: readonly T[]) => level;
    return (level: readonly T[]) => {
      const out = [...level].sort((a, b) => compare(get(a), get(b)));
      return sort?.desc ? out.reverse() : out;
    };
  }, [sort, manual, columns]);
  const sorted = useMemo(() => order(rows), [rows, order]);

  const [innerExpanded, setInnerExpanded] = useState<readonly string[]>(defaultExpanded);
  const expandedIds = expandedProp ?? innerExpanded;
  const toggleRow = (id: string, open: boolean) => {
    const next = open ? [...expandedIds.filter((e) => e !== id), id] : expandedIds.filter((e) => e !== id);
    if (expandedProp === undefined) setInnerExpanded(next);
    onExpandedChange?.(next);
  };

  const clientPaging = !manual && pageSize !== undefined;
  const pageCount = clientPaging ? Math.max(1, Math.ceil(sorted.length / size)) : 1;
  // Keep the page in range when the data shrinks (filtering).
  useEffect(() => {
    if (clientPaging && page > pageCount) setPage(pageCount);
  }, [clientPaging, page, pageCount]);
  // Phones grow one list instead of turning pages: "N daha göster" adds the next page under the rows
  // already read. The list starts over when the sort or the number of rows changes.
  const [phoneCount, setPhoneCount] = useState(size);
  // biome-ignore lint/correctness/useExhaustiveDependencies: these are the moments the list starts over.
  useEffect(() => setPhoneCount(size), [size, sort, sorted.length]);
  const phoneGrows = clientPaging && isMobile;
  const shown = phoneGrows
    ? sorted.slice(0, phoneCount)
    : clientPaging
      ? sorted.slice((page - 1) * size, page * size)
      : sorted;
  // A tree draws the rows under each expanded row after it; the sort orders every level, the paging the top.
  const flat = useMemo(
    () => (getSubRows ? treeRows(shown, getSubRows, getRowId, new Set(expandedIds), order) : undefined),
    [shown, getSubRows, getRowId, expandedIds, order],
  );
  const drawn = flat ? flat.map((entry) => entry.row) : shown;
  const tree: TreeDraw | undefined = flat
    ? {
        info: new Map(flat.map((entry) => [entry.id, entry.info])),
        toggle: toggleRow,
        label: subRowsLabel,
        togglesBranches,
      }
    : undefined;
  const noun = itemLabel ?? "kayıt";
  const total = manual ? pagination?.total : getSubRows ? countTreeRows(sorted, getSubRows) : sorted.length;

  // What stands under the rows: a pager or the count of the rows, or the button that adds rows, in the middle.
  let footer: ReactNode = null;
  let more: ReactNode = null;
  // In a narrow card, or with large text, the words of the button take two lines.
  const moreClass =
    "h-auto min-h-[max(var(--control-h-md),2.5rem)] shrink whitespace-normal text-balance py-1 md:h-auto md:min-h-(--control-h-md)";
  const turns =
    !!pagination &&
    (pagination.page > 1 ||
      (pagination.total === undefined
        ? pagination.hasNextPage
        : pagination.total > pagination.page * pagination.pageSize));
  if (phoneGrows) {
    const rest = sorted.length - shown.length;
    more =
      rest > 0 ? (
        <Button variant="ghost" className={moreClass} onClick={() => setPhoneCount((n) => n + size)}>
          <ChevronDownIcon />
          {formatNumber(Math.min(size, rest))} {noun} daha göster
        </Button>
      ) : null;
  } else if (clientPaging && sorted.length > 0) {
    // With no rows the empty state speaks: "Kayıt yok" under it would say it twice, and under the
    // skeleton of a first load it would not be true.
    footer = (
      <Pagination
        page={page}
        onPageChange={setPage}
        pageSize={size}
        pageSizes={pageSizes}
        onPageSizeChange={(s) => {
          setSize(s);
          setPage(1);
        }}
        total={sorted.length}
        itemLabel={itemLabel}
      />
    );
  } else if (pagination && pagination.total !== 0) {
    // A phone keeps the pagination to one line, whatever the numbers: its list counts the records
    // above the rows, and the page size is a desktop choice.
    footer = (
      <Pagination
        itemLabel={itemLabel}
        disabled={refreshing}
        {...pagination}
        {...(isMobile ? { pageSizes: undefined, compact: true, summary: false } : {})}
      />
    );
  } else if (onLoadMore && shown.length > 0) {
    more = (
      <Button
        variant="ghost"
        className={moreClass}
        loading={loadingMore}
        loadingText="Yükleniyor…"
        onClick={onLoadMore}
      >
        <ChevronDownIcon />
        Daha fazla {noun} göster
      </Button>
    );
  } else if (count && !isMobile && !loading && total !== undefined && total > 0) {
    // The count stands under the rows, where a pager would give it; a phone's list counts above.
    footer = (
      <p data-slot="data-table-count" className="text-muted-foreground text-sm tabular">
        {formatNumber(total)} {noun}
      </p>
    );
  }

  // What a file holds: its own columns, those on the screen that have a value, and, of a tree, the level of each row.
  const saving = exportable === true ? {} : exportable;
  const fields = [
    ...(saving ? (saving.columns ?? []) : []).map(({ header, value }) => ({ header, get: value })),
    ...visible.flatMap((c) => {
      const get = c.exportValue === undefined ? c.value : c.exportValue;
      return get ? [{ header: c.header, get }] : [];
    }),
  ];
  const valuesOf = (list: readonly T[]) => list.map((row) => fields.map((field) => field.get(row)));
  const treeValuesOf = (list: NonNullable<typeof flat>) =>
    list.map(({ row, info }) => [info.depth + 1, ...fields.map((field) => field.get(row))]);
  const whole = !manual
    ? drawn.length === total
    : pagination
      ? pagination.total !== undefined
        ? drawn.length >= pagination.total
        : pagination.page === 1 && !pagination.hasNextPage
      : !onLoadMore;
  const shownScope: TableExportScope = {
    id: whole ? "all" : "shown",
    label: whole ? "Tüm kayıtlar" : (clientPaging && !isMobile) || pagination ? "Bu sayfa" : "Görünenler",
    count: drawn.length,
    rows: () => (flat ? treeValuesOf(flat) : valuesOf(drawn)),
  };
  const loadAll = saving ? saving.loadAll : undefined;
  // The branches of a server's tree load when they open, so what is on the screen is never the whole of it.
  const treeScope: TableExportScope | null =
    getSubRows && manual && saving && loadAll
      ? {
          id: "all",
          label: "Tüm kayıtlar",
          limit: saving.maxRows,
          rows: async (load) => valuesOf(await loadAll(load)),
        }
      : null;
  const allScope: TableExportScope | null =
    whole || (manual && !loadAll)
      ? null
      : {
          id: "all",
          label: "Tüm sonuçlar",
          count: total,
          limit: saving && loadAll ? saving.maxRows : undefined,
          rows: async (load) =>
            manual && loadAll
              ? valuesOf(await loadAll(load))
              : getSubRows
                ? treeValuesOf(treeRows(sorted, getSubRows, getRowId, "all", order))
                : valuesOf(sorted),
        };
  const exporter =
    saving && fields.length > 0 && !loading && drawn.length > 0 ? (
      <TableExport
        title={caption ?? "Tablo"}
        fileName={saving.fileName}
        columns={[...(getSubRows && !treeScope ? ["Düzey"] : []), ...fields.map((field) => field.header)]}
        scopes={treeScope ? [treeScope] : allScope ? [shownScope, allScope] : [shownScope]}
        onExport={saving.onExport}
        disabled={refreshing}
        // Beside the arrows of a pager or the button that adds rows, a phone keeps the icon.
        iconOnly={isMobile && (turns || more !== null)}
        mobile={mobile}
      />
    ) : null;

  // A dropdown on desktop, a bottom sheet on phones (ActionMenu).
  const columnEntries: MenuEntry[] = [
    { type: "label", label: "Gösterilen sütunlar" },
    ...hideable.map((c): MenuEntry => {
      const on = !hidden.includes(c.id);
      return {
        type: "checkbox",
        label: c.header,
        checked: on,
        // At least one column stays.
        disabled: on && visible.length === 1,
        onCheckedChange: (v) => saveHidden(v ? hidden.filter((h) => h !== c.id) : [...hidden, c.id]),
      };
    }),
    { type: "separator" },
    { label: "Varsayılana dön", icon: RotateCcwIcon, onSelect: () => saveHidden(defaults) },
  ];
  // Phones show each row as a card whose fields the columns' `mobile` roles already choose, so the
  // chooser would spend a whole toolbar row on a setting the card barely shows. A choice made on a
  // wider screen still applies here.
  // Columns that the user hid; a stored id of a column that no longer exists does not count.
  const hiddenCount = columns.length - visible.length;
  const hasChooser = hideable.length > 1 && !isMobile;
  const opens = !!onRowClick || !!renderLink;
  // The indicator column is drawn only when it holds something: the chooser, or the mark of a row.
  const inColumn = (indicator ?? !flush) && !isMobile && (hasChooser || opens || selectedRowId !== null);
  const chooser = hasChooser ? (
    <ActionMenu
      entries={columnEntries}
      title="Gösterilen sütunlar"
      mobile={mobile}
      contentClassName="min-w-52"
    >
      {inColumn ? (
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label={hiddenCount ? `Sütunlar, ${formatNumber(hiddenCount)} gizli` : "Sütunlar"}
          title="Sütunlar"
          className="relative text-muted-foreground pointer-coarse:size-9"
        >
          <Columns3Icon className="size-3.5" />
          {/* A dot says that some columns are hidden. */}
          {hiddenCount ? (
            <span aria-hidden className="absolute top-0.5 right-0.5 size-1.5 rounded-full bg-primary" />
          ) : null}
        </Button>
      ) : (
        <Button variant="ghost" size="sm" className="ml-auto">
          <Columns3Icon />
          Sütunlar
          {hiddenCount ? (
            <span className="rounded-full bg-(--surface-active) px-1.5 text-2xs tabular">
              {`${formatNumber(visible.length)}/${formatNumber(columns.length)}`}
            </span>
          ) : null}
        </Button>
      )}
    </ActionMenu>
  ) : null;
  const toolbarChooser = inColumn ? null : chooser;

  const emptyNode = empty ?? <EmptyState icon={InboxIcon} title="Kayıt yok" className="py-12" />;
  const skeletonRows = Array.from(
    { length: Math.min(pagination?.pageSize ?? pageSize ?? 5, 8) },
    (_, i) => i,
  );

  const phoneSortable = columns.filter((c) => c.sortable && c.value !== undefined && !hidden.includes(c.id));

  let body: ReactNode;
  if (error) {
    body = <div className="px-4 py-6">{error}</div>;
  } else if (isMobile) {
    body = (
      <MobileList
        columns={visible}
        rows={drawn}
        tree={tree}
        selectedRowId={selectedRowId}
        getRowId={getRowId}
        loading={loading}
        skeletonRows={skeletonRows}
        refreshing={refreshing}
        empty={emptyNode}
        onRowClick={onRowClick}
        renderLink={renderLink}
        rowClassName={rowClassName}
        sort={sort}
        sortable={phoneSortable}
        onSort={setSort}
        // The count earns its bar when there is a sort beside it or rows beyond the ones shown.
        count={
          loading || total === undefined || (phoneSortable.length === 0 && total <= drawn.length)
            ? null
            : `${formatNumber(total)} ${noun}`
        }
        detailLimit={mobileDetails}
        skipEmpty={mobileSkipEmpty}
        chevron={mobileChevron}
      />
    );
  } else {
    body = (
      <WideTable
        columns={visible}
        rows={drawn}
        tree={tree}
        selectedRowId={selectedRowId}
        getRowId={getRowId}
        caption={caption}
        loading={loading}
        skeletonRows={skeletonRows}
        refreshing={refreshing}
        empty={emptyNode}
        onRowClick={onRowClick}
        renderLink={renderLink}
        rowClassName={rowClassName}
        sort={sort}
        onCycle={cycle}
        maxHeight={maxHeight}
        fill={fill}
        freezeFirstColumn={freezeFirstColumn}
        indicator={inColumn}
        indicatorHead={inColumn ? chooser : null}
      />
    );
  }

  const hasFooter = !error && !!(footer || more || exporter);

  return (
    <div
      data-slot="data-table"
      className={cn(
        "min-w-0 overflow-hidden",
        flush ? "[--cell-edge:var(--card-p)]" : "card [--cell-edge:--spacing(4)]",
        fill && !isMobile && "flex h-full min-h-0 flex-col",
        className,
      )}
    >
      {toolbar || toolbarChooser ? (
        // The toolbar gets a slot that grows but never shares a phone's width with the chooser:
        // squeezed beside it, a search field and its filter chips were left half a screen wide.
        // The chooser sits at the end, level with the first row of controls (the search field),
        // however many rows of filters wrap beneath.
        <div className="flex shrink-0 flex-wrap items-start gap-2 border-b px-(--cell-edge) py-2.5">
          {toolbar ? <div className="min-w-0 flex-[1_1_18rem]">{toolbar}</div> : null}
          {toolbarChooser ? (
            <div className="ml-auto flex min-h-[max(var(--control-h-md),2.5rem)] shrink-0 items-center md:min-h-(--control-h-md)">
              {toolbarChooser}
            </div>
          ) : null}
        </div>
      ) : null}
      {body}
      {hasFooter && !isMobile ? (
        // The line above the footer lies over the last pixel of the rows and of the columns that stay in place: if they
        // only met, those columns would cover a part of it on a screen whose scale is no whole number. It is a part of its
        // own, because a text that lies above others loses its sharp edges on an ordinary screen.
        <div aria-hidden className="relative z-[4] -mt-px shrink-0 border-t" />
      ) : null}
      {hasFooter ? (
        // The icon of the export button stands on the line of the text above it.
        <div
          data-slot="data-table-footer"
          className={cn(
            "group/foot shrink-0 items-center gap-2 px-(--cell-edge) py-1.5 has-data-[slot=table-export]:pl-[calc(var(--cell-edge)-0.5rem)]",
            isMobile && "border-t",
            more ? "grid grid-cols-[1fr_auto_1fr]" : "flex",
          )}
        >
          {exporter}
          {/* The line parts the button from the text beside it. */}
          {exporter && footer && !(isMobile && turns) ? (
            <span
              aria-hidden
              className={cn("mr-1 h-4 w-px bg-(--border-default)", isMobile && whileSaving)}
            />
          ) : null}
          {footer ? <div className={cn("min-w-0 flex-1", isMobile && whileSaving)}>{footer}</div> : null}
          {more ? <div className={cn("col-start-2", isMobile && whileSaving)}>{more}</div> : null}
        </div>
      ) : null}
    </div>
  );
}

// The table body cells carry the row rules (not the rows): with separate borders the header and a
// frozen first column can stay in place while the rest scrolls under them.
// --cell-edge is the space at the table's sides: the card's own padding when the table fills one
// (flush), so the first column lines up with the card's title.
const edgeCell = "first:pl-(--cell-edge) last:pr-(--cell-edge)";
// The last row keeps the room of its rule, where the line above the footer lies.
const rowRule = "border-(--border-subtle) border-b [tr:last-child>&]:border-transparent";
const bodyCell = cn(rowRule, tdClass, edgeCell);
const headCell = cn(thClass, "border-(--border-default) border-b bg-(--table-header-bg)");
// The indicator column is as narrow as its button allows, a finger's width on a touch screen; the first
// column starts close after it and, in a table that scrolls sideways, stays in place beside it.
const indicatorWidth = "w-7 min-w-7 pointer-coarse:w-9 pointer-coarse:min-w-9";
const afterIndicator = "left-7 pointer-coarse:left-9";
// The shadow of a column that stays in place, once the others slide under it (data-slid on the box that scrolls).
const slidEdge =
  "[[data-slid]>table>*>tr>&]:shadow-[inset_-1px_0_0_var(--border-default),6px_0_8px_-6px_rgb(0_0_0/0.18)]";
// A cell is one line. No cell asks for more than 28rem, though its column grows with the room there is;
// what is still too long ends in "…".
const oneLine = "max-w-md truncate";
// In a narrow table the columns of long texts give way first, down to their minWidth; then the table scrolls sideways.
const longText = "grid grid-cols-[minmax(var(--cell-min,12rem),max-content)] *:min-w-0";
const isLongText = (value: SortValue) =>
  typeof value === "string" && (value.length > 40 || (value.length > 26 && value.includes(" ")));
const rowLink =
  "inline-block max-w-full truncate rounded-sm align-bottom underline-offset-4 outline-none hover:underline focus-visible:shadow-(--focus-shadow)";

// A phone's footer is one line: the progress of an export takes the place of the pager.
const whileSaving = "group-has-data-saving/foot:hidden";

function content<T>(c: DataColumn<T>, row: T): ReactNode {
  return c.cell ? c.cell(row) : display(c.value?.(row));
}

/** A click anywhere on the row follows its link, with the same keys held (a new tab). */
function followRowLink(e: MouseEvent<HTMLElement>) {
  const link = e.currentTarget.querySelector<HTMLElement>("a[data-row-open]");
  const { ctrlKey, metaKey, shiftKey } = e;
  link?.dispatchEvent(
    new window.MouseEvent("click", { bubbles: true, cancelable: true, ctrlKey, metaKey, shiftKey }),
  );
}

/**
 * Whether a click inside a row was for something else: a link or button in a
 * cell acts on its own (as on phones), and so does a menu or dialog opened
 * from one, whose clicks reach the row only through React.
 */
function fromControl(e: MouseEvent<HTMLElement>): boolean {
  const target = e.target as Element;
  if (!e.currentTarget.contains(target)) return true;
  const control = target.closest("a, button, input, select, textarea, label, summary, [role='button']");
  return control !== null && e.currentTarget.contains(control);
}

// Desktop: the table. The first column names the row (a little stronger than the rest); when the
// table is wider than its box that column stays in place and a hairline shadow marks the edge the
// other columns slide under. With maxHeight the header row stays at the top.
function WideTable<T>({
  columns,
  rows,
  getRowId,
  caption,
  loading,
  skeletonRows,
  refreshing,
  empty,
  onRowClick,
  renderLink,
  rowClassName,
  sort,
  onCycle,
  maxHeight,
  fill,
  freezeFirstColumn,
  indicator,
  indicatorHead,
  tree,
  selectedRowId,
}: {
  columns: DataColumn<T>[];
  rows: readonly T[];
  getRowId: (row: T) => string;
  tree?: TreeDraw;
  selectedRowId: string | null;
  caption?: string;
  loading: boolean;
  skeletonRows: number[];
  refreshing: boolean;
  empty: ReactNode;
  onRowClick?: (row: T) => void;
  renderLink?: (row: T, props: RowLinkProps) => ReactNode;
  rowClassName?: (row: T) => string | undefined;
  sort: SortState;
  onCycle: (id: string) => void;
  maxHeight?: string;
  fill: boolean;
  freezeFirstColumn: boolean;
  indicator: boolean;
  indicatorHead: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  // The rows scroll inside the table: the header row stays at the top.
  const scrollsY = !!maxHeight || fill;
  const [wide, setWide] = useState(false);
  // Freezing only matters (and only costs a row tint under the frozen cell) when the table overflows.
  useLayoutEffect(() => {
    const node = box.current;
    if (!node || !freezeFirstColumn) return;
    const measure = () => setWide(node.scrollWidth > node.clientWidth + 1);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    if (node.firstElementChild) observer.observe(node.firstElementChild);
    return () => observer.disconnect();
  }, [freezeFirstColumn]);
  const frozen = freezeFirstColumn && wide;
  // The first column stays in place after the indicator column, which stays too; the edge's shadow is its.
  const sticky = (first: boolean) =>
    first && frozen ? cn("sticky z-[1]", indicator ? afterIndicator : "left-0", slidEdge) : undefined;
  const opens = !!onRowClick || !!renderLink;
  // The content of a cell; the first column carries the row's link and its place in a tree.
  const cell = (c: DataColumn<T>, row: T, first: boolean) => {
    const text = content(c, row);
    const long = !c.wrap && isLongText(c.value?.(row));
    const place = first ? tree?.info.get(getRowId(row)) : undefined;
    const inner =
      first && renderLink ? (
        renderLink(row, { className: rowLink, children: text, "data-row-open": "" })
      ) : long || place ? (
        <div className={cn(!c.wrap && "truncate")}>{text}</div>
      ) : (
        text
      );
    const placed =
      place && tree ? (
        <TreePlace place={place} label={tree.label} onToggle={(open) => tree.toggle(getRowId(row), open)}>
          {inner}
        </TreePlace>
      ) : (
        inner
      );
    return long ? (
      <div className={longText} style={{ "--cell-min": c.minWidth } as CSSProperties}>
        {placed}
      </div>
    ) : (
      placed
    );
  };
  // The indicator column: no text of its own, no room around it.
  const indicatorCell = cn(indicatorWidth, "p-0 text-center", frozen && "sticky left-0 z-[1]");
  // The classes of a cell are those of its column: worked out once, not again in every row.
  const cellClasses = columns.map((c, index) =>
    cn(
      bodyCell,
      alignClass[c.align ?? "start"],
      // Buttons stand side by side, uncut.
      c.mobile === "actions" ? "whitespace-nowrap" : !c.wrap && oneLine,
      // The first column names the row.
      index === 0 && "font-medium text-strong",
      index === 0 && indicator && "pl-2",
      c.align === "end" && "tabular",
      // A frozen cell is opaque, so it follows the row's hover and focus itself.
      index === 0 &&
        frozen &&
        "bg-card group-hover/row:bg-(--table-row-hover) group-focus-visible/row:bg-(--table-row-hover) group-data-current/row:bg-(--surface-selected)!",
      sticky(index === 0),
      c.className,
    ),
  );
  // With a width for every column, the room that is left goes to the one that names the row, not to all.
  const widths = columns.every((c) => c.width) ? columns.map((c, i) => (i ? c.width : undefined)) : null;

  return (
    <>
      <div
        ref={box}
        className={cn(
          "overflow-x-auto",
          scrollsY && "overflow-y-auto overscroll-contain",
          fill && "min-h-0 flex-1",
        )}
        style={maxHeight && !fill ? { maxHeight } : undefined}
        // On the element, not in the state: a scroll that begins should not draw every row again.
        onScroll={(e) => e.currentTarget.toggleAttribute("data-slid", e.currentTarget.scrollLeft > 0)}
      >
        <table
          className="w-full border-separate border-spacing-0 text-sm"
          aria-busy={loading || refreshing || undefined}
        >
          {caption ? <caption className="sr-only">{caption}</caption> : null}
          <thead className="text-left">
            <tr>
              {indicator ? (
                <th
                  scope="col"
                  data-slot="data-table-indicator"
                  className={cn(
                    headCell,
                    indicatorCell,
                    scrollsY && "sticky top-0 z-[2]",
                    scrollsY && frozen && "z-[3]",
                  )}
                >
                  {indicatorHead ?? <span className="sr-only">Satır</span>}
                </th>
              ) : null}
              {columns.map((c, index) => {
                const active = sort?.id === c.id;
                const ariaSort = active
                  ? sort?.desc
                    ? "descending"
                    : "ascending"
                  : c.sortable
                    ? "none"
                    : undefined;
                const Icon = active ? (sort?.desc ? ArrowDownIcon : ArrowUpIcon) : ArrowUpDownIcon;
                return (
                  <th
                    key={c.id}
                    scope="col"
                    aria-sort={ariaSort}
                    style={{ width: widths ? widths[index] : c.width }}
                    className={cn(
                      headCell,
                      alignClass[c.align ?? "start"],
                      c.sortable ? "p-0" : cn(edgeCell, index === 0 && indicator && "pl-2"),
                      scrollsY && "sticky top-0 z-[2]",
                      sticky(index === 0),
                      scrollsY && index === 0 && frozen && "z-[3]",
                    )}
                  >
                    {c.sortable ? (
                      <button
                        type="button"
                        onClick={() => onCycle(c.id)}
                        disabled={refreshing}
                        className={cn(
                          "group/sort inline-flex h-9 w-full items-center gap-1.5 px-4 outline-none transition-colors duration-(--duration-fast) hover:text-foreground focus-visible:shadow-(--focus-shadow) [th:first-child>&]:pl-(--cell-edge) [th:last-child>&]:pr-(--cell-edge)",
                          index === 0 && indicator && "pl-2",
                          c.align === "end" && "flex-row-reverse",
                          c.align === "center" && "justify-center",
                          active && "text-strong",
                        )}
                      >
                        {c.header}
                        <Icon
                          className={cn(
                            "size-3.5 shrink-0",
                            active
                              ? "text-brand-ink"
                              : "opacity-60 pointer-fine:opacity-0 pointer-fine:group-focus-visible/sort:opacity-60 pointer-fine:group-hover/sort:opacity-60",
                          )}
                        />
                      </button>
                    ) : (
                      // The column of the actions often stands without a word, and is still read out as one.
                      <span className={c.header ? undefined : "sr-only"}>
                        {c.header || (c.mobile === "actions" ? "İşlemler" : "")}
                      </span>
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody
            className={cn(
              "transition-opacity duration-(--duration-base)",
              refreshing && "pointer-events-none opacity-55",
            )}
          >
            {loading
              ? skeletonRows.map((i) => (
                  <tr key={i} className="h-(--row-h)">
                    {indicator ? <td className={cn(rowRule, indicatorCell, frozen && "bg-card")} /> : null}
                    {columns.map((c, index) => (
                      <td
                        key={c.id}
                        className={cn(
                          bodyCell,
                          index === 0 && indicator && "pl-2",
                          sticky(index === 0),
                          frozen && "bg-card",
                        )}
                      >
                        <Skeleton
                          className={cn("h-4", i % 2 ? "w-3/5" : "w-4/5", c.align === "end" && "ml-auto")}
                        />
                      </td>
                    ))}
                  </tr>
                ))
              : rows.map((row) => {
                  const id = getRowId(row);
                  const place = tree?.info.get(id);
                  const togglesHere = !!tree?.togglesBranches && !!place?.branch;
                  const current = selectedRowId === id;
                  return (
                    <tr
                      key={id}
                      aria-current={current || undefined}
                      data-current={current || undefined}
                      // A row link takes the focus itself.
                      tabIndex={onRowClick && !renderLink ? 0 : undefined}
                      onClick={
                        renderLink || onRowClick
                          ? (e) => {
                              if (fromControl(e)) return;
                              if (togglesHere) tree?.toggle(id, !place?.open);
                              else if (renderLink) followRowLink(e);
                              else onRowClick?.(row);
                            }
                          : undefined
                      }
                      onKeyDown={
                        onRowClick || place?.branch
                          ? (e) => {
                              if (e.target !== e.currentTarget) return;
                              if (e.key === "Enter") {
                                if (togglesHere) tree?.toggle(id, !place?.open);
                                else onRowClick?.(row);
                              }
                              // The arrows open and close the rows below, as in a tree.
                              if (place?.branch && (e.key === "ArrowRight" || e.key === "ArrowLeft")) {
                                e.preventDefault();
                                tree?.toggle(id, e.key === "ArrowRight");
                              }
                            }
                          : undefined
                      }
                      className={cn(
                        "group/row",
                        trClass,
                        (onRowClick || renderLink) &&
                          "cursor-pointer outline-none focus-visible:bg-(--table-row-hover)",
                        current && "bg-(--surface-selected) hover:bg-(--surface-selected)",
                        rowClassName?.(row),
                      )}
                    >
                      {indicator ? (
                        <td
                          className={cn(
                            rowRule,
                            indicatorCell,
                            frozen &&
                              "bg-card group-hover/row:bg-(--table-row-hover) group-focus-visible/row:bg-(--table-row-hover) group-data-current/row:bg-(--surface-selected)!",
                          )}
                        >
                          {opens || current ? (
                            // The row the pointer or the focus is on, where a click goes; it stays on the current row.
                            <span
                              aria-hidden
                              className={cn(
                                "mx-auto block h-4 w-1 rounded-full bg-primary transition-[opacity,scale] duration-(--duration-fast) motion-reduce:transition-none",
                                current
                                  ? "scale-y-100 opacity-100"
                                  : "scale-y-50 opacity-0 group-focus-within/row:scale-y-100 group-focus-within/row:opacity-100 group-hover/row:scale-y-100 group-hover/row:opacity-100 group-focus-visible/row:scale-y-100 group-focus-visible/row:opacity-100",
                              )}
                            />
                          ) : null}
                        </td>
                      ) : null}
                      {columns.map((c, index) => (
                        <td key={c.id} className={cellClasses[index]}>
                          {cell(c, row, index === 0)}
                        </td>
                      ))}
                    </tr>
                  );
                })}
          </tbody>
        </table>
        {!loading && rows.length === 0 ? empty : null}
      </div>
      {/* The whole of a cut cell under the pointer; a tap shows it only where it opens nothing else. */}
      <OverflowTip box={box} item="td" tap={!opens} />
    </>
  );
}

// The start of a tree row's first cell: a guide for each level above it, then the toggle of the rows below
// it (or its room on a row without any), then the cell's content.
function TreePlace({
  place,
  label,
  onToggle,
  phone = false,
  children,
}: {
  place: TreeRowInfo;
  label: string;
  onToggle: (open: boolean) => void;
  phone?: boolean;
  children?: ReactNode;
}) {
  const room = phone ? "w-[max(var(--touch-min),1.5rem)]" : "w-6";
  const nameId = useId();
  return (
    <div data-slot="data-table-tree" className="flex min-w-0 items-center">
      {Array.from({ length: place.depth }, (_, level) => (
        <span
          // biome-ignore lint/suspicious/noArrayIndexKey: the levels above a row never move.
          key={level}
          aria-hidden
          className={cn(
            "relative shrink-0 self-stretch",
            // A phone indents less, so that deep rows keep their width.
            phone
              ? "w-4"
              : "-my-(--cell-y) w-6 before:absolute before:inset-y-0 before:left-1/2 before:w-px before:bg-(--border-subtle)",
          )}
        />
      ))}
      {place.branch ? (
        <button
          type="button"
          aria-expanded={place.open}
          // The name of the row and its level, so that the toggles are not a list of equal buttons.
          aria-label={`${label}, düzey ${place.depth + 1}`}
          aria-describedby={nameId}
          onClick={(e) => {
            e.stopPropagation();
            onToggle(!place.open);
          }}
          className={cn(
            room,
            "relative z-[1] inline-flex shrink-0 items-center justify-center self-stretch rounded-sm text-muted-foreground outline-none transition-colors duration-(--duration-fast) hover:text-foreground focus-visible:shadow-(--focus-shadow)",
            // A coarse pointer on a wide screen gets the touch size around the small toggle.
            phone ? "min-h-(--touch-min)" : "h-6 self-center after:absolute after:-inset-2.5",
          )}
        >
          <ChevronRightIcon
            aria-hidden
            className={cn(
              "size-4 transition-transform duration-(--duration-fast) motion-reduce:transition-none",
              place.open && "rotate-90",
            )}
          />
        </button>
      ) : (
        <span aria-hidden className={cn(room, "shrink-0")} />
      )}
      <div id={nameId} className="min-w-0 flex-1 pl-1">
        {children}
      </div>
    </div>
  );
}

// A phone row's title, stretched over the row: tapping anywhere opens it.
const rowOpener =
  "block w-full break-words text-left font-medium text-md text-strong leading-snug outline-none after:absolute after:inset-0";

// Phones: a list in the platform's own manner. Each row leads with its title (a status or code
// beside it, a chevron when it opens something), muted lines under it, then its fields as
// "label value" pairs that flow and wrap, so four fields take two lines instead of four.
// Past `detailLimit` fields the rest fold behind "N alan daha". A bar above the list counts the
// rows and opens the sort sheet. The whole row is the title's button (stretched over the row), so
// buttons inside the row act on their own and a screen reader hears the row by its title.
function MobileList<T>({
  columns,
  rows,
  getRowId,
  loading,
  skeletonRows,
  refreshing,
  empty,
  onRowClick,
  renderLink,
  rowClassName,
  sort,
  sortable,
  onSort,
  count,
  detailLimit,
  skipEmpty,
  chevron,
  tree,
  selectedRowId,
}: {
  columns: DataColumn<T>[];
  rows: readonly T[];
  getRowId: (row: T) => string;
  tree?: TreeDraw;
  selectedRowId: string | null;
  loading: boolean;
  skeletonRows: number[];
  refreshing: boolean;
  empty: ReactNode;
  onRowClick?: (row: T) => void;
  renderLink?: (row: T, props: RowLinkProps) => ReactNode;
  rowClassName?: (row: T) => string | undefined;
  sort: SortState;
  sortable: DataColumn<T>[];
  onSort: (sort: SortState) => void;
  count: string | null;
  detailLimit: number;
  skipEmpty: boolean;
  chevron: boolean;
}) {
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set());
  const { title, subtitles, trailing, leading, details, actions } = mobileLayout(columns);
  const cell = content<T>;
  // A subtitle or trailing column whose value is empty is left out instead
  // of showing a lone dash.
  const filled = (row: T) => (c: DataColumn<T>) => !c.value || !isEmpty(c.value(row));
  // No pointer rests on a cut text here, so only a row that opens its record keeps the texts under its title short.
  const lines = (c: DataColumn<T>) =>
    cn("min-w-0 break-words", (onRowClick || renderLink) && !c.wrap && "line-clamp-2");
  const sortedBy = sortable.find((c) => c.id === sort?.id);
  const SortIcon = sortedBy ? (sort?.desc ? ArrowDownIcon : ArrowUpIcon) : ArrowUpDownIcon;
  const sortEntries: MenuEntry[] = [
    {
      type: "radio",
      label: "Sütun",
      value: sortedBy?.id ?? NO_SORT,
      onValueChange: (id) => onSort(id === NO_SORT ? null : { id, desc: sort?.desc ?? false }),
      options: [
        { value: NO_SORT, label: "Varsayılan sıra" },
        ...sortable.map((c) => ({ value: c.id, label: c.header })),
      ],
    },
    ...(sortedBy
      ? [
          {
            type: "radio",
            label: "Yön",
            value: sort?.desc ? "desc" : "asc",
            onValueChange: (dir: string) => onSort({ id: sortedBy.id, desc: dir === "desc" }),
            options: [
              { value: "asc", label: "Artan", icon: ArrowUpIcon },
              { value: "desc", label: "Azalan", icon: ArrowDownIcon },
            ],
          } satisfies MenuEntry,
        ]
      : []),
  ];
  const toggle = (id: string) =>
    setOpen((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <div>
      {count || sortable.length ? (
        <div className="flex min-h-11 items-center justify-between gap-3 border-b py-1 pr-2 pl-(--cell-edge) text-sm">
          <span className="text-muted-foreground tabular" aria-live="polite">
            {count}
          </span>
          {sortable.length ? (
            <ActionMenu entries={sortEntries} title="Sırala" mobile>
              <Button
                variant="ghost"
                size="sm"
                aria-label={
                  sortedBy ? `Sırala: ${sortedBy.header}, ${sort?.desc ? "azalan" : "artan"}` : "Sırala"
                }
                className={cn("min-w-0", sortedBy && "text-strong")}
              >
                <SortIcon className={cn(sortedBy && "text-brand-ink")} />
                <span className="truncate">{sortedBy ? sortedBy.header : "Sırala"}</span>
              </Button>
            </ActionMenu>
          ) : null}
        </div>
      ) : null}
      {loading ? (
        <ul className="divide-y divide-(--border-subtle)">
          {skeletonRows.map((i) => (
            <li key={i} className="grid gap-3 px-(--cell-edge) py-3.5">
              <Skeleton className="h-4 w-3/5" />
              <Skeleton className="h-3.5 w-4/5" />
            </li>
          ))}
        </ul>
      ) : rows.length === 0 ? (
        empty
      ) : (
        <ul
          className={cn(
            "divide-y divide-(--border-subtle) transition-opacity duration-(--duration-base)",
            refreshing && "pointer-events-none opacity-55",
          )}
        >
          {rows.map((row) => {
            const id = getRowId(row);
            const place = tree?.info.get(id);
            const current = selectedRowId === id;
            const lead = leading.length > 0 || !!place;
            const togglesHere = !!tree?.togglesBranches && !!place?.branch;
            const rowTrailing = trailing.filter(filled(row));
            const rowSubtitles = subtitles.filter(filled(row));
            const expanded = open.has(id);
            const fields = skipEmpty ? details.filter(filled(row)) : details;
            const folded = fields.length - detailLimit;
            const rowDetails = expanded || folded <= 1 ? fields : fields.slice(0, detailLimit);
            const heading = title ? cell(title, row) : null;
            // A row that has nothing to do gets no empty line for it.
            const rowActions = actions
              .map((c) => [c.id, cell(c, row)] as const)
              .filter(([, action]) => action !== null && action !== undefined && action !== false);
            return (
              <li
                key={id}
                aria-current={current || undefined}
                className={cn(
                  "relative px-(--cell-edge) py-3.5",
                  // A leading column (a check box, an avatar, a tree's toggle) runs down the row's start; the
                  // rest stacks beside it.
                  lead ? "flex items-start gap-3" : "grid gap-3",
                  current && "bg-(--surface-selected)",
                  // Links and buttons in any cell rise above the row's stretched button.
                  "[&_a:not([data-row-open])]:relative [&_a:not([data-row-open])]:z-[1] [&_button:not([data-row-open])]:relative [&_button:not([data-row-open])]:z-[1]",
                  onRowClick &&
                    "transition-colors duration-(--duration-fast) has-[[data-row-open]:active]:bg-(--table-row-hover) has-[[data-row-open]:focus-visible]:bg-(--table-row-hover)",
                  rowClassName?.(row),
                )}
              >
                {place && tree ? (
                  <div className="relative z-[1] -my-2.5 -ml-2.5 flex shrink-0 self-stretch">
                    <TreePlace place={place} label={tree.label} onToggle={(o) => tree.toggle(id, o)} phone />
                  </div>
                ) : null}
                {leading.length ? (
                  <div className="relative z-[1] flex shrink-0 items-center gap-2 pt-0.5">
                    {leading.map((c) => (
                      <Fragment key={c.id}>{cell(c, row)}</Fragment>
                    ))}
                  </div>
                ) : null}
                <RowBody stacked={lead}>
                  {/* A branch is one line: its name stands level with its toggle and its actions. */}
                  <div className={cn("flex min-w-0 gap-3", togglesHere ? "items-center" : "items-start")}>
                    <div className="min-w-0 flex-1">
                      {renderLink ? (
                        renderLink(row, { className: rowOpener, children: heading, "data-row-open": "" })
                      ) : onRowClick ? (
                        <button
                          type="button"
                          data-row-open=""
                          aria-expanded={togglesHere ? place?.open : undefined}
                          onClick={() => (togglesHere ? tree?.toggle(id, !place?.open) : onRowClick(row))}
                          className={rowOpener}
                        >
                          {heading}
                        </button>
                      ) : heading !== null ? (
                        <div className="break-words font-medium text-md text-strong leading-snug">
                          {heading}
                        </div>
                      ) : null}
                      {rowSubtitles.length ? (
                        <div className="mt-0.5 grid gap-0.5 text-muted-foreground text-sm">
                          {rowSubtitles.map((c) => (
                            <div key={c.id} className={lines(c)}>
                              {cell(c, row)}
                            </div>
                          ))}
                        </div>
                      ) : null}
                    </div>
                    {rowTrailing.length ? (
                      <div className="relative z-[1] -my-0.5 flex shrink-0 items-center gap-2">
                        {rowTrailing.map((c) => (
                          <Fragment key={c.id}>{cell(c, row)}</Fragment>
                        ))}
                      </div>
                    ) : null}
                    {(onRowClick || renderLink) && chevron && !togglesHere ? (
                      <ChevronRightIcon aria-hidden className="mt-0.5 -mr-1 size-4 shrink-0 text-subtle" />
                    ) : null}
                  </div>
                  {rowDetails.length ? (
                    <dl className="-mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                      {rowDetails.map((c) => (
                        <div key={c.id} className="flex min-w-0 max-w-full items-baseline gap-1.5">
                          <dt className="shrink-0 text-muted-foreground">{c.header}</dt>
                          <dd className={cn(lines(c), c.align === "end" && "tabular")}>{cell(c, row)}</dd>
                        </div>
                      ))}
                    </dl>
                  ) : null}
                  {folded > 1 ? (
                    <button
                      type="button"
                      aria-expanded={expanded}
                      onClick={() => toggle(id)}
                      className="relative z-[1] -my-1 inline-flex min-h-8 items-center gap-1 justify-self-start rounded-md text-brand-ink text-sm outline-none after:absolute after:-inset-x-2 after:-inset-y-1 after:content-[''] focus-visible:shadow-(--focus-shadow)"
                    >
                      <ChevronDownIcon
                        aria-hidden
                        className={cn(
                          "size-4 transition-transform duration-(--duration-fast)",
                          expanded && "rotate-180",
                        )}
                      />
                      {expanded ? "Daha az göster" : `${formatNumber(folded)} alan daha`}
                    </button>
                  ) : null}
                  {rowActions.length ? (
                    <div className="relative z-[1] flex flex-wrap items-center justify-end gap-2">
                      {rowActions.map(([id, action]) => (
                        <Fragment key={id}>{action}</Fragment>
                      ))}
                    </div>
                  ) : null}
                </RowBody>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

// Beside a leading column the row's parts stack in their own column; without one the row itself
// is that column, so existing lists keep their markup.
function RowBody({ stacked, children }: { stacked: boolean; children: ReactNode }) {
  return stacked ? <div className="grid min-w-0 flex-1 gap-3">{children}</div> : children;
}

const NO_SORT = "__default";
