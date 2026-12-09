import { compareDays, startOfDay } from "./date";

/*
 * Debts and instalments a citizen owes (emlak vergisi, ÇTV, su), picked to
 * be paid together. Amounts are in lira with kuruş (12.5 = ₺12,50); sums
 * are made in whole kuruş so they never drift. The late fee is the
 * application's to give or to work out with `lateFee` at the rate in force.
 */

/** One debt or instalment. */
export type DebtItem = {
  id: string;
  /** "Emlak Vergisi 2026 / 1. taksit". */
  title: string;
  /** Heading the list groups by ("Emlak Vergisi", "Su"); items keep their order inside it. */
  category?: string;
  /** Tahakkuk or sicil number, shown small. */
  reference?: string;
  /** The amount owed without the late fee. */
  amount: number;
  /** Gecikme zammı (late fee) accrued so far. */
  penalty?: number;
  due: Date;
  /** Paid already: shown, never picked. */
  paid?: boolean;
};

/** The sums of the picked items. */
export type DebtTotals = { count: number; amount: number; penalty: number; total: number };

const kurus = (lira: number) => Math.round(lira * 100);

/** What the picked items add up to (paid ones never count). */
export function debtTotals(items: readonly DebtItem[], selected: readonly string[]): DebtTotals {
  const picked = new Set(selected);
  let count = 0;
  let amount = 0;
  let penalty = 0;
  for (const item of items) {
    if (item.paid || !picked.has(item.id)) continue;
    count++;
    amount += kurus(item.amount);
    penalty += kurus(item.penalty ?? 0);
  }
  return { count, amount: amount / 100, penalty: penalty / 100, total: (amount + penalty) / 100 };
}

/** The items under their category, in order of first appearance; "" for those without one. */
export function debtGroups(items: readonly DebtItem[]): [category: string, items: DebtItem[]][] {
  const groups = new Map<string, DebtItem[]>();
  for (const item of items) {
    const key = item.category ?? "";
    const list = groups.get(key);
    if (list) list.push(item);
    else groups.set(key, [item]);
  }
  return [...groups.entries()];
}

/**
 * Picks or unpicks an item. With `sequential`, debts of one category are
 * paid oldest first: picking an item also picks the unpaid ones due before
 * it, unpicking it also unpicks the ones due after it.
 */
export function toggleDebt(
  items: readonly DebtItem[],
  selected: readonly string[],
  id: string,
  { sequential = false }: { sequential?: boolean } = {},
): string[] {
  const item = items.find((i) => i.id === id);
  if (!item || item.paid) return [...selected];
  const on = !selected.includes(id);
  const next = new Set(selected);
  const same = sequential
    ? items.filter((i) => !i.paid && (i.category ?? "") === (item.category ?? ""))
    : [item];
  for (const other of same) {
    const order = compareDays(other.due, item.due);
    if (other.id === id) on ? next.add(id) : next.delete(id);
    else if (on && order < 0) next.add(other.id);
    else if (!on && order > 0) next.delete(other.id);
  }
  // Keep the items' own order, not the order of the clicks.
  return items.filter((i) => next.has(i.id)).map((i) => i.id);
}

/** The unpaid items whose due date has passed. */
export function overdueDebts(items: readonly DebtItem[], now: Date = new Date()): DebtItem[] {
  return items.filter((i) => !i.paid && compareDays(i.due, now) < 0);
}

/**
 * A late fee in the manner of 6183 md. 51: `monthlyRate` (0.045 for %4,5)
 * for every whole month past the due date, and a thirtieth of it for each
 * day of the month begun. 0 until the day after the due date. Rounded to
 * kuruş. The rate in force is the application's to give.
 */
export function lateFee(amount: number, due: Date, monthlyRate: number, now: Date = new Date()): number {
  const from = startOfDay(due);
  const to = startOfDay(now);
  if (compareDays(to, from) <= 0) return 0;
  let months = (to.getFullYear() - from.getFullYear()) * 12 + (to.getMonth() - from.getMonth());
  if (to.getDate() < from.getDate()) months--;
  const anniversary = new Date(from.getFullYear(), from.getMonth() + months, from.getDate());
  const days = Math.round(compareDays(to, anniversary) / 86_400_000);
  return Math.round(amount * monthlyRate * (months + days / 30) * 100) / 100;
}
