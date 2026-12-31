import { CheckIcon } from "lucide-react";
import {
  type ChangeEvent,
  type ClipboardEvent,
  type ComponentProps,
  type CSSProperties,
  Fragment,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
  useCallback,
  useEffect,
  useEffectEvent,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { toast } from "sonner";
import { guardUnload } from "../lib/dirty";
import {
  columnsThatFit,
  columnWidths,
  type EntryBlock,
  entryMove,
  headedRows,
  pastedCells,
} from "../lib/entry-grid";
import {
  createEntryQueue,
  type EntryDraft,
  type EntryDrafts,
  type EntryState,
  isUnsaved,
} from "../lib/entry-queue";
import { type AmountFormat, formatAmount, maskAmount, parseAmount } from "../lib/money";
import { useIsMobile } from "../lib/use-mobile";
import { cn } from "../lib/utils";
import { useKitWords } from "../lib/words";
import { Input } from "../ui/input";
import { Skeleton } from "../ui/skeleton";
import { OverflowTip } from "./overflow-tip";
import { Spinner } from "./spinner";
import { tdClass, thClass, trClass } from "./table";

/*
 * Many numbers typed one after the other, with the keys of a spreadsheet: Enter goes to the next row, the arrows to the
 * cells around, and a column that was copied elsewhere fills the rows below. There is no "Kaydet": a number is saved as
 * its cell is left. What stands beside it, such as the amount of last year, only says what to type.
 *
 *   <EntryTable
 *     caption="Giderler"
 *     rows={lines}
 *     getRowId={(line) => line.id}
 *     rowName={(line) => line.name}
 *     groupOf={(line) => line.activity}
 *     columns={[
 *       { id: "name", header: "Gider", cell: (line) => line.name, mobile: "title" },
 *       { id: "before", header: "2027 ödenek", width: "7.5rem", value: (line) => line.before, total: true, mobile: "subtitle" },
 *       { id: "amount", header: "2028 teklifi", width: "8rem", value: (line) => line.amount, total: true, editable: true },
 *       { id: "rise", header: "Artış", width: "4.5rem", align: "end", cell: (_, shown) => rise(shown("before"), shown("amount")) },
 *     ]}
 *     onSave={(changes) => saveAmounts(changes)}
 *   />
 *
 * Records that open a page are a DataTable. A few rows inside a form, saved with it, are FormRows.
 */

/** A number that somebody typed, for `onSave` of `EntryTable`. */
export type EntryChange<T> = {
  /** The row as the table has it when the save begins. */
  row: T;
  columnId: string;
  /** Null for a cell that was emptied. */
  value: number | null;
};

/** A column of `EntryTable`: a text or a part from `cell`, or a number from `value`, which `editable` lets people type. */
export type EntryColumn<T> = {
  id: string;
  /** The header text, also in the names of the fields. Empty for the menu of a row, which is read out as "İşlemler". */
  header: string;
  /** A shorter header for the line under the title on a phone: "2027" for "2027 ödenek". */
  short?: string;
  /** Rem or pixels, such as "8rem". The one column without it, the names, takes what the others leave. */
  width?: string;
  /** Numbers stand at the end by themselves. */
  align?: "start" | "end";
  /** What the cell shows. `shown` says the numbers of its row, also those that were typed a moment ago. */
  cell?: (row: T, shown: (columnId: string) => number | null) => ReactNode;
  /** The number of the cell, null for none. */
  value?: (row: T) => number | null;
  /**
   * The number in force while a cell is empty, such as an estimate that follows from a rate: it stands pale in the field,
   * counts in the sums, and comes back when what somebody typed over it is deleted.
   */
  fallback?: (row: T) => number | null;
  /**
   * What the number amounts to, such as the money of a percentage: small and pale before it, in a column of its own above
   * the sums. The number itself has room for three digits then, and for "100,00" in a column with `decimals`. `shown` says
   * the numbers of its row, as in `cell`.
   */
  note?: (row: T, shown: (columnId: string) => number | null) => ReactNode;
  /**
   * Whether people type the number; a function says in which rows. With `false` nobody types it any more, and a phone still
   * has it in its rows, in the place of the field.
   */
  editable?: boolean | ((row: T) => boolean);
  /** Digits after the comma (0 by default). */
  decimals?: number;
  /** A typed number below it becomes it (0 by default; a lower one allows a minus); a function says it for each row. */
  min?: number | ((row: T) => number);
  /**
   * A typed number above it becomes it; a function says it for each row. Where nothing above zero fits, such as for a
   * refund among the income, a number that is typed or pasted without its minus gets it by itself.
   */
  max?: number | ((row: T) => number);
  /**
   * A sum in the heading of each group and at the end, empty where none of its rows has a number; a function works it out
   * from the sums of other columns, or of what a function says about each row, such as the money of its percentages.
   * `isFilled` says whether every row has a number in a column, for a comparison that means nothing while half of them are
   * still to come.
   */
  total?: true | ((sum: EntrySum<T>, isFilled: (columnId: string) => boolean) => ReactNode);
  /** Leaves when the table has no room for it, the first one first. */
  optional?: boolean;
  /**
   * Where the column goes on a phone, whose rows show no other ones: the title, a line under it with its header, or the
   * end of the row, such as its menu. What people type is a field there by itself.
   */
  mobile?: "title" | "subtitle" | "trailing";
};

/** The sum of a column, or of what a function says about each row, over the rows of a group or of the whole table. */
export type EntrySum<T> = (of: string | ((row: T) => number | null)) => number;

export type EntryTableProps<T> = Omit<ComponentProps<"div">, "children" | "onChange"> & {
  columns: readonly EntryColumn<T>[];
  rows: readonly T[];
  getRowId: (row: T) => string;
  /** What people call a row, for the names of its fields: "Su Alımları". */
  rowName: (row: T) => string;
  /** What the table lists, for screen readers. */
  caption: string;
  /**
   * Saves typed numbers: one as its cell is left, several that were pasted or typed during the save before. One save runs
   * at a time. Return a promise that ends when `rows` have the new numbers; if it fails, their cells say so and keep what
   * was typed. Say the reason yourself, such as in a toast.
   */
  onSave: (changes: EntryChange<T>[]) => unknown;
  /**
   * The heading under which a row stands, with the sums of its rows; headings follow each other in the order of their first
   * rows. Several stand below each other, from the outermost to the innermost, such as a department and its projects.
   */
  groupOf?: (row: T) => string | readonly string[];
  /** The word before the sums ("Toplam"). */
  totalLabel?: string;
  /** How many typed numbers are not saved, because their save runs or failed, for a question before the page is left. */
  onUnsavedChange?: (count: number) => void;
  /** First load: skeleton rows. */
  loading?: boolean;
  /** Shown instead of the rows when there are none. */
  empty?: ReactNode;
  /** Shown instead of the table when loading failed. */
  error?: ReactNode;
  /** Without its own card frame, for a table that fills a card edge to edge. */
  flush?: boolean;
  /** Forces the phone (true) or desktop (false) layout. */
  mobile?: boolean;
};

// The names of the columns are words of the code, without a space.
const cellKey = (rowId: string, columnId: string) => `${columnId} ${rowId}`;

const isEditable = <T,>(column: EntryColumn<T>, row: T) =>
  typeof column.editable === "function" ? column.editable(row) : (column.editable ?? false);

const alignOf = <T,>(column: EntryColumn<T>) => column.align ?? (column.value ? "end" : "start");

/** The lowest and the highest number that a cell takes. */
type Limits = { min: number; max: number };

const limitsOf = <T,>({ min = 0, max = Number.POSITIVE_INFINITY }: EntryColumn<T>, row: T): Limits => ({
  min: typeof min === "function" ? min(row) : min,
  max: typeof max === "function" ? max(row) : max,
});

/** The number that a cell takes for a typed one, which gets the minus that people leave out where it can be no other. */
const within = (value: number, { min, max }: Limits) =>
  Math.min(max, Math.max(min, max <= 0 && value > 0 ? -value : value));

/** Many numbers typed one after the other, each saved as its cell is left; see the notes at the top of this file. */
export function EntryTable<T>({
  columns,
  rows,
  getRowId,
  rowName,
  caption,
  onSave,
  groupOf,
  totalLabel,
  onUnsavedChange,
  loading = false,
  empty,
  error,
  flush = false,
  mobile,
  className,
  ref,
  onKeyDown,
  ...props
}: EntryTableProps<T>) {
  const say = useKitWords();
  const root = useRef<HTMLDivElement | null>(null);
  const setRoot = useCallback(
    (element: HTMLDivElement | null) => {
      root.current = element;
      if (typeof ref === "function") ref(element);
      else if (ref) ref.current = element;
    },
    [ref],
  );
  const isMobile = useIsMobile(mobile);
  const { width, rem } = useWidth(root);
  const { drafts, queue } = useDrafts({ rows, getRowId, onSave });
  const states = Array.from(drafts.values(), (draft) => draft.state);
  const unsaved = Array.from(drafts.values()).filter(isUnsaved).length;

  const told = useEffectEvent((count: number) => onUnsavedChange?.(count));
  useEffect(() => told(unsaved), [unsaved]);
  const isAnyUnsaved = unsaved > 0;
  useEffect(() => (isAnyUnsaved ? guardUnload(window) : undefined), [isAnyUnsaved]);

  const aligned = columns.map((column) => ({ ...column, align: alignOf(column) }));
  const fitting = columnsThatFit(aligned, width, rem);
  const asCards = mobile ?? (isMobile || fitting === null);
  const visible = asCards || !fitting ? aligned : fitting;
  const typed = visible.filter((column) => column.editable);

  const byId = new Map(columns.map((column) => [column.id, column]));
  const draftOf = (row: T, columnId: string) => drafts.get(cellKey(getRowId(row), columnId));
  /** The number in a cell, null in an empty one. */
  const held = (row: T, columnId: string) => {
    const draft = draftOf(row, columnId);
    return draft ? draft.value : (byId.get(columnId)?.value?.(row) ?? null);
  };
  /** The number in force: an empty cell has that of its `fallback`. */
  const shown = (row: T, columnId: string) =>
    held(row, columnId) ?? byId.get(columnId)?.fallback?.(row) ?? null;
  const formatOf = (column: EntryColumn<T>): AmountFormat => {
    const decimalSeparator = say(",");
    const groupSeparator = decimalSeparator === "," ? "." : ",";
    return { decimalSeparator, groupSeparator, fractionDigits: column.decimals ?? 0 };
  };
  const written = (column: EntryColumn<T>, value: number | null) =>
    value === null ? "" : formatAmount(value, formatOf(column));
  const noteOf = (column: EntryColumn<T>, row: T) => column.note?.(row, (columnId) => shown(row, columnId));
  const contentOf = (column: EntryColumn<T>, row: T): ReactNode => {
    if (column.cell) return column.cell(row, (columnId) => shown(row, columnId));
    const number = written(column, shown(row, column.id));
    const note = noteOf(column, row);
    return note ? (
      <span className="flex items-baseline justify-end" style={numberRoom(column, asCards)}>
        <span className={cn(noteText, "truncate")}>{note}</span>
        <span className="w-(--entry-number) shrink-0 text-right">{number}</span>
      </span>
    ) : (
      number
    );
  };
  /** The sum over some rows, or null where none of them has a number. */
  const sumOf = (some: readonly T[], of: Parameters<EntrySum<T>>[0]) =>
    some.reduce<number | null>((sum, row) => {
      const number = typeof of === "string" ? shown(row, of) : of(row);
      return number === null ? sum : (sum ?? 0) + number;
    }, null);
  const totalOf = (some: readonly T[], column: EntryColumn<T>): ReactNode => {
    if (typeof column.total === "function")
      return column.total(
        (of) => sumOf(some, of) ?? 0,
        (columnId) => some.every((row) => shown(row, columnId) !== null),
      );
    return column.total ? written(column, sumOf(some, column.id)) : null;
  };

  const blocks = headedRows(rows, groupOf);
  const drawn = blocks.flatMap((block) => block.rows);
  const hasTotals = columns.some((column) => column.total);

  /** A block of a spreadsheet fills the cells from the one that has the focus: down the rows, and over the typed columns. */
  const fill = (block: string[][], row: T, column: EntryColumn<T>) => {
    const from = drawn.indexOf(row);
    const first = typed.findIndex((other) => other.id === column.id);
    const values = new Map<string, number | null>();
    let left = 0;
    for (const [down, line] of block.entries()) {
      for (const [right, text] of line.entries()) {
        const to = { row: drawn[from + down], column: typed[first + right] };
        // A word, such as the header of the copied column, and an empty cell leave the number as it is.
        const value = to.column ? parseAmount(text, formatOf(to.column)) : null;
        if (to.column && value === null) continue;
        if (to.row === undefined || !to.column || value === null) left += 1;
        else if (isEditable(to.column, to.row)) {
          values.set(cellKey(getRowId(to.row), to.column.id), within(value, limitsOf(to.column, to.row)));
        }
      }
    }
    if (values.size > 0) queue.add(values);
    if (left > 0) toast.warning(say("Yapıştırılan {0} değer tabloya sığmadı.", left));
  };

  const field = (row: T, column: EntryColumn<T>, card: boolean) => (
    <EntryField
      card={card}
      label={`${rowName(row)}, ${column.header}`}
      rowId={getRowId(row)}
      columnId={column.id}
      limits={limitsOf(column, row)}
      format={formatOf(column)}
      value={held(row, column.id)}
      fallback={written(column, column.fallback?.(row) ?? null)}
      note={noteOf(column, row)}
      state={draftOf(row, column.id)?.state}
      onCommit={(value) => queue.add(new Map([[cellKey(getRowId(row), column.id), value]]))}
      onRetry={queue.retry}
      onDrop={() => queue.drop(cellKey(getRowId(row), column.id))}
      onFill={(block) => fill(block, row, column)}
    />
  );

  /** Enter and the arrows lead to another field: up and down in the same column, left and right in the same row. */
  const move = (event: KeyboardEvent<HTMLDivElement>) => {
    const from = event.target;
    if (event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey) return;
    if (!(from instanceof HTMLInputElement) || from.dataset.entry === undefined) return;
    const to = entryMove(event.key, {
      shift: event.shiftKey,
      start: from.selectionStart,
      end: from.selectionEnd,
      length: from.value.length,
    });
    if (!to) return;
    event.preventDefault();
    const line = to.rows ? "entry" : "row";
    const fields = Array.from(
      root.current?.querySelectorAll<HTMLInputElement>("input[data-entry]") ?? [],
    ).filter((other) => other.dataset[line] === from.dataset[line]);
    const next = fields[fields.indexOf(from) + to.rows + to.columns];
    (next ?? from).focus();
    (next ?? from).select();
  };

  // A window around the table hears Escape before the field does (Radix listens on the document while capturing), and
  // would close although the key only gives the saved number back.
  useEffect(() => {
    const claim = (event: globalThis.KeyboardEvent) => {
      const at = event.target;
      if (event.key !== "Escape" || !(at instanceof HTMLInputElement)) return;
      if (at.dataset.changed !== undefined && root.current?.contains(at)) event.preventDefault();
    };
    window.addEventListener("keydown", claim, true);
    return () => window.removeEventListener("keydown", claim, true);
  }, []);

  const status = <EntryStatus states={states} onRetry={queue.retry} />;
  const parts: EntryParts<T> = {
    caption,
    columns: visible,
    blocks,
    getRowId,
    contentOf,
    totalOf,
    field,
    draftOf,
    loading,
    isNarrow: width > 0 && width < 19 * rem,
    foot: hasTotals && drawn.length > 0 ? { label: totalLabel ?? say("Toplam"), rows: drawn, status } : null,
    box: root,
  };

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: the keys belong to the fields; the box only hears them all.
    <div
      ref={setRoot}
      data-slot="entry-table"
      className={cn(
        "relative isolate min-w-0 overflow-clip",
        flush ? "[--cell-edge:var(--card-p)]" : "card [--cell-edge:--spacing(4)]",
        className,
      )}
      onKeyDown={(event) => {
        onKeyDown?.(event);
        move(event);
      }}
      {...props}
    >
      {error ??
        (rows.length === 0 && !loading ? (
          empty
        ) : asCards ? (
          <EntryCards {...parts} />
        ) : (
          <EntryGrid {...parts} widths={width > 0 ? columnWidths(visible, width, rem) : null} />
        ))}
      {parts.foot === null && states.includes("failed") ? (
        <div className="border-t px-(--cell-edge) py-2 text-sm">{status}</div>
      ) : null}
    </div>
  );
}

