import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Badge, BadgeAnchor } from "./badge";

describe("Badge", () => {
  it("is never wider than its container and cuts a long text label with an ellipsis", () => {
    const html = renderToStaticMarkup(<Badge>Akıllı Şehir ve Kent Bilgi Sistemleri Müdürlüğü</Badge>);
    expect(html).toContain("max-w-full");
    expect(html).toMatch(/<span class="min-w-0 truncate leading-normal">Akıllı Şehir/);
  });

  it("treats text in pieces as one label", () => {
    const html = renderToStaticMarkup(
      <Badge>
        {12} kişi
      </Badge>,
    );
    expect(html).toContain('<span class="min-w-0 truncate leading-normal">12 kişi</span>');
  });

  it("leaves elements and asChild alone", () => {
    const elements = renderToStaticMarkup(<Badge>
      <b>3</b> kişi
    </Badge>);
    expect(elements).toMatch(/^<span [^>]*data-slot="badge"[^>]*><b>3<\/b> kişi<\/span>$/);
    const link = renderToStaticMarkup(
      <Badge asChild>
        <a href="/x">Bağlantı</a>
      </Badge>,
    );
    expect(link).toMatch(/^<a [^>]*href="\/x"[^>]*>Bağlantı<\/a>$/);
  });

  it("lets a corner count overhang a small child", () => {
    const html = renderToStaticMarkup(
      <BadgeAnchor count={120}>
        <span>A</span>
      </BadgeAnchor>,
    );
    expect(html).toContain("max-w-none");
    expect(html).toContain("99+");
  });
});
