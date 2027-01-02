// The arithmetic and the keys of a ledger: lines with a code, and an amount on one of two sides that have to be equal.
import { type AmountFormat, formatAmount } from "./money";
import { foldText } from "./search";

/** The two sides of a ledger: debit ("borç") and credit ("alacak"). */
export type LedgerSide = "debit" | "credit";

/** A line of a ledger as somebody types it. A new one may still lack its code or its amount. */
export type LedgerLine = {
  id: string;
  /** The whole code, such as "102.01.02.01"; empty while none is chosen. */
  code: string;
  /** What the code is called. */
  name: string;
  /** What the record behind the code says by itself, such as the bank of an account. */
  subject?: string;
  /** What tells that record apart at the end of the cell, such as the last digits of an IBAN. */
  mark?: string;
  /** Whether the code asks for a record that somebody chooses beside it, such as the firm of a debt. */
  picksSubject?: boolean;
  /** What its empty cell asks for, in a sheet whose codes ask for records of different kinds, such as a firm here and a budget there. */
  subjectHint?: string;
  /** The key of the chosen record, whose name is `subject`. */
  subjectId?: string;
  /** Nobody chose that record: it came with the code, as the office that gets a tax does, and goes with it. */
  subjectOfCode?: boolean;
  /** What the line is about, as somebody writes it. */
  text: string;
  debit: number | null;
  credit: number | null;
};

/** The cells of a line that people type into, in their order. */
export const ledgerCells = ["code", "text", "debit", "credit"] as const;

/** One of the cells that people type into. */
export type LedgerCell = (typeof ledgerCells)[number];

type Amounts = Pick<LedgerLine, LedgerSide>;

// Sums of fractions drift: 0.1 and 0.2 are not 0.3. Whole kuruş are exact up to 90 trillion.
const inKurus = (amount: number | null) => Math.round((amount ?? 0) * 100);

/** The sums of both sides, exact to the kuruş. */
export function ledgerSums(lines: Iterable<Amounts>): Record<LedgerSide, number> {
  let debit = 0;
  let credit = 0;
  for (const line of lines) {
    debit += inKurus(line.debit);
    credit += inKurus(line.credit);
  }
  return { debit: debit / 100, credit: credit / 100 };
}

/** What a side lacks so that both are equal; null when they are. */
export type LedgerGap = { side: LedgerSide; amount: number } | null;

/** Which side lacks how much. */
export function ledgerGap({ debit, credit }: Record<LedgerSide, number>): LedgerGap {
  const difference = inKurus(debit) - inKurus(credit);
  if (difference === 0) return null;
  return { side: difference > 0 ? "credit" : "debit", amount: Math.abs(difference) / 100 };
}

/** What the amount of one line would have to be for both sides to be equal: the gap that the others leave. */
export function gapFor(lines: readonly LedgerLine[], id: string): LedgerGap {
  return ledgerGap(ledgerSums(lines.filter((line) => line.id !== id)));
}

/**
 * The side on which somebody most likely writes the amount of a line: that of the last line with the same code, as in a payment to
 * several firms, and otherwise the one that lacks something.
 */
export function sideFor(
  lines: readonly LedgerLine[],
  { id, code }: Pick<LedgerLine, "id" | "code">,
): LedgerSide {
  const alike = lines.findLast(
    (line) => code !== "" && line.id !== id && line.code === code && (line.debit ?? line.credit) !== null,
  );
  if (alike) return alike.debit === null ? "credit" : "debit";
  return gapFor(lines, id)?.side ?? "debit";
}

/** What a code brings into its line: its name, and the record behind it. */
type LedgerCode = Pick<
  LedgerLine,
  "code" | "name" | "subject" | "mark" | "picksSubject" | "subjectHint" | "subjectId" | "subjectOfCode"
>;

/**
 * What changes in a line that gets another code: its name and the record behind it. A record that somebody chose stays, when the
 * new code asks for one too and brings none. One that came with the former code goes with it.
 */
export function withCode(line: LedgerCode, code: LedgerCode): LedgerCode {
  const brings = code.subjectId !== undefined;
  const from = code.picksSubject && !brings && line.picksSubject && !line.subjectOfCode ? line : code;
  return {
    code: code.code,
    name: code.name,
    picksSubject: code.picksSubject,
    subjectHint: code.subjectHint,
    subjectId: from.subjectId,
    subject: from.subject,
    // The number of a record stands where somebody chooses it, and the line has its room for the name.
    mark: from.subjectId ? undefined : from.mark,
    subjectOfCode: brings || undefined,
  };
}

/** What a line says of a record: its key and its name. */
type LedgerRecord = { id: string; name: string };

/**
 * What changes in a line that gets a record, or words instead of one. What somebody wrote about a line with a record stays, and the
 * words of a line without one go, because by them they looked for it.
 */
export function withSubject(
  { subjectId, text }: Pick<LedgerLine, "subjectId" | "text">,
  chosen: LedgerRecord | string,
): Pick<LedgerLine, "subjectId" | "subject" | "mark" | "subjectOfCode" | "text"> {
  const about = subjectId ? text.trim() : "";
  const record = typeof chosen === "string" ? undefined : chosen;
  return {
    subjectId: record?.id,
    subject: record?.name,
    mark: undefined,
    subjectOfCode: undefined,
    text: [record ? "" : chosen, about].filter(Boolean).join(", "),
  };
}

/** Whether nobody has written anything into a line yet. */
export function isBlankLine({ code, text, debit, credit }: Omit<LedgerLine, "id" | "name">): boolean {
  return !code && !text.trim() && debit === null && credit === null;
}

/**
 * Where Enter leads: from the code to what the line is about, from there to its amount or to the side on which `sideFor` expects
 * one, and from an amount to the code of the next line. An empty debit leads to the credit first, because a line has one of them.
 */
export function afterEnter(cell: LedgerCell, line: Amounts, side: LedgerSide): LedgerCell | "next-line" {
  if (cell === "code") return "text";
  if (cell === "text") {
    if (line.debit !== null) return "debit";
    return line.credit !== null ? "credit" : side;
  }
  return cell === "debit" && line.debit === null && line.credit === null ? "credit" : "next-line";
}

/**
 * The lines in which each word of a text stands: a number at the beginning of the code or of the amount, and everything in the name
 * and in what the line is about.
 */
export function findLines(lines: readonly LedgerLine[], text: string, format: AmountFormat): LedgerLine[] {
  const words = foldText(text).split(" ").filter(Boolean);
  return lines.filter(({ code, name, subject, mark, text: about, debit, credit }) => {
    const amount = formatAmount(debit ?? credit ?? 0, format);
    const numbers = [code, amount, amount.replaceAll(format.groupSeparator, "")];
    const said = foldText([name, subject, mark, about].filter(Boolean).join(" "));
    return words.every((word) => said.includes(word) || numbers.some((number) => number.startsWith(word)));
  });
}

/** The code without its points, as some people type it. */
const bare = (code: string) => code.replaceAll(".", "").replaceAll(" ", "");

/** Whether somebody typed the whole of a code, with or without its points. */
export function isWholeCode(typed: string, code: string): boolean {
  return bare(typed) !== "" && bare(typed) === bare(code);
}
