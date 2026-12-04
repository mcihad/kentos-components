/*
 * Audit records as an interface shows them: who changed what, when, from
 * where, and the values before and after. Plain values only; applications
 * convert their own records. These functions compare, group and search the
 * records and work out what reverting one would do. Nothing here changes data.
 */

import { type DateFormatOptions, formatDate, formatDateTime, formatNumber } from "./format";
import { formatMoney } from "./money";
import { foldText, matchesQuery } from "./search";

/** What was done; applications may add their own actions. */
export type AuditAction = "create" | "update" | "delete" | "restore" | "revert" | (string & {});
/** What became of the recorded operation. */
export type AuditStatus = "applied" | "reverted" | "failed";
/** How a value is drawn. */
export type AuditValueKind = "text" | "number" | "money" | "date" | "boolean" | "status" | "json";

/** One field before and after. */
export type AuditChange = {
  field: string;
  label?: string;
  /** Section of the record the field belongs to, for records with many fields. */
  group?: string;
  kind?: AuditValueKind;
  before?: unknown;
  after?: unknown;
  /** Shown masked. Send a masked value instead if the browser must not receive it. */
  sensitive?: boolean;
  /** ISO 4217 code for kind "money"; TRY by default. */
  currency?: string;
};
/** How a field is shown, apart from its values. */
export type AuditFieldSpec = Pick<AuditChange, "label" | "group" | "kind" | "sensitive" | "currency">;

/** The record a change belongs to. */
export type AuditEntity = { type: string; typeLabel?: string; id: string; label?: string };
/** Who did it. */
export type AuditActor = { name: string; id?: string; email?: string; role?: string; src?: string };
/** Where it came from. */
export type AuditSource = {
  channel?: string;
  ip?: string;
  userAgent?: string;
  requestId?: string;
  sessionId?: string;
};

/** One recorded operation on a record. */
export type AuditEntry = {
  id: string;
  at: Date;
  action: AuditAction;
  entity: AuditEntity;
  /** null: the system itself (jobs, integrations). */
  actor: AuditActor | null;
  /** "applied" by default, "reverted" when `revertedBy` is set. */
  status?: AuditStatus;
  changes?: AuditChange[];
  reason?: string;
  /** Why a failed operation failed. */
  error?: string;
  source?: AuditSource;
  version?: { from?: number | string; to?: number | string };
  /** false forbids reverting; true allows it for the application's own actions. */
  revertible?: boolean;
  revertBlockedReason?: string;
  /** Id of the record that reverted this one. */
  revertedBy?: string;
  /** Id of the record this one reverts. */
  reverts?: string;
  metadata?: Record<string, string | number | boolean>;
};

const bigintAsText = (_: string, value: unknown) => (typeof value === "bigint" ? String(value) : value);

const isEmpty = (value: unknown) => value === null || value === undefined || value === "";

/** Equal by content: dates by instant, lists and objects by their parts. */
export function sameAuditValue(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (a instanceof Date || b instanceof Date)
    return a instanceof Date && b instanceof Date && a.getTime() === b.getTime();
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const left = a as Record<string, unknown>;
  const right = b as Record<string, unknown>;
  const keys = Object.keys(left);
  return (
    keys.length === Object.keys(right).length &&
    keys.every((key) => Object.hasOwn(right, key) && sameAuditValue(left[key], right[key]))
  );
}

/**
 * The fields that differ between two snapshots of a record, in the order of
 * `fields`, then as found. null is a record that did not or no longer exists.
 */
export function diffRecords(
  before: Record<string, unknown> | null,
  after: Record<string, unknown> | null,
  fields: Record<string, AuditFieldSpec> = {},
): AuditChange[] {
  const keys = new Set([...Object.keys(fields), ...Object.keys(before ?? {}), ...Object.keys(after ?? {})]);
  return [...keys].flatMap((field) => {
    const from = before?.[field];
    const to = after?.[field];
    if (sameAuditValue(from, to) || (isEmpty(from) && isEmpty(to))) return [];
    return [{ field, ...fields[field], before: from, after: to }];
  });
}

