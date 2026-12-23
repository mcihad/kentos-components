import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { type LauncherModule, ModuleTile, searchModules } from "./module-launcher";

const icon = () => null;
const modules: LauncherModule[] = [
  { id: "ctv", name: "Çevre Temizlik Vergisi", description: "Konut ve iş yeri", icon, group: "gelir" },
  { id: "emlak", name: "Emlak Vergisi", description: "Beyanname ve tahakkuk", icon, group: "gelir" },
  {
    id: "yapi",
    name: "Yapı Ruhsatı",
    description: "Ruhsat başvuruları",
    icon,
    group: "imar",
    keywords: ["iskân"],
  },
  { id: "isyeri", name: "İşyeri Ruhsatı", description: "Açılış ruhsatı", icon, group: "hizmet" },
  { id: "rapor", name: "Raporlar", description: "Vergi ve tahsilat raporları", icon },
];
const groups = [
  { id: "gelir", label: "Gelir ve tahsilat" },
  { id: "imar", label: "İmar ve şehircilik" },
];
const ids = (list: LauncherModule[]) => list.map((m) => m.id);

describe("searchModules", () => {
  it("returns everything for an empty query", () => {
    expect(ids(searchModules(modules, "  "))).toEqual(["ctv", "emlak", "yapi", "isyeri", "rapor"]);
  });

  it("ignores case and Turkish diacritics", () => {
    expect(ids(searchModules(modules, "cevre"))).toEqual(["ctv"]);
    expect(ids(searchModules(modules, "ISYERI"))).toEqual(["isyeri"]);
    expect(ids(searchModules(modules, "iskan"))).toEqual(["yapi"]);
  });

  it("ranks name matches above description matches", () => {
    // "vergi": a word in two names, only the description of Raporlar.
    expect(ids(searchModules(modules, "vergi"))).toEqual(["ctv", "emlak", "rapor"]);
    // "ruhsat": start of a word in both names; ties keep the given order.
    expect(ids(searchModules(modules, "ruhsat"))).toEqual(["yapi", "isyeri"]);
  });

  it("needs every word to match somewhere", () => {
    expect(ids(searchModules(modules, "ruhsat imar", groups))).toEqual(["yapi"]);
    expect(ids(searchModules(modules, "emlak ruhsat"))).toEqual([]);
  });

  it("matches the group label", () => {
    expect(ids(searchModules(modules, "gelir", groups))).toEqual(["ctv", "emlak"]);
  });
});

describe("ModuleTile", () => {
  const tile = (more: Partial<LauncherModule>) =>
    renderToStaticMarkup(
      createElement(ModuleTile, {
        module: { id: "db", name: "Veritabanı", icon: () => createElement("svg"), tone: 3, ...more },
      }),
    );
  const plate = (html: string) => html.match(/<span aria-hidden[^>]*>/)?.[0];

  it("shows the icon on a plate in the colour of the module", () => {
    expect(tile({})).toContain("<svg");
    expect(plate(tile({}))).toContain("var(--tone)");
  });

  it("shows a picture of the module in place of the icon, for the eye only and on a plate without that colour", () => {
    const html = tile({ picture: "/modules/db.svg" });
    expect(html).toContain('<img src="/modules/db.svg" alt=""');
    expect(html).not.toContain("<svg");
    expect(plate(html)).toBeDefined();
    expect(plate(html)).not.toContain("--tone");
  });
});
