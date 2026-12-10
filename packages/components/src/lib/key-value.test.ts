import { describe, expect, it } from "vitest";
import {
  categoryItems,
  draftItem,
  findByLabel,
  type KeyValueItem,
  keyValueKey,
  keyValueLabel,
  keyValueProblem,
  memoryKeyValueSource,
  offeredItems,
  uniqueKey,
} from "./key-value";

const items: KeyValueItem[] = [
  { category: "birim", key: "KG", label: "Kilogram", order: 2 },
  { category: "birim", key: "ADET", label: "Adet", order: 1 },
  { category: "birim", key: "TON", label: "Ton", active: false },
  { category: "birim", key: "METRE", label: "Metre" },
  { category: "stok", key: "HAMMADDE", label: "Hammadde" },
];

describe("keyValueKey", () => {
  it("folds Turkish letters and joins words", () => {
    expect(keyValueKey("Koli (12'li)")).toBe("KOLI_12_LI");
    expect(keyValueKey("  Şişe / İçecek ")).toBe("SISE_ICECEK");
    expect(keyValueKey("—")).toBe("");
  });
  it("keeps keys short without a trailing underscore", () => {
    const key = keyValueKey("Çok uzun bir değer adı ki otuz iki karakteri geçer");
    expect(key.length).toBeLessThanOrEqual(32);
    expect(key.endsWith("_")).toBe(false);
  });
});

describe("uniqueKey", () => {
  it("numbers a taken key", () => {
    expect(uniqueKey("KG", ["ADET"])).toBe("KG");
    expect(uniqueKey("KG", ["KG", "KG_2"])).toBe("KG_3");
  });
});

describe("lists", () => {
  it("orders one category by order, then label", () => {
    expect(categoryItems(items, "birim").map((i) => i.key)).toEqual(["ADET", "KG", "METRE", "TON"]);
  });
  it("offers active items and the current retired one", () => {
    const birim = categoryItems(items, "birim");
    expect(offeredItems(birim).map((i) => i.key)).not.toContain("TON");
    expect(offeredItems(birim, "TON").map((i) => i.key)).toContain("TON");
  });
  it("reads labels and finds by label", () => {
    expect(keyValueLabel(items, "birim", "KG")).toBe("Kilogram");
    expect(keyValueLabel(items, "stok", "KG")).toBeNull();
    expect(keyValueLabel(items, "birim", null)).toBeNull();
    expect(findByLabel(items, "birim", " kilogram ")?.key).toBe("KG");
  });
});

describe("adding", () => {
  it("explains what blocks a draft", () => {
    expect(keyValueProblem(items, "birim", { label: " " })).toBe("Bir ad yazın.");
    expect(keyValueProblem(items, "birim", { label: "ADET" })).toBe("Bu adla bir değer zaten var.");
    expect(keyValueProblem(items, "birim", { label: "Kilo", key: "KG" })).toBe(
      "Bu kod başka bir değerde kullanılıyor.",
    );
    expect(keyValueProblem(items, "birim", { label: "Koli", key: "koli" })).toMatch(/büyük harf/);
    expect(keyValueProblem(items, "birim", { label: "!!" })).toMatch(/harf ya da rakam/);
    expect(keyValueProblem(items, "stok", { label: "Adet" })).toBeNull();
  });
  it("turns a draft into the next item with a free key", () => {
    const all = [...items, { category: "birim", key: "KOLI", label: "Koli eski", active: false }];
    expect(draftItem(all, "birim", { label: " Koli " })).toEqual({
      category: "birim",
      key: "KOLI_2",
      label: "Koli",
      order: 3,
    });
    expect(draftItem(items, "stok", { label: "Mamul", key: "MAMUL", description: " bitmiş " })).toEqual({
      category: "stok",
      key: "MAMUL",
      label: "Mamul",
      description: "bitmiş",
    });
  });
});

describe("memoryKeyValueSource", () => {
  it("lists and creates", async () => {
    const source = memoryKeyValueSource(items);
    expect((await source.list("stok")).map((i) => i.key)).toEqual(["HAMMADDE"]);
    const made = await source.create?.("stok", { label: "Yarı mamul", key: "YARI_MAMUL" });
    expect(made?.key).toBe("YARI_MAMUL");
    expect((await source.list("stok")).map((i) => i.key)).toEqual(["HAMMADDE", "YARI_MAMUL"]);
    await expect(source.create?.("stok", { label: "yarı mamul", key: "X" })).rejects.toThrow(/zaten var/);
  });
  it("can be read-only", () => {
    expect(memoryKeyValueSource(items, { readOnly: true }).create).toBeUndefined();
  });
});
