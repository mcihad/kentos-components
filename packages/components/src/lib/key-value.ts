// Key-value lists ("lookup" tables): small, user-extendable value lists kept
// by category, such as birim tipleri (Adet, Kilogram, Metre) or stok tipleri.
// A category is the list's key ("birim-tipi"); each item has a stable key
// that records store ("KG") and a label people read ("Kilogram"). The field
// that picks from them is `common/key-value-select`; this file is the data
// model, the rules for adding an item and a source that keeps lists in
// memory (demos, tests, prototypes).

import { foldText } from "./search";

/** A list of values: "birim-tipi" → "Birim tipi". */
export type KeyValueCategory = {
  /** Stable key of the list, used to load its items. */
  key: string;
  /** Name people read ("Birim tipi"). */
  label: string;
  description?: string;
  /** Whether users may add values from a field (default true). */
  extensible?: boolean;
};

/** One value of a category. Records store `key`; fields show `label`. */
export type KeyValueItem = {
  /** Key of the category the item belongs to. */
  category: string;
  /** Stable key within the category ("KG"); what a record stores. */
  key: string;
  /** Name people read ("Kilogram"). */
  label: string;
  /** Muted second line in the list ("1000 g"). */
  description?: string;
  /** Position in the list; items without one follow, by label. */
  order?: number;
  /** Retired items stay readable on old records but are not offered (default true). */
  active?: boolean;
};

/** What a user types to add an item; the key is suggested from the label when left out. */
export type KeyValueDraft = {
  label: string;
  key?: string;
  description?: string;
};

/**
 * Where a field reads and adds items: an API in an application, a memory
 * source in demos. Without `create` the field offers no add button.
 */
export type KeyValueSource = {
  list: (category: string, signal?: AbortSignal) => Promise<KeyValueItem[]>;
  create?: (
    category: string,
    draft: Required<Pick<KeyValueDraft, "label" | "key">> & KeyValueDraft,
  ) => Promise<KeyValueItem>;
};

/** Longest key `keyValueKey` suggests. */
export const keyValueKeyLength = 32;

const keyPattern = /^[A-Z0-9][A-Z0-9_]*$/;

/**
 * A key suggested from a label: Turkish letters folded, upper case, words
 * joined by "_": "Koli (12'li)" → "KOLI_12_LI". Empty when the label has no
 * letter or digit.
 */
export function keyValueKey(label: string): string {
  return foldText(label)
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, keyValueKeyLength)
    .replace(/_+$/g, "");
}

/** `base`, or `base_2`, `base_3`… when that key is taken. */
export function uniqueKey(base: string, taken: Iterable<string>): string {
  const used = new Set(taken);
  if (!used.has(base)) return base;
  for (let n = 2; ; n++) {
    const next = `${base}_${n}`;
    if (!used.has(next)) return next;
  }
}

/** Items of one category in list order: by `order`, then label (Turkish). */
export function categoryItems(items: readonly KeyValueItem[], category: string): KeyValueItem[] {
  return items
    .filter((i) => i.category === category)
    .sort(
      (a, b) =>
        (a.order ?? Number.POSITIVE_INFINITY) - (b.order ?? Number.POSITIVE_INFINITY) ||
        a.label.localeCompare(b.label, "tr", { sensitivity: "base" }),
    );
}

/**
 * The items a field offers: active ones, plus `current` when it is retired
 * (an old record keeps showing its value).
 */
export function offeredItems(items: readonly KeyValueItem[], current?: string | null): KeyValueItem[] {
  return items.filter((i) => i.active !== false || i.key === current);
}

/** The label of a stored key, or null when the category has no such item. */
export function keyValueLabel(
  items: readonly KeyValueItem[],
  category: string,
  key: string | null | undefined,
): string | null {
  if (key == null) return null;
  return items.find((i) => i.category === category && i.key === key)?.label ?? null;
}

/** An item of the category whose label reads the same (case and Turkish letters ignored). */
export function findByLabel(
  items: readonly KeyValueItem[],
  category: string,
  label: string,
): KeyValueItem | undefined {
  const folded = foldText(label.trim());
  return items.find((i) => i.category === category && foldText(i.label) === folded);
}

/** Why a draft cannot be added, in Turkish, or null when it can. */
export function keyValueProblem(
  items: readonly KeyValueItem[],
  category: string,
  draft: KeyValueDraft,
): string | null {
  const label = draft.label.trim();
  if (!label) return "Bir ad yazın.";
  if (findByLabel(items, category, label)) return "Bu adla bir değer zaten var.";
  const key = draft.key?.trim() ?? keyValueKey(label);
  if (!key) return "Kod için ad harf ya da rakam içermeli.";
  if (!keyPattern.test(key)) return "Kod büyük harf, rakam ve _ içerebilir; harf ya da rakamla başlar.";
  if (key.length > keyValueKeyLength) return `Kod en çok ${keyValueKeyLength} karakter olabilir.`;
  if (items.some((i) => i.category === category && i.key === key))
    return "Bu kod başka bir değerde kullanılıyor.";
  return null;
}

/**
 * The item a draft becomes: trimmed label, the typed key or a free one
 * suggested from the label; last in a list with its own `order`. Check
 * `keyValueProblem` first.
 */
export function draftItem(
  items: readonly KeyValueItem[],
  category: string,
  draft: KeyValueDraft,
): KeyValueItem {
  const own = items.filter((i) => i.category === category);
  const label = draft.label.trim();
  const typed = draft.key?.trim();
  const key =
    typed ||
    uniqueKey(
      keyValueKey(label),
      own.map((i) => i.key),
    );
  const description = draft.description?.trim();
  const item: KeyValueItem = { category, key, label, ...(description ? { description } : {}) };
  // A list kept in its own order gets the new item last; one sorted by label puts it in its place.
  if (own.some((i) => i.order !== undefined))
    item.order = own.reduce((max, i) => Math.max(max, i.order ?? 0), 0) + 1;
  return item;
}

/**
 * A source that keeps its items in memory: for demos, tests and screens built
 * before their API. `delay` (ms) imitates the network; `readOnly` leaves out
 * `create`.
 */
export function memoryKeyValueSource(
  seed: readonly KeyValueItem[],
  { delay = 0, readOnly = false }: { delay?: number; readOnly?: boolean } = {},
): KeyValueSource & { items: () => KeyValueItem[] } {
  let items = [...seed];
  const wait = (signal?: AbortSignal) =>
    new Promise<void>((resolve, reject) => {
      if (delay <= 0) return resolve();
      const t = setTimeout(resolve, delay);
      signal?.addEventListener("abort", () => {
        clearTimeout(t);
        reject(signal.reason);
      });
    });
  return {
    items: () => [...items],
    list: async (category, signal) => {
      await wait(signal);
      return categoryItems(items, category);
    },
    create: readOnly
      ? undefined
      : async (category, draft) => {
          await wait();
          const problem = keyValueProblem(items, category, draft);
          if (problem) throw new Error(problem);
          const item = draftItem(items, category, draft);
          items = [...items, item];
          return item;
        },
  };
}
