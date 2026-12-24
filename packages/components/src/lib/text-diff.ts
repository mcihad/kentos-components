/*
 * Two texts line by line: which lines stayed, which only one of them has. After Eugene W. Myers, "An O(ND) Difference
 * Algorithm and Its Variations" (1986). `common/text-diff` draws it.
 *
 *   const diff = diffLines(before, after);
 *   diff.added; // 3
 *   diffRows(diff.parts, { context: 3 }); // what to draw, with long equal parts folded
 */

/** Lines of both texts. They count from 0, and `…To` is the first after them. */
type Place = { beforeFrom: number; beforeTo: number; afterFrom: number; afterTo: number };

/** Lines that both texts have, or what one has in place of the other: from `…From` up to `…To`, counted from 0. */
export type DiffPart = { same: boolean } & Place;

/** What stands at the end of the lines of a text: CRLF is that of Windows. */
export type LineEnd = "LF" | "CRLF" | "CR" | "mixed";

export type LineDiff = {
  /** The lines of the texts, without what ends them. */
  before: string[];
  after: string[];
  /** From the top down: what stayed and what changed take turns. */
  parts: DiffPart[];
  added: number;
  removed: number;
  /** The ends of the lines, where the texts do not agree in them: this shows in no line. */
  ends: { before: LineEnd; after: LineEnd } | null;
};

/** One row to draw: a line of both texts, a changed line of one of them or one of each, or a fold over equal lines. */
export type DiffRow =
  | { kind: "same"; before: number; after: number }
  | { kind: "changed"; before?: number; after?: number }
  | { kind: "fold"; part: number; lines: number };

/**
 * The most edits that are followed at once. The work grows with their square, so a text that was written anew is compared
 * in several goes: the way that came furthest is taken, and the next go begins at its end.
 */
const mostEdits = 512;

/** A fold is about as high as two lines: it has to hide more. */
const smallestFold = 3;

const lineBreak = /\r\n?|\n/;
const lineEnds = [
  ["CRLF", /\r\n/],
  ["LF", /(?<!\r)\n/],
  ["CR", /\r(?!\n)/],
] as const;

function endOf(text: string): LineEnd | null {
  const [first, second] = lineEnds.filter(([, looks]) => looks.test(text));
  return second ? "mixed" : (first?.[0] ?? null);
}

function linesOf(text: string, closed: boolean): string[] {
  if (!text) return [];
  const lines = text.split(lineBreak);
  if (closed && lines.length > 1 && lines.at(-1) === "") lines.pop();
  return lines;
}

/**
 * Tells of every line that stays, in the fewest edits. A place is reached by reading `i` lines of `x` and `j` of `y`; the
 * places with the same `i - j` are a diagonal. Each round goes one edit further: from the furthest place of the diagonals
 * beside it, by leaving a line of `x` out or taking one of `y` in, and then along all lines that are equal from there.
 */
function findSame(x: Int32Array, y: Int32Array, stays: (i: number, j: number) => void) {
  let x0 = 0;
  let y0 = 0;
  while (x0 < x.length && y0 < y.length) {
    const n = x.length - x0;
    const m = y.length - y0;
    const most = Math.min(mostEdits, n + m);
    const zero = most + 1;
    // For each diagonal the furthest `i`, or -1 where no way leads to it.
    const reach = new Int32Array(2 * zero + 1).fill(-1);
    /** Where one more edit leads on diagonal `k`. */
    const step = (from: Int32Array, k: number) => {
      const left = from[zero + k - 1] ?? -1;
      const above = from[zero + k + 1] ?? -1;
      return Math.max(left >= 0 && left < n ? left + 1 : -1, above - k - 1 < m ? above : -1);
    };
    const rounds: Int32Array[] = [];
    let furthest = -1;
    let at = 0;
    while (furthest < n + m && rounds.length <= most) {
      const edits = rounds.length;
      for (let k = -edits; k <= edits; k += 2) {
        let i = edits ? step(reach, k) : 0;
        while (i >= 0 && i < n && i - k < m && x[x0 + i] === y[y0 + i - k]) i++;
        reach[zero + k] = i;
        if (i >= 0 && 2 * i - k > furthest) {
          furthest = 2 * i - k;
          at = k;
        }
      }
      rounds.push(reach.slice());
    }
    // Back from there: each round began with one edit and went on along equal lines.
    let i = (furthest + at) / 2;
    let j = i - at;
    const next = [x0 + i, y0 + j] as const;
    for (let edits = rounds.length - 1; edits >= 0; edits--) {
      const from = rounds[edits - 1];
      const k = i - j;
      const start = from ? step(from, k) : 0;
      while (i > start) stays(x0 + --i, y0 + --j);
      if (from?.[zero + k + 1] === i) j--;
      else i--;
    }
    [x0, y0] = next;
  }
}

