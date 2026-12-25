import { CheckIcon, SearchIcon } from "lucide-react";
import { type KeyboardEvent, type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { filterRows } from "../lib/foreign-key";
import { formatNumber } from "../lib/format";
import { useIsMobile } from "../lib/use-mobile";
import { cn } from "../lib/utils";
import { Button } from "../ui/button";
import { Checkbox } from "../ui/checkbox";
import { ActionSheet, ActionSheetContent } from "./action-sheet";
import { type DataColumn, DataTable } from "./data-table";
import { SearchInput } from "./input-group";
import type { PaginationProps } from "./pagination";
import { PickerField } from "./picker-field";
import { SidePanelArea } from "./side-panel";
import { WindowDialog, WindowDialogFooter, WindowDialogHeader, type WindowDialogSize } from "./window-dialog";

/*
 * Picks a record from another table: the field shows the chosen record; a tap
 * opens the records as a searchable table (a large dialog on desktop, a tall
 * bottom sheet on phones, where the table becomes the kit's phone list). A
 * click or Enter on a row picks it; the arrow keys move from the search into
 * the rows. Search and paging run in the browser, or on the server with
 * onSearchChange and pagination. EntityMultiSelect picks several: check
 * boxes, the picker stays open and "Seç (n)" confirms. `filters` puts the
 * list's basic filters and its advanced filter beside the search, at the top
 * left; on desktop the advanced filter opens inside the dialog, at the right
 * of the table, and the dialog is a window that moves, resizes and fills the
 * screen (WindowDialog). With `sizeStorageKey` it remembers its size, the
 * share of the advanced filter and whether that was open. EntityPicker is
 * the dialog alone, for pickers with their own field (ForeignSelect's
 * "Tabloda ara").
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
  /** Called with the picked row; the picker then closes (one row at a time). */
  onPick?: (row: T) => void;
  /** Several rows: check boxes, the picker stays open and "Seç (n)" confirms (`selectedRows`, `onConfirm`). */
  multiple?: boolean;
  /** Rows already chosen when the picker opens (multiple). */
  selectedRows?: readonly T[];
  /** Called with the chosen rows on "Seç (n)" (multiple); the picker then closes. */
  onConfirm?: (rows: T[]) => void;
  /** Text of the confirm button (multiple); "Seç (n)" by default. */
  confirmLabel?: (count: number) => string;
  /** Text the browser search matches; every column's value by default. */
  searchText?: (row: T) => string;
  /** Server search: called (after a pause in typing) with the query; rows are shown as given. */
  onSearchChange?: (query: string) => void;
  /** Server paging: props of the pagination under the table. */
  pagination?: PaginationProps;
  /** Beside the search, at the top left: the basic filters of the list and its advanced filter (`FilterBar`'s chips). */
  filters?: ReactNode;
  /** Desktop: the width the dialog opens with (default `lg`); `xl` for a table of many columns. */
  size?: WindowDialogSize;
  /** Desktop: a button in the header fills the screen with the dialog (default true). */
  expandable?: boolean;
  /** Opens filling the screen (desktop). */
  defaultFullScreen?: boolean;
  fullScreenLabel?: string;
  exitFullScreenLabel?: string;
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
  /**
   * Desktop: remembers under this key the size the user gave the dialog, the share of the advanced filter in it and,
   * with `useSidePanelOpen`, whether that was open.
   */
  sizeStorageKey?: string;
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
  multiple = false,
  selectedRows,
  onConfirm,
  confirmLabel = (n) => (n ? `Seç (${formatNumber(n)})` : "Seç"),
  searchText,
  onSearchChange,
  pagination,
  filters,
  size = "lg",
  expandable = true,
  defaultFullScreen = false,
  fullScreenLabel = "Tam ekran",
  exitFullScreenLabel = "Tam ekrandan çık",
  pageSize = 20,
  loading,
  error,
  itemLabel = "kayıt",
  searchPlaceholder = "Ara",
  empty,
  onClear,
  clearLabel = "Seçimi temizle",
  columnsStorageKey,
  sizeStorageKey,
  mobile,
}: EntityPickerProps<T>) {
  const sheet = useIsMobile(mobile);
  const [query, setQuery] = useState("");
  const settled = useDebounced(query, 250);
  const server = !!onSearchChange;
  const body = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);

  // Rows checked so far (multiple), by id: they stay checked across searches and pages.
  const [draft, setDraft] = useState<Map<string, T>>(() => new Map());
  const reported = useRef<string | null>(null);
  // Closing forgets the search; a new opening starts with the rows chosen before.
  // biome-ignore lint/correctness/useExhaustiveDependencies: only an opening or closing resets.
  useEffect(() => {
    if (!open) {
      setQuery("");
      reported.current = null;
      return;
    }
    setDraft(new Map((selectedRows ?? []).map((r) => [getRowId(r), r])));
  }, [open]);
  // An emptied search is reported at once (an opening, the × in the box); typing waits for a pause.
  const wanted = query ? settled : "";
  useEffect(() => {
    if (!open || !onSearchChange || reported.current === wanted) return;
    reported.current = wanted;
    onSearchChange(wanted);
  }, [open, wanted, onSearchChange]);

  const textOf = useMemo(() => searchText ?? columnsText(columns), [searchText, columns]);
  const shown = useMemo(
    () => (server ? rows : filterRows(rows, query, textOf)),
    [server, rows, query, textOf],
  );
  const selected = selectedId == null ? undefined : rows.find((r) => getRowId(r) === selectedId);
  // The chosen row may not be among the loaded rows (a server search): it can still be cleared.
  const canClear = !multiple && selectedId != null && !!onClear;

  const toggle = (row: T) =>
    setDraft((d) => {
      const next = new Map(d);
      const id = getRowId(row);
      if (next.has(id)) next.delete(id);
      else next.set(id, row);
      return next;
    });
  const pick = (row: T) => {
    if (multiple) return toggle(row);
    onPick?.(row);
    onOpenChange(false);
  };
  const confirm = () => {
    onConfirm?.([...draft.values()]);
    onOpenChange(false);
  };
  const isChosen = (row: T) => (multiple ? draft.has(getRowId(row)) : getRowId(row) === selectedId);

  // Multiple: a check box column leads (at the row's start on phones too); the first given column
  // keeps the look of a row's name. One row on a phone: a check marks the chosen row's end, as in
  // the platform's own pickers.
  // biome-ignore lint/correctness/useExhaustiveDependencies: toggle only reads the setter and getRowId.
  const shownColumns = useMemo((): readonly DataColumn<T>[] => {
    // People pick by the first column, so its long names give way last.
    const [name, ...others] = columns;
    const named = name ? [{ minWidth: "18rem", ...name }, ...others] : columns;
    if (!multiple) {
      if (!sheet) return named;
      const mark: DataColumn<T> = {
        id: "__chosen",
        header: "Seçili",
        hideable: false,
        mobile: "trailing",
        cell: (row) =>
          getRowId(row) === selectedId ? (
            <CheckIcon aria-label="Seçili" className="size-5 text-(--text-brand)" />
          ) : null,
      };
      return [...columns, mark];
    }
    const strong = named.map((c, i) =>
      i === 0 ? { ...c, className: cn("font-medium text-strong", c.className) } : c,
    );
    const check: DataColumn<T> = {
      id: "__pick",
      header: "Seç",
      hideable: false,
      width: "3rem",
      mobile: "leading",
      cell: (row) => (
        <Checkbox
          checked={draft.has(getRowId(row))}
          aria-label={`${rowText(columns, row)} seç`}
          // The row toggles too: keep the click from reaching it.
          onClick={(e) => e.stopPropagation()}
          onCheckedChange={() => toggle(row)}
        />
      ),
    };
    return [check, ...strong];
  }, [multiple, sheet, selectedId, columns, draft, getRowId]);

  // Arrow keys walk from the search into the rows and back; Enter in the search picks the first row
  // as the table shows it (sorted, paged). On a phone Return only puts the keyboard away.
  const rowTargets = () =>
    Array.from(body.current?.querySelectorAll<HTMLElement>("tbody tr[tabindex], [data-row-open]") ?? []);
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp" && e.key !== "Enter") return;
    const targets = rowTargets();
    const inSearch = e.target === search.current;
    if (e.key === "Enter") {
      if (!inSearch) return;
      if (sheet) {
        e.preventDefault();
        search.current?.blur();
        return;
      }
      if (loading || multiple || !targets[0]) return;
      e.preventDefault();
      targets[0].click();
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
      className={filters ? "min-w-0 flex-[1_1_14rem]" : undefined}
    />
  );
  // The filters stand beside the search while there is room for both, and under it together.
  const controls = filters ? (
    <div data-slot="entity-picker-filters" className="flex min-w-0 flex-wrap items-center gap-2">
      {searchBox}
      <div className="flex min-w-0 flex-wrap items-center gap-2">{filters}</div>
    </div>
  ) : (
    searchBox
  );

  const table = (
    <DataTable
      columns={shownColumns}
      rows={shown}
      getRowId={getRowId}
      caption={title}
      onRowClick={pick}
      rowClassName={(r) =>
        isChosen(r) ? "bg-(--surface-selected) hover:bg-(--surface-selected)" : undefined
      }
      freezeFirstColumn={!multiple}
      // Picking many rows has a check box column of its own at the start.
      indicator={!multiple}
      loading={loading && rows.length === 0}
      refreshing={loading && rows.length > 0}
      error={error}
      itemLabel={itemLabel}
      pageSize={server ? undefined : pageSize}
      pagination={server ? pagination : undefined}
      manual={server}
      columnsStorageKey={columnsStorageKey}
      // The rows are for picking, not for taking away.
      exportable={false}
      toolbar={sheet ? undefined : controls}
      empty={
        empty ?? (
          <p className="px-4 py-10 text-center text-muted-foreground text-sm">
            {query ? `“${query}” ile eşleşen ${itemLabel} yok.` : `Gösterilecek ${itemLabel} yok.`}
          </p>
        )
      }
      fill={!sheet}
      mobileChevron={false}
      mobileSkipEmpty
      mobile={sheet}
      className="rounded-none border-0 bg-transparent shadow-none"
    />
  );

  const summary = multiple ? (
    <span className="min-w-0 truncate text-muted-foreground text-sm">
      {draft.size
        ? `${formatNumber(draft.size)} ${itemLabel} seçili`
        : `Satırlara dokunarak ${itemLabel} seçin`}
    </span>
  ) : selected ? (
    <span className="min-w-0 truncate text-muted-foreground text-sm">
      Seçili: <span className="font-medium text-foreground">{selectedLabel(columns, selected)}</span>
    </span>
  ) : loading ? (
    // The table counts its rows itself.
    <span className="text-muted-foreground text-sm max-md:hidden">Yükleniyor…</span>
  ) : null;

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
              {controls}
            </div>
            <div ref={body} className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain">
              {table}
            </div>
            <div className="flex shrink-0 items-center gap-2 border-t p-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] group-data-[keyboard]/sheet:pb-2">
              {multiple ? (
                <>
                  <Button variant="outline" className="flex-1" onClick={() => onOpenChange(false)}>
                    Vazgeç
                  </Button>
                  <Button className="flex-1" onClick={confirm}>
                    {confirmLabel(draft.size)}
                  </Button>
                </>
              ) : null}
              {canClear ? (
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
              {multiple ? null : (
                <Button variant="outline" className="flex-1" onClick={() => onOpenChange(false)}>
                  Vazgeç
                </Button>
              )}
            </div>
          </div>
        </ActionSheetContent>
      </ActionSheet>
    );
  }

  return (
    <WindowDialog
      open={open}
      onOpenChange={onOpenChange}
      size={size}
      expandable={expandable}
      defaultFullScreen={defaultFullScreen}
      // Nothing is typed here that a click beside it could throw away.
      dismissOnOutside
      minWidth={filters ? 640 : 420}
      minHeight={320}
      sizeStorageKey={sizeStorageKey}
      mobile={mobile}
      data-slot="entity-picker"
      className="h-[min(88svh,48rem)]"
      onKeyDown={onKeyDown}
      // The search waits for typing, or the focus of a picker without one goes to its first field.
      onOpenAutoFocus={(e) => {
        if (!search.current) return;
        e.preventDefault();
        search.current.focus();
      }}
    >
      <WindowDialogHeader
        title={title}
        description={description}
        fullScreenLabel={fullScreenLabel}
        exitFullScreenLabel={exitFullScreenLabel}
      />
      {/* The advanced filter among `filters` opens here, at the right of the table, and narrows it. */}
      <SidePanelArea sizeStorageKey={sizeStorageKey} className="flex-1">
        <div ref={body} className="h-full min-h-0">
          {table}
        </div>
      </SidePanelArea>
      <WindowDialogFooter status={summary}>
        {multiple && draft.size ? (
          <Button variant="ghost" onClick={() => setDraft(new Map())}>
            Temizle
          </Button>
        ) : null}
        {canClear ? (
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
        {multiple ? <Button onClick={confirm}>{confirmLabel(draft.size)}</Button> : null}
      </WindowDialogFooter>
    </WindowDialog>
  );
}

// A row's name as text (a check box's label): the title column's value, else the first column with
// one; a column drawn only by `cell` has no text to give.
function rowText<T>(columns: readonly DataColumn<T>[], row: T): string {
  const title = columns.find((c) => c.mobile === "title");
  for (const c of title ? [title, ...columns] : columns) {
    const v = c.value?.(row);
    if (v != null && v !== "") return String(v);
  }
  return "Satırı";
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
  | "open"
  | "onOpenChange"
  | "selectedId"
  | "onPick"
  | "onClear"
  | "title"
  | "multiple"
  | "selectedRows"
  | "onConfirm"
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
  /** Called as the dialog opens and closes: load the rows only while it is open. */
  onOpenChange?: (open: boolean) => void;
  disabled?: boolean;
  id?: string;
  className?: string;
  "aria-label"?: string;
  "aria-invalid"?: boolean | "true" | "false";
  "aria-describedby"?: string;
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
  onOpenChange,
  disabled,
  id,
  className,
  mobile,
  getRowId,
  ...picker
}: EntitySelectProps<T>) {
  const [open, setOpenState] = useState(false);
  const setOpen = (next: boolean) => {
    setOpenState(next);
    onOpenChange?.(next);
  };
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
        ariaDescribedby={picker["aria-describedby"]}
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
        clearLabel={clearLabel}
        mobile={mobile}
      />
    </>
  );
}

