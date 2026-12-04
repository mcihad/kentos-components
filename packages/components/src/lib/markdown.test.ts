import { describe, expect, it } from "vitest";
import {
  headingId,
  inlineText,
  type MarkdownBlock,
  type MarkdownInline,
  markdownOutline,
  parseMarkdown,
  readingMinutes,
  safeUrl,
} from "./markdown";

// A compact notation of the tree, so expectations stay readable.
function inline(nodes: MarkdownInline[]): string {
  return nodes
    .map((n) => {
      if (n.type === "text") return n.value;
      if (n.type === "code") return `<code ${n.value}>`;
      if (n.type === "break") return "<br>";
      if (n.type === "image") return `<img ${n.src} ${n.alt}>`;
      if (n.type === "link") return `<a ${n.href} ${inline(n.children)}>`;
      return `<${n.type} ${inline(n.children)}>`;
    })
    .join("");
}

function tree(blocks: MarkdownBlock[]): string[] {
  return blocks.map((b) => {
    switch (b.type) {
      case "heading":
        return `h${b.level} ${inline(b.children)}`;
      case "paragraph":
        return `p ${inline(b.children)}`;
      case "code":
        return `code(${b.info}) ${b.code}`;
      case "quote":
        return `quote(${b.alert ?? ""}) [${tree(b.children).join(" | ")}]`;
      case "list": {
        const items = b.items.map((item) => {
          const task = item.checked === null ? "" : item.checked ? "[x] " : "[ ] ";
          return `${task}${tree(item.children).join(" | ")}`;
        });
        return `${b.ordered ? `ol${b.start}` : "ul"}${b.tight ? "" : " loose"} {${items.join("; ")}}`;
      }
      case "table":
        return `table(${b.align.join(",")}) ${[b.head, ...b.rows].map((r) => r.map(inline).join("¦")).join(" / ")}`;
      default:
        return "hr";
    }
  });
}

const parse = (source: string) => tree(parseMarkdown(source));

describe("parseMarkdown blocks", () => {
  it("reads headings, paragraphs and rules", () => {
    expect(parse("# Bir #\nmetin\ndevam\n\n---\n\nİki\n===\nÜç\n---")).toEqual([
      "h1 Bir",
      "p metin\ndevam",
      "hr",
      "h1 İki",
      "h2 Üç",
    ]);
    expect(parse("#etiket")).toEqual(["p #etiket"]);
  });

  it("keeps fenced and indented code as written", () => {
    expect(parse("```ts src/a.ts\nconst a = '*x*';\n\n  b\n```\nson")).toEqual([
      "code(ts src/a.ts) const a = '*x*';\n\n  b",
      "p son",
    ]);
    expect(parse("~~~\n```\n~~~")).toEqual(["code() ```"]);
    expect(parse("```\nkapanmadı")).toEqual(["code() kapanmadı"]);
    expect(parse("    a\n\n    b\n")).toEqual(["code() a\n\nb"]);
    expect(parse("```make\nall:\n\tgo build\n```")).toEqual(["code(make) all:\n\tgo build"]);
  });

  it("nests lists, numbers them and reads tasks", () => {
    expect(parse("- a\n  - b\n  - c\n- d")).toEqual(["ul {p a | ul {p b; p c}; p d}"]);
    expect(parse("3. üç\n4. dört")).toEqual(["ol3 {p üç; p dört}"]);
    expect(parse("- [x] bitti\n- [ ] bekliyor")).toEqual(["ul {[x] p bitti; [ ] p bekliyor}"]);
    expect(parse("- a\n\n- b")).toEqual(["ul loose {p a; p b}"]);
    expect(parse("- a\ndevam\n\nsonra")).toEqual(["ul {p a\ndevam}", "p sonra"]);
    expect(parse("1. a\n\n   ```\n   x\n   ```\n2. b")).toEqual(["ol1 loose {p a | code() x; p b}"]);
    expect(parse("-\t a\n\t- b")).toHaveLength(1);
    expect(parse("Yıl\n2024. yılda")).toEqual(["p Yıl\n2024. yılda"]);
  });

  it("reads quotes and GitHub alerts", () => {
    expect(parse("> a\nb\n> > c")).toEqual(["quote() [p a\nb | quote() [p c]]"]);
    expect(parse("> [!WARNING]\n> Dikkatli olun.")).toEqual(["quote(warning) [p Dikkatli olun.]"]);
  });

  it("reads tables with alignment and escaped pipes", () => {
    expect(parse("| Ad | Tutar |\n|:--|--:|\n| a \\| b | 5 |\n| c |\n\nson")).toEqual([
      "table(left,right) Ad¦Tutar / a | b¦5 / c¦",
      "p son",
    ]);
    expect(parse("a | b\nc")).toEqual(["p a | b\nc"]);
  });

  it("skips comments and front matter", () => {
    expect(parse("---\ntitle: x\ntags:\n  - a\n---\n<!--\ngizli\n-->\ngörünür <!-- ara --> metin")).toEqual([
      "p görünür  metin",
    ]);
    expect(parse("---\nBu bir paragraf.\n---")).toEqual(["hr", "h2 Bu bir paragraf."]);
  });

  it("keeps text that only looks like metadata or an entity", () => {
    expect(parse("---\n## Olay\n\n- Sunucu: api-1\n\n---\n\nson")).toEqual([
      "hr",
      "h2 Olay",
      "ul {p Sunucu: api-1}",
      "hr",
      "p son",
    ]);
    expect(parse("&toString; &valueOf; &constructor;")).toEqual(["p &toString; &valueOf; &constructor;"]);
    expect(parse("---\nTarih: 2026-12-04\n\n## Özet\n\n- bir\n\n---\nson")).toContain("h2 Özet");
  });

  it("accepts Windows line endings", () => {
    expect(parse("# a\r\n\r\n- b\r\n")).toEqual(["h1 a", "ul {p b}"]);
  });
});

