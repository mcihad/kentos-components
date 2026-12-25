import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  activeFilterCount,
  FilterBar,
  type FilterFacet,
  filterValueLabel,
  isFilterActive,
} from "./filter-bar";

const status: FilterFacet = {
  id: "status",
  label: "Durum",
  options: [
    { value: "active", label: "Aktif" },
    { value: "passive", label: "Pasif" },
  ],
};
const apps: FilterFacet = { id: "app", label: "Uygulama", type: "multiple", options: [] };
const locked: FilterFacet = { id: "locked", label: "Kilitli", type: "toggle" };
const city: FilterFacet = { id: "city", label: "Şehir", type: "text", maxLength: 40 };

describe("isFilterActive", () => {
  it("treats empty values as no filter", () => {
    for (const v of [undefined, null, false, "", []]) expect(isFilterActive(v)).toBe(false);
  });

  it("treats a value, a list and a toggle as a filter", () => {
    for (const v of ["active", ["a"], true]) expect(isFilterActive(v)).toBe(true);
  });
});

describe("activeFilterCount", () => {
  it("counts the facets that filter, and skips hidden ones", () => {
    const facets = [status, apps, locked, { ...locked, id: "x", hidden: true }];
    expect(activeFilterCount(facets, { status: "active", app: [], locked: true, x: true })).toBe(2);
  });

  it("does not count the option that the list starts with", () => {
    const withInitial = [{ ...status, initial: "active" }];
    expect(activeFilterCount(withInitial, { status: "active" })).toBe(0);
    expect(activeFilterCount(withInitial, { status: "passive" })).toBe(1);
    expect(activeFilterCount(withInitial, { status: null })).toBe(0);
  });
});

describe("filterValueLabel", () => {
  it("names the chosen option", () => {
    expect(filterValueLabel(status, "passive")).toBe("Pasif");
  });

  it("falls back to the raw value for an option it does not know", () => {
    expect(filterValueLabel(status, "archived")).toBe("archived");
  });

  it("counts several choices", () => {
    expect(filterValueLabel(apps, ["a", "b", "c"])).toBe("3 seçili");
    expect(filterValueLabel(apps, ["a", "b"], (n) => `${n} uygulama`)).toBe("2 uygulama");
  });

  it("shows what was typed into a text", () => {
    expect(filterValueLabel(city, "ankara")).toBe("ankara");
    expect(filterValueLabel(city, "")).toBeNull();
  });

  it("has no text for an idle facet or a toggle", () => {
    expect(filterValueLabel(status, null)).toBeNull();
    expect(filterValueLabel(locked, true)).toBeNull();
  });
});