/** What both layouts draw: the rows in their groups, with the numbers as they stand on the screen. */
type EntryParts<T> = {
  caption: string;
  columns: readonly EntryColumn<T>[];
  blocks: readonly EntryBlock<T>[];
  getRowId: (row: T) => string;
  contentOf: (column: EntryColumn<T>, row: T) => ReactNode;
  totalOf: (rows: readonly T[], column: EntryColumn<T>) => ReactNode;
  field: (row: T, column: EntryColumn<T>, card: boolean) => ReactNode;
  draftOf: (row: T, columnId: string) => EntryDraft | undefined;
  loading: boolean;
  /** No room for a field beside a name, as on a phone with large letters. */
  isNarrow: boolean;
  foot: { label: string; rows: readonly T[]; status: ReactNode } | null;
  /** The element around it all, in which a cut name shows as a whole. */
  box: RefObject<HTMLDivElement | null>;
};

/** The width of an element, and the pixels of a rem, which the size of the text changes. */
function useWidth(element: RefObject<HTMLElement | null>) {
  const [size, setSize] = useState({ width: 0, rem: 16 });
  // Before the first paint, so that no column comes and goes.
  useLayoutEffect(() => {
    const node = element.current;
    if (!node || typeof ResizeObserver === "undefined") return;
    const read = () => {
      const width = Math.floor(node.getBoundingClientRect().width);
      const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      setSize((last) => (last.width === width && last.rem === rem ? last : { width, rem }));
    };
    read();
    const watch = new ResizeObserver(read);
    watch.observe(node);
    return () => watch.disconnect();
  }, [element]);
  return size;
}