describe("parseMarkdown inline", () => {
  const p = (source: string) => parse(source)[0]?.slice(2);

  it("pairs emphasis", () => {
    expect(p("**kalın** ve *eğik* ve ~~silik~~")).toBe("<strong kalın> ve <emphasis eğik> ve <delete silik>");
    expect(p("***ikisi***")).toBe("<emphasis <strong ikisi>>");
    expect(p("**a *b* c**")).toBe("<strong a <emphasis b> c>");
    expect(p("dosya_adi_uzun ve 2 * 3 * 4 ~5 dk~")).toBe("dosya_adi_uzun ve 2 * 3 * 4 ~5 dk~");
    expect(p("açık **kalan")).toBe("açık **kalan");
  });

  it("keeps code spans and escapes literal", () => {
    expect(p("`a*b*` \\*c\\* `` ` ``")).toBe("<code a*b*> *c* <code `>");
    expect(p("&lt;b&gt; &amp; &#231; &bilinmez;")).toBe("<b> & ç &bilinmez;");
  });

  it("reads links, images and references", () => {
    expect(p('[**K**ent](https://kentos.dev/a_(b) "Başlık")')).toBe(
      "<a https://kentos.dev/a_(b) <strong K>ent>",
    );
    expect(p("![logo](/logo.svg)")).toBe("<img /logo.svg logo>");
    expect(parse("[Kılavuz][k] ve [k]\n\n[K]: /kilavuz")[0]).toBe("p <a /kilavuz Kılavuz> ve <a /kilavuz k>");
    expect(p("[düz] (metin)")).toBe("[düz] (metin)");
  });

  it("links bare and angled addresses without the sentence's punctuation", () => {
    expect(p("Bakın: https://kentos.dev/a?b=1.")).toBe(
      "Bakın: <a https://kentos.dev/a?b=1 https://kentos.dev/a?b=1>.",
    );
    expect(p("(www.bursa.bel.tr)")).toBe("(<a https://www.bursa.bel.tr www.bursa.bel.tr>)");
    expect(p("<bilgi@kentos.dev>")).toBe("<a mailto:bilgi@kentos.dev bilgi@kentos.dev>");
  });

  it("breaks lines only where asked", () => {
    expect(p("a  \nb\\\nc<br>d")).toBe("a<br>b<br>c<br>d");
  });
});

