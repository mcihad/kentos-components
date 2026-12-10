import { SearchIcon } from "lucide-react";
import { type KeyboardEvent, type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { filterRows } from "../lib/foreign-key";
import { formatNumber } from "../lib/format";
import { useIsMobile } from "../lib/use-mobile";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "../ui/dialog";
import { ActionSheet, ActionSheetContent } from "./action-sheet";
import { type DataColumn, DataTable } from "./data-table";
import { SearchInput } from "./input-group";
import type { PaginationProps } from "./pagination";
import { PickerField } from "./picker-field";

/*
 * Picks a record from another table: the field shows the chosen record; a tap
 * opens the records as a searchable table (a large dialog on desktop, a tall
 * bottom sheet on phones, where the table becomes the kit's phone list). A
 * click or Enter on a row picks it; the arrow keys move from the search into
 * the rows. Search and paging run in the browser, or on the server with
 * onSearchChange and pagination. EntityPicker is the dialog alone, for
 * pickers with their own field (ForeignSelect's "Tabloda ara").
 *
 *   <EntitySelect
 *     value={owner} onValueChange={setOwner}
 *     rows={people} getRowId={(p) => p.id} getLabel={(p) => p.name}
 *     columns={[{ id: "name", header: "Ad soyad", value: (p) => p.name, mobile: "title" }, …]}
 *     title="Mükellef seçin" itemLabel="mükellef"
 *   />
 */

/** Waits `ms` after the last change of `value`. */
function useDebounced<V>(value: V, ms: number): V {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return settled;
}

/** Text every column holds, for the default search. */
function columnsText<T>(columns: readonly DataColumn<T>[]) {
  return (row: T) =>
    columns
      .map((c) => {
        const v = c.value?.(row);
        return v instanceof Date ? v.toLocaleDateString("tr-TR") : v == null ? "" : String(v);
      })
      .join(" ");
}

/** Props of `EntityPicker`. */
export type EntityPickerProps<T> = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Heading of the dialog ("Mükellef seçin"). */
  title: string;
  description?: ReactNode;
  columns: readonly DataColumn<T>[];
  rows: readonly T[];
  getRowId: (row: T) => string;
  /** Id of the chosen row: marked in the table. */
  selectedId?: string | null;
  /** Called with the picked row; the picker then closes. */
  onPick: (row: T) => void;
  /** Text the browser search matches; every column's value by default. */
  searchText?: (row: T) => string;
  /** Server search: called (after a pause in typing) with the query; rows are shown as given. */
  onSearchChange?: (query: string) => void;
  /** Server paging: props of the pagination under the table. */
  pagination?: PaginationProps;
  /** Browser paging: rows per page (default 20). */
  pageSize?: number;
  loading?: boolean;
  /** Shown instead of the table when loading failed. */
  error?: ReactNode;
  /** Noun for counts ("mükellef"). */
  itemLabel?: string;
  searchPlaceholder?: string;
  /** Shown when nothing matches. */
  empty?: ReactNode;
  /** Shows "Seçimi kaldır" in the footer while a row is chosen. */
  onClear?: () => void;
  clearLabel?: string;
  /** localStorage key remembering the columns the user hid. */
  columnsStorageKey?: string;
  /** Forces the phone (true) or desktop (false) presentation. */
  mobile?: boolean;
};

