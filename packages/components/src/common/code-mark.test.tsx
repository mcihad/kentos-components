import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { english } from "../lib/english";
import { KitWords } from "../lib/words";
import { TooltipProvider } from "../ui/tooltip";
import { CodeBlock } from "./code-block";
import { CodeLineMark, type CodeMark, marksByLine } from "./code-mark";

const marks: CodeMark[] = [
  { line: 7, tone: "info", message: "700 yeter" },
  { line: 2, tone: "warning", message: "Tırnak içinde değil." },
  { line: 7, tone: "danger", message: "Herkes yazabilir!" },
];

describe("marksByLine", () => {
  it("goes from the top down, with the gravest of a line first", () => {
    const lines = marksByLine(marks);
    expect([...lines.keys()]).toEqual([2, 7]);
    expect(lines.get(7)?.map((mark) => mark.tone)).toEqual(["danger", "info"]);
    expect(marksByLine([]).size).toBe(0);
  });

  it("keeps two of the same tone as they came, and the list as it was", () => {
    const twice: CodeMark[] = [
      { line: 1, tone: "info", message: "b" },
      { line: 1, tone: "info", message: "a" },
    ];
    expect(
      marksByLine(twice)
        .get(1)
        ?.map((mark) => mark.message),
    ).toEqual(["b", "a"]);
    marksByLine(marks);
    expect(marks[0]?.line).toBe(7);
  });
});

describe("CodeLineMark", () => {
  const mark = (line: number, words: typeof english | null = null) =>
    renderToStaticMarkup(
      <KitWords value={words}>
        <TooltipProvider>
          <CodeLineMark line={line} marks={marksByLine(marks).get(line) ?? []} />
        </TooltipProvider>
      </KitWords>,
    );

  it("says its line, the kind and the message of each mark in its name", () => {
    expect(mark(7)).toContain('aria-label="Satır 7. Hata: Herkes yazabilir! Bilgi: 700 yeter."');
    expect(mark(7, english)).toContain('aria-label="Line 7. Error: Herkes yazabilir! Note: 700 yeter."');
  });

  it("does not say the messages a second time as a description", () => {
    expect(mark(2)).not.toContain("aria-describedby");
  });
});

describe("the marks of a CodeBlock", () => {
  const block = (props: Partial<Parameters<typeof CodeBlock>[0]>) =>
    renderToStaticMarkup(
      <TooltipProvider>
        <CodeBlock code={"a\nb\nc"} language="bash" {...props} />
      </TooltipProvider>,
    );

  it("count as the numbers beside the lines do", () => {
    const html = block({ startLine: 40, marks: [{ line: 41, tone: "danger", message: "Yanlış" }] });
    expect(html.match(/data-slot="code-mark"/g)).toHaveLength(1);
    expect(html).toContain('aria-label="Satır 41. Hata: Yanlış."');
  });

  it("are one stop of the Tab key", () => {
    const html = block({ marks: [1, 2, 3].map((line) => ({ line, tone: "info", message: "x" })) });
    expect(html.match(/tabindex="0"/g)).toHaveLength(1);
    expect(html.match(/tabindex="-1"/g)).toHaveLength(2);
  });

  it("show without line numbers too", () => {
    const html = block({ lineNumbers: false, marks: [{ line: 2, tone: "info", message: "x" }] });
    expect(html).toContain('aria-label="Satır 2. Bilgi: x."');
    expect(html).not.toMatch(/>2</);
  });
});