/** The typed numbers that the rows do not have yet, and the queue that saves them. */
function useDrafts<T>({ rows, getRowId, onSave }: Pick<EntryTableProps<T>, "rows" | "getRowId" | "onSave">): {
  drafts: EntryDrafts;
  queue: ReturnType<typeof createEntryQueue>;
} {
  const [drafts, setDrafts] = useState<EntryDrafts>(new Map());
  // The queue outlives a drawing, and even the table: what was typed last is saved although the page is left.
  const latest = useRef({ rows, getRowId, onSave });
  useLayoutEffect(() => {
    latest.current = { rows, getRowId, onSave };
  });
  const [queue] = useState(() =>
    createEntryQueue({
      onChange: setDrafts,
      save: (values) => {
        const now = latest.current;
        const byId = new Map(now.rows.map((row) => [now.getRowId(row), row]));
        const changes = Array.from(values, ([key, value]) => {
          const at = key.indexOf(" ");
          return { row: byId.get(key.slice(at + 1)), columnId: key.slice(0, at), value };
        });
        // A row that was deleted meanwhile has nothing left to save.
        const left = changes.filter((change): change is EntryChange<T> => change.row !== undefined);
        return left.length > 0 ? now.onSave(left) : undefined;
      },
    }),
  );
  // biome-ignore lint/correctness/useExhaustiveDependencies: new rows say what was saved.
  useLayoutEffect(() => queue.settle(), [rows, queue]);
  return { drafts, queue };
}