/** The searchable table of records in a dialog (bottom sheet on phones); the field-less part of `EntitySelect`. */
export function EntityPicker<T>({
  open,
  onOpenChange,
  title,
  description,
  columns,
  rows,
  getRowId,
  selectedId,
  onPick,
  searchText,
  onSearchChange,
  pagination,
  pageSize = 20,
  loading,
  error,
  itemLabel = "kayıt",
  searchPlaceholder = "Ara",
  empty,
  onClear,
  clearLabel = "Seçimi kaldır",
  columnsStorageKey,
  mobile,
}: EntityPickerProps<T>) {
  const sheet = useIsMobile(mobile);
  const [query, setQuery] = useState("");
  const settled = useDebounced(query, 250);
  const server = !!onSearchChange;
  const body = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);

  // A new opening starts with an empty search.
  useEffect(() => {
    if (open) setQuery("");
  }, [open]);
  const reported = useRef<string | null>(null);
  useEffect(() => {
    if (!open || !onSearchChange || reported.current === settled) return;
    reported.current = settled;
    onSearchChange(settled);
  }, [open, settled, onSearchChange]);
  useEffect(() => {
    if (!open) reported.current = null;
  }, [open]);

  const textOf = useMemo(() => searchText ?? columnsText(columns), [searchText, columns]);
  const shown = useMemo(
    () => (server ? rows : filterRows(rows, query, textOf)),
    [server, rows, query, textOf],
  );
  const selected = selectedId == null ? undefined : rows.find((r) => getRowId(r) === selectedId);

  const pick = (row: T) => {
    onPick(row);
    onOpenChange(false);
  };

  // Arrow keys walk from the search into the rows and back; Enter in the search picks the first row.
  const rowTargets = () =>
    Array.from(body.current?.querySelectorAll<HTMLElement>("tbody tr[tabindex], [data-row-open]") ?? []);
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp" && e.key !== "Enter") return;
    const targets = rowTargets();
    const inSearch = e.target === search.current;
    if (e.key === "Enter") {
      if (!inSearch || loading) return;
      const first = shown[0];
      if (first && targets.length) {
        e.preventDefault();
        pick(first);
      }
      return;
    }
    const at = targets.indexOf(e.target as HTMLElement);
    if (!inSearch && at < 0) return;
    e.preventDefault();
    const next = inSearch ? (e.key === "ArrowDown" ? 0 : -1) : at + (e.key === "ArrowDown" ? 1 : -1);
    if (next < 0) search.current?.focus();
    else targets[Math.min(next, targets.length - 1)]?.focus();
  };

  const searchBox = (
    <SearchInput
      ref={search}
      value={query}
      onValueChange={setQuery}
      placeholder={searchPlaceholder}
      aria-label={searchPlaceholder}
      // A phone keyboard would cover the list it is meant to narrow.
      autoFocus={!sheet}
      enterKeyHint="search"
    />
  );

  const table = (
    <DataTable
      columns={columns}
      rows={shown}
      getRowId={getRowId}
      caption={title}
      onRowClick={pick}
      rowClassName={(r) =>
        getRowId(r) === selectedId ? "bg-(--surface-selected) hover:bg-(--surface-selected)" : undefined
      }
      loading={loading && rows.length === 0}
      refreshing={loading && rows.length > 0}
      error={error}
      itemLabel={itemLabel}
      pageSize={server ? undefined : pageSize}
      pagination={server ? pagination : undefined}
      manual={server}
      columnsStorageKey={columnsStorageKey}
      toolbar={sheet ? undefined : searchBox}
      empty={
        empty ?? (
          <p className="px-4 py-10 text-center text-muted-foreground text-sm">
            {query ? `“${query}” ile eşleşen ${itemLabel} yok.` : `Gösterilecek ${itemLabel} yok.`}
          </p>
        )
      }
      maxHeight={sheet ? undefined : "calc(min(88svh, 48rem) - 13.5rem)"}
      mobile={sheet}
      className="rounded-none border-0 bg-transparent shadow-none"
    />
  );

  const summary = selected ? (
    <span className="min-w-0 truncate text-muted-foreground text-sm">
      Seçili: <span className="font-medium text-foreground">{selectedLabel(columns, selected)}</span>
    </span>
  ) : (
    <span className="text-muted-foreground text-sm max-md:hidden">
      {loading
        ? "Yükleniyor…"
        : `${formatNumber(server ? (pagination?.total ?? rows.length) : shown.length)} ${itemLabel}`}
    </span>
  );

  if (sheet) {
    return (
      <ActionSheet open={open} onOpenChange={onOpenChange}>
        <ActionSheetContent
          title={title}
          description={description}
          className="h-[min(92svh,56rem)]"
          bodyClassName="px-0 pb-0 overflow-hidden"
          showCancel={false}
          onKeyDown={onKeyDown}
        >
          <div data-slot="entity-picker" className="flex min-h-0 flex-1 flex-col">
            <div data-sheet-drag className="shrink-0 border-b px-4 pb-3">
              {searchBox}
            </div>
            <div ref={body} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
              {table}
            </div>
            <div className="flex shrink-0 items-center gap-2 border-t p-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] group-data-[keyboard]/sheet:pb-2">
              {selected && onClear ? (
                <Button
                  variant="ghost"
                  className="flex-1"
                  onClick={() => {
                    onClear();
                    onOpenChange(false);
                  }}
                >
                  {clearLabel}
                </Button>
              ) : null}
              <Button variant="outline" className="flex-1" onClick={() => onOpenChange(false)}>
                Vazgeç
              </Button>
            </div>
          </div>
        </ActionSheetContent>
      </ActionSheet>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        data-slot="entity-picker"
        className="h-[min(88svh,48rem)] gap-0 overflow-hidden p-0 sm:max-w-[min(64rem,calc(100vw-3rem))]"
        onKeyDown={onKeyDown}
      >
        <div className="shrink-0 px-5 pt-5 pb-3 pr-12">
          <DialogTitle className="font-semibold text-lg text-strong">{title}</DialogTitle>
          {description ? (
            <DialogDescription className="mt-1 text-muted-foreground text-sm">
              {description}
            </DialogDescription>
          ) : null}
        </div>
        <div ref={body} className="min-h-0 flex-1 border-t">
          {table}
        </div>
        <div className="flex shrink-0 items-center gap-2 border-t px-5 py-3">
          {summary}
          <div className="ml-auto flex gap-2">
            {selected && onClear ? (
              <Button
                variant="ghost"
                onClick={() => {
                  onClear();
                  onOpenChange(false);
                }}
              >
                {clearLabel}
              </Button>
            ) : null}
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Vazgeç
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// The footer names the chosen row by its title column (the first otherwise).
function selectedLabel<T>(columns: readonly DataColumn<T>[], row: T): ReactNode {
  const col = columns.find((c) => c.mobile === "title") ?? columns[0];
  if (!col) return null;
  const v = col.value?.(row);
  return v == null ? col.cell?.(row) : String(v);
}

/** Props of `EntitySelect`. */
export type EntitySelectProps<T> = Omit<
  EntityPickerProps<T>,
  "open" | "onOpenChange" | "selectedId" | "onPick" | "onClear" | "title"
> & {
  /** The chosen record, or null. */
  value: T | null;
  onValueChange: (row: T | null) => void;
  /** What the field shows for a record ("Ayşe Yılmaz"). */
  getLabel: (row: T) => string;
  /** A short second detail shown after the label on desktop (a code, a number). */
  getDetail?: (row: T) => string;
  /** Heading of the dialog; the placeholder by default. */
  title?: string;
  placeholder?: string;
  /** Shows an × that empties the field and "Seçimi kaldır" in the dialog. */
  clearable?: boolean;
  disabled?: boolean;
  id?: string;
  className?: string;
  "aria-label"?: string;
  "aria-invalid"?: boolean | "true" | "false";
};

/** A field that picks a record from a searchable table in a dialog (bottom sheet on phones). */
export function EntitySelect<T>({
  value,
  onValueChange,
  getLabel,
  getDetail,
  title,
  placeholder = "Seçin",
  clearable = false,
  clearLabel = "Seçimi temizle",
  disabled,
  id,
  className,
  mobile,
  getRowId,
  ...picker
}: EntitySelectProps<T>) {
  const [open, setOpen] = useState(false);
  const sheet = useIsMobile(mobile);
  const detail = value && getDetail ? getDetail(value) : null;
  return (
    <>
      <PickerField
        slot="entity-select"
        open={open}
        onOpenChange={setOpen}
        text={value ? getLabel(value) : null}
        placeholder={placeholder}
        sheetTitle={title ?? placeholder}
        trailing={
          <>
            {detail ? (
              <span className="shrink-0 text-muted-foreground text-xs tabular max-md:hidden">{detail}</span>
            ) : null}
            <SearchIcon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
          </>
        }
        onClear={clearable && value ? () => onValueChange(null) : undefined}
        clearLabel={clearLabel}
        disabled={disabled}
        id={id}
        className={className}
        ariaLabel={picker["aria-label"]}
        ariaInvalid={picker["aria-invalid"]}
        sheet={sheet}
      />
      <EntityPicker
        {...picker}
        open={open}
        onOpenChange={setOpen}
        title={title ?? placeholder}
        getRowId={getRowId}
        selectedId={value ? getRowId(value) : null}
        onPick={(row) => onValueChange(row)}
        onClear={clearable ? () => onValueChange(null) : undefined}
        mobile={mobile}
      />
    </>
  );
}
