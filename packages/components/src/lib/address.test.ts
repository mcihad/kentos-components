import { describe, expect, it, vi } from "vitest";
import {
  type AddressValue,
  changeAddress,
  createOptionLoader,
  emptyAddress,
  formatAddress,
  normalizePostaKodu,
  type OptionLoaderState,
} from "./address";

const full: AddressValue = {
  il: "16",
  ilce: "1612",
  mahalle: "161201",
  sokak: "12",
  binaNo: "4",
  daire: "3",
  postaKodu: "",
};
const names = { il: "Bursa", ilce: "Nilüfer", mahalle: "Atatürk" };

describe("formatAddress", () => {
  it("writes the whole address on one line", () => {
    expect(formatAddress(full, names)).toBe("Atatürk Mah. 12. Sok. No: 4 D: 3, Nilüfer/Bursa");
  });

  it("puts the posta kodu before the ilçe", () => {
    expect(formatAddress({ ...full, postaKodu: "16110" }, names)).toBe(
      "Atatürk Mah. 12. Sok. No: 4 D: 3, 16110 Nilüfer/Bursa",
    );
  });

  it("leaves out what is empty or has no name", () => {
    expect(formatAddress(emptyAddress, {})).toBe("");
    expect(formatAddress({ ...emptyAddress, il: "16" }, { il: "Bursa" })).toBe("Bursa");
    expect(formatAddress({ ...emptyAddress, ilce: "1612" }, { ilce: "Nilüfer" })).toBe("Nilüfer");
    // Ids alone say nothing to a reader.
    expect(formatAddress(full, {})).toBe("12. Sok. No: 4 D: 3");
    expect(formatAddress({ ...full, daire: " ", binaNo: "" }, names)).toBe(
      "Atatürk Mah. 12. Sok., Nilüfer/Bursa",
    );
    expect(formatAddress({ postaKodu: "16110" })).toBe("16110");
  });

  it("does not repeat a Mah. the name already ends with", () => {
    for (const name of ["Atatürk Mah.", "Atatürk Mahallesi", "ATATÜRK MAH", "Atatürk Mh."]) {
      expect(formatAddress({}, { mahalle: name })).toMatch(/^(Atatürk|ATATÜRK) Mah\.$/);
    }
    expect(formatAddress({}, { mahalle: "Mahalle" })).toBe("Mahalle Mah.");
  });

  it("shortens the street's ending and reads a bare number as a numbered sokak", () => {
    expect(formatAddress({ sokak: "Gül Sokak" })).toBe("Gül Sok.");
    expect(formatAddress({ sokak: "Gül Sk." })).toBe("Gül Sok.");
    expect(formatAddress({ sokak: "GÜL SOKAĞI" })).toBe("GÜL Sok.");
    expect(formatAddress({ sokak: "Atatürk Caddesi" })).toBe("Atatürk Cad.");
    expect(formatAddress({ sokak: "Atatürk Cd" })).toBe("Atatürk Cad.");
    expect(formatAddress({ sokak: "Ankara Bulvarı" })).toBe("Ankara Bul.");
    expect(formatAddress({ sokak: "12. Sokak" })).toBe("12. Sok.");
    expect(formatAddress({ sokak: "12." })).toBe("12. Sok.");
    expect(formatAddress({ sokak: "  1203  " })).toBe("1203. Sok.");
    // Without a known ending the text stays as typed.
    expect(formatAddress({ sokak: "Gül" })).toBe("Gül");
    expect(formatAddress({ sokak: "Yeni   Yol" })).toBe("Yeni Yol");
  });

  it("does not write the labels twice when they were typed", () => {
    expect(formatAddress({ binaNo: "No: 4", daire: "Daire 3" })).toBe("No: 4 D: 3");
    expect(formatAddress({ binaNo: "no.4", daire: "D.3" })).toBe("No: 4 D: 3");
    expect(formatAddress({ binaNo: "4/A", daire: "d3" })).toBe("No: 4/A D: 3");
    // A number that merely starts with those letters is left alone.
    expect(formatAddress({ binaNo: "Nova 5" })).toBe("No: Nova 5");
  });

  it("normalises the posta kodu it writes", () => {
    expect(formatAddress({ postaKodu: "16 110" }, { ilce: "Nilüfer" })).toBe("16110 Nilüfer");
  });
});

describe("normalizePostaKodu", () => {
  it("keeps five digits", () => {
    expect(normalizePostaKodu("16 110")).toBe("16110");
    expect(normalizePostaKodu("16110-123")).toBe("16110");
    expect(normalizePostaKodu("abc")).toBe("");
  });
});