// What a number amounts to never looks like the number itself, which keeps a room of its own beside it. So all of them stand
// in a column, and their sum below them, which may reach into that room where it needs more. A phone writes the numbers of its
// fields larger.
const numberRoom = ({ decimals }: Pick<EntryColumn<never>, "decimals">, card: boolean) =>
  ({
    "--entry-number": card ? (decimals ? "3.5rem" : "2.25rem") : decimals ? "2.875rem" : "1.875rem",
  }) as CSSProperties;
const noteText = "font-normal text-muted-foreground text-xs tabular";
const noteSum =
  "overflow-visible pr-[calc(0.625rem+var(--entry-number))] last:pr-[calc(var(--cell-edge)+var(--entry-number))]";

// A number that people typed is strong, and one that stands there by itself pale.
const typedNumber =
  "text-right font-medium text-strong tabular placeholder:font-normal placeholder:text-muted-foreground";

// The cells that people type into: the whole cell is the field, so there is no frame inside the lines of the table.
const cellField = cn(
  "block h-[calc(var(--row-h)-1px)] w-full bg-transparent px-2.5 pb-px text-right text-sm outline-none [td:last-child_&]:pr-(--cell-edge)",
  "hover:shadow-[inset_0_0_0_1px_var(--input-border-hover)]",
  "focus:bg-(--input-bg) focus:shadow-(--focus-shadow-inset)",
  "aria-invalid:bg-(--input-bg-invalid) aria-invalid:text-(--status-danger-fg) aria-invalid:shadow-[inset_0_0_0_1px_var(--input-border-invalid)] aria-invalid:focus:shadow-[inset_0_0_0_var(--border-w-focus)_var(--destructive)]",
);