describe("FilterBar", () => {
  const render = (joined: boolean, trailing?: string) =>
    renderToStaticMarkup(
      createElement(FilterBar, {
        joined,
        mobile: false,
        search: "",
        onSearchChange: () => {},
        searchMaxLength: 100,
        facets: [status, locked],
        values: { status: "active" },
        onValuesChange: () => {},
        trailing: trailing ? createElement("button", { type: "button" }, trailing) : undefined,
      }),
    );
  // The joined frame's own markup: from its opening tag to the </div> that closes it.
  function frame(html: string) {
    const start = html.indexOf('<div data-slot="filter-bar-group"');
    const tags = /<div[\s>]|<\/div>/g;
    tags.lastIndex = start;
    let depth = 0;
    for (let tag = tags.exec(html); tag; tag = tags.exec(html)) {
      depth += tag[0] === "</div>" ? -1 : 1;
      if (depth === 0) return html.slice(start, tags.lastIndex);
    }
    throw new Error("the frame is not closed");
  }

  it("draws the field and the chips in one frame when joined", () => {
    const html = render(true);
    const inside = frame(html);
    expect(inside).toContain("<input");
    expect(inside).toContain("Durum");
    expect(inside).toContain("Kilitli");
    expect(inside).toContain('maxLength="100"');
    // The clear button follows the frame instead of sitting in it; only a phone has it at the end of the chips.
    expect(inside).not.toContain(">Filtreleri temizle<");
    expect(inside).toMatch(
      /<button[^>]*aria-label="Filtreleri temizle"[^>]*md:hidden[^>]*>.*Temizle<\/button>/,
    );
    expect(html.lastIndexOf("Filtreleri temizle")).toBeGreaterThan(html.indexOf(inside) + inside.length);
  });

  it("has a clear button of its own below a joined field without chips, on a phone too", () => {
    const html = renderToStaticMarkup(
      createElement(FilterBar, {
        joined: true,
        search: "gül",
        onSearchChange: () => {},
        facets: [],
        values: {},
        onValuesChange: () => {},
      }),
    );
    expect(html.match(/Filtreleri temizle/g)).toHaveLength(1);
    expect(html).not.toContain("max-md:hidden");
  });

  it("offers to clear what it does not hold itself, such as an advanced filter, and nothing while nothing filters", () => {
    const html = (filtered?: boolean) =>
      renderToStaticMarkup(
        createElement(FilterBar, {
          joined: true,
          facets: [status],
          values: {},
          onValuesChange: () => {},
          trailing: createElement("button", { type: "button" }, "Gelişmiş filtre"),
          filtered,
          onClear: () => {},
        }),
      );
    expect(html()).not.toContain("Filtreleri temizle");
    expect(html(true)).toContain("Filtreleri temizle");
  });

  it("marks the trailing chips that stand without facets, whose row has room for their labels on a phone", () => {
    const inside = (facets: FilterFacet[]) =>
      frame(
        renderToStaticMarkup(
          createElement(FilterBar, {
            joined: true,
            mobile: false,
            search: "",
            onSearchChange: () => {},
            facets,
            values: {},
            onValuesChange: () => {},
            trailing: createElement("button", { type: "button" }, "Gelişmiş filtre"),
          }),
        ),
      );
    expect(inside([])).toContain('data-slot="filter-bar-trailing" data-alone=""');
    expect(inside([status])).not.toContain("data-alone");
  });

  it("keeps a trailing chip in the frame, after the facets and outside their scrolling row", () => {
    const inside = frame(render(true, "Gelişmiş filtre"));
    const facets = inside.indexOf('data-slot="filter-bar-chips"');
    const trailing = inside.indexOf('data-slot="filter-bar-trailing"');
    expect(facets).toBeGreaterThan(-1);
    expect(trailing).toBeGreaterThan(facets);
    expect(inside.indexOf("Kilitli")).toBeLessThan(trailing);
    expect(inside.indexOf("Gelişmiş filtre")).toBeGreaterThan(trailing);
    // Both stand in the one group of the filters.
    expect(inside.match(/role="group"/g)).toHaveLength(1);
    expect(inside.indexOf('role="group"')).toBeLessThan(facets);
  });

  it("starts in the search only when the page asks for it, and never on a phone", () => {
    const html = (searchAutoFocus?: boolean, mobile = false) =>
      renderToStaticMarkup(
        createElement(FilterBar, {
          search: "",
          onSearchChange: () => {},
          searchAutoFocus,
          mobile,
          facets: [],
          values: {},
          onValuesChange: () => {},
        }),
      );
    expect(html()).not.toContain("autofocus");
    expect(html(true)).toContain("autofocus");
    expect(html(true, true)).not.toContain("autofocus");
  });

  it("draws a text as a field with its name, and the × only once something stands in it", () => {
    const html = (value?: string) =>
      renderToStaticMarkup(
        createElement(FilterBar, {
          joined: true,
          facets: [city],
          values: { city: value },
          onValuesChange: () => {},
        }),
      );
    const field = html("ankara").match(/<input[^>]*>/)?.[0] ?? "";
    for (const part of ['aria-label="Şehir"', 'value="ankara"', 'maxLength="40"', 'autoComplete="off"']) {
      expect(field).toContain(part);
    }
    expect(html("ankara")).toContain('aria-label="Şehir filtresini kaldır"');
    expect(html("ankara")).toContain("Filtreleri temizle");
    expect(html()).toContain('aria-label="Şehir"');
    expect(html()).not.toContain("filtresini kaldır");
  });

  it("keeps them apart by default", () => {
    const html = render(false);
    expect(html).not.toContain('data-slot="filter-bar-group"');
    expect(html).toContain('maxLength="100"');
  });
});