/**
 * Lines that were only added, or only removed, often fit in several places: a new function between two others may begin
 * with its name, or with the end of the one above. Where they reach the change above them, both become one. Otherwise they
 * go where a paragraph begins, or else to where their first line is the least indented, and of several to the lowest.
 */
function settle(changes: readonly Place[], before: readonly string[], after: readonly string[]): Place[] {
  const settled: Place[] = [];
  for (const [index, found] of changes.entries()) {
    let change = found;
    while (change.beforeFrom === change.beforeTo || change.afterFrom === change.afterTo) {
      const isAdded = change.beforeFrom === change.beforeTo;
      const lines = isAdded ? after : before;
      const from = isAdded ? change.afterFrom : change.beforeFrom;
      const to = isAdded ? change.afterTo : change.beforeTo;
      const above = settled.at(-1);
      const roomAbove = change.beforeFrom - (above?.beforeTo ?? 0);
      let up = 0;
      while (up < roomAbove && lines[from - 1 - up] === lines[to - 1 - up]) up++;
      if (above && up === roomAbove) {
        settled.pop();
        change = { ...above, beforeTo: change.beforeTo - up, afterTo: change.afterTo - up };
        continue;
      }
      // A line stays between it and the next one.
      const next = changes[index + 1];
      const roomBelow = (next ? next.beforeFrom - 1 : before.length) - change.beforeTo;
      let down = 0;
      while (down < roomBelow && lines[from + down] === lines[to + down]) down++;
      /** -1 for the first line of a paragraph; an empty line is the worst to begin with. */
      const indentation = (line: number) => {
        const letter = lines[line]?.search(/\S/) ?? -1;
        if (letter < 0) return Number.POSITIVE_INFINITY;
        return lines[line - 1]?.trim() ? letter : -1;
      };
      let by = down;
      for (let other = down - 1; other >= -up; other--)
        if (indentation(from + other) < indentation(from + by)) by = other;
      change = {
        beforeFrom: change.beforeFrom + by,
        beforeTo: change.beforeTo + by,
        afterFrom: change.afterFrom + by,
        afterTo: change.afterTo + by,
      };
      break;
    }
    settled.push(change);
  }
  return settled;
}

/**
 * What changed from one text to the other, in as few lines as possible. The last line break is no line of its own, unless
 * only one of the texts has it. Lines are compared to the letter, without what ends them (`ends`).
 */