/** One number that people type. It is shown as it is saved until somebody types. */
function EntryField({
  card,
  label,
  rowId,
  columnId,
  limits,
  format,
  value,
  fallback,
  note,
  state,
  onCommit,
  onRetry,
  onDrop,
  onFill,
}: {
  card: boolean;
  label: string;
  rowId: string;
  columnId: string;
  limits: Limits;
  format: AmountFormat;
  value: number | null;
  /** What the empty field shows, written like a number of it. */
  fallback: string;
  /** What the number amounts to. */
  note: ReactNode;
  state: EntryState | undefined;
  onCommit: (value: number | null) => void;
  onRetry: () => void;
  onDrop: () => void;
  onFill: (block: string[][]) => void;
}) {
  const say = useKitWords();
  const about = useId();
  const input = useRef<HTMLInputElement>(null);
  const allowNegative = limits.min < 0;
  // The text that somebody is typing, null while nobody does. The ref is read by the events of one key press, which come
  // before the next drawing.
  const typing = useRef<string | null>(null);
  const [text, setText] = useState<string | null>(null);
  const write = (next: string | null) => {
    typing.current = next;
    setText(next);
  };
  const saved = value === null ? "" : formatAmount(value, format);
  const shown = text ?? saved;
  const failed = state === "failed";
  // Enter in the last row stays in its field, whose number may get its minus or its limit now: it is chosen again, so
  // that typing still replaces it.
  useLayoutEffect(() => {
    const field = input.current;
    if (text === null && shown && field === document.activeElement) field?.select();
  }, [text, shown]);

  const commit = () => {
    if (typing.current === null) return false;
    const read = maskAmount(typing.current, 0, { ...format, allowNegative }).value;
    write(null);
    const next = read === null ? null : within(read, limits);
    if (next === value && !failed) return false;
    onCommit(next);
    return true;
  };
  // A key can lead away from the page while the field still has the focus.
  const leave = useEffectEvent(commit);
  useEffect(() => () => void leave(), []);

  const apply = (edit: ReturnType<typeof maskAmount>) => {
    const field = input.current;
    if (field) {
      field.value = edit.text;
      field.setSelectionRange(edit.caret, edit.caret);
    }
    write(edit.text);
  };
  const change = (event: ChangeEvent<HTMLInputElement>) => {
    const field = event.target;
    const { inputType, data } = event.nativeEvent as InputEvent;
    const caret = field.selectionStart ?? field.value.length;
    apply(maskAmount(field.value, caret, { ...format, allowNegative }, { previous: shown, inputType, data }));
  };
  const paste = (event: ClipboardEvent<HTMLInputElement>) => {
    event.preventDefault();
    const copied = event.clipboardData.getData("text");
    const block = pastedCells(copied);
    if (block) {
      write(null);
      onFill(block);
      return;
    }
    const pasted = parseAmount(copied, format);
    if (pasted === null) return;
    const { selectionStart, selectionEnd } = event.currentTarget;
    const insert = formatAmount(pasted, { ...format, groupSeparator: "" }, { padFraction: false });
    const before = shown.slice(0, selectionStart ?? shown.length);
    const raw = before + insert + shown.slice(selectionEnd ?? shown.length);
    const caret = before.length + insert.length;
    apply(
      maskAmount(raw, caret, { ...format, allowNegative }, { previous: shown, inputType: "insertFromPaste" }),
    );
  };
  const press = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter" && !commit() && failed) onRetry();
    if (event.key !== "Escape" || (typing.current === null && !failed)) return;
    event.stopPropagation();
    write(null);
    onDrop();
  };

  const own: ComponentProps<"input"> & Record<`data-${string}`, string | undefined> = {
    type: "text",
    "data-entry": columnId,
    "data-row": rowId,
    "data-changed": text !== null || failed ? "" : undefined,
    // The digits of a phone have no minus, which a cell for numbers below zero writes by itself.
    inputMode:
      allowNegative && limits.max > 0 ? undefined : format.fractionDigits > 0 ? "decimal" : "numeric",
    enterKeyHint: "next",
    autoComplete: "off",
    "aria-label": label,
    "aria-invalid": failed || undefined,
    "aria-describedby": failed || note ? about : undefined,
    value: shown,
    placeholder: fallback || undefined,
    onChange: change,
    onPaste: paste,
    onKeyDown: press,
    onBlur: () => void commit(),
    // The whole number is chosen, so typing replaces it; a press inside a field that has the focus sets the caret.
    onFocus: (event) => event.currentTarget.select(),
    onMouseDown: (event) => {
      if (document.activeElement === event.currentTarget || event.button !== 0) return;
      event.preventDefault();
      event.currentTarget.focus();
    },
  };
  return (
    <div
      data-slot="entry-field"
      className="relative min-w-0"
      style={numberRoom({ decimals: format.fractionDigits }, card)}
    >
      {card ? (
        <Input ref={input} {...own} className={cn(typedNumber, "scroll-my-24")} />
      ) : (
        <input ref={input} {...own} className={cn(typedNumber, cellField, "scroll-my-24")} />
      )}
      {note ? (
        <span
          id={failed ? undefined : about}
          className={cn(
            noteText,
            "pointer-events-none absolute inset-y-0 right-[calc(0.625rem+var(--entry-number))] my-auto h-fit [td:last-child_&]:right-[calc(var(--cell-edge)+var(--entry-number))]",
          )}
        >
          {note}
        </span>
      ) : null}
      {state === "saving" || state === "waiting" ? <LateSpinner /> : null}
      {failed ? (
        <span id={about} className="sr-only">
          {say("Kaydedilemedi. Enter yeniden dener, Esc eski değeri geri verir.")}
        </span>
      ) : null}
    </div>
  );
}

