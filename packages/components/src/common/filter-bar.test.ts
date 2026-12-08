import { describe, expect, it } from "vitest";
import { activeFilterCount, type FilterFacet, filterValueLabel, isFilterActive } from "./filter-bar";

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

  it("has no text for an idle facet or a toggle", () => {
    expect(filterValueLabel(status, null)).toBeNull();
    expect(filterValueLabel(locked, true)).toBeNull();
  });
});