/** Words and time zone for values. */
export type AuditValueFormat = DateFormatOptions & { empty?: string; yes?: string; no?: string };

/** A value as text, in Turkish; sensitive values stay masked. */
export function formatAuditValue(
  value: unknown,
  spec: AuditFieldSpec = {},
  { timeZone, empty = "(boş)", yes = "Evet", no = "Hayır" }: AuditValueFormat = {},
): string {
  if (isEmpty(value)) return empty;
  if (spec.sensitive) return "••••••";
  if (typeof value === "boolean") return value ? yes : no;
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return empty;
    return spec.kind === "date" ? formatDate(value, { timeZone }) : formatDateTime(value, { timeZone });
  }
  if (typeof value === "number" || typeof value === "bigint")
    return spec.kind === "money" ? formatMoney(Number(value), spec.currency) : formatNumber(value);
  return typeof value === "object" ? JSON.stringify(value, bigintAsText) : String(value);
}

export type AuditChangeKind = "added" | "removed" | "changed";

/** Whether a field got its first value, lost it, or changed. */
export function auditChangeKind({ before, after }: AuditChange): AuditChangeKind {
  if (isEmpty(before) && !isEmpty(after)) return "added";
  return !isEmpty(before) && isEmpty(after) ? "removed" : "changed";
}

/** How much a number or an amount moved; null for anything else and for sensitive fields. */
export function auditDelta({ before, after, sensitive }: AuditChange): number | null {
  if (sensitive || typeof before !== "number" || typeof after !== "number") return null;
  const delta = after - before;
  // Floating point noise (48.5 - 45.2) stays out of sight.
  return Number.isFinite(delta) && delta !== 0 ? Number(delta.toPrecision(12)) : null;
}

/** Changes of one record matching a kind and a search over names and (unmasked) values. */
export function filterAuditChanges(
  changes: readonly AuditChange[],
  { query = "", kind }: { query?: string; kind?: AuditChangeKind },
  format: AuditValueFormat = {},
): AuditChange[] {
  return changes.filter((change) => {
    if (kind && auditChangeKind(change) !== kind) return false;
    if (!query.trim()) return true;
    const values = change.sensitive
      ? []
      : [change.before, change.after].map((value) => formatAuditValue(value, change, format));
    return matchesQuery(query, change.label ?? change.field, [change.field, change.group ?? "", ...values]);
  });
}

/** The status of a record, "reverted" when something reverted it. */
export function auditStatus(entry: AuditEntry): AuditStatus {
  return entry.status ?? (entry.revertedBy ? "reverted" : "applied");
}

const dayFormats = new Map<string, Intl.DateTimeFormat>();

// "2026-12-04" in the given zone.
function dayKey(date: Date, timeZone?: string): string {
  let format = dayFormats.get(timeZone ?? "");
  if (!format) {
    format = new Intl.DateTimeFormat("en-CA", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      timeZone,
    });
    dayFormats.set(timeZone ?? "", format);
  }
  return format.format(date);
}

/** The records of one calendar day. */
export type AuditDay = { key: string; label: string; entries: AuditEntry[] };

/** The records by calendar day, newest first: "Bugün", "Dün", then dates. */
export function groupAuditByDay(
  entries: readonly AuditEntry[],
  {
    timeZone,
    now = new Date(),
    today = "Bugün",
    yesterday = "Dün",
  }: DateFormatOptions & { now?: Date; today?: string; yesterday?: string } = {},
): AuditDay[] {
  const current = dayKey(now, timeZone);
  const [y = 0, m = 1, d = 1] = current.split("-").map(Number);
  const previous = new Date(Date.UTC(y, m - 1, d - 1)).toISOString().slice(0, 10);
  const days = new Map<string, AuditDay>();
  for (const entry of [...entries].sort((a, b) => b.at.getTime() - a.at.getTime())) {
    const key = dayKey(entry.at, timeZone);
    let day = days.get(key);
    if (!day) {
      const label =
        key === current ? today : key === previous ? yesterday : formatDate(entry.at, { timeZone });
      day = { key, label, entries: [] };
      days.set(key, day);
    }
    day.entries.push(entry);
  }
  return [...days.values()];
}