describe("safety", () => {
  it("drops scripting addresses however they are written", () => {
    for (const url of [
      "javascript:alert(1)",
      " JavaScript:alert(1)",
      "java\tscript:alert(1)",
      "vbscript:x",
      "data:text/html,x",
      "file:///etc/passwd",
    ])
      expect(safeUrl(url)).toBeUndefined();
    for (const url of ["https://a.b", "/a", "../a.md", "#a", "mailto:a@b.co", "tel:+90", "//a.b/c"])
      expect(safeUrl(url)).toBe(url);
    expect(parse("[x](javascript:alert(1)) ![y](data:image/svg+xml,z) <javascript:alert(1)>")).toEqual([
      "p x y <javascript:alert(1)>",
    ]);
    expect(parse("[x](&#106;avascript:alert(1))")).toEqual(["p x"]);
    for (const blank of ["&#160;", "&nbsp;", "\ufeff", "\u3000", "&#8203;"]) {
      expect(parse(`[x](${blank}javascript:alert(1))`)).toEqual(["p x"]);
      expect(parse(`[x](${blank}data:text/html,hi)`)).toEqual(["p x"]);
    }
    expect(parse("[x][y]\n\n[y]: javascript:alert(1)")).toEqual(["p x"]);
  });

  it("returns addresses without the controls browsers would drop", () => {
    expect(safeUrl("\u0001https://a.b")).toBe("https://a.b");
    expect(safeUrl("/\t/a.b\u0000")).toBe("//a.b");
  });

  it("links on both sides of a backtick in a title", () => {
    expect(parse('[a](/u "t`") [b](/v) `x`')).toEqual(["p <a /u a> <a /v b> <code x>"]);
  });

  it("leaves raw HTML as text", () => {
    expect(parse('<img src=x onerror="alert(1)">')).toEqual(['p <img src=x onerror="alert(1)">']);
  });

  it("reads a few hundred kilobytes of hostile text in good time", () => {
    const n = 40_000;
    const inputs = [
      "a b c d\n".repeat(n),
      `a${" ".repeat(8 * n)}x\ny`,
      "[".repeat(8 * n),
      "[a](".repeat(n),
      "[a](<".repeat(n),
      '[a](x "\\"'.repeat(n),
      `a|b\n|-${" ".repeat(8 * n)}x`,
      `<a@${"b.".repeat(4 * n)}`,
      "(www..".repeat(n),
      "## Hata\n".repeat(n),
      `${"<!--\n".repeat(n)}--> x`,
      "a <!--".repeat(n),
      "**a** ".repeat(n),
      "*a*\n".repeat(2 * n),
      "~~x~~ ".repeat(n),
      "*a **b** c* ".repeat(n / 2),
      `[${"\\\n".repeat(4 * n)}x]()`,
      "[".repeat(4 * n) + "]".repeat(4 * n),
      `${"[".repeat(4 * n)}${"]".repeat(4 * n)}\n\n[a]: /a`,
    ];
    // Each on its own budget, generous for a slow machine, far below a hang.
    for (const input of inputs) {
      const started = performance.now();
      parseMarkdown(input);
      expect(performance.now() - started, input.slice(0, 20)).toBeLessThan(2000);
    }
  }, 30_000);

  it("does not let a small table take unbounded memory", () => {
    const n = 1000;
    const [table] = parseMarkdown(`${"a|".repeat(100)}\n${"-|".repeat(100)}\n${"x\n".repeat(n)}`);
    const cells = table?.type === "table" ? table.rows.reduce((sum, row) => sum + row.length, 0) : 0;
    expect(cells).toBeGreaterThan(n);
    expect(cells).toBeLessThanOrEqual(n + 10_000);
    expect(parse(`${"a|".repeat(200)}\n${"-|".repeat(200)}`)[0]?.startsWith("p ")).toBe(true);
  });

  it("survives hostile nesting", () => {
    expect(() => parseMarkdown(">".repeat(20000))).not.toThrow();
    expect(() => parseMarkdown("- ".repeat(5000))).not.toThrow();
    expect(() => parseMarkdown(`${"*".repeat(20000)}a${"*".repeat(20000)}`)).not.toThrow();
    expect(() => parseMarkdown("[".repeat(3000) + "]".repeat(3000))).not.toThrow();
    expect(() => parseMarkdown("*a ".repeat(5000))).not.toThrow();
  });
});

describe("headings", () => {
  it("makes unique ids that keep Turkish letters", () => {
    expect(headingId("İmar ve Şehircilik: 2024?")).toBe("imar-ve-şehircilik-2024");
    expect(headingId("Installation")).toBe("installation");
    const blocks = parseMarkdown("# Özet\n## Özet\n## `kod` ve *vurgu*\n#### derin\n> ## alıntıda");
    expect(markdownOutline(blocks)).toEqual([
      { id: "özet", level: 1, text: "Özet" },
      { id: "özet-1", level: 2, text: "Özet" },
      { id: "kod-ve-vurgu", level: 2, text: "kod ve vurgu" },
    ]);
  });

  it("estimates reading time", () => {
    expect(readingMinutes(parseMarkdown("kısa"))).toBe(1);
    expect(readingMinutes(parseMarkdown("söz ".repeat(1000)))).toBe(5);
    expect(inlineText([{ type: "break" }])).toBe(" ");
  });
});
