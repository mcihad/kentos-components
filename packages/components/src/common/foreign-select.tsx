import { ChevronsUpDownIcon, TableIcon } from "lucide-react";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { filterRows } from "../lib/foreign-key";
import { useIsMobile } from "../lib/use-mobile";
import { cn } from "../lib/utils";
import { ComboboxList, type ComboboxOption } from "./combobox";
import type { DataColumn } from "./data-table";
import { EntityPicker } from "./entity-select";
import { PickerField } from "./picker-field";

/*
 * Picks a foreign key: the value is the key a record stores ("7"), the field
 * shows what it means ("FEN – Fen İşleri"). Rows come from an array or a
 * server search; an existing key the loaded rows do not hold is looked up
 * once with `resolve`, so an edit form that only has the key still reads
 * well. Quick search drops down under the field (a sheet on phones); with
 * `columns` a joined button opens the whole table (EntityPicker) for a
 * closer look. Build the accessors from metadata with `foreignAccessors`;
 * `batchResolve` turns many lookups (a table of forms) into one request.
 * With `onCreate`, a search that finds nothing offers to create the record
 * (the app opens its own form and returns the new row, which is then picked).
 *
 *   <ForeignSelect
 *     value={form.birimId} onValueChange={(id) => set("birimId", id)}
 *     search={(q, signal) => api.birimler(q, signal)} resolve={(id, signal) => api.birim(id, signal)}
 *     {...foreignAccessors({ table: "birimler", keyField: "id", display: "{kod} – {ad}" })}
 *     placeholder="Birim seçin"
 *   />
 */

/** Props of `ForeignSelect`. */
export type ForeignSelectProps<T> = {
  /** The stored key, or null. */
  value: string | null;
  /** Called with the key and its row (null when emptied). */
  onValueChange: (key: string | null, row: T | null) => void;
  getKey: (row: T) => string;
  /** What the field and list show for a row ("FEN – Fen İşleri"). */
  getLabel: (row: T) => string;
  /** Muted second line in the list. */
  getDescription?: (row: T) => string;
  /** Text the browser search matches; the label (and key) by default. */
  getSearchText?: (row: T) => string;
  /** Every row, searched in the browser. */
  rows?: readonly T[];
  /** Server search: rows matching the query (empty query: the first ones). */
  search?: (query: string, signal: AbortSignal) => Promise<T[]>;
  /** Loads the row of a key that the loaded rows do not hold. */
  resolve?: (key: string, signal: AbortSignal) => Promise<T | null>;
  /**
   * Offers "“Hukuk” ile yeni birim ekle" when the search finds no row reading
   * the same: open your own form with the typed text and return the new row
   * (it is picked), or null when the user gave up.
   */
  onCreate?: (query: string) => Promise<T | null | undefined> | T | null | undefined;
  /** Text of the create row; `“{query}” ile yeni {itemLabel} ekle` by default. */
  createLabel?: (query: string) => ReactNode;
  /** Columns of the full table; adds the joined "Tabloda ara" button. */
  columns?: readonly DataColumn<T>[];
  /** Shows the key after the label (default true). */
  showKey?: boolean;
  /** Rows the quick list shows at most (default 50); the table shows all. */
  limit?: number;
  placeholder?: string;
  /** Title of the phone sheet and the table; the placeholder by default. */
  title?: string;
  /** Noun for counts ("birim"). */
  itemLabel?: string;
  clearable?: boolean;
  clearLabel?: string;
  browseLabel?: string;
  /** Desktop: remembers under this key the size the user gave the window of the table. */
  sizeStorageKey?: string;
  disabled?: boolean;
  id?: string;
  className?: string;
  "aria-label"?: string;
  "aria-invalid"?: boolean | "true" | "false";
  "aria-describedby"?: string;
  /** Forces the phone (true) or desktop (false) presentation. */
  mobile?: boolean;
};

type Lookup = "idle" | "loading" | "missing";

/** The latest value, for effects that must not restart when a callback is a new function. */
function useLatest<V>(value: V) {
  const ref = useRef(value);
  ref.current = value;
  return ref;
}

/**
 * Server search with a pause after typing; the last query wins. The search
 * function is read when it runs, so an inline one does not restart it.
 */