/** A save that takes longer than a moment; a quick one shows nothing at its number. */
function LateSpinner() {
  const [isLate, setLate] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setLate(true), 600);
    return () => clearTimeout(timer);
  }, []);
  return isLate ? (
    <Spinner
      label={null}
      className="pointer-events-none absolute inset-y-0 left-1.5 my-auto size-3.5 text-muted-foreground"
    />
  ) : null;
}

/** Beside the word "Toplam": that everything was saved, or how many values could not be. */
function EntryStatus({ states, onRetry }: { states: readonly EntryState[]; onRetry: () => void }) {
  const say = useKitWords();
  const failed = states.filter((state) => state === "failed").length;
  const busy = states.some((state) => state === "saving" || state === "waiting");
  const [isJustSaved, setJustSaved] = useState(false);
  const wasBusy = useRef(false);
  useEffect(() => {
    const ended = wasBusy.current && !busy;
    wasBusy.current = busy;
    if (!ended || failed > 0) return;
    setJustSaved(true);
    const timer = setTimeout(() => setJustSaved(false), 2500);
    return () => {
      clearTimeout(timer);
      setJustSaved(false);
    };
  }, [busy, failed]);
  return (
    <span
      role="status"
      data-slot="entry-status"
      className="inline-flex min-w-0 items-baseline gap-1.5 whitespace-nowrap font-normal text-muted-foreground text-xs"
    >
      {failed > 0 ? (
        <>
          <span className="text-(--status-danger-fg)">{say("{0} değer kaydedilemedi", failed)}</span>
          <button
            type="button"
            onClick={onRetry}
            className="relative rounded-sm font-medium text-brand-ink underline-offset-4 outline-none after:absolute after:-inset-x-1 after:-inset-y-2.5 hover:underline focus-visible:shadow-(--focus-shadow)"
          >
            {say("Yeniden dene")}
          </button>
        </>
      ) : isJustSaved ? (
        <>
          <CheckIcon aria-hidden className="size-3.5 self-center text-(--status-success-fg)" />
          {say("Kaydedildi")}
        </>
      ) : null}
    </span>
  );
}

// The cells stand closer to each other than in a list, so that the names keep as much room as they can get.
const cellX = "px-2.5";
const edge = "first:pl-(--cell-edge) last:pr-(--cell-edge)";
const strongColor = "bg-(--table-header-bg)";
const headCell = cn(thClass, cellX, edge, "truncate border-(--border-default) border-b");
const groupCell = cn(
  cellX,
  edge,
  "truncate border-(--border-subtle) border-b font-medium text-sm text-strong",
);
// Below another heading a strip of colour would weigh as much as that one, so its text alone tells it from the rows.
const innerGroupCell = cn(groupCell, "bg-transparent text-foreground");
const bodyCell = cn(
  tdClass,
  cellX,
  "truncate border-(--border-subtle) border-b text-sm [tbody:last-of-type>tr:last-child>&]:border-transparent",
);
const footCell = cn(
  cellX,
  edge,
  "truncate border-(--border-default) border-t font-semibold text-sm text-strong",
);
// The menu of a row: its button is wider than its sign, so it needs no room at its sides.
const menuCell = "overflow-visible px-0 text-center last:pr-1.5";
const alignClass = { start: "text-left", end: "text-right" } as const;

/**
 * What the first cell of the head, of the heading of a group, and of the sums holds: its text, and the colour of the whole
 * row behind all of its cells. A browser paints the colour of a row cell by cell, and on a screen at 125 or 150 % the base
 * would shine through as a line between two of them. The table cuts off what reaches beyond the row.
 */
function StripCell({
  bare = false,
  className,
  children,
  ...props
}: ComponentProps<"th"> & { bare?: boolean }) {
  return (
    <th {...props} className={cn(className, "relative overflow-visible")}>
      {bare ? null : (
        <span aria-hidden className={cn("absolute -inset-y-px left-0 -z-1 w-screen", strongColor)} />
      )}
      {/* A long name is cut off at its side only: above and below it stays the room that the button beside it needs. */}
      <span className="-my-2 block truncate py-2">{children}</span>
    </th>
  );
}

