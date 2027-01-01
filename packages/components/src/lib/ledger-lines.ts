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
  /** What tells that record apart, such as the last digits of an IBAN. */
  mark?: string;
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

/** Whether nobody has written anything into a line yet. */
export function isBlankLine({ code, text, debit, credit }: Omit<LedgerLine, "id" | "name">): boolean {
  return !code && !text.trim() && debit === null && credit === null;
}

/**
 * Where Enter leads: from the code to what the line is about, from there to the side that lacks something, and from an amount to
 * the code of the next line. An empty debit leads to the credit first, because a line has one of them.
 */
export function afterEnter(cell: LedgerCell, line: Amounts, gap: LedgerGap): LedgerCell | "next-line" {
  if (cell === "code") return "text";
  if (cell === "text") {
    if (line.debit !== null) return "debit";
    if (line.credit !== null) return "credit";
    return gap?.side ?? "debit";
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
