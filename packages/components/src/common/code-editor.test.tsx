import { type ComponentProps, createRef } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TooltipProvider } from "../ui/tooltip";
import { CodeEditor } from "./code-editor";
import { Field } from "./field";

// What the keys, the caret and the colours do in a browser: apps/showcase/e2e/code-editor.spec.ts.

const editor = (props: Partial<ComponentProps<typeof CodeEditor>>) =>
  renderToStaticMarkup(
    <TooltipProvider>
      <CodeEditor value={"set -e\necho 1"} onValueChange={() => {}} {...props} />
    </TooltipProvider>,
  );
/** The tag of the textarea with its attributes. */
const field = (html: string) => /<textarea[^>]*>/.exec(html)?.[0] ?? "";
/** The text that is drawn in colours. */
const drawn = (html: string) =>
  (/data-slot="code-editor-colours".*?<\/pre>/s.exec(html)?.[0] ?? "")
    .replace(/^[^>]*>/, "")
    .replace(/<[^>]*>/g, "");

describe("CodeEditor", () => {
  it("is a textarea with the text, without the help that prose needs", () => {
    const html = editor({ name: "script", id: "betik", required: true, maxLength: 900 });
    expect(html).toMatch(/<textarea[^>]*>set -e\necho 1<\/textarea>/);
    for (const part of [
      'name="script"',
      'id="betik"',
      'required=""',
      'maxLength="900"',
      'spellCheck="false"',
    ])
      expect(field(html)).toContain(part);
  });

  it("draws the same letters in colours, for the eye only", () => {
    const html = editor({ language: "bash", value: 'for f in *; do\n\techo "$f" # hepsi\ndone' });
    expect(drawn(html)).toBe("for f in *; do\n\techo &quot;$f&quot; # hepsi\ndone\n");
    expect(html).toMatch(/<pre inert="" aria-hidden="true" translate="no" data-slot="code-editor-colours"/);
    expect(html).toContain('<span class="text-(--code-keyword)">for</span>');
  });

  it("numbers the lines beside the text", () => {
    expect(editor({})).toMatch(/data-slot="code-editor-gutter".*?<pre aria-hidden="true"[^>]*>1\n2<\/pre>/s);
    expect(editor({ lineNumbers: false })).not.toContain("code-editor-gutter");
  });

  it("holds a text with other line ends as a textarea does", () => {
    const html = editor({ value: "a\r\nb\rc" });
    expect(html).toContain(">a\nb\nc</textarea>");
    expect(drawn(html)).toBe("a\nb\nc\n");
  });

  it("draws only as many lines as a screen shows, at first the first", () => {
    const html = editor({ value: Array.from({ length: 5000 }, (_, i) => `echo ${i + 1}`).join("\n") });
    expect(drawn(html).split("\n").length).toBeLessThan(100);
    expect(drawn(html).startsWith("echo 1\necho 2\n")).toBe(true);
  });

  it("colours a very long line up to where anybody reads, and draws all of it", () => {
    const line = `echo ${"a1 ".repeat(5000)}`;
    expect(drawn(editor({ language: "bash", value: line }))).toBe(`${line}\n`);
  });

  it("tells how to leave it, after what the field says of itself", () => {
    const html = editor({ "aria-describedby": "ipucu" });
    const [, ids] = /aria-describedby="([^"]*)"/.exec(field(html)) ?? [];
    expect(ids?.split(" ")).toHaveLength(2);
    expect(ids?.startsWith("ipucu ")).toBe(true);
    const hint = ids?.split(" ")[1] ?? "";
    expect(html).toContain(`<span id="${hint}" class="sr-only">Tab girinti ekler`);
    // The key belongs to the field, also for a panel around it that closes on Escape.
    expect(field(html)).toContain('data-own-escape=""');
  });

  it("leaves the Tab key alone where nothing can be written", () => {
    for (const html of [editor({ readOnly: true }), editor({ disabled: true })]) {
      expect(field(html)).not.toContain("aria-describedby");
      expect(field(html)).not.toContain("data-own-escape");
      expect(html).not.toContain("Tab girinti ekler");
    }
  });

  it("marks the lines that there are, and those only", () => {
    const html = editor({
      marks: [
        { line: 2, tone: "danger", message: "Yanlış" },
        { line: 3, tone: "info", message: "Artık yok" },
        { line: 0, tone: "info", message: "Hiç olmadı" },
      ],
    });
    expect(html.match(/data-slot="code-mark"/g)).toHaveLength(1);
    expect(html).toContain('role="toolbar" aria-orientation="vertical" aria-label="İşaretli satırlar"');
    expect(html).toContain('aria-label="Satır 2. Hata: Yanlış."');
    expect(editor({ marks: [] })).not.toContain('role="toolbar"');
  });

  it("is the control of a Field: label, message and error belong to the textarea", () => {
    const html = renderToStaticMarkup(
      <TooltipProvider>
        <Field label="Betik" error="Betik yazın." required>
          <CodeEditor ref={createRef()} value="" onValueChange={() => {}} />
        </Field>
      </TooltipProvider>,
    );
    const [, id] = /<label[^>]*for="([^"]+)"/.exec(html) ?? [];
    expect(id).toBeTruthy();
    expect(field(html)).toContain(`id="${id}"`);
    expect(field(html)).toContain('aria-invalid="true"');
    const [, ids = ""] = /aria-describedby="([^"]*)"/.exec(field(html)) ?? [];
    expect(html).toMatch(new RegExp(`id="${ids.split(" ")[0]}"[^>]*>.*Betik yazın\\.`, "s"));
  });
});