/** Props of `EntityMultiSelect`. */
export type EntityMultiSelectProps<T> = Omit<
  EntityPickerProps<T>,
  | "open"
  | "onOpenChange"
  | "selectedId"
  | "onPick"
  | "onClear"
  | "title"
  | "multiple"
  | "selectedRows"
  | "onConfirm"
> & {
  /** The chosen records. */
  value: readonly T[];
  onValueChange: (rows: T[]) => void;
  /** What the field shows for a record ("Ayşe Yılmaz"). */
  getLabel: (row: T) => string;
  /** Names the field lists before "+n" (default 2). */
  maxLabels?: number;
  /** What the field shows for the chosen records, in place of their first names and "+n", such as "3 kullanıcı seçili"; `null` keeps the names. */
  summarize?: (rows: readonly T[]) => string | null;
  /** Heading of the dialog; the placeholder by default. */
  title?: string;
  placeholder?: string;
  /** Shows an × that empties the field. */
  clearable?: boolean;
  /** Called as the dialog opens and closes: load the rows only while it is open. */
  onOpenChange?: (open: boolean) => void;
  disabled?: boolean;
  id?: string;
  className?: string;
  "aria-label"?: string;
  "aria-invalid"?: boolean | "true" | "false";
  "aria-describedby"?: string;
};

