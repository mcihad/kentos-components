import { describe, expect, it } from "vitest";
import {
  answerInspection,
  type InspectionItem,
  inspectionProblem,
  inspectionSections,
  inspectionSummary,
} from "./inspection";

const items: InspectionItem[] = [
  { id: "a", title: "Yangın tüpü", section: "Yangın", critical: true, noteOnFail: true, photoOnFail: true },
  { id: "b", title: "Ruhsat asılı", section: "Belgeler" },
  { id: "c", title: "Acil çıkış", section: "Yangın" },
  { id: "d", title: "Öneri", optional: true },
];
const photo = { id: "p", url: "blob:p", takenAt: new Date(2026, 11, 10) };

describe("inspectionSections", () => {
  it("groups by section in order of first appearance", () => {
    expect(inspectionSections(items).map(([s, l]) => [s, l.map((i) => i.id)])).toEqual([
      ["Yangın", ["a", "c"]],
      ["Belgeler", ["b"]],
      ["", ["d"]],
    ]);
  });
});

describe("inspectionProblem", () => {
  it("wants an answer, unless the item is optional", () => {
    expect(inspectionProblem(items[0] as InspectionItem)).toBe("unanswered");
    expect(inspectionProblem(items[0] as InspectionItem, { note: "x" })).toBe("unanswered");
    expect(inspectionProblem(items[3] as InspectionItem)).toBeNull();
  });

  it("wants the note, then the photo of a failure", () => {
    const item = items[0] as InspectionItem;
    expect(inspectionProblem(item, { result: "fail", note: "  " })).toBe("note");
    expect(inspectionProblem(item, { result: "fail", note: "Boş" })).toBe("photo");
    expect(inspectionProblem(item, { result: "fail", note: "Boş", photos: [photo] })).toBeNull();
    expect(inspectionProblem(item, { result: "pass" })).toBeNull();
  });
});

describe("inspectionSummary", () => {
  it("is empty before the first answer", () => {
    const s = inspectionSummary(items, {});
    expect(s).toMatchObject({ total: 4, answered: 0, complete: false, score: null });
    expect(s.problems.map((p) => p.id)).toEqual(["a", "b", "c"]);
  });

  it("counts answers, critical failures and the score without the not applicable ones", () => {
    const s = inspectionSummary(items, {
      a: { result: "fail", note: "Boş", photos: [photo] },
      b: { result: "pass" },
      c: { result: "na" },
      gone: { result: "fail" },
    });
    expect(s).toMatchObject({
      answered: 3,
      pass: 1,
      fail: 1,
      na: 1,
      critical: 1,
      complete: true,
      score: 0.5,
    });
  });
});

describe("answerInspection", () => {
  it("changes one answer and keeps the rest", () => {
    const before = { a: { result: "pass" as const, note: "n" } };
    expect(answerInspection(before, "a", { result: "fail" })).toEqual({ a: { result: "fail", note: "n" } });
    expect(answerInspection(before, "b", { result: "na" })).toEqual({ ...before, b: { result: "na" } });
    expect(before).toEqual({ a: { result: "pass", note: "n" } });
  });
});