/** What to keep when filtering records. */
export type AuditFilter = {
  query?: string;
  actions?: readonly string[];
  entityTypes?: readonly string[];
};

const searchTexts = new WeakMap<AuditEntry, string>();

// A record's searchable words, folded once: lists are searched on every key.
function searchText(entry: AuditEntry): string {
  let text = searchTexts.get(entry);
  if (text === undefined) {
    text = foldText(
      [
        entry.id,
        entry.entity.id,
        entry.entity.label,
        entry.entity.typeLabel,
        entry.actor?.name,
        entry.reason,
        ...(entry.changes ?? []).map((change) => change.label ?? change.field),
      ]
        .filter(Boolean)
        .join("\n"),
    );
    searchTexts.set(entry, text);
  }
  return text;
}

/** Turkish-aware search over ids, names, people, reasons and field names; empty lists filter nothing. */
export function filterAudit(
  entries: readonly AuditEntry[],
  { query = "", actions = [], entityTypes = [] }: AuditFilter,
): AuditEntry[] {
  const wanted = foldText(query.trim());
  return entries.filter(
    (entry) =>
      (!actions.length || actions.includes(entry.action)) &&
      (!entityTypes.length || entityTypes.includes(entry.entity.type)) &&
      (!wanted || searchText(entry).includes(wanted)),
  );
}

/** The reason a record cannot be reverted. */
export type AuditRevertBlock = "reverted" | "failed" | "blocked" | "unsupported" | "empty";

const revertible = new Set(["create", "update", "delete", "restore", "revert"]);

/** Why a record cannot be reverted, or null when it can. */
export function revertBlock(entry: AuditEntry): AuditRevertBlock | null {
  const status = auditStatus(entry);
  if (status !== "applied") return status;
  if (entry.revertible === false) return "blocked";
  if (!revertible.has(entry.action) && entry.revertible !== true) return "unsupported";
  const needsFields = entry.action === "update" || entry.action === "revert";
  return needsFields && !entry.changes?.length && entry.revertible !== true ? "empty" : null;
}

export type AuditRevertPlan = {
  /** What reverting does to the record. */
  effect: "values" | "delete" | "restore";
  /** `from` is the value the record held after the change, `to` the one it returns to. */
  changes: { change: AuditChange; from: unknown; to: unknown }[];
  /** Later records whose work reverting would undo too. `field` is null for the whole record. */
  conflicts: { field: string | null; value: unknown; entry: AuditEntry }[];
};

/**
 * What reverting `entry` would do, given the other records: its changes turned
 * around, and what was changed again since.
 */
