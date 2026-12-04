import { describe, expect, it } from "vitest";
import {
  type AuditEntry,
  auditChangeKind,
  auditDelta,
  auditStatus,
  diffRecords,
  diffWords,
  filterAudit,
  filterAuditChanges,
  formatAuditValue,
  groupAuditByDay,
  revertBlock,
  revertPlan,
  sameAuditValue,
} from "./audit";

const entry = (id: string, at: string, more: Partial<AuditEntry> = {}): AuditEntry => ({
  id,
  at: new Date(at),
  action: "update",
  entity: { type: "permit", typeLabel: "Yapı ruhsatı", id: "RU-1", label: "Çınar Apartmanı" },
  actor: { name: "Ayşe Yılmaz" },
  ...more,
});
const price = (before: number, after: number) => ({
  changes: [{ field: "price", label: "Birim bedel", before, after }],
});

describe("values", () => {
  it("compares by content", () => {
    expect(sameAuditValue({ a: [1, new Date(0)] }, { a: [1, new Date(0)] })).toBe(true);
    expect(sameAuditValue({ a: 1 }, { a: 1, b: undefined })).toBe(false);
    expect(sameAuditValue([1], { 0: 1 })).toBe(false);
  });

  it("finds the fields that differ", () => {
    expect(
      diffRecords(
        { name: "a", area: 1, note: "" },
        { name: "a", area: 2, note: null },
        { area: { label: "Alan" } },
      ),
    ).toEqual([{ field: "area", label: "Alan", before: 1, after: 2 }]);
    expect(diffRecords(null, { name: "a" })).toHaveLength(1);
  });

  it("formats in Turkish and masks what is sensitive", () => {
    expect(formatAuditValue(null)).toBe("(boş)");
    expect(formatAuditValue(false)).toBe("Hayır");
    expect(formatAuditValue({ n: 10n })).toBe('{"n":"10"}');
    expect(formatAuditValue(12450.5)).toBe("12.450,5");
    expect(formatAuditValue(1250, { kind: "money" }).replace(/\s/g, "")).toBe("₺1.250,00");
    expect(formatAuditValue("12345678901", { sensitive: true })).toBe("••••••");
    expect(formatAuditValue(new Date("2026-12-04T00:00:00Z"), { kind: "date" }, { timeZone: "UTC" })).toBe(
      "4 Ara 2026",
    );
  });

  it("tells the kinds of change and the size of a move", () => {
    expect(auditChangeKind({ field: "a", before: "", after: 1 })).toBe("added");
    expect(auditChangeKind({ field: "a", before: false, after: null })).toBe("removed");
    expect(auditDelta({ field: "a", before: 45.2, after: 48.5 })).toBe(3.3);
    expect(auditDelta({ field: "a", before: 1, after: 2, sensitive: true })).toBeNull();
    expect(auditDelta({ field: "a", before: "1", after: 2 })).toBeNull();
  });

  it("searches the fields of a record, never inside sensitive values", () => {
    const changes = [
      { field: "owner", label: "Malik", group: "Kimlik", before: "Hasan Öz", after: "Öz Yapı" },
      { field: "nationalId", label: "T.C. kimlik no", before: "111", after: "222", sensitive: true },
      { field: "note", label: "Not", before: null, after: "yeni" },
    ];
    expect(filterAuditChanges(changes, { query: "oz yapi" }).map((c) => c.field)).toEqual(["owner"]);
    expect(filterAuditChanges(changes, { query: "kimlik" }).map((c) => c.field)).toEqual([
      "owner",
      "nationalId",
    ]);
    expect(filterAuditChanges(changes, { query: "222" })).toEqual([]);
    expect(filterAuditChanges(changes, { kind: "added" }).map((c) => c.field)).toEqual(["note"]);
  });

  it("marks changed words", () => {
    const diff = diffWords("Bina iki katlıdır.", "Bina üç katlıdır.");
    expect(diff.before.filter((s) => s.changed).map((s) => s.text)).toEqual(["iki"]);
    expect(diff.after.filter((s) => s.changed).map((s) => s.text)).toEqual(["üç"]);
    expect(diffWords("", "yeni").before).toEqual([]);
    expect(diffWords("a ".repeat(600), "b ".repeat(600)).after[0]?.changed).toBe(true);
    // One word changed in a long text stays one word.
    const long = Array.from({ length: 2000 }, (_, i) => `k${i}`).join(" ");
    const one = diffWords(long, long.replace("k1000", "yeni"));
    expect(one.after.filter((s) => s.changed).map((s) => s.text)).toEqual(["yeni"]);
  });
});

describe("lists", () => {
  const entries = [
    entry("A-1", "2026-12-02T09:00:00Z"),
    entry("A-3", "2026-12-04T08:00:00Z", { action: "delete" }),
    entry("A-2", "2026-12-03T22:30:00Z", { actor: null }),
  ];
  const now = new Date("2026-12-04T10:00:00Z");

  it("groups by the day of the given time zone", () => {
    const days = groupAuditByDay(entries, { now, timeZone: "Europe/Istanbul" });
    expect(days.map((d) => [d.label, d.entries.map((e) => e.id)])).toEqual([
      ["Bugün", ["A-3", "A-2"]],
      ["2 Ara 2026", ["A-1"]],
    ]);
    expect(groupAuditByDay(entries, { now, timeZone: "UTC" })[1]?.label).toBe("Dün");
  });

  it("folds a long history quickly the first time it is searched", () => {
    const many = Array.from({ length: 2000 }, (_, i) =>
      entry(`B-${i}`, "2026-12-01T00:00:00Z", {
        changes: Array.from({ length: 240 }, (_, k) => ({
          field: `k${k}`,
          label: `Mali bilgiler açıklaması ${k}`,
        })),
      }),
    );
    const started = performance.now();
    expect(filterAudit(many, { query: "yok" })).toEqual([]);
    expect(performance.now() - started).toBeLessThan(1000);
  }, 20_000);

  it("searches without diacritics and filters by action", () => {
    expect(filterAudit(entries, { query: "cinar" })).toHaveLength(3);
    expect(filterAudit(entries, { query: "ayse" })).toHaveLength(2);
    expect(filterAudit(entries, { actions: ["delete"] }).map((e) => e.id)).toEqual(["A-3"]);
    expect(filterAudit(entries, { entityTypes: ["parcel"] })).toEqual([]);
  });
});