describe("changeAddress", () => {
  it("empties ilçe and mahalle when the il changes, and keeps what was typed", () => {
    const next = changeAddress({ ...full, sokak: "Gül Sokak", postaKodu: "16110" }, "il", "34");
    expect(next).toEqual({
      il: "34",
      ilce: null,
      mahalle: null,
      sokak: "Gül Sokak",
      binaNo: "4",
      daire: "3",
      postaKodu: "16110",
    });
  });

  it("empties only the mahalle when the ilçe changes", () => {
    expect(changeAddress(full, "ilce", "1613")).toMatchObject({ il: "16", ilce: "1613", mahalle: null });
  });

  it("keeps the children when the same choice is made again, and for a mahalle change", () => {
    expect(changeAddress(full, "il", "16")).toBe(full);
    expect(changeAddress(full, "ilce", "1612")).toBe(full);
    expect(changeAddress(full, "mahalle", "161202")).toEqual({ ...full, mahalle: "161202" });
  });

  it("clearing the il clears everything below it", () => {
    expect(changeAddress(full, "il", null)).toMatchObject({ il: null, ilce: null, mahalle: null });
  });

  it("writes typed parts as text and normalises the posta kodu", () => {
    expect(changeAddress(full, "sokak", "Gül Sokak").sokak).toBe("Gül Sokak");
    expect(changeAddress(full, "binaNo", null).binaNo).toBe("");
    expect(changeAddress(full, "postaKodu", "16 110 9").postaKodu).toBe("16110");
  });

  it("does not change the value it was given", () => {
    const before = { ...full };
    changeAddress(full, "il", "34");
    expect(full).toEqual(before);
  });
});

describe("formatAddress labels typed in capitals", () => {
  it("strips a typed label whatever its case, dotted İ included", () => {
    expect(formatAddress({ binaNo: "NO 4", daire: "DAİRE 3" })).toBe("No: 4 D: 3");
    expect(formatAddress({ daire: "DAIRE: 3" })).toBe("D: 3");
  });
});

type Option = { id: string; name: string };
const option = (id: string): Option => ({ id, name: `Ad ${id}` });

/** A load that finishes when the test says so. */
function deferred() {
  let resolve: (options: Option[]) => void = () => {};
  let reject: (error: unknown) => void = () => {};
  const promise = new Promise<Option[]>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}
const settle = () => new Promise((r) => setTimeout(r, 0));

describe("createOptionLoader", () => {
  it("publishes loading, then the options", async () => {
    const states: OptionLoaderState<Option>[] = [];
    const loader = createOptionLoader<Option>(
      async (parent) => [option(parent)],
      (s) => states.push(s),
    );
    loader.show("16");
    await settle();
    expect(states.map((s) => s.status)).toEqual(["loading", "ready"]);
    expect(states[1]).toEqual({ parent: "16", status: "ready", options: [option("16")] });
  });

  it("publishes idle without a parent", () => {
    const states: OptionLoaderState<Option>[] = [];
    createOptionLoader<Option>(
      () => [],
      (s) => states.push(s),
    ).show(null);
    expect(states).toEqual([{ parent: null, status: "idle", options: [] }]);
  });

  it("keeps loaded lists per parent and does not load them again", async () => {
    const load = vi.fn(async (parent: string) => [option(parent)]);
    const states: OptionLoaderState<Option>[] = [];
    const loader = createOptionLoader<Option>(load, (s) => states.push(s));
    loader.show("16");
    await settle();
    loader.show("34");
    await settle();
    loader.show("16");
    expect(load).toHaveBeenCalledTimes(2);
    // A list that is already there is published at once, without a "loading" in between.
    expect(states.at(-1)).toMatchObject({ parent: "16", status: "ready" });
    expect(loader.peek("34")).toEqual([option("34")]);
    expect(loader.peek("06")).toBeUndefined();
  });

  it("drops the answer of an earlier parent that arrives late", async () => {
    const first = deferred();
    const second = deferred();
    const states: OptionLoaderState<Option>[] = [];
    const loader = createOptionLoader<Option>(
      (parent) => (parent === "16" ? first.promise : second.promise),
      (s) => states.push(s),
    );
    loader.show("16");
    loader.show("34");
    await settle();
    second.resolve([option("34")]);
    await settle();
    first.resolve([option("16")]);
    await settle();
    expect(states.at(-1)).toEqual({ parent: "34", status: "ready", options: [option("34")] });
    expect(loader.peek("16")).toBeUndefined();
  });

  it("fails, then retries the same parent", async () => {
    let fail = true;
    const load = vi.fn(async (parent: string) => {
      if (fail) throw new Error("ağ yok");
      return [option(parent)];
    });
    const states: OptionLoaderState<Option>[] = [];
    const loader = createOptionLoader<Option>(load, (s) => states.push(s));
    loader.show("06");
    await settle();
    expect(states.at(-1)).toEqual({ parent: "06", status: "error", options: [] });
    fail = false;
    loader.retry();
    await settle();
    expect(load).toHaveBeenCalledTimes(2);
    expect(states.at(-1)).toMatchObject({ parent: "06", status: "ready" });
  });

  it("treats a loader that throws at once as a failure, and ignores retry when nothing failed", async () => {
    const load = vi.fn((_parent: string): Option[] => {
      throw new Error("hemen");
    });
    const states: OptionLoaderState<Option>[] = [];
    const loader = createOptionLoader<Option>(load, (s) => states.push(s));
    loader.retry();
    expect(states).toEqual([]);
    loader.show("06");
    await settle();
    expect(states.at(-1)?.status).toBe("error");
  });

  it("answers nothing after dispose", async () => {
    const pending = deferred();
    const states: OptionLoaderState<Option>[] = [];
    const loader = createOptionLoader<Option>(
      () => pending.promise,
      (s) => states.push(s),
    );
    loader.show("16");
    loader.dispose();
    pending.resolve([option("16")]);
    await settle();
    expect(states.map((s) => s.status)).toEqual(["loading"]);
  });
});
