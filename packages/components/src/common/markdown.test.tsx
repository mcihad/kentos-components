import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TooltipProvider } from "../ui/tooltip";
import { Markdown } from "./markdown";
import { MarkdownEditor } from "./markdown-editor";
import { MarkdownViewer } from "./markdown-viewer";

const html = (source: string, props: Partial<Parameters<typeof Markdown>[0]> = {}) =>
  renderToStaticMarkup(<Markdown {...props} source={source} />);

describe("Markdown", () => {
  it("never emits markup or scripting addresses from the source", () => {
    const out = html('<script>alert(1)</script>\n\n[x](javascript:alert(1)) <img src=x onerror="a()">');
    expect(out).not.toContain("<script");
    expect(out).not.toContain("<img");
    expect(out).not.toContain("href=");
    expect(out).toContain("&lt;script&gt;");
  });

  it("opens other sites in a new tab and keeps in-app links", () => {
    const external = html("[x](https://example.com)");
    expect(external).toContain('target="_blank"');
    expect(external).toContain('rel="noreferrer noopener"');
    expect(html("[x](/ayarlar)")).not.toContain("target=");
  });

  it("loads only the application's own images", () => {
    expect(html("![a](/a.png)")).toContain('<img src="/a.png"');
    for (const src of ["https://iz.example/p.png", "//iz.example/p.png", "\\\\iz.example\\p.png"]) {
      const out = html(`![a](${src.replace(/\\/g, "\\\\")})`);
      expect(out).not.toContain("<img");
      expect(out).toContain("Görsel: a");
    }
    expect(html("![a](https://cdn.example/p.png)", { resolveImage: (src) => src })).toContain("<img");
  });

  it("is not fooled by spaces, schemes without slashes or backslashes", () => {
    expect(html("[x](&nbsp;javascript:alert(1))")).not.toContain("href=");
    // On a server this would pass an http base, yet leave an https page.
    expect(html("![a](http:iz.example/p.png)")).not.toContain("<img");
    expect(html("[x](/\\\\iz.example/p)")).toContain('target="_blank"');
  });

  it("draws no frame around the code of dense text", () => {
    expect(html("`a`")).toMatch(/<code class="[^"]*\bborder\b/);
    expect(html("`a`", { variant: "compact" })).not.toMatch(/<code class="[^"]*\bborder\b/);
  });

  it("keeps numbers on numbered tasks and joined lines apart", () => {
    expect(html("1. [ ] bir\n2. [x] iki")).not.toContain("list-none");
    expect(html("- a\n  <!-- n -->\n  b")).toContain("a<br/>b");
  });

  it("does not nest a link inside a link", () => {
    const out = html("[![rozet](https://iz.example/b.svg)](https://example.com)");
    expect(out.split("<a ").length - 1).toBe(1);
  });

  it("lets the application draw links", () => {
    const out = html("[x](/a) [y](/b)", {
      renderLink: ({ href, children }) => (href === "/a" ? <span data-app>{children}</span> : undefined),
    });
    expect(out).toContain("<span data-app");
    expect(out).toContain('href="/b"');
  });

  it("shifts heading levels and prefixes ids", () => {
    expect(html("# Özet", { headingOffset: 2, idPrefix: "r-" })).toContain('<h3 id="r-özet"');
  });
});

describe("MarkdownViewer", () => {
  const view = (source: string) =>
    renderToStaticMarkup(
      <TooltipProvider>
        <MarkdownViewer source={source} />
      </TooltipProvider>,
    );

  it("takes its title from the document and lists the sections", () => {
    const out = view("# Kılavuz\n## Kurulum\n## Kullanım");
    expect(out).toContain('aria-label="Kılavuz"');
    expect(out).toContain('href="#kurulum"');
    expect(out).not.toContain('href="#kılavuz"');
  });

  it("offers an editor only when the source may change", () => {
    const editable = renderToStaticMarkup(
      <TooltipProvider>
        <MarkdownViewer source={"#\nmetin"} onSourceChange={() => {}} />
      </TooltipProvider>,
    );
    expect(editable).toContain("Düzenle");
    expect(editable).toContain('aria-label="Belge"');
    expect(view("metin")).toContain("Kaynak");
  });

  it("has no contents for a single section and says when empty", () => {
    expect(view("# Kılavuz\nmetin")).not.toContain("İçindekiler");
    expect(view("")).toContain("Bu belge boş.");
  });
});

describe("MarkdownEditor", () => {
  it("leaves the name to a label that points at it", () => {
    const out = renderToStaticMarkup(
      <TooltipProvider>
        <MarkdownEditor id="rapor" />
      </TooltipProvider>,
    );
    expect(out).not.toContain('aria-label="Markdown metni"');
  });

  it("has a named field and a formatting toolbar", () => {
    const out = renderToStaticMarkup(
      <TooltipProvider>
        <MarkdownEditor defaultValue="**a**" name="icerik" />
      </TooltipProvider>,
    );
    expect(out).toContain('aria-label="Markdown metni"');
    expect(out).toContain('name="icerik"');
    expect(out).toContain('aria-label="Biçimlendirme"');
    expect(out).toContain("**a**</textarea>");
  });
});
