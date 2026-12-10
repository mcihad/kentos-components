import { describe, expect, it } from "vitest";
import { displayFields, fieldValue, filterRows, foreignAccessors, foreignLabel } from "./foreign-key";

const unit = { id: 7, kod: "FEN", ad: "Fen İşleri", mudurluk: { ad: "Teknik" } };

describe("foreignLabel", () => {
  it("fills a template", () => {
    expect(foreignLabel(unit, "{kod} – {ad}")).toBe("FEN – Fen İşleri");
    expect(foreignLabel(unit, "{ad} ({kod})")).toBe("Fen İşleri (FEN)");
    expect(foreignLabel(unit, "{ad} / {mudurluk.ad}")).toBe("Fen İşleri / Teknik");
  });
  it("drops separators around empty fields", () => {
    const bare = { ad: "Fen İşleri", kod: "" };
    expect(foreignLabel(bare, "{kod} – {ad}")).toBe("Fen İşleri");
    expect(foreignLabel(bare, "{ad} ({kod})")).toBe("Fen İşleri");
    expect(foreignLabel(bare, "({kod}) {ad}")).toBe("Fen İşleri");
    expect(foreignLabel({ kod: "FEN" }, "{kod} – {ad}")).toBe("FEN");
  });
  it("joins a field list and reads a bare field", () => {
    expect(foreignLabel(unit, ["kod", "ad"])).toBe("FEN – Fen İşleri");
    expect(foreignLabel(unit, ["kod", "yok", "ad"])).toBe("FEN – Fen İşleri");
    expect(foreignLabel(unit, "ad")).toBe("Fen İşleri");
    expect(foreignLabel(unit, (u) => u.ad.toUpperCase())).toBe("FEN İŞLERI");
  });
});

describe("fields", () => {
  it("reads paths and template fields", () => {
    expect(fieldValue(unit, "mudurluk.ad")).toBe("Teknik");
    expect(fieldValue(unit, "mudurluk.yok.x")).toBeUndefined();
    expect(displayFields("{kod} – { ad }")).toEqual(["kod", "ad"]);
    expect(displayFields(["a", "b"])).toEqual(["a", "b"]);
    expect(displayFields("ad")).toEqual(["ad"]);
  });
});

describe("foreignAccessors", () => {
  it("builds the picker accessors from metadata", () => {
    const a = foreignAccessors({
      table: "birimler",
      keyField: "id",
      display: "{kod} – {ad}",
      description: "mudurluk.ad",
    });
    expect(a.getKey(unit)).toBe("7");
    expect(a.getLabel(unit)).toBe("FEN – Fen İşleri");
    expect(a.getDescription?.(unit)).toBe("Teknik");
    expect(a.getSearchText(unit)).toBe("FEN Fen İşleri");
  });
});

describe("filterRows", () => {
  it("matches every word, Turkish-aware", () => {
    const rows = [unit, { id: 8, kod: "ZAB", ad: "Zabıta" }];
    const text = (r: { kod: string; ad: string }) => `${r.kod} ${r.ad}`;
    expect(filterRows(rows, "isleri fen", text).map((r) => r.id)).toEqual([7]);
    expect(filterRows(rows, "ZABITA", text).map((r) => r.id)).toEqual([8]);
    expect(filterRows(rows, "  ", text)).toHaveLength(2);
  });
});
