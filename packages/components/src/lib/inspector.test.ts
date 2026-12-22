import { describe, expect, it } from "vitest";
import {
  FAVORITES,
  type InspectorEntry,
  inspectorSections,
  readCellNumber,
  searchProperties,
  writeCellNumber,
} from "./inspector";

const properties: InspectorEntry[] = [
  { id: "text", label: "Metin", group: "data", favorite: true },
  { id: "format", label: "Biçim dizesi", group: "data", keywords: ["textFormatString"] },
  { id: "x", label: "X", group: "layout" },
  {
    id: "margins",
    label: "Kenar boşlukları",
    group: "layout",
    children: [
      { id: "margins.left", label: "Sol" },
      { id: "margins.top", label: "Üst" },
    ],
  },
  { id: "odd", label: "Ağırlık", group: "other" },
];
const groups = [
  { id: "data", label: "Veri" },
  { id: "look", label: "Görünüm" },
  { id: "layout", label: "Yerleşim" },
];

describe("inspectorSections", () => {
  it("puts what is offered first on top and once, and leaves empty headings out", () => {
    const sections = inspectorSections(properties, groups);
    expect(sections.map((section) => [section.id, section.properties.map((one) => one.id)])).toEqual([
      [FAVORITES, ["text"]],
      ["data", ["format"]],
      ["layout", ["x", "margins"]],
      ["other", ["odd"]],
    ]);
  });

  it("is one list by the Turkish alphabet in the other view", () => {
    const [section] = inspectorSections(properties, groups, { view: "alphabetical" });
    expect(section?.properties.map((one) => one.label)).toEqual([
      "Ağırlık",
      "Biçim dizesi",
      "Kenar boşlukları",
      "Metin",
      "X",
    ]);
  });
});

describe("searchProperties", () => {
  it("finds a property by its words, its name in the file, and one of its parts", () => {
    expect(searchProperties(properties, "bicim").map((one) => one.id)).toEqual(["format"]);
    expect(searchProperties(properties, "formatstring").map((one) => one.id)).toEqual(["format"]);
    const [margins] = searchProperties(properties, "ust");
    expect(margins?.children?.map((one) => one.id)).toEqual(["margins.top"]);
    expect(searchProperties(properties, "")).toHaveLength(5);
    expect(searchProperties(properties, "yok")).toEqual([]);
  });
});

describe("a number in a cell", () => {
  it.each([
    ["12,5", 12.5],
    ["12.5", 12.5],
    [" 7 ", 7],
    ["-3", -3],
    ["210/2", 105],
    ["(10 + 5,5) * 2", 31],
    ["2 cm", 20],
    ["1in", 25.4],
    ["5mm", 5],
    ["10+10 mm", 20],
    ["3 parsek", null],
    ["abc", null],
    ["1/0", null],
    ["", null],
  ])("reads %j as %j", (text, value) => {
    expect(readCellNumber(text, { mm: 1, cm: 10, in: 25.4 })).toBe(value);
  });

  it("is written with a comma and without zeros at the end", () => {
    expect(writeCellNumber(12.5)).toBe("12,5");
    expect(writeCellNumber(0.123456)).toBe("0,1235");
    expect(writeCellNumber(3.0000001)).toBe("3");
  });
});
