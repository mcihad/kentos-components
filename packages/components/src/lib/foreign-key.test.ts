import { describe, expect, it, vi } from "vitest";
import {
  batchResolve,
  displayFields,
  fieldValue,
  filterRows,
  foreignAccessors,
  foreignLabel,
} from "./foreign-key";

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

describe("batchResolve", () => {
  type U = { id: number; ad: string };
  const all: U[] = [
    { id: 1, ad: "Fen" },
    { id: 2, ad: "İmar" },
    { id: 3, ad: "Zabıta" },
  ];
  const loader = () => {
    const calls: string[][] = [];
    const load = async (keys: string[]) => {
      calls.push(keys);
      return all.filter((u) => keys.includes(String(u.id)));
    };
    return { calls, load };
  };

  it("asks for keys of the same moment in one request and remembers them", async () => {
    const { calls, load } = loader();
    const resolve = batchResolve(load, (u) => String(u.id), { delay: 0 });
    const rows = await Promise.all(["1", "2", "1", "9"].map((k) => resolve(k)));
    expect(rows.map((r) => r?.ad ?? null)).toEqual(["Fen", "İmar", "Fen", null]);
    expect(calls).toEqual([["1", "2", "9"]]);
    expect((await resolve("2"))?.ad).toBe("İmar");
    expect(calls).toHaveLength(1);
  });

  it("splits a long batch and loads again after clear", async () => {
    const { calls, load } = loader();
    const resolve = batchResolve(load, (u) => String(u.id), { delay: 0, max: 2 });
    await Promise.all(["1", "2", "3"].map((k) => resolve(k)));
    expect(calls).toEqual([["1", "2"], ["3"]]);
    resolve.clear();
    await resolve("1");
    expect(calls).toHaveLength(3);
  });

  it("answers primed rows from memory", async () => {
    const { calls, load } = loader();
    const resolve = batchResolve(load, (u) => String(u.id), { delay: 0 });
    resolve.prime([{ id: 7, ad: "Hukuk" }]);
    expect((await resolve("7"))?.ad).toBe("Hukuk");
    expect(calls).toHaveLength(0);
  });

  it("forgets a failed load, and one aborted caller does not cancel the others", async () => {
    let fail = true;
    const resolve = batchResolve(
      async (keys: string[]) => {
        if (fail) throw new Error("ağ");
        return all.filter((u) => keys.includes(String(u.id)));
      },
      (u) => String(u.id),
      { delay: 0 },
    );
    await expect(resolve("1")).rejects.toThrow("ağ");
    fail = false;
    const ctrl = new AbortController();
    const aborted = resolve("3", ctrl.signal);
    const other = resolve("3");
    ctrl.abort(new Error("vazgeçti"));
    await expect(aborted).rejects.toThrow("vazgeçti");
    expect((await other)?.ad).toBe("Zabıta");
  });

  it("fails its callers when the loader throws at once, and asks nothing for an aborted caller", async () => {
    const loadMany = vi.fn((): Promise<{ id: string }[]> => {
      throw new Error("down");
    });
    const resolve = batchResolve(loadMany, (r) => r.id, { delay: 0 });
    await expect(resolve("1")).rejects.toThrow("down");
    const ctrl = new AbortController();
    ctrl.abort();
    await expect(resolve("2", ctrl.signal)).rejects.toBeDefined();
    await new Promise((r) => setTimeout(r, 5));
    expect(loadMany).toHaveBeenCalledTimes(1);
  });
});
