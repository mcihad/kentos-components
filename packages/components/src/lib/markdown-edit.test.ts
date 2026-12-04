import { describe, expect, it } from "vitest";
import {
  continueList,
  indentList,
  insertCallout,
  insertLink,
  insertSnippet,
  type MarkdownEdit,
  markdownStats,
  toggleLines,
  toggleMark,
} from "./markdown-edit";

// Texts mark the selection with [[ ]], or the cursor with |.
function read(marked: string): [string, number, number] {
  if (marked.includes("[[")) {
    const start = marked.indexOf("[[");
    const rest = marked.slice(0, start) + marked.slice(start + 2);
    const end = rest.indexOf("]]");
    return [rest.slice(0, end) + rest.slice(end + 2), start, end];
  }
  const at = marked.indexOf("|");
  return [marked.slice(0, at) + marked.slice(at + 1), at, at];
}

function show(text: string, e: MarkdownEdit | null): string | null {
  if (!e) return null;
  const next = text.slice(0, e.from) + e.insert + text.slice(e.to);
  if (e.selStart === e.selEnd) return `${next.slice(0, e.selStart)}|${next.slice(e.selStart)}`;
  return `${next.slice(0, e.selStart)}[[${next.slice(e.selStart, e.selEnd)}]]${next.slice(e.selEnd)}`;
}

const apply = (marked: string, run: (t: string, s: number, e: number) => MarkdownEdit | null) => {
  const [text, start, end] = read(marked);
  return show(text, run(text, start, end));
};

describe("toggleMark", () => {
  const bold = (s: string) => apply(s, (t, a, b) => toggleMark(t, a, b, "bold"));
  const italic = (s: string) => apply(s, (t, a, b) => toggleMark(t, a, b, "italic"));

  it("wraps and unwraps", () => {
    expect(bold("bir [[iki]] üç")).toBe("bir **[[iki]]** üç");
    expect(bold("bir **[[iki]]** üç")).toBe("bir [[iki]] üç");
    expect(bold("[[**iki**]]")).toBe("[[iki]]");
    expect(bold("a [[iki ]]b")).toBe("a **[[iki]]** b");
    expect(bold("a |")).toBe("a **[[kalın metin]]**");
  });

  it("tells italic from bold", () => {
    expect(italic("**[[iki]]**")).toBe("***[[iki]]***");
    expect(italic("***[[iki]]***")).toBe("**[[iki]]**");
    expect(italic("*[[iki]]*")).toBe("[[iki]]");
    expect(italic("[[**iki**]]")).toBe("*[[**iki**]]*");
  });
});

describe("toggleLines", () => {
  const lines = (s: string, style: Parameters<typeof toggleLines>[3]) =>
    apply(s, (t, a, b) => toggleLines(t, a, b, style));

  it("sets and clears headings", () => {
    expect(lines("Baş|lık", "heading2")).toBe("## Baş|lık");
    expect(lines("## Baş|lık", "heading2")).toBe("Baş|lık");
    expect(lines("# Baş|lık", "heading3")).toBe("### Baş|lık");
    expect(lines("## Baş|lık", "paragraph")).toBe("Baş|lık");
    expect(lines("|", "heading1")).toBe("# |");
  });

  it("turns lines into lists and quotes and back", () => {
    expect(lines("[[a\n\nb]]\nc", "bullet")).toBe("[[- a\n\n- b]]\nc");
    expect(lines("[[- a\n- b]]", "numbered")).toBe("[[1. a\n2. b]]");
    expect(lines("[[1. a\n2. b]]", "task")).toBe("[[- [ ] a\n- [ ] b]]");
    expect(lines("[[- [ ] a\n- [x] b]]", "task")).toBe("[[a\nb]]");
    expect(lines("[[  - a]]", "bullet")).toBe("[[  a]]");
    expect(lines("[[a\n\nb]]", "quote")).toBe("[[> a\n>\n> b]]");
    expect(lines("[[a\n]]b", "bullet")).toBe("[[- a]]\nb");
  });
});

