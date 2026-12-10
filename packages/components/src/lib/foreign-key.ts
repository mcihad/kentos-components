// Foreign keys as data: which table a field points into, which field holds the
// key, and what the field shows instead of the bare key ("{kod} – {ad}"). The
// pickers (`common/foreign-select`, `common/entity-select`) take accessor
// functions; `foreignAccessors` builds them from this description, so a form
// driven by metadata can configure a foreign key without code.

import { foldText } from "./search";

/** What a field shows for a row: a template, fields joined with " – ", or a function. */
export type ForeignDisplay<T> = string | readonly string[] | ((row: T) => string);

/**
 * A foreign key: the table it points into, its key field and what to show.
 *
 *   { table: "birimler", keyField: "id", display: "{kod} – {ad}", description: "mudurluk" }
 */
export type ForeignKeyMeta = {
  /** The table (or endpoint) the key points into: "birimler". */
  table: string;
  /** Field holding the key: "id". */
  keyField: string;
  /** What the field shows: a template ("{kod} – {ad}") or fields joined with " – ". */
  display: string | readonly string[];
  /** Muted second line, the same way. */
  description?: string | readonly string[];
  /** Fields the search matches; the display fields by default. */
  searchFields?: readonly string[];
};

/** Accessors the pickers take, built by `foreignAccessors`. */
export type ForeignAccessors<T> = {
  getKey: (row: T) => string;
  getLabel: (row: T) => string;
  getDescription?: (row: T) => string;
  /** Text the search matches. */
  getSearchText: (row: T) => string;
};

type Row = Record<string, unknown>;

const placeholder = /\{([^{}]+)\}/g;

function text(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) return value.toLocaleDateString("tr-TR");
  return String(value);
}

/** The value at a field path ("mudurluk.ad") of a row, or undefined. */
export function fieldValue(row: unknown, path: string): unknown {
  let at: unknown = row;
  for (const part of path.split(".")) {
    if (at === null || typeof at !== "object") return undefined;
    at = (at as Row)[part];
  }
  return at;
}

/** Field names a template or field list reads: "{kod} – {ad}" → ["kod", "ad"]. */
export function displayFields(display: string | readonly string[]): string[] {
  if (typeof display !== "string") return [...display];
  const out: string[] = [];
  for (const m of display.matchAll(placeholder)) out.push((m[1] ?? "").trim());
  return out.length ? out : [display];
}

/**
 * The text a row shows. A template fills its "{field}" places and drops the
 * separators around empty ones ("{kod} – {ad}" with no kod reads "Fen İşleri");
 * a field list joins the non-empty values with " – "; a bare field name reads
 * that field.
 */
export function foreignLabel<T>(row: T, display: ForeignDisplay<T>): string {
  if (typeof display === "function") return display(row);
  if (typeof display !== "string") {
    return display
      .map((f) => text(fieldValue(row, f)).trim())
      .filter(Boolean)
      .join(" – ");
  }
  if (!display.includes("{")) return text(fieldValue(row, display)).trim();
  // Split into literal and field parts, then keep a literal only between two filled fields.
  const parts: { field: boolean; value: string }[] = [];
  let last = 0;
  for (const m of display.matchAll(placeholder)) {
    const at = m.index ?? 0;
    if (at > last) parts.push({ field: false, value: display.slice(last, at) });
    parts.push({ field: true, value: text(fieldValue(row, (m[1] ?? "").trim())).trim() });
    last = at + m[0].length;
  }
  if (last < display.length) parts.push({ field: false, value: display.slice(last) });
  let out = "";
  let filled = false;
  let pending = "";
  for (const p of parts) {
    if (!p.field) {
      pending += p.value;
      continue;
    }
    if (!p.value) {
      pending = filled ? pending : "";
      continue;
    }
    out += (filled ? pending : pending.trimStart().replace(/^[\s\-–—,/|:·)\]]+/, "")) + p.value;
    filled = true;
    pending = "";
  }
  // A trailing literal stays when it closes a bracket the label opened ("({kod})").
  if (filled && /^[\s)\]]+$/.test(pending)) out += pending;
  return out.trim();
}

