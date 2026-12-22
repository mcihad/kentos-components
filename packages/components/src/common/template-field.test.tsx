import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TemplateField, templateSummary } from "./template-field";

const token = (id: string) => ({ label: id === "ad" ? "Ad soyad" : id });

describe("TemplateField", () => {
  it("shows a text with the names of its places in it", () => {
    const html = renderToStaticMarkup(
      <TemplateField
        label="Metin"
        value={["Sayın ", { id: "ad" }, ","]}
        token={token}
        onValueChange={() => {}}
      />,
    );
    expect(html).toContain('role="textbox"');
    expect(html).toMatch(/Sayın <span contentEditable="false" data-token="ad"[^>]*>Ad soyad<\/span>,/);
    expect(html).not.toContain("data-empty");
  });

  it("says what belongs into it while it is empty, and is not edited when it is only read", () => {
    const html = renderToStaticMarkup(
      <TemplateField
        label="Metin"
        placeholder="Bir şey yazın"
        readOnly
        value={[]}
        token={token}
        onValueChange={() => {}}
      />,
    );
    expect(html).toContain('data-placeholder="Bir şey yazın"');
    expect(html).toContain('contentEditable="false"');
    expect(html).toContain('aria-readonly="true"');
  });

  it("reads as one line", () => {
    expect(templateSummary(["Sayın\n ", { id: "ad" }], token)).toBe("Sayın Ad soyad");
  });
});
