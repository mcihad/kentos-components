import { describe, expect, it } from "vitest";
import { type DiffRow, diffLines, diffRows, type LineDiff } from "./text-diff";

/** The comparison as `diff -u` writes it: " a", "-b", "+c". */
const written = ({ before, after, parts }: LineDiff) =>
  parts.flatMap((part) => {
    const old = before.slice(part.beforeFrom, part.beforeTo);
    if (part.same) return old.map((line) => ` ${line}`);
    return [
      ...old.map((line) => `-${line}`),
      ...after.slice(part.afterFrom, part.afterTo).map((line) => `+${line}`),
    ];
  });
const compare = (before: string, after: string) => written(diffLines(before, after));

/** Whether both texts can be read from the parts, which take turns and leave nothing out. */
function holds({ before, after, parts }: LineDiff) {
  let [i, j] = [0, 0];
  parts.forEach((part, index) => {
    expect([part.beforeFrom, part.afterFrom]).toEqual([i, j]);
    expect(part.same).not.toBe(parts[index - 1]?.same);
    if (part.same)
      expect(before.slice(part.beforeFrom, part.beforeTo)).toEqual(after.slice(part.afterFrom, part.afterTo));
    [i, j] = [part.beforeTo, part.afterTo];
  });
  expect([i, j]).toEqual([before.length, after.length]);
}

/** The most lines that two texts can have in common, by a table of all pairs. */
function longestCommon(a: readonly string[], b: readonly string[]) {
  let row = new Array<number>(b.length + 1).fill(0);
  for (const line of a) {
    const next = [0];
    b.forEach((other, j) => {
      next.push(line === other ? (row[j] ?? 0) + 1 : Math.max(next[j] ?? 0, row[j + 1] ?? 0));
    });
    row = next;
  }
  return row[b.length] ?? 0;
}

/** Numbers that look random and are the same in every run. */
function numbers(seed: number) {
  let state = seed;
  return (below: number) => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return Math.floor((state / 2147483648) * below);
  };
}

describe("diffLines", () => {
  it("tells what was added, removed and what stayed", () => {
    const diff = diffLines("a\nb\nc\nd", "a\nB\nc\nd\ne");
    expect(written(diff)).toEqual([" a", "-b", "+B", " c", " d", "+e"]);
    expect([diff.added, diff.removed, diff.ends]).toEqual([2, 1, null]);
  });

  it("finds nothing in equal texts", () => {
    expect(diffLines("a\nb", "a\nb")).toMatchObject({ added: 0, removed: 0, ends: null });
    expect(diffLines("a\nb", "a\nb").parts).toHaveLength(1);
    expect(diffLines("", "").parts).toEqual([]);
  });

  it("counts no line in an empty text, and the last line break as none", () => {
    expect(compare("", "a\nb\n")).toEqual(["+a", "+b"]);
    expect(compare("a\n", "")).toEqual(["-a"]);
    expect(compare("", "\n")).toEqual(["+"]);
    expect(compare("a\n", "a\nb\n")).toEqual([" a", "+b"]);
  });

  it("shows a last line break that only one of them has", () => {
    expect(compare("a\n", "a")).toEqual([" a", "-"]);
    expect(compare("a", "a\n")).toEqual([" a", "+"]);
  });

  it("needs as few lines as possible, in whatever texts", () => {
    const next = numbers(7);
    for (let round = 0; round < 400; round++) {
      const text = () => Array.from({ length: next(14) }, () => "abcd"[next(4)] ?? "").join("\n");
      const diff = diffLines(text(), text());
      holds(diff);
      expect(diff.removed).toBe(diff.before.length - longestCommon(diff.before, diff.after));
      expect(diff.added).toBe(diff.after.length - longestCommon(diff.before, diff.after));
    }
  });

  it("limits the work where a long text was written anew", () => {
    const next = numbers(3);
    const text = () => Array.from({ length: 30_000 }, () => `satır ${next(5000)}`).join("\n");
    const began = performance.now();
    const diff = diffLines(text(), text());
    // All pairs of these lines would be 900 million.
    expect(performance.now() - began).toBeLessThan(4000);
    holds(diff);
    expect(diff.added).toBe(diff.removed);
    expect(diff.added).toBeLessThan(30_000);
  });

  it("finds a small change in a very long text", () => {
    const lines = Array.from({ length: 100_000 }, (_, i) => `satır ${i % 700}`);
    const other = [...lines.slice(0, 50_000), "yeni", ...lines.slice(50_000, 90_000), ...lines.slice(90_002)];
    const diff = diffLines(lines.join("\n"), other.join("\n"));
    holds(diff);
    expect([diff.added, diff.removed]).toEqual([1, 2]);
  });
});