/** The table of a wide place: its head and its sums stay in sight while the page scrolls. */
function EntryGrid<T>({
  caption,
  columns,
  blocks,
  getRowId,
  contentOf,
  totalOf,
  field,
  loading,
  foot,
  widths,
  box,
}: EntryParts<T> & { widths: readonly number[] | null }) {
  const say = useKitWords();
  // The name of a group, and the word "Toplam", have the room before the first sum.
  const lead = Math.max(
    1,
    columns.findIndex((column) => column.total),
  );
  const sums = (some: readonly T[], className: string) =>
    columns.slice(lead).map((column) => (
      <td
        key={column.id}
        style={numberRoom(column, false)}
        className={cn(
          className,
          "text-right tabular",
          // What the table is about counts as much where nobody types it, such as the rest that the typed parts leave.
          column.editable === undefined && "font-normal",
          column.note && noteSum,
        )}
      >
        {totalOf(some, column)}
      </td>
    ));
  const style = (at: number, column: EntryColumn<T>): CSSProperties => ({
    width: widths ? widths[at] : column.width,
  });
  /** Whether somebody types into a column, as far as the rows that are there say. */
  const isTyped = (column: EntryColumn<T>) =>
    loading
      ? Boolean(column.editable)
      : blocks.some(({ rows }) => rows.some((row) => isEditable(column, row)));
  return (
    <>
      <table
        aria-label={caption}
        aria-busy={loading || undefined}
        className="w-full table-fixed border-separate border-spacing-0"
      >
        <colgroup>
          {columns.map((column, at) => (
            <col key={column.id} style={style(at, column)} />
          ))}
        </colgroup>
        <thead className="sticky top-(--shell-top,0px) z-[3]">
          <tr>
            {columns.map((column, at) => {
              const Cell = at === 0 ? StripCell : "th";
              return (
                <Cell
                  key={column.id}
                  scope="col"
                  className={cn(
                    headCell,
                    alignClass[alignOf(column)],
                    column.editable !== undefined && "font-semibold text-strong",
                    isTyped(column) && "bg-(--table-entry-head-bg)",
                  )}
                >
                  {column.header || <span className="sr-only">{say("İşlemler")}</span>}
                </Cell>
              );
            })}
          </tr>
        </thead>
        {loading ? (
          <tbody>
            {["70%", "45%", "60%", "35%", "55%", "65%", "40%", "50%"].map((long) => (
              <tr key={long} className="h-(--row-h)">
                {columns.map((column) => (
                  <td key={column.id} className={cn(bodyCell, edge)}>
                    <Skeleton
                      className={cn(
                        "h-3.5",
                        column.width && "max-w-24",
                        alignOf(column) === "end" && "ml-auto",
                      )}
                      style={{ width: column.width ? "80%" : long }}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        ) : (
          blocks.map(({ id, headings, rows }) => (
            <tbody key={id}>
              {headings.map(({ level, text, rows: all }) => {
                const cell = level > 0 ? innerGroupCell : groupCell;
                return (
                  <tr key={level} data-slot="entry-table-group" data-level={level} className="h-9">
                    <StripCell
                      scope="rowgroup"
                      colSpan={lead}
                      bare={level > 0}
                      className={cn(cell, "text-left")}
                    >
                      {text}
                    </StripCell>
                    {sums(all, cell)}
                  </tr>
                );
              })}
              {rows.map((row) => (
                <tr key={getRowId(row)} className={trClass}>
                  {columns.map((column) =>
                    isEditable(column, row) ? (
                      <td
                        key={column.id}
                        className={cn(bodyCell, "overflow-visible bg-(--table-entry-bg) p-0")}
                      >
                        {field(row, column, false)}
                      </td>
                    ) : (
                      <td
                        key={column.id}
                        className={cn(
                          bodyCell,
                          edge,
                          alignClass[alignOf(column)],
                          column.value && "tabular",
                          column.width ? "text-muted-foreground" : "text-strong",
                          !column.header && menuCell,
                        )}
                      >
                        {contentOf(column, row)}
                      </td>
                    ),
                  )}
                </tr>
              ))}
            </tbody>
          ))
        )}
        {foot ? (
          <tfoot className="sticky bottom-(--shell-bottom,0px) z-[3]">
            <tr data-slot="entry-table-total" className="h-(--row-h)">
              <StripCell scope="row" colSpan={lead} className={cn(footCell, "text-left")}>
                <span className="mr-3">{foot.label}</span>
                {foot.status}
              </StripCell>
              {sums(foot.rows, footCell)}
            </tr>
          </tfoot>
        ) : null}
      </table>
      <OverflowTip box={box} item="td, th" tap />
    </>
  );
}

/** The rows of a phone, or of another narrow place: a name with what it says, and the fields beside or below it. */
function EntryCards<T>({
  caption,
  columns,
  blocks,
  getRowId,
  contentOf,
  totalOf,
  field,
  loading,
  isNarrow,
  foot,
  box,
}: EntryParts<T>) {
  const title = columns.find((column) => column.mobile === "title") ?? columns[0];
  const subtitles = columns.filter((column) => column.mobile === "subtitle");
  const trailing = columns.filter((column) => column.mobile === "trailing");
  // Also those that nobody types any more: without them a phone would show the names of a finished list and no amounts.
  const typed = columns.filter((column) => column.editable !== undefined);
  // One field stands beside the name where there is room for both; several stand below it, two in a row.
  const only = typed.length === 1 ? typed[0] : undefined;
  const beside = isNarrow ? undefined : only;
  const ends = trailing.length > 0;
  const edges = cn("px-(--cell-edge)", ends && "pr-1");
  const end = ends && beside ? <span className="w-9 shrink-0" /> : null;
  const line = cn(
    edges,
    "grid items-center gap-x-2",
    // Without a menu there is no column for it, whose gap would push the fields away from the edge at which the sums end.
    beside
      ? ends
        ? "grid-cols-[minmax(0,1fr)_var(--entry-w)_auto]"
        : "grid-cols-[minmax(0,1fr)_var(--entry-w)]"
      : ends
        ? "grid-cols-[minmax(0,1fr)_auto]"
        : "grid-cols-[minmax(0,1fr)]",
    // A number that nobody types any more leaves the room of its field to the names.
    beside?.editable === false ? "[--entry-w:auto]" : "[--entry-w:8.25rem]",
  );
  // What stands below a name ends at the edge of the text, not at that of the menu.
  const inset = ends && !beside && "pr-[calc(var(--cell-edge)-0.25rem)]";
  const fields = cn("grid gap-x-3 gap-y-2", only ? "grid-cols-1" : "grid-cols-2", inset);
  const number = "text-right font-medium text-sm text-strong tabular";
  // Beside fields, a number that nobody types stands as pale as on a desktop. Without any it is what the list is about.
  const isTyped = blocks.some(({ rows }) =>
    rows.some((row) => typed.some((column) => isEditable(column, row))),
  );
  const written = cn(number, "pr-2.5", isTyped && "font-normal text-muted-foreground");
  /** The name of some rows with their sums: that of one typed column beside it, those of several below it. */
  const summed = (name: ReactNode, rows: readonly T[]) => (
    <>
      <span className={cn("flex items-baseline gap-x-2", inset)}>
        <span className="min-w-0 flex-1">{name}</span>
        {only?.total ? (
          <span style={numberRoom(only, true)} className={cn("pr-2.5 tabular", only.note && noteSum)}>
            {totalOf(rows, only)}
          </span>
        ) : null}
        {end}
      </span>
      {!only && typed.some((column) => column.total) ? (
        <span className={cn(fields, "mt-1.5")}>
          {typed.map((column) => (
            <span key={column.id} className="grid min-w-0">
              <span className="truncate font-normal text-muted-foreground text-xs">{column.header}</span>
              <span style={numberRoom(column, true)} className={cn(number, "pr-2.5", column.note && noteSum)}>
                {totalOf(rows, column)}
              </span>
            </span>
          ))}
        </span>
      ) : null}
    </>
  );
  return (
    <div aria-busy={loading || undefined}>
      {beside ? (
        <div
          aria-hidden
          className={cn(line, strongColor, "border-b py-2 font-medium text-muted-foreground text-xs")}
        >
          <span className="truncate">{title?.header}</span>
          <span className="truncate pr-2.5 text-right text-strong">{beside.header}</span>
          {end}
        </div>
      ) : null}
      {loading
        ? ["70%", "45%", "60%", "35%", "55%", "65%"].map((long) => (
            <div key={long} className={cn(line, "border-b py-3")}>
              <Skeleton className="h-4" style={{ width: long }} />
              {beside ? <Skeleton className="h-10" /> : null}
              {end}
            </div>
          ))
        : blocks.map(({ id, headings, rows }) => (
            <div key={id}>
              {headings.map(({ level, text, rows: all }) => (
                <p
                  key={level}
                  data-slot="entry-table-group"
                  data-level={level}
                  className={cn(
                    edges,
                    "border-(--border-subtle) border-b py-2 font-medium text-sm",
                    level > 0 ? "text-foreground" : [strongColor, "text-strong"],
                  )}
                >
                  {summed(text, all)}
                </p>
              ))}
              <ul aria-label={headings.at(-1)?.text ?? caption} className="divide-y border-b">
                {rows.map((row) => (
                  <li key={getRowId(row)} className={cn(line, "py-2.5")}>
                    <div className="min-w-0">
                      <div data-entry-title className="line-clamp-2 text-sm text-strong leading-snug">
                        {title ? contentOf(title, row) : null}
                      </div>
                      {subtitles.map((column) => (
                        <div key={column.id} className="text-muted-foreground text-xs tabular">
                          {column.value ? `${column.short ?? column.header}: ` : null}
                          {contentOf(column, row) || "—"}
                        </div>
                      ))}
                    </div>
                    {!beside ? null : isEditable(beside, row) ? (
                      field(row, beside, true)
                    ) : (
                      <span className={written}>{contentOf(beside, row)}</span>
                    )}
                    {ends ? (
                      <div className="flex justify-end">
                        {trailing.map((column) => (
                          <Fragment key={column.id}>{contentOf(column, row)}</Fragment>
                        ))}
                      </div>
                    ) : null}
                    {beside ? null : (
                      <div className={cn(fields, "col-span-full mt-2")}>
                        {typed.map((column) => (
                          <div key={column.id} className="grid min-w-0 gap-1">
                            <span aria-hidden className="truncate text-muted-foreground text-xs">
                              {column.header}
                            </span>
                            {isEditable(column, row) ? (
                              field(row, column, true)
                            ) : (
                              <span className={written}>{contentOf(column, row)}</span>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
      {foot ? (
        <div
          data-slot="entry-table-total"
          className={cn(edges, strongColor, "py-2.5 font-semibold text-sm text-strong")}
        >
          {summed(
            <span className="flex flex-wrap items-center gap-x-3">
              {foot.label}
              {foot.status}
            </span>,
            foot.rows,
          )}
        </div>
      ) : null}
      <OverflowTip box={box} item="[data-entry-title]" tap />
    </div>
  );
}
