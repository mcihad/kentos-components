import type { CapturedPhoto } from "./photo";

/*
 * A field inspection (denetim) as data: the items to check, the answers
 * given so far, and what is still missing before it can be finished. The
 * answers are the application's state; `common/inspection-checklist` draws
 * and edits them.
 */

/** The answer to one item: in order, not in order, or not applicable here. */
export type InspectionResult = "pass" | "fail" | "na";

/** One thing to check. */
export type InspectionItem = {
  id: string;
  /** What is checked, as a statement: "Yangın tüpü dolu ve süresi geçmemiş". */
  title: string;
  /** How to check it, shown small. */
  description?: string;
  /** Heading the list groups by; items keep their order inside it. */
  section?: string;
  /** A failure here is serious: marked on the row and counted apart. */
  critical?: boolean;
  /** Offers "Kapsam dışı" (default true). */
  allowNa?: boolean;
  /** May be left unanswered. */
  optional?: boolean;
  /** A "fail" needs a note saying why. */
  noteOnFail?: boolean;
  /** A "fail" needs at least one photo. */
  photoOnFail?: boolean;
};

/** A photo of an answer: a `CapturedPhoto`, or one stored already (`url` alone, no `file`). */
export type InspectionPhoto = Omit<CapturedPhoto, "file"> & { file?: File };

/** What was answered to one item. */
export type InspectionAnswer = {
  result?: InspectionResult;
  note?: string;
  photos?: readonly InspectionPhoto[];
};

/** The answers by item id. */
export type InspectionAnswers = Readonly<Record<string, InspectionAnswer>>;

/** What an item still needs: an answer, the reason of a failure, or a photo of it. */
export type InspectionProblem = "unanswered" | "note" | "photo";

/** Where an inspection stands. */
export type InspectionSummary = {
  total: number;
  answered: number;
  pass: number;
  fail: number;
  na: number;
  /** Failed items marked `critical`. */
  critical: number;
  /** Items still missing something, in order. */
  problems: { id: string; problem: InspectionProblem }[];
  /** Nothing is missing. */
  complete: boolean;
  /** Share of applicable answers that pass, 0–1; null before the first one. */
  score: number | null;
};

/** The items under their section, in order of first appearance; "" for those without one. */
export function inspectionSections(
  items: readonly InspectionItem[],
): [section: string, items: InspectionItem[]][] {
  const groups = new Map<string, InspectionItem[]>();
  for (const item of items) {
    const key = item.section ?? "";
    const list = groups.get(key);
    if (list) list.push(item);
    else groups.set(key, [item]);
  }
  return [...groups.entries()];
}

/** What an item still needs before the inspection can be finished, if anything. */
export function inspectionProblem(item: InspectionItem, answer?: InspectionAnswer): InspectionProblem | null {
  if (!answer?.result) return item.optional ? null : "unanswered";
  if (answer.result !== "fail") return null;
  if (item.noteOnFail && !answer.note?.trim()) return "note";
  if (item.photoOnFail && !answer.photos?.length) return "photo";
  return null;
}

/** Counts the answers and lists what is missing. Answers to items no longer listed do not count. */
export function inspectionSummary(
  items: readonly InspectionItem[],
  answers: InspectionAnswers,
): InspectionSummary {
  const count = { pass: 0, fail: 0, na: 0 };
  let critical = 0;
  const problems: InspectionSummary["problems"] = [];
  for (const item of items) {
    const answer = answers[item.id];
    if (answer?.result) count[answer.result]++;
    if (answer?.result === "fail" && item.critical) critical++;
    const problem = inspectionProblem(item, answer);
    if (problem) problems.push({ id: item.id, problem });
  }
  const judged = count.pass + count.fail;
  return {
    total: items.length,
    answered: judged + count.na,
    ...count,
    critical,
    problems,
    complete: problems.length === 0,
    score: judged ? count.pass / judged : null,
  };
}

/** The answers with one item's answer changed (a new object). */
export function answerInspection(
  answers: InspectionAnswers,
  id: string,
  change: InspectionAnswer,
): InspectionAnswers {
  return { ...answers, [id]: { ...answers[id], ...change } };
}