describe("reverting", () => {
  it("says why a record cannot be reverted", () => {
    const at = "2026-12-01T00:00:00Z";
    expect(revertBlock(entry("a", at, price(1, 2)))).toBeNull();
    expect(revertBlock(entry("a", at))).toBe("empty");
    expect(revertBlock(entry("a", at, { revertedBy: "b" }))).toBe("reverted");
    expect(auditStatus(entry("a", at, { revertedBy: "b" }))).toBe("reverted");
    expect(revertBlock(entry("a", at, { status: "failed" }))).toBe("failed");
    expect(revertBlock(entry("a", at, { action: "export" }))).toBe("unsupported");
    expect(revertBlock(entry("a", at, { action: "delete" }))).toBeNull();
    expect(revertBlock(entry("a", at, { ...price(1, 2), revertible: false }))).toBe("blocked");
  });

  it("turns the changes around and finds later work", () => {
    const first = entry("a", "2026-12-01T00:00:00Z", price(42, 45));
    const second = entry("b", "2026-12-02T00:00:00Z", price(45, 48));
    const plan = revertPlan(first, [first, second]);
    expect(plan.effect).toBe("values");
    expect(plan.changes).toMatchObject([{ from: 45, to: 42 }]);
    expect(plan.conflicts).toMatchObject([{ field: "price", value: 48, entry: { id: "b" } }]);
    expect(revertPlan(second, [first, second]).conflicts).toEqual([]);
  });

  it("sees no conflict once later work was reverted again", () => {
    const first = entry("a", "2026-12-01T00:00:00Z", price(42, 45));
    const second = entry("b", "2026-12-02T00:00:00Z", { ...price(45, 48), revertedBy: "c" });
    const back = entry("c", "2026-12-03T00:00:00Z", { ...price(48, 45), action: "revert", reverts: "b" });
    const failed = entry("d", "2026-12-04T00:00:00Z", { ...price(45, 99), status: "failed" });
    expect(revertPlan(first, [first, second, back, failed]).conflicts).toEqual([]);
  });

  it("plans a record of two thousand fields quickly", () => {
    const fields = (offset: number) => ({
      changes: Array.from({ length: 2000 }, (_, i) => ({ field: `f${i}`, before: i, after: i + offset })),
    });
    const history = Array.from({ length: 40 }, (_, k) =>
      entry(`h${k}`, `2026-12-02T10:${10 + k}:00Z`, fields(k + 2)),
    );
    const started = performance.now();
    const plan = revertPlan(entry("a", "2026-12-01T00:00:00Z", fields(1)), history);
    expect(plan.conflicts).toHaveLength(2000);
    expect(performance.now() - started).toBeLessThan(500);
  });

  it("counts every later work before deleting a created record", () => {
    const created = entry("a", "2026-12-01T00:00:00Z", { action: "create", ...price(0, 1) });
    const note = entry("b", "2026-12-02T00:00:00Z", {
      changes: [{ field: "note", before: null, after: "x" }],
    });
    expect(revertPlan(created, [note]).conflicts).toMatchObject([{ field: "note", value: "x" }]);
    const opaque = entry("c", "2026-12-02T00:00:00Z");
    expect(revertPlan(created, [opaque]).conflicts).toMatchObject([{ field: null, entry: { id: "c" } }]);
    const undone = entry("d", "2026-12-02T00:00:00Z", { revertedBy: "e" });
    const back = entry("e", "2026-12-03T00:00:00Z", { action: "revert", reverts: "d" });
    expect(revertPlan(created, [undone, back]).conflicts).toEqual([]);
  });

  it("judges a record by its latest deletion or restoring", () => {
    const update = entry("a", "2026-12-01T00:00:00Z", price(1, 2));
    const gone = entry("b", "2026-12-02T00:00:00Z", { action: "delete" });
    expect(revertPlan(update, [gone]).conflicts).toMatchObject([{ field: null, entry: { id: "b" } }]);
    const restored = entry("c", "2026-12-03T00:00:00Z", { action: "restore" });
    expect(revertPlan(update, [gone, restored]).conflicts).toEqual([]);
    const created = entry("d", "2026-12-01T00:00:00Z", { action: "create" });
    expect(revertPlan(created, [gone, restored]).conflicts).toMatchObject([{ entry: { id: "c" } }]);
  });

  it("deletes what was created and restores what was deleted", () => {
    const created = entry("a", "2026-12-01T00:00:00Z", { action: "create" });
    const deleted = entry("b", "2026-12-02T00:00:00Z", { action: "delete" });
    expect(revertPlan(created, [deleted])).toMatchObject({ effect: "delete", conflicts: [{ field: null }] });
    expect(revertPlan(deleted, [created]).effect).toBe("restore");
  });
});