export function revertPlan(entry: AuditEntry, history: readonly AuditEntry[] = []): AuditRevertPlan {
  const effect =
    entry.action === "delete"
      ? "restore"
      : ["create", "restore"].includes(entry.action)
        ? "delete"
        : "values";
  const later = history
    .filter(
      (other) =>
        other.id !== entry.id &&
        other.entity.type === entry.entity.type &&
        other.entity.id === entry.entity.id &&
        other.at.getTime() > entry.at.getTime() &&
        other.status !== "failed",
    )
    .sort((a, b) => a.at.getTime() - b.at.getTime());
  const changes = (entry.changes ?? []).map((change) => ({ change, from: change.after, to: change.before }));
  // The latest value of each field counts: a change reverted again leaves no
  // trace. One pass, as records may have hundreds of fields.
  const latest = new Map<string, { value: unknown; entry: AuditEntry }>();
  const original = new Map<string, unknown>();
  for (const other of later)
    for (const change of other.changes ?? []) {
      if (!original.has(change.field)) original.set(change.field, change.before);
      latest.set(change.field, { value: change.after, entry: other });
    }
  // A later record and the one that reverted it cancel each other out.
  const cancelled = new Set<string>();
  const present = new Set(later.map((other) => other.id));
  for (const other of later)
    if (other.revertedBy && present.has(other.revertedBy)) cancelled.add(other.id).add(other.revertedBy);
  const standing = later.filter((other) => !cancelled.has(other.id));

  const conflicts: AuditRevertPlan["conflicts"] = [];
  const lifecycle = standing.findLast((other) => ["create", "delete", "restore"].includes(other.action));
  // Writing values back is only lost on a deleted record; deleting or
  // restoring is overtaken by any later creation, deletion or restoring, and
  // deleting also by an edit that does not say what it changed.
  const overtaken =
    lifecycle && (effect !== "values" || lifecycle.action === "delete")
      ? lifecycle
      : effect === "delete"
        ? standing.findLast((other) => ["update", "revert"].includes(other.action) && !other.changes?.length)
        : undefined;
  if (overtaken) conflicts.push({ field: null, value: undefined, entry: overtaken });
  for (const change of entry.changes ?? []) {
    const last = latest.get(change.field);
    if (last && !sameAuditValue(last.value, change.after)) conflicts.push({ field: change.field, ...last });
  }
  if (effect === "delete") {
    // Deleting loses later work on any field, listed in this record or not.
    const listed = new Set(entry.changes?.map((change) => change.field));
    for (const [field, last] of latest)
      if (!listed.has(field) && !sameAuditValue(last.value, original.get(field)))
        conflicts.push({ field, ...last });
  }
  return { effect, changes, conflicts };
}

/** A run of text, changed or not. */
export type TextSegment = { text: string; changed: boolean };

// Larger texts are compared whole: the table below grows with the square.
const maxCells = 250_000;

/** Two texts split into runs of words, marking what was removed and what was added. */
export function diffWords(before: string, after: string): { before: TextSegment[]; after: TextSegment[] } {
  const a = before.split(/(\s+)/).filter(Boolean);
  const b = after.split(/(\s+)/).filter(Boolean);
  // Equal beginnings and ends need no table: an edit in a long text stays small.
  let head = 0;
  while (head < a.length && head < b.length && a[head] === b[head]) head++;
  let tail = 0;
  while (
    tail < a.length - head &&
    tail < b.length - head &&
    a[a.length - 1 - tail] === b[b.length - 1 - tail]
  )
    tail++;
  const left: TextSegment[] = [];
  const right: TextSegment[] = [];
  const add = (list: TextSegment[], text: string, changed: boolean) => {
    if (!text) return;
    const last = list.at(-1);
    if (last && last.changed === changed) last.text += text;
    else list.push({ text, changed });
  };
  const start = a.slice(0, head).join("");
  add(left, start, false);
  add(right, start, false);
  middle(a.slice(head, a.length - tail), b.slice(head, b.length - tail), add, left, right);
  const end = a.slice(a.length - tail).join("");
  add(left, end, false);
  add(right, end, false);
  return { before: left, after: right };
}

function middle(
  a: string[],
  b: string[],
  add: (list: TextSegment[], text: string, changed: boolean) => void,
  left: TextSegment[],
  right: TextSegment[],
) {
  if (a.length * b.length > maxCells) {
    add(left, a.join(""), true);
    add(right, b.join(""), true);
    return;
  }
  // Longest common subsequence, filled from the end.
  const common = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--)
      (common[i] as number[])[j] =
        a[i] === b[j]
          ? (common[i + 1]?.[j + 1] ?? 0) + 1
          : Math.max(common[i + 1]?.[j] ?? 0, common[i]?.[j + 1] ?? 0);
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      add(left, a[i++] ?? "", false);
      add(right, b[j++] ?? "", false);
    } else if (j >= b.length || (i < a.length && (common[i + 1]?.[j] ?? 0) >= (common[i]?.[j + 1] ?? 0)))
      add(left, a[i++] ?? "", true);
    else add(right, b[j++] ?? "", true);
  }
}
