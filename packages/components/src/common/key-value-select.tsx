import { ChevronsUpDownIcon, PlusIcon } from "lucide-react";
import { type FormEvent, useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import {
  categoryItems,
  type KeyValueCategory,
  type KeyValueItem,
  type KeyValueSource,
  keyValueKey,
  keyValueProblem,
  offeredItems,
  uniqueKey,
} from "../lib/key-value";
import { foldText } from "../lib/search";
import { useIsMobile } from "../lib/use-mobile";
import { cn } from "../lib/utils";
import { Button } from "../ui/button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../ui/dialog";
import { Input } from "../ui/input";
import { Combobox, ComboboxList, type ComboboxOption } from "./combobox";
import { Field } from "./field";
import { PickerField } from "./picker-field";
import { Spinner } from "./spinner";

/*
 * Picks a value from a key-value list (birim tipi, stok tipi) and adds a
 * missing one on the spot: the + joined to the field opens a dialog with a
 * short form (name, suggested code), and a search that finds nothing offers
 * "“Koli” ekle", which opens it with the name filled in. The
 * list comes from a `KeyValueSource` by category; fields on one page that read
 * the same source and category share one load and see each other's additions.
 * With `categories` and `onCategoryChange` the field leads with a category
 * picker ("anahtar"), and changing it empties the value.
 *
 *   const units = memoryKeyValueSource(seed); // or an API source
 *   <KeyValueSelect source={units} category="birim-tipi" value={unit} onValueChange={setUnit} />
 */

// One load per source and category, shared by every field on the page. `lists` keeps the
// lists that arrived, so a field mounting later starts with one instead of "Yükleniyor…".
const loads = new WeakMap<KeyValueSource, Map<string, Promise<KeyValueItem[]>>>();
const lists = new WeakMap<KeyValueSource, Map<string, { items: KeyValueItem[]; at: number }>>();
const listeners = new WeakMap<KeyValueSource, Set<(item: KeyValueItem) => void>>();
// An opening older than this asks again for values other users added meanwhile.
const STALE_MS = 30_000;

function bySource<V>(map: WeakMap<KeyValueSource, Map<string, V>>, source: KeyValueSource) {
  let inner = map.get(source);
  if (!inner) {
    inner = new Map();
    map.set(source, inner);
  }
  return inner;
}

function load(source: KeyValueSource, category: string, fresh = false): Promise<KeyValueItem[]> {
  const byCategory = bySource(loads, source);
  const known = byCategory.get(category);
  if (known && !fresh) return known;
  const next = Promise.resolve().then(() => source.list(category));
  byCategory.set(category, next);
  next.then(
    (items) => bySource(lists, source).set(category, { items, at: Date.now() }),
    // A failed load is not kept: the next field (or "Yeniden dene") asks again.
    () => {
      if (byCategory.get(category) === next) byCategory.delete(category);
    },
  );
  return next;
}

function announce(source: KeyValueSource, item: KeyValueItem) {
  const byCategory = loads.get(source);
  const known = byCategory?.get(item.category);
  const add = (list: KeyValueItem[]) => (list.some((i) => i.key === item.key) ? list : [...list, item]);
  if (byCategory && known) byCategory.set(item.category, known.then(add));
  const kept = lists.get(source)?.get(item.category);
  if (kept) kept.items = add(kept.items);
  for (const listener of listeners.get(source) ?? []) listener(item);
}

type Status = { state: "loading" } | { state: "ready"; items: KeyValueItem[] } | { state: "failed" };

function keptStatus(source: KeyValueSource, category: string): Status | undefined {
  const kept = lists.get(source)?.get(category);
  return kept ? { state: "ready", items: categoryItems(kept.items, category) } : undefined;
}

function useCategory(source: KeyValueSource, category: string) {
  const [status, setStatus] = useState<Status>(() => keptStatus(source, category) ?? { state: "loading" });
  const [attempt, setAttempt] = useState(0);
  // Only the retry that was clicked skips the shared load, not every later category.
  const retrying = useRef(false);
  const current = useRef(category);
  current.current = category;
  // biome-ignore lint/correctness/useExhaustiveDependencies: attempt is how "Yeniden dene" runs it again.
  useEffect(() => {
    let live = true;
    const fresh = retrying.current;
    retrying.current = false;
    setStatus((fresh ? undefined : keptStatus(source, category)) ?? { state: "loading" });
    load(source, category, fresh).then(
      (items) => live && setStatus({ state: "ready", items: categoryItems(items, category) }),
      () => live && setStatus({ state: "failed" }),
    );
    const onAdd = (item: KeyValueItem) => {
      if (item.category !== category) return;
      setStatus((s) =>
        s.state === "ready" && !s.items.some((i) => i.key === item.key)
          ? { state: "ready", items: categoryItems([...s.items, item], category) }
          : s,
      );
    };
    let set = listeners.get(source);
    if (!set) {
      set = new Set();
      listeners.set(source, set);
    }
    set.add(onAdd);
    return () => {
      live = false;
      set.delete(onAdd);
    };
  }, [source, category, attempt]);
  // An opening shows the list at hand and, when it is old, asks again for what others added.
  const refresh = useCallback(() => {
    const kept = lists.get(source)?.get(category);
    if (!kept || Date.now() - kept.at < STALE_MS) return;
    load(source, category, true).then(
      (items) =>
        current.current === category && setStatus({ state: "ready", items: categoryItems(items, category) }),
      () => {},
    );
  }, [source, category]);
  const retry = () => {
    retrying.current = true;
    setAttempt((n) => n + 1);
  };
  return { status, retry, refresh };
}

/** Props of `KeyValueSelect`. */
export type KeyValueSelectProps = {
  /** Where the lists are read and added (`memoryKeyValueSource` or an API source). */
  source: KeyValueSource;
  /** Key of the list to pick from ("birim-tipi"). */
  category: string;
  /** Key of the chosen item ("KG"), or null. */
  value: string | null;
  onValueChange: (key: string | null, item: KeyValueItem | null) => void;
  /** Lists to choose from; with `onCategoryChange` the field leads with a category picker. */
  categories?: readonly KeyValueCategory[];
  onCategoryChange?: (category: string) => void;
  /** Whether users may add values here; by default when the source can create and the category is extensible. */
  allowAdd?: boolean;
  /** Called after an item was added (and chosen). */
  onAdded?: (item: KeyValueItem) => void;
  placeholder?: string;
  categoryPlaceholder?: string;
  /** Title of the phone sheet; defaults to the category's name. */
  title?: string;
  /** Shows an × that empties the field. */
  clearable?: boolean;
  addLabel?: string;
  clearLabel?: string;
  disabled?: boolean;
  id?: string;
  className?: string;
  "aria-label"?: string;
  "aria-invalid"?: boolean | "true" | "false";
  "aria-describedby"?: string;
  /** Forces the phone (true) or desktop (false) presentation. */
  mobile?: boolean;
};

/** Picks a value of a key-value list by category and adds a missing one in place. */
export function KeyValueSelect({
  source,
  category,
  value,
  onValueChange,
  categories,
  onCategoryChange,
  allowAdd,
  onAdded,
  placeholder = "Seçin",
  categoryPlaceholder = "Liste seçin",
  title,
  clearable = false,
  addLabel = "Yeni değer ekle",
  clearLabel = "Seçimi temizle",
  disabled,
  id,
  className,
  mobile,
  ...aria
}: KeyValueSelectProps) {
  const sheet = useIsMobile(mobile);
  const { status, retry, refresh } = useCategory(source, category);
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [label, setLabel] = useState("");
  const [key, setKey] = useState("");
  const [keyTouched, setKeyTouched] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const formId = useId();
  const root = useRef<HTMLDivElement>(null);

  const meta = categories?.find((c) => c.key === category);
  // "Birim tipi seçin" names the list "Birim tipi"; a bare "Seçin" names nothing.
  const name = title ?? meta?.label ?? (placeholder.replace(/(^|\s+)seçin$/iu, "").trim() || "Değer");
  const items = status.state === "ready" ? status.items : [];
  const chosen = items.find((i) => i.key === value) ?? null;
  const canAdd = (allowAdd ?? meta?.extensible !== false) && !!source.create && status.state === "ready";
  const suggested = useMemo(
    () =>
      uniqueKey(
        keyValueKey(label),
        items.map((i) => i.key),
      ),
    [label, items],
  );
  const shownKey = keyTouched ? key : suggested;

  const options = useMemo(
    (): ComboboxOption[] =>
      offeredItems(items, value).map((i) => ({
        value: i.key,
        label: i.label,
        description: i.active === false ? "Kullanımdan kalktı" : i.description,
        keywords: [i.key],
      })),
    [items, value],
  );

  // The form opens in a dialog of its own, from the + or from a search that found nothing.
  const startAdd = (typed = "") => {
    setLabel(typed);
    setKey("");
    setKeyTouched(false);
    setProblem(null);
    setOpen(false);
    setAdding(true);
  };

  const create = async (draftLabel: string, draftKey: string) => {
    if (!source.create) return;
    const draft = { label: draftLabel.trim(), key: draftKey };
    const found = keyValueProblem(items, category, draft);
    if (found) {
      setProblem(found);
      return false;
    }
    setSaving(true);
    setProblem(null);
    try {
      const item = await source.create(category, draft);
      announce(source, item);
      onValueChange(item.key, item);
      onAdded?.(item);
      setAdding(false);
      return true;
    } catch (e) {
      setProblem(e instanceof Error && e.message ? e.message : "Değer eklenemedi. Yeniden deneyin.");
      return false;
    } finally {
      setSaving(false);
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    void create(label, shownKey);
  };

  const text =
    status.state === "failed"
      ? "Liste yüklenemedi"
      : chosen
        ? chosen.label
        : value !== null && status.state === "loading"
          ? "Yükleniyor…"
          : value;

  const addTitle = `Yeni ${name.toLocaleLowerCase("tr")} değeri`;
  const addDialog = (
    // A save in progress finishes before the dialog closes.
    <Dialog open={adding} onOpenChange={(next) => !saving && setAdding(next)}>
      <DialogContent
        className="sm:max-w-sm"
        // The field shows the value just added, or keeps the focus when nothing was added.
        onCloseAutoFocus={(e) => {
          const field = root.current?.querySelector<HTMLElement>("button[aria-haspopup]");
          if (!field) return;
          e.preventDefault();
          field.focus();
        }}
      >
        <DialogHeader>
          <DialogTitle>{addTitle}</DialogTitle>
          <DialogDescription>Eklenen değer, bu listeyi kullanan her alanda seçilir.</DialogDescription>
        </DialogHeader>
        <DialogBody>
          <form id={formId} onSubmit={submit} noValidate className="grid gap-(--form-gap)">
            <Field label="Ad" required htmlFor={`${formId}-label`} error={problem ?? undefined}>
              <Input
                id={`${formId}-label`}
                value={label}
                autoComplete="off"
                aria-invalid={problem ? true : undefined}
                onChange={(e) => {
                  setLabel(e.target.value);
                  setProblem(null);
                }}
              />
            </Field>
            <Field label="Kod" required htmlFor={`${formId}-key`}>
              <Input
                id={`${formId}-key`}
                value={shownKey}
                placeholder="Addan önerilir"
                autoComplete="off"
                spellCheck={false}
                className="font-mono uppercase placeholder:font-sans placeholder:normal-case"
                onChange={(e) => {
                  setKeyTouched(true);
                  setKey(
                    foldText(e.target.value)
                      .toUpperCase()
                      .replace(/[^A-Z0-9_]/g, ""),
                  );
                  setProblem(null);
                }}
              />
            </Field>
          </form>
        </DialogBody>
        <DialogFooter>
          <Button type="button" variant="ghost" disabled={saving} onClick={() => setAdding(false)}>
            Vazgeç
          </Button>
          <Button type="submit" form={formId} loading={saving}>
            Ekle
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );

  const list =
    status.state === "failed" ? (
      <div className="grid justify-items-center gap-2 px-4 py-6 text-center text-muted-foreground text-sm">
        Liste yüklenemedi.
        <Button variant="outline" size="sm" onClick={retry}>
          Yeniden dene
        </Button>
      </div>
    ) : (
      <ComboboxList
        options={options}
        multiple={false}
        sheet={sheet}
        loading={status.state === "loading"}
        searchPlaceholder={`${name} ara`}
        emptyText={canAdd ? "Bu listede değer yok; + ile ekleyin." : "Eşleşen değer yok."}
        isSelected={(v) => v === value}
        onPick={(o) => {
          onValueChange(o.value, items.find((i) => i.key === o.value) ?? null);
          setOpen(false);
        }}
        onCreate={canAdd ? (q) => startAdd(q) : undefined}
      />
    );

  const picker = (
    <PickerField
      slot="key-value-select"
      rootProps={{ ref: root }}
      open={open}
      onOpenChange={(next) => {
        if (next && !open) refresh();
        setOpen(next);
      }}
      text={text}
      placeholder={placeholder}
      sheetTitle={name}
      trailing={
        saving && !open ? (
          <Spinner className="size-4 text-muted-foreground" />
        ) : (
          <ChevronsUpDownIcon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
        )
      }
      actions={canAdd ? [{ icon: PlusIcon, label: addLabel, onClick: () => startAdd() }] : undefined}
      onClear={clearable && value !== null ? () => onValueChange(null, null) : undefined}
      clearLabel={clearLabel}
      disabled={disabled}
      id={id}
      ariaLabel={aria["aria-label"]}
      ariaInvalid={aria["aria-invalid"] ?? (status.state === "failed" ? true : undefined)}
      ariaDescribedby={aria["aria-describedby"]}
      sheet={sheet}
      className={categories && onCategoryChange ? undefined : className}
      sheetProps={{
        className: cn(options.length > 6 && "h-[min(80svh,40rem)]"),
        bodyClassName: "overflow-hidden",
      }}
      popoverProps={{ className: "w-(--radix-popover-trigger-width) min-w-60", "aria-label": name }}
    >
      {list}
    </PickerField>
  );
  const field = (
    <>
      {picker}
      {addDialog}
    </>
  );

  if (!categories || !onCategoryChange) return field;
  return (
    <div
      data-slot="key-value-select-group"
      className={cn("grid gap-2 md:grid-cols-[minmax(9rem,2fr)_3fr]", className)}
    >
      <Combobox
        options={categories.map((c) => ({ value: c.key, label: c.label, description: c.description }))}
        value={category}
        onValueChange={(next) => {
          if (!next || next === category) return;
          onCategoryChange(next);
          onValueChange(null, null);
        }}
        placeholder={categoryPlaceholder}
        aria-label={categoryPlaceholder}
        disabled={disabled}
        mobile={mobile}
      />
      {field}
    </div>
  );
}