export function diffLines(before: string, after: string): LineDiff {
  const isClosed = (text: string) => /[\r\n]$/.test(text);
  const closed = !before || !after || isClosed(before) === isClosed(after);
  const texts = [linesOf(before, closed), linesOf(after, closed)] as const;
  // Numbers in place of texts: comparing two is one step, however long the lines are.
  const numbers = new Map<string, number>();
  const read = (lines: string[]) =>
    Int32Array.from(lines, (line) => {
      const known = numbers.get(line);
      if (known !== undefined) return known;
      numbers.set(line, numbers.size);
      return numbers.size - 1;
    });
  const x = read(texts[0]);
  const y = read(texts[1]);

  // Most of two versions is the same: only what stands between their first and their last difference is looked at.
  const shorter = Math.min(x.length, y.length);
  let top = 0;
  while (top < shorter && x[top] === y[top]) top++;
  let end = 0;
  while (end < shorter - top && x[x.length - 1 - end] === y[y.length - 1 - end]) end++;
  const stays = [x, y].map((lines) =>
    new Uint8Array(lines.length).fill(1, 0, top).fill(1, lines.length - end),
  );
  /** Of the lines between them those that the other text has as well: no other can stay. */
  const shared = (lines: Int32Array, others: Int32Array) => {
    const there = new Uint8Array(numbers.size);
    for (const number of others.subarray(top, others.length - end)) there[number] = 1;
    const places: number[] = [];
    for (let i = top; i < lines.length - end; i++) if (there[lines[i] ?? 0]) places.push(i);
    return places;
  };
  const inX = shared(x, y);
  const inY = shared(y, x);
  findSame(
    Int32Array.from(inX, (i) => x[i] ?? 0),
    Int32Array.from(inY, (j) => y[j] ?? 0),
    (i, j) => {
      stays[0]?.fill(1, inX[i], (inX[i] ?? 0) + 1);
      stays[1]?.fill(1, inY[j], (inY[j] ?? 0) + 1);
    },
  );

  const found: Place[] = [];
  for (let i = 0, j = 0; i < x.length || j < y.length; ) {
    if (stays[0]?.[i] === 1 && stays[1]?.[j] === 1) {
      i++;
      j++;
      continue;
    }
    const [beforeFrom, afterFrom] = [i, j];
    while (stays[0]?.[i] === 0) i++;
    while (stays[1]?.[j] === 0) j++;
    found.push({ beforeFrom, beforeTo: i, afterFrom, afterTo: j });
  }
  const changed = settle(found, ...texts);

  // With what stayed above each change, and below the last.
  const parts: DiffPart[] = [];
  const bottom = { beforeFrom: x.length, beforeTo: x.length, afterFrom: y.length, afterTo: y.length };
  let above: Place = { beforeFrom: 0, beforeTo: 0, afterFrom: 0, afterTo: 0 };
  for (const change of [...changed, bottom]) {
    const [beforeFrom, afterFrom] = [above.beforeTo, above.afterTo];
    if (change.beforeFrom > beforeFrom)
      parts.push({
        same: true,
        beforeFrom,
        beforeTo: change.beforeFrom,
        afterFrom,
        afterTo: change.afterFrom,
      });
    if (change !== bottom) parts.push({ same: false, ...change });
    above = change;
  }

  const ends = [endOf(before), endOf(after)] as const;
  const differ = ends[0] !== ends[1] || (!changed.length && before !== after);
  return {
    before: texts[0],
    after: texts[1],
    parts,
    added: changed.reduce((sum, part) => sum + part.afterTo - part.afterFrom, 0),
    removed: changed.reduce((sum, part) => sum + part.beforeTo - part.beforeFrom, 0),
    ends: differ && ends[0] && ends[1] ? { before: ends[0], after: ends[1] } : null,
  };
}

/**
 * The rows of a comparison in one column, or with both texts side by side, where the lines of a change stand opposite each
 * other. Of a long equal part only the lines beside a change are there, `context` of them, and one row for the others.
 * `opened` tells how many of those are shown nevertheless, from the top on, by the index of the part.
 */
export function diffRows(
  parts: readonly DiffPart[],
  {
    context = 3,
    columns = 1,
    opened,
  }: { context?: number; columns?: 1 | 2; opened?: ReadonlyMap<number, number> } = {},
): DiffRow[] {
  const rows: DiffRow[] = [];
  for (const [index, part] of parts.entries()) {
    const old = part.beforeTo - part.beforeFrom;
    const fresh = part.afterTo - part.afterFrom;
    if (!part.same) {
      const beside = columns === 2;
      for (let i = 0; i < (beside ? Math.max(old, fresh) : old); i++)
        rows.push({
          kind: "changed",
          before: i < old ? part.beforeFrom + i : undefined,
          after: beside && i < fresh ? part.afterFrom + i : undefined,
        });
      if (!beside) for (let i = 0; i < fresh; i++) rows.push({ kind: "changed", after: part.afterFrom + i });
      continue;
    }
    const head = (index ? context : 0) + (opened?.get(index) ?? 0);
    const tail = index < parts.length - 1 ? context : 0;
    const lines = old - head - tail;
    for (let i = 0; i < old; i++) {
      if (i === head && lines >= smallestFold) {
        rows.push({ kind: "fold", part: index, lines });
        i += lines - 1;
      } else rows.push({ kind: "same", before: part.beforeFrom + i, after: part.afterFrom + i });
    }
  }
  return rows;
}
