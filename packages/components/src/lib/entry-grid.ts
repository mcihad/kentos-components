/*
 * What `EntryTable` works out without a page: which of its columns have room, under which headings its rows stand, what a
 * text from a spreadsheet says, and which cell a key leads to.
 */

/** What a column takes of the width: a fixed one says it in rem or pixels, the one without, the names, takes the rest. */
export type FitColumn = { width?: string; optional?: boolean; align?: "start" | "end" };

/** The names need at least the first, to be read, and no more than the second: a longer one is rare. */
const leastNames = "12rem";
const mostNames = "30rem";

/** The pixels of a width in rem or pixels; none for one in another unit. */
function pixels(width: string, rem: number): number {
  const [, size, unit] = /^([\d.]+)(rem|px)$/.exec(width) ?? [];
  return Number(size ?? 0) * (unit === "rem" ? rem : 1);
}

/**
 * The columns that fit beside each other. The optional ones give way from the first to the last; null when even those that
 * are left need more, so the rows have to be drawn in another way. An unknown width, 0, has room for everything.
 */
export function columnsThatFit<C extends FitColumn>(
  columns: readonly C[],
  width: number,
  rem = 16,
): readonly C[] | null {
  if (width <= 0) return columns;
  const needs = (some: readonly C[]) =>
    some.reduce((all, column) => all + pixels(column.width ?? leastNames, rem), 0);
  let left = columns;
  while (needs(left) > width) {
    const next = left.find((column) => column.optional);
    if (!next) return null;
    left = left.filter((column) => column !== next);
  }
  return left;
}

/**
 * The pixels of each column. The names get what the others leave, up to the room of a long one; what a wide screen has
 * besides goes to the numbers alike, so that they do not stand far from their names behind an empty half.
 */
export function columnWidths(columns: readonly FitColumn[], width: number, rem = 16): number[] {
  const own = columns.map((column) => (column.width === undefined ? null : pixels(column.width, rem)));
  const rest = Math.max(
    0,
    own.reduce<number>((left, size) => left - (size ?? 0), width),
  );
  const names = own.includes(null) ? Math.min(rest, pixels(mostNames, rem)) : 0;
  const numbers = columns.filter((column) => column.width !== undefined && column.align === "end").length;
  const more = numbers > 0 ? (rest - names) / numbers : 0;
  return columns.map((column, at) => {
    const size = own[at] ?? null;
    if (size === null) return numbers > 0 ? names : rest;
    return column.align === "end" ? size + more : size;
  });
}

/** A heading between rows: how deep it stands, 0 for the outermost, and every row below it, also under deeper ones. */
export type EntryHeading<T> = { level: number; text: string; rows: readonly T[] };

/** Rows that follow each other, below the headings that begin with them. `id` tells it apart from the others. */
export type EntryBlock<T> = { id: string; headings: readonly EntryHeading<T>[]; rows: readonly T[] };

/**
 * The rows under their headings, which `groupOf` names from the outermost to the innermost. The rows of a heading stand
 * together, and the headings follow each other in the order of their first rows. Rows without a deeper one come first.
 */
export function headedRows<T>(
  rows: readonly T[],
  groupOf?: (row: T) => string | readonly string[],
): EntryBlock<T>[] {
  if (!groupOf) return [{ id: "", headings: [], rows }];
  const paths = new Map(rows.map((row) => [row, [groupOf(row)].flat()]));
  const blocks: EntryBlock<T>[] = [];
  const divide = (some: readonly T[], above: readonly string[], begun: readonly EntryHeading<T>[]) => {
    const own: T[] = [];
    const below = new Map<string, T[]>();
    for (const row of some) {
      const text = paths.get(row)?.[above.length];
      if (text === undefined) own.push(row);
      else below.set(text, [...(below.get(text) ?? []), row]);
    }
    let headings = begun;
    if (own.length > 0) {
      blocks.push({ id: JSON.stringify(above), headings, rows: own });
      headings = [];
    }
    for (const [text, members] of below) {
      divide(members, [...above, text], [...headings, { level: above.length, text, rows: members }]);
      headings = [];
    }
  };
  divide(rows, [], []);
  return blocks;
}

/**
 * The cells of a text that was copied in a spreadsheet: a line for each row, a tab between its cells. Null for a text of one
 * cell, which is pasted like any other.
 */
export function pastedCells(text: string): string[][] | null {
  // The last line ends as every other one, and is no row of its own.
  const lines = text.replace(/\r\n?/g, "\n").replace(/\n$/, "").split("\n");
  const cells = lines.map((line) => line.split("\t").map((cell) => cell.trim()));
  return cells.length > 1 || (cells[0]?.length ?? 0) > 1 ? cells : null;
}

/** Where a key leads from a field: into the next or the previous row, or to the field beside it. */
export type EntryMove = { rows: number; columns: number };

/**
 * What a key does in a typed cell. Up and down always lead to another row, as Enter does, which goes up with Shift. Left and
 * right only do at an edge of the text or when all of it is chosen, because within it they move the caret.
 */
export function entryMove(
  key: string,
  {
    shift = false,
    start,
    end,
    length,
  }: { shift?: boolean; start: number | null; end: number | null; length: number },
): EntryMove | null {
  const whole = start === 0 && end === length;
  switch (key) {
    case "Enter":
      return { rows: shift ? -1 : 1, columns: 0 };
    case "ArrowDown":
      return { rows: 1, columns: 0 };
    case "ArrowUp":
      return { rows: -1, columns: 0 };
    case "ArrowLeft":
      return !shift && (whole || (start === 0 && end === 0)) ? { rows: 0, columns: -1 } : null;
    case "ArrowRight":
      return !shift && (whole || (start === length && end === length)) ? { rows: 0, columns: 1 } : null;
    default:
      return null;
  }
}
