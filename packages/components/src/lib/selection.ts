/*
 * Choosing several things from a list (common/checkbox-group): the state of
 * "select all", runs picked with Shift, results in the list's own order.
 * Framework-free.
 */

/** Something that can be ticked. */
export type Selectable = { value: string; disabled?: boolean };

/** What "select all" shows: every option that can be ticked is, none is, or some are. */
export function selectionState(
  options: readonly Selectable[],
  selected: readonly string[],
): boolean | "indeterminate" {
  const chosen = new Set(selected);
  const open = options.filter((o) => !o.disabled || chosen.has(o.value));
  const n = open.filter((o) => chosen.has(o.value)).length;
  if (n === 0) return false;
  return n === open.length ? true : "indeterminate";
}

/** The selection in the order of the options; values that are not among them stay at the end. */
export function inOptionOrder(options: readonly Selectable[], selected: Iterable<string>): string[] {
  const chosen = new Set(selected);
  const known = options.filter((o) => chosen.delete(o.value)).map((o) => o.value);
  return [...known, ...chosen];
}

/** The selection with these options ticked, or not. What is disabled stays as it is. */
export function selectMany(
  options: readonly Selectable[],
  selected: readonly string[],
  values: readonly string[],
  on: boolean,
): string[] {
  const chosen = new Set(selected);
  const wanted = new Set(values);
  for (const o of options) {
    if (o.disabled || !wanted.has(o.value)) continue;
    if (on) chosen.add(o.value);
    else chosen.delete(o.value);
  }
  return inOptionOrder(options, chosen);
}

/** The options from one to another, both included, whichever comes first: a run picked with Shift. */
export function optionRun(options: readonly Selectable[], from: string, to: string): string[] {
  const a = options.findIndex((o) => o.value === from);
  const b = options.findIndex((o) => o.value === to);
  if (a < 0 || b < 0) return [to];
  return options.slice(Math.min(a, b), Math.max(a, b) + 1).map((o) => o.value);
}
