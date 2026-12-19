import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { type PageTab, PageTabs, tabAfterClose } from "./page-tabs";

const tabs: PageTab[] = [
  { id: "/", label: "Ana sayfa", closable: false },
  { id: "/users", label: "Kullanıcılar" },
  { id: "/roles", label: "Roller" },
  { id: "/settings", label: "Ayarlar" },
];
const noop = () => {};

describe("tabAfterClose", () => {
  it("keeps the current tab when another one closes", () => {
    expect(tabAfterClose(tabs, "/roles", "/users")).toBe("/users");
  });

  it("moves to the right neighbour of the closed current tab", () => {
    expect(tabAfterClose(tabs, "/users", "/users")).toBe("/roles");
  });

  it("moves to the left neighbour when the last tab closes", () => {
    expect(tabAfterClose(tabs, "/settings", "/settings")).toBe("/roles");
  });

  it("is undefined when no tab is left", () => {
    expect(tabAfterClose([{ id: "/users", label: "Kullanıcılar" }], "/users", "/users")).toBeUndefined();
  });
});

describe("PageTabs", () => {
  it("draws a tab list on desktop with the current tab selected and the only tab stop", () => {
    const html = renderToStaticMarkup(
      <PageTabs mobile={false} tabs={tabs} value="/users" onValueChange={noop} onClose={noop} />,
    );
    expect(html).toContain('role="tablist"');
    expect(html).toContain('aria-label="Açık sayfalar"');
    expect(html.match(/aria-selected="true"/g)).toHaveLength(1);
    expect(html.match(/role="tab"[^>]*tabindex="0"/g)).toHaveLength(1);
    // The home page cannot be closed; the others can.
    expect(html).not.toContain('aria-label="Kapat: Ana sayfa"');
    expect(html).toContain('aria-label="Kapat: Kullanıcılar"');
  });

  it("shows no close buttons without onClose", () => {
    const html = renderToStaticMarkup(<PageTabs mobile={false} tabs={tabs} value="/" onValueChange={noop} />);
    expect(html).not.toContain("Kapat:");
  });

  it("on phones is one button naming the current page and the number of tabs", () => {
    const html = renderToStaticMarkup(
      <PageTabs mobile tabs={tabs} value="/roles" onValueChange={noop} onClose={noop} />,
    );
    expect(html).not.toContain('role="tablist"');
    // Named by its own words, with the purpose before them for screen readers.
    expect(html).toContain('<span class="sr-only">Açık sayfalar: </span>Roller');
    expect(html).not.toContain('aria-label="Açık sayfalar: Roller"');
    expect(html).toContain(">4</span>");
  });
});