describe("where a change begins", () => {
  const named = (name: string) => [`${name}() {`, "  echo 1", "}"];

  it("is the start of a paragraph", () => {
    const before = [...named("a"), "", ...named("c")].join("\n");
    const after = [...named("a"), "", ...named("b"), "", ...named("c")].join("\n");
    const lines = ["+b() {", "+  echo 1", "+}", "+"];
    expect(compare(before, after).filter((line) => line[0] === "+")).toEqual(lines);
    expect(compare(after, before).filter((line) => line[0] === "-")).toEqual(
      lines.map((line) => line.replace("+", "-")),
    );
  });

  it("is the least indented line where there are no paragraphs", () => {
    const loop = (does: string) => ["for f in *; do", `  ${does}`, "done"];
    expect(compare(["x", ...loop("ls")].join("\n"), ["x", ...loop("rm"), ...loop("ls")].join("\n"))).toEqual([
      " x",
      "+for f in *; do",
      "+  rm",
      "+done",
      " for f in *; do",
      "   ls",
      " done",
    ]);
  });

  it("may be the top of the text", () => {
    expect(compare("a\nb\n\na\nc", "a\nd\n\na\nb\n\na\nc").slice(0, 4)).toEqual(["+a", "+d", "+", " a"]);
  });

  it("is one place for two changes that only an empty line held apart", () => {
    const before = "mkdir a\nchmod a\n\nls";
    const joined = ["-mkdir a", "-chmod a", "+stop() {", "+}", "+", "+mkdir b", "+chmod b", " ", " ls"];
    expect(compare(before, "stop() {\n}\n\nmkdir b\nchmod b\n\nls")).toEqual(joined);
    // Also when the one above is what moves.
    expect(compare("1\n\n2\nend", "1\n\na\n\nb\nend")).toEqual([" 1", " ", "-2", "+a", "+", "+b", " end"]);
    expect(compare("a\n\nb\nc", "a\n\nx\n\ny\nc")).toEqual([" a", " ", "-b", "+x", "+", "+y", " c"]);
  });
});

describe("the ends of lines", () => {
  it("are told where they are not the same, and are no change of a line", () => {
    const diff = diffLines("a\r\nb\r\n", "a\nb\n");
    expect(diff).toMatchObject({ added: 0, removed: 0, ends: { before: "CRLF", after: "LF" } });
    expect(diffLines("a\r\nb", "a\nc\n").ends).toEqual({ before: "CRLF", after: "LF" });
    expect(diffLines("a\rb", "a\r\nb\nc").ends).toEqual({ before: "CR", after: "mixed" });
  });

  it("are not told where one text has none, or where they agree", () => {
    expect(diffLines("a", "a\r\nb").ends).toBeNull();
    expect(diffLines("a\r\nb", "a\r\nc").ends).toBeNull();
  });

  it("are told where they differ in single lines only", () => {
    expect(diffLines("a\r\nb\nc", "a\nb\r\nc").ends).toEqual({ before: "mixed", after: "mixed" });
  });
});

describe("diffRows", () => {
  const lines = (count: number) => Array.from({ length: count }, (_, i) => `satır ${i}`);
  const { parts } = diffLines(lines(40).join("\n"), lines(40).toSpliced(20, 1, "yeni", "daha").join("\n"));
  const short = (rows: DiffRow[]) =>
    rows.map((row) =>
      row.kind === "fold" ? `… ${row.lines}` : `${row.kind[0]} ${row.before ?? "-"} ${row.after ?? "-"}`,
    );

  it("folds what is far from a change", () => {
    expect(short(diffRows(parts, { context: 2 }))).toEqual([
      "… 18",
      "s 18 18",
      "s 19 19",
      "c 20 -",
      "c - 20",
      "c - 21",
      "s 21 22",
      "s 22 23",
      "… 17",
    ]);
  });

  it("puts the lines of a change side by side in two columns", () => {
    expect(short(diffRows(parts, { context: 0, columns: 2 }))).toEqual(["… 20", "c 20 20", "c - 21", "… 19"]);
  });

  it("shows what was opened, from the top on, and folds no less than a fold is worth", () => {
    const rows = diffRows(parts, { context: 0, opened: new Map([[0, 4]]) });
    expect(short(rows).slice(0, 5)).toEqual(["s 0 0", "s 1 1", "s 2 2", "s 3 3", "… 16"]);
    expect(
      diffRows(parts, { context: 0, opened: new Map([[0, 18]]) }).filter((r) => r.kind === "fold"),
    ).toEqual([{ kind: "fold", part: 2, lines: 19 }]);
  });

  it("shows every line without a limit", () => {
    expect(diffRows(parts, { context: Number.POSITIVE_INFINITY })).toHaveLength(42);
  });
});
