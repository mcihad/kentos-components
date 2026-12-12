import { HomeIcon, InboxIcon, MapIcon, SettingsIcon, StampIcon } from "lucide-react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { NavRail, type NavRailEntry } from "./nav-rail";

const entry = (label: string, current = false): NavRailEntry => ({
  label,
  icon: HomeIcon,
  href: `/${label}`,
  current,
});
const six = ["Özet", "Başvurular", "Harita", "Arşiv", "Raporlar", "Kişiler"].map((label) => entry(label));
const tabs = (html: string) => [...html.matchAll(/data-slot="nav-rail-item"/g)].length;

describe("NavRail", () => {
  it("draws a rail of sections on desktop, the open page marked", () => {
    const html = renderToStaticMarkup(
      <NavRail
        mobile={false}
        action={{ label: "Yeni", icon: InboxIcon }}
        items={[
          entry("Özet", true),
          { label: "Ruhsatlar", icon: StampIcon, children: [{ label: "İskân", href: "/iskan" }] },
        ]}
        footerItems={[{ label: "Ayarlar", icon: SettingsIcon, href: "/ayarlar" }]}
      />,
    );
    expect(html).toContain('aria-label="Ana menü"');
    expect(html).toMatch(/aria-current="page"[^>]*>.*Özet/);
    // A section with pages is a button that opens its panel.
    expect(html).toMatch(/<button(?=[^>]*aria-expanded="false")(?=[^>]*data-slot="nav-rail-item")/);
    expect(html).toContain('data-slot="nav-rail-indicator"');
    // The action and the bottom items keep their names for screen readers.
    expect(html).toMatch(/class="sr-only">Yeni</);
    expect(html).toMatch(/class="sr-only">Ayarlar</);
    expect(tabs(html)).toBe(3);
  });

  it("is the tab bar on phones, the rest in Diğer", () => {
    const five = renderToStaticMarkup(<NavRail mobile items={six.slice(0, 5)} />);
    expect(tabs(five)).toBe(5);
    expect(five).not.toContain("Diğer");

    const more = renderToStaticMarkup(<NavRail mobile items={six} />);
    expect(tabs(more)).toBe(5);
    expect(more).toContain("Diğer");
    expect(more).not.toContain("Kişiler");

    // Settings and the account always go into Diğer.
    const extra = renderToStaticMarkup(
      <NavRail mobile items={six.slice(0, 3)} footerItems={[entry("Ayarlar")]} />,
    );
    expect(tabs(extra)).toBe(4);
    expect(extra).toContain("Diğer");
  });

  it("marks Diğer when the open page is in it", () => {
    const items = [...six.slice(0, 5), { label: "Harita", icon: MapIcon, href: "/harita", current: true }];
    const html = renderToStaticMarkup(<NavRail mobile items={items} />);
    expect(html).toMatch(/<button(?=[^>]*data-current="")(?=[^>]*aria-haspopup="dialog")/);
  });
});