describe("inserts", () => {
  it("builds links and images around the selection", () => {
    expect(apply("[[Kent]]", insertLink)).toBe("[Kent]([[https://]])");
    expect(apply("|", insertLink)).toBe("[[[bağlantı metni]]](https://)");
    expect(apply("[[https://a.b]]", insertLink)).toBe("[[[bağlantı metni]]](https://a.b)");
    expect(apply("|", (t, a, b) => insertLink(t, a, b, true))).toBe("![[[açıklama]]](https://)");
  });

  it("puts blocks on lines of their own", () => {
    const snippet = (s: string, k: "codeBlock" | "table" | "rule") =>
      apply(s, (t, a, b) => insertSnippet(t, a, b, k));
    expect(snippet("metin|", "rule")).toBe("metin\n\n---|\n");
    expect(snippet("a\n[[x ``` y]]\nb", "codeBlock")).toBe("a\n\n````\n[[x ``` y]]\n````\n\nb");
    expect(snippet("|", "table")?.startsWith("| [[Başlık 1]] |")).toBe(true);
  });

  it("never splits the line the caret is in", () => {
    const at = (s: string, k: "codeBlock" | "table" | "rule") =>
      apply(s, (t, a, b) => insertSnippet(t, a, b, k));
    expect(at("bi|r\nson", "rule")).toBe("bir\n\n---|\n\nson");
    expect(at("bi|r", "codeBlock")).toBe("bir\n\n```\n[[kod]]\n```\n");
    expect(at("[[bir]] iki", "table")?.startsWith("bir iki\n\n| [[Başlık 1]]")).toBe(true);
    expect(apply("bi|r", (t, a, b) => insertCallout(t, a, b, "NOTE"))).toBe("> [!NOTE]\n> [[bir]]\n");
  });

  it("fences code that holds backticks", () => {
    expect(apply("[[a `b` c]]", (t, a, b) => toggleMark(t, a, b, "code"))).toBe("`` [[a `b` c]] ``");
    expect(() => insertSnippet("` ".repeat(200_000), 0, 400_000, "codeBlock")).not.toThrow();
  });

  it("makes callouts from the selected lines", () => {
    expect(apply("[[bir\niki]]", (t, a, b) => insertCallout(t, a, b, "TIP"))).toBe(
      "> [!TIP]\n> [[bir\n> iki]]\n",
    );
  });
});

describe("lists while typing", () => {
  const enter = (s: string) => apply(s, (t, a) => continueList(t, a));

  it("continues items and ends the list on an empty one", () => {
    expect(enter("- a|")).toBe("- a\n- |");
    expect(enter("  9. a|")).toBe("  9. a\n  10. |");
    expect(enter("- [x] a|")).toBe("- [x] a\n- [ ] |");
    expect(enter("> a|")).toBe("> a\n> |");
    expect(enter("- a\n- |")).toBe("- a\n|");
    expect(enter("- ab|c")).toBe("- ab\n- |c");
  });

  it("keeps a list inside its quote and knows which fence is open", () => {
    expect(enter("> - a|")).toBe("> - a\n> - |");
    expect(enter("> - |")).toBe("> |");
    expect(enter("~~~\n```\n~~~\n- a|")).toBe("~~~\n```\n~~~\n- a\n- |");
    expect(enter("~~~\n```\n- a|")).toBeNull();
  });

  it("leaves other lines to the field", () => {
    expect(enter("metin|")).toBeNull();
    expect(enter("|- a")).toBeNull();
    expect(enter("```\n- a|")).toBeNull();
  });

  it("nests items, and lets Tab through elsewhere", () => {
    const tab = (s: string, out = false) => apply(s, (t, a, b) => indentList(t, a, b, out));
    expect(tab("- a|")).toBe("  - a|");
    expect(tab("2. b|")).toBe("   1. b|");
    expect(tab("  - a|", true)).toBe("- a|");
    expect(tab("- a|", true)).toBeNull();
    expect(tab("metin|")).toBeNull();
  });
});

describe("markdownStats", () => {
  it("counts words, not markup", () => {
    expect(markdownStats("# Ali’nin 1.250 m²\n- [ ] iş", 22)).toMatchObject({ line: 2, column: 4, words: 4 });
  });
});
