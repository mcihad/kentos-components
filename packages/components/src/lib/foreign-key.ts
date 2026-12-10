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
