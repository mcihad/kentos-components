import { describe, expect, it } from "vitest";
import { breakLine, indentText, outdentText, type TextEdit, widestColumns } from "./text-edit";

/** Reads "a|b" as a caret and "a[b]c" as a selection, runs the edit and writes the result the same way. */
function after(marked: string, edit: (text: string, start: number, end: number) => TextEdit | null): string {
  const caret = marked.indexOf("|");
  const start = caret >= 0 ? caret : marked.indexOf("[");
  const end = caret >= 0 ? caret : marked.indexOf("]") - 1;
  const text = marked.replace(/[|[\]]/g, "");
  const made = edit(text, start, end);
  if (!made) return marked;
  const next = text.slice(0, made.from) + made.insert + text.slice(made.to);
  return made.selStart === made.selEnd
    ? `${next.slice(0, made.selStart)}|${next.slice(made.selStart)}`
    : `${next.slice(0, made.selStart)}[${next.slice(made.selStart, made.selEnd)}]${next.slice(made.selEnd)}`;
}

const indent = (marked: string, step: number | "tab" = 2) =>
  after(marked, (t, s, e) => indentText(t, s, e, step));
const outdent = (marked: string, step: number | "tab" = 2) =>
  after(marked, (t, s, e) => outdentText(t, s, e, step));
const enter = (marked: string) => after(marked, breakLine);

describe("indentText", () => {
  it("goes on to the next stop at the caret", () => {
    expect(indent("|a")).toBe("  |a");
    expect(indent("a|b")).toBe("a |b");
    expect(indent("ab|")).toBe("ab  |");
    expect(indent("x\nabc|", 4)).toBe("x\nabc |");
    expect(indent("abc|", "tab")).toBe("abc\t|");
  });

  it("moves the lines of a selection, which stays on its text", () => {
    expect(indent("a[b\nc]d\ne")).toBe("  a[b\n  c]d\ne");
    expect(indent("a[b]c")).toBe("  a[b]c");
    expect(indent("x\n  a[b\ncd]", "tab")).toBe("x\n\t  a[b\n\tcd]");
  });

  it("can be pressed again: whole lines stay selected as whole lines", () => {
    expect(indent("[ab\ncd]\nef")).toBe("[  ab\n  cd]\nef");
    expect(indent("[ab\n]cd")).toBe("[  ab\n]cd");
  });

  it("leaves empty lines empty", () => {
    expect(indent("a[b\n\nc]d")).toBe("  a[b\n\n  c]d");
    expect(indent("x[\nab]")).toBe("  x[\n  ab]");
    expect(indent("[\nab]")).toBe("[\n  ab]");
  });
});

describe("outdentText", () => {
  it("takes one step from the line of the caret", () => {
    expect(outdent("    a|b")).toBe("  a|b");
    expect(outdent("   |ab", 4)).toBe("|ab");
    expect(outdent("\ta|b", "tab")).toBe("a|b");
    expect(outdent("  |  ab")).toBe("|  ab");
    expect(outdent(" | ab")).toBe("|ab");
  });

  it("takes what there is, also of the other kind", () => {
    expect(outdent(" a|b")).toBe("a|b");
    expect(outdent("\ta|b")).toBe("a|b");
    expect(outdent("      a|b", "tab")).toBe("  a|b");
  });

  it("takes one step from every line of a selection", () => {
    expect(outdent("  a[b\n\n    c]d\n  e")).toBe("a[b\n\n  c]d\n  e");
    expect(outdent("[  ab\n  cd\n]  ef")).toBe("[ab\ncd\n]  ef");
    expect(outdent("ab[c\n  d]")).toBe("ab[c\nd]");
  });

  it("takes back what indentText did", () => {
    for (const marked of ["a[b\nc]d", "[ab\n\ncd\n]e", "x\n  a[b\n\tcd]"])
      expect(outdent(indent(marked))).toBe(marked);
  });

  it("does nothing where no line is indented", () => {
    expect(outdentText("ab\ncd", 0, 5, 2)).toBeNull();
    expect(outdentText("", 0, 0, 2)).toBeNull();
  });
});

describe("breakLine", () => {
  it("begins the new line as far in as the one before", () => {
    expect(enter("  ab|")).toBe("  ab\n  |");
    expect(enter("x\n\t a|b\ny")).toBe("x\n\t a\n\t |b\ny");
    expect(enter("    a[b\nc]d")).toBe("    a\n    |d");
  });

  it("goes no further in than the caret was", () => {
    expect(enter("  |  ab")).toBe("  \n  |  ab");
    expect(breakLine("    ab", 0, 0)).toBeNull();
  });

  it("leaves a line that is not indented to the browser", () => {
    expect(breakLine("ab", 2, 2)).toBeNull();
    expect(breakLine("  a\nb", 5, 5)).toBeNull();
  });
});

describe("widestColumns", () => {
  it("counts the letters of the widest line, with two columns for those of East Asia and for emoji", () => {
    expect(widestColumns(["abc", "abcde", "ab"], 4)).toBe(5);
    expect(widestColumns(["ğüşiöç", "abcde"], 4)).toBe(6);
    expect(widestColumns(["abcde", "漢字漢"], 4)).toBe(6);
    expect(widestColumns(["abcde", "👩👩👩"], 4)).toBe(6);
    expect(widestColumns([""], 4)).toBe(0);
  });

  it("takes a tab up to its next stop", () => {
    expect(widestColumns(["\tab"], 4)).toBe(6);
    expect(widestColumns(["abc\tab", "x"], 4)).toBe(6);
    expect(widestColumns(["abcd\tab"], 4)).toBe(10);
    expect(widestColumns(["漢字\tab"], 4)).toBe(10);
    // The shorter line may be the wider one.
    expect(widestColumns(["x".repeat(30), "\t".repeat(9)], 4)).toBe(36);
  });
});
