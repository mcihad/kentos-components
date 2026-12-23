import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CodeField } from "./code-field";

const field = (code: string, props: Partial<Parameters<typeof CodeField>[0]> = {}) =>
  renderToStaticMarkup(
    <CodeField label="İfade" language="sql" value={code} onValueChange={() => {}} {...props} />,
  );
/** What the coloured layer reads, letter for letter. */
const drawn = (html: string) => (/<pre[^>]*>(.*?)<\/pre>/s.exec(html)?.[1] ?? "").replace(/<[^>]+>/g, "");

describe("CodeField", () => {
  it("draws every letter once, whatever is wrong with it", () => {
    const code = "select ad\nfrom kisi where yas > 18";
    expect(drawn(field(code)).replace(/&gt;/g, ">")).toBe(`${code}\n`);
    const problems = [{ start: 4, length: 10, message: "Yanlış" }];
    expect(drawn(field(code, { problems })).replace(/&gt;/g, ">")).toBe(`${code}\n`);
  });

  it("underlines just what a problem names, over the edges of words and lines", () => {
    const html = field("select ad", { problems: [{ start: 7, length: 2, message: "Böyle bir alan yok" }] });
    expect(html).toContain('aria-invalid="true"');
    expect(html).toMatch(/title="Böyle bir alan yok"[^>]*decoration-wavy[^>]*>ad</);
    expect(html.match(/decoration-wavy/g)).toHaveLength(1);
  });

  it("numbers its lines when asked to, and the numbers are no letters of the text", () => {
    const html = field("a\nb\nc", { lineNumbers: true });
    expect(html.match(/data-line="\d+"/g)).toEqual(['data-line="1"', 'data-line="2"', 'data-line="3"']);
    expect(drawn(html)).toBe("a\nb\nc\n");
    expect(field("a\nb\nc")).not.toContain("data-line");
  });
});