/** "Ayşe Yılmaz, Mehmet Kaya +3": the first names of a selection and how many more. */
function listLabel<T>(rows: readonly T[], getLabel: (row: T) => string, max: number): string | null {
  if (!rows.length) return null;
  const names = rows.slice(0, Math.max(1, max)).map(getLabel).join(", ");
  const rest = rows.length - Math.max(1, max);
  return rest > 0 ? `${names} +${formatNumber(rest)}` : names;
}

/** A field that picks several records from a searchable table: check boxes, then "Seç (n)". */
export function EntityMultiSelect<T>({
  value,
  onValueChange,
  getLabel,
  maxLabels = 2,
  summarize,
  title,
  placeholder = "Seçin",
  clearable = false,
  clearLabel = "Seçimi temizle",
  onOpenChange,
  disabled,
  id,
  className,
  mobile,
  getRowId,
  ...picker
}: EntityMultiSelectProps<T>) {
  const [open, setOpenState] = useState(false);
  const setOpen = (next: boolean) => {
    setOpenState(next);
    onOpenChange?.(next);
  };
  const sheet = useIsMobile(mobile);
  return (
    <>
      <PickerField
        slot="entity-multi-select"
        open={open}
        onOpenChange={setOpen}
        text={(value.length ? summarize?.(value) : null) ?? listLabel(value, getLabel, maxLabels)}
        placeholder={placeholder}
        sheetTitle={title ?? placeholder}
        trailing={<SearchIcon aria-hidden className="size-4 shrink-0 text-muted-foreground" />}
        onClear={clearable && value.length ? () => onValueChange([]) : undefined}
        clearLabel={clearLabel}
        disabled={disabled}
        id={id}
        className={className}
        ariaLabel={picker["aria-label"]}
        ariaInvalid={picker["aria-invalid"]}
        ariaDescribedby={picker["aria-describedby"]}
        sheet={sheet}
      />
      <EntityPicker
        {...picker}
        open={open}
        onOpenChange={setOpen}
        title={title ?? placeholder}
        getRowId={getRowId}
        multiple
        selectedRows={value}
        onConfirm={onValueChange}
        mobile={mobile}
      />
    </>
  );
}