/** Accessors for rows described by a `ForeignKeyMeta`. */
export function foreignAccessors<T = Row>(meta: ForeignKeyMeta): ForeignAccessors<T> {
  const description = meta.description;
  const searchFields = meta.searchFields ?? displayFields(meta.display);
  return {
    getKey: (row) => text(fieldValue(row, meta.keyField)),
    getLabel: (row) => foreignLabel(row, meta.display),
    getDescription: description ? (row) => foreignLabel(row, description) : undefined,
    getSearchText: (row) => searchFields.map((f) => text(fieldValue(row, f))).join(" "),
  };
}

/** Rows whose search text holds every word of the query (Turkish-aware); all rows for an empty query. */
export function filterRows<T>(rows: readonly T[], query: string, searchText: (row: T) => string): T[] {
  const words = foldText(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [...rows];
  return rows.filter((row) => {
    const hay = foldText(searchText(row));
    return words.every((w) => hay.includes(w));
  });
}

/** A `resolve` for `ForeignSelect` made by `batchResolve`. */
export type BatchResolver<T> = ((key: string, signal?: AbortSignal) => Promise<T | null>) & {
  /** Forgets every row (after an edit elsewhere); the next ask loads again. */
  clear: () => void;
  /** Remembers rows already at hand (a list that came with its rows). */
  prime: (rows: readonly T[]) => void;
};

/**
 * Turns a loader of many rows into a `resolve` for `ForeignSelect`: keys asked
 * for in the same moment (a table of 50 rows, each with a ForeignSelect) go
 * out as one request, at most `max` keys each, and a key asked for again is
 * answered from memory. A key the loader does not return resolves to null; a
 * failed load is forgotten, so the next ask tries again. One caller giving up
 * (its signal aborts) does not cancel the request for the others.
 *
 *   const resolveBirim = batchResolve((ids, signal) => api.birimler({ ids }, signal), (b) => String(b.id));
 */
export function batchResolve<T>(
  loadMany: (keys: string[], signal: AbortSignal) => Promise<T[]>,
  getKey: (row: T) => string,
  { delay = 10, max = 100 }: { delay?: number; max?: number } = {},
): BatchResolver<T> {
  const known = new Map<string, Promise<T | null>>();
  let queue: { key: string; settle: (row: T | null) => void; fail: (reason: unknown) => void }[] = [];
  let timer: ReturnType<typeof setTimeout> | null = null;

  const flush = () => {
    timer = null;
    const batch = queue;
    queue = [];
    for (let at = 0; at < batch.length; at += Math.max(1, max)) {
      const part = batch.slice(at, at + Math.max(1, max));
      // Through a promise, so a loader that throws at once fails its callers instead of leaving them waiting.
      Promise.resolve()
        .then(() =>
          loadMany(
            part.map((p) => p.key),
            new AbortController().signal,
          ),
        )
        .then(
          (rows) => {
            const byKey = new Map(rows.map((r) => [getKey(r), r]));
            for (const p of part) p.settle(byKey.get(p.key) ?? null);
          },
          (reason) => {
            for (const p of part) {
              known.delete(p.key);
              p.fail(reason);
            }
          },
        );
    }
  };

  const ask = (key: string): Promise<T | null> => {
    const cached = known.get(key);
    if (cached) return cached;
    const promise = new Promise<T | null>((settle, fail) => {
      queue.push({ key, settle, fail });
    });
    known.set(key, promise);
    // Callers get the failure through their own promise; this one is only remembered.
    promise.catch(() => {});
    if (queue.length >= max) {
      if (timer) clearTimeout(timer);
      flush();
    } else if (!timer) timer = setTimeout(flush, delay);
    return promise;
  };

  const resolver = (key: string, signal?: AbortSignal): Promise<T | null> => {
    // A caller that already gave up asks for nothing.
    if (signal?.aborted) return Promise.reject(signal.reason);
    const promise = ask(key);
    if (!signal) return promise;
    return new Promise<T | null>((settle, fail) => {
      const onAbort = () => fail(signal.reason);
      signal.addEventListener("abort", onAbort, { once: true });
      promise.then(
        (row) => {
          signal.removeEventListener("abort", onAbort);
          settle(row);
        },
        (reason) => {
          signal.removeEventListener("abort", onAbort);
          fail(reason);
        },
      );
    });
  };
  resolver.clear = () => known.clear();
  resolver.prime = (rows: readonly T[]) => {
    for (const r of rows) known.set(getKey(r), Promise.resolve(r));
  };
  return resolver;
}