function useServerSearch<T>(search: ForeignSelectProps<T>["search"], query: string, active: boolean) {
  const [rows, setRows] = useState<T[]>([]);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const latest = useLatest(search);
  const enabled = !!search;
  useEffect(() => {
    const search = latest.current;
    if (!enabled || !search || !active) return;
    const ctrl = new AbortController();
    setLoading(true);
    const t = setTimeout(() => {
      search(query, ctrl.signal).then(
        (found) => {
          if (ctrl.signal.aborted) return;
          setRows(found);
          setFailed(false);
          setLoading(false);
        },
        () => {
          if (ctrl.signal.aborted) return;
          setFailed(true);
          setLoading(false);
        },
      );
    }, 250);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [enabled, query, active, latest]);
  return { rows, loading, failed };
}

/** A field that stores a foreign key and shows the record it points to. */
export function ForeignSelect<T>({
  value,
  onValueChange,
  getKey,
  getLabel,
  getDescription,
  getSearchText,
  rows,
  search,
  resolve,
  onCreate,
  createLabel,
  columns,
  showKey = true,
  limit = 50,
  placeholder = "Seçin",
  title,
  itemLabel = "kayıt",
  clearable = false,
  clearLabel = "Seçimi temizle",
  browseLabel = "Tabloda ara",
  sizeStorageKey,
  disabled,
  id,
  className,
  mobile,
  ...aria
}: ForeignSelectProps<T>) {
  const sheet = useIsMobile(mobile);
  const [open, setOpen] = useState(false);
  const [browsing, setBrowsing] = useState(false);
  const [query, setQuery] = useState("");
  const [tableQuery, setTableQuery] = useState("");
  // Rows seen so far by key: the label of the value survives a new search.
  const known = useRef(new Map<string, T>());
  const [, bump] = useState(0);
  const [lookup, setLookup] = useState<Lookup>("idle");

  const quick = useServerSearch(search, query, open);
  const table = useServerSearch(search, tableQuery, browsing);
  const textOf = useMemo(
    () => getSearchText ?? ((r: T) => `${getLabel(r)} ${getKey(r)}`),
    [getSearchText, getLabel, getKey],
  );

  const remember = (list: readonly T[]) => {
    for (const r of list) known.current.set(getKey(r), r);
  };
  if (rows) remember(rows);
  remember(quick.rows);
  remember(table.rows);

  const current = value === null ? null : (known.current.get(value) ?? null);

  // A key nothing loaded holds yet: ask for its row once (again only when the key or the
  // number of given rows changes, not when a callback is a new function).
  const callbacks = useLatest({ resolve, getKey });
  const rowCount = rows?.length ?? 0;
  useEffect(() => {
    const { resolve, getKey } = callbacks.current;
    if (value === null || known.current.has(value)) {
      setLookup("idle");
      return;
    }
    if (!resolve) {
      // Empty rows may still be on their way: only rows at hand prove the key missing.
      setLookup(rowCount > 0 ? "missing" : "idle");
      return;
    }
    const ctrl = new AbortController();
    setLookup("loading");
    resolve(value, ctrl.signal).then(
      (row) => {
        if (ctrl.signal.aborted) return;
        if (row) {
          known.current.set(getKey(row), row);
          bump((n) => n + 1);
          setLookup("idle");
        } else setLookup("missing");
      },
      () => !ctrl.signal.aborted && setLookup("missing"),
    );
    return () => ctrl.abort();
  }, [value, rowCount, callbacks]);

  const found = (search ? quick.rows : filterRows(rows ?? [], query, textOf)).slice(0, limit);
  const options = useMemo(
    (): ComboboxOption[] =>
      found.map((r) => ({
        value: getKey(r),
        label: getLabel(r),
        description: getDescription?.(r),
      })),
    [found, getKey, getLabel, getDescription],
  );

  const choose = (row: T) => {
    known.current.set(getKey(row), row);
    onValueChange(getKey(row), row);
  };

  // Until the lookup has answered, a key with a resolver is loading (no "Bulunamadı" flash on the
  // first paint); without one, and with no rows yet, the key itself is all there is to show.
  const text = current
    ? getLabel(current)
    : value === null
      ? null
      : lookup === "missing"
        ? `Bulunamadı (${value})`
        : lookup === "loading" || resolve
          ? "Yükleniyor…"
          : value;
  const name = title ?? placeholder;
  const searchPlaceholder = `${name.replace(/ seçin$/i, "")} ara`;

  return (
    <>
      <PickerField
        slot="foreign-select"
        open={open}
        onOpenChange={(next) => {
          if (next) setQuery("");
          setOpen(next);
        }}
        text={text}
        placeholder={placeholder}
        sheetTitle={name}
        trailing={
          <>
            {showKey && value !== null && current ? (
              // The key is a detail for the eye, drawn by CSS: the label already says what it means,
              // and text in the button would have to be part of an aria-label's name. A narrow field
              // leaves it out, so the label keeps the room.
              <span
                aria-hidden
                data-key={value}
                className="hidden shrink-0 rounded-sm bg-(--surface-muted) px-1.5 font-mono text-2xs text-muted-foreground leading-5 after:content-[attr(data-key)] @[20rem]:block"
              />
            ) : null}
            <ChevronsUpDownIcon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
          </>
        }
        actions={
          columns ? [{ icon: TableIcon, label: browseLabel, onClick: () => setBrowsing(true) }] : undefined
        }
        onClear={clearable && value !== null ? () => onValueChange(null, null) : undefined}
        clearLabel={clearLabel}
        disabled={disabled}
        id={id}
        className={cn("@container", className)}
        ariaLabel={aria["aria-label"]}
        ariaInvalid={aria["aria-invalid"] ?? (lookup === "missing" ? true : undefined)}
        ariaDescribedby={aria["aria-describedby"]}
        sheet={sheet}
        sheetProps={{ className: "h-[min(80svh,40rem)]", bodyClassName: "overflow-hidden" }}
        popoverProps={{ className: "w-(--radix-popover-trigger-width) min-w-72", "aria-label": name }}
      >
        <ComboboxList
          options={options}
          multiple={false}
          sheet={sheet}
          loading={search ? quick.loading && quick.rows.length === 0 : false}
          // The rows are already narrowed here (browser or server).
          onSearchChange={setQuery}
          searchPlaceholder={searchPlaceholder}
          emptyText={quick.failed ? "Arama yapılamadı. Yeniden deneyin." : `Eşleşen ${itemLabel} yok.`}
          isSelected={(v) => v === value}
          onPick={(o) => {
            const row = found.find((r) => getKey(r) === o.value);
            if (row) choose(row);
            setOpen(false);
          }}
          // While a server search runs, the rows on screen answer the last query: offering to add
          // what was typed could create a record that exists.
          onCreate={
            onCreate && !(search && quick.loading)
              ? (typed) => {
                  setOpen(false);
                  // The app's form reports its own errors; a rejection only means nothing to pick.
                  Promise.resolve()
                    .then(() => onCreate(typed))
                    .then(
                      (row) => {
                        if (row) choose(row);
                      },
                      () => {},
                    );
                }
              : undefined
          }
          createLabel={createLabel ?? ((q) => `“${q}” ile yeni ${itemLabel} ekle`)}
        />
        {columns ? (
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              setBrowsing(true);
            }}
            className={cn(
              "flex w-full items-center gap-2 border-t px-3 py-2.5 text-left text-(--text-brand) text-sm outline-none hover:bg-(--surface-hover) focus-visible:bg-(--surface-hover)",
              sheet && "min-h-11 rounded-lg border-t-0 text-md",
            )}
          >
            <TableIcon aria-hidden className="size-4" />
            {browseLabel}
          </button>
        ) : null}
      </PickerField>
      {columns ? (
        <EntityPicker
          open={browsing}
          onOpenChange={(next) => {
            setBrowsing(next);
            if (!next) setTableQuery("");
          }}
          title={name}
          columns={columns}
          rows={search ? table.rows : (rows ?? [])}
          getRowId={getKey}
          selectedId={value}
          onPick={choose}
          searchText={textOf}
          searchPlaceholder={searchPlaceholder}
          onSearchChange={search ? setTableQuery : undefined}
          loading={search ? table.loading : false}
          error={
            table.failed ? (
              <p className="text-destructive text-sm">
                Kayıtlar yüklenemedi. Bağlantınızı denetleyip yeniden arayın.
              </p>
            ) : undefined
          }
          itemLabel={itemLabel}
          onClear={clearable ? () => onValueChange(null, null) : undefined}
          sizeStorageKey={sizeStorageKey}
          mobile={mobile}
        />
      ) : null}
    </>
  );
}
