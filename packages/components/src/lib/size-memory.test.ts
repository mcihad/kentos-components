import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  browserSizeMemory,
  type SavedSize,
  type SavedSizeAccess,
  type SizeMemory,
  SizeMemoryProvider,
  toSavedSize,
  useSavedSize,
} from "./size-memory";

describe("toSavedSize", () => {
  it("keeps the known fields that make sense and leaves out the rest", () => {
    expect(
      toSavedSize({ width: 900, height: -4, full: "yes", panel: 140, panelOpen: false, colour: "red" }),
    ).toEqual({ width: 900, panelOpen: false });
  });

  it("reads the plain number that a drawer used to store", () => {
    expect(toSavedSize(640)).toEqual({ size: 640 });
  });

  it("is null for anything without a size", () => {
    for (const value of [null, undefined, 0, Number.NaN, "640", [], {}, { width: "900" }]) {
      expect(toSavedSize(value)).toBeNull();
    }
  });
});

describe("the memory of the browser", () => {
  const stored = new Map<string, string>();
  beforeEach(() => {
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => stored.set(key, value),
      removeItem: (key: string) => stored.delete(key),
    });
  });
  afterEach(() => {
    stored.clear();
    vi.unstubAllGlobals();
  });

  it("keeps a size under its key until it is forgotten", () => {
    browserSizeMemory.write("form", { width: 820 });
    expect(browserSizeMemory.read("form")).toEqual({ width: 820 });
    expect(browserSizeMemory.read("other")).toBeNull();

    browserSizeMemory.write("form", null);
    expect(stored.size).toBe(0);
  });

  it("opens at the own size when what is stored cannot be read", () => {
    stored.set("form", "{");
    expect(browserSizeMemory.read("form")).toBeNull();
  });

  it("stands still where the browser refuses storage", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("denied");
      },
      setItem: () => {
        throw new Error("denied");
      },
    });
    expect(() => browserSizeMemory.write("form", { width: 1 })).not.toThrow();
    expect(browserSizeMemory.read("form")).toBeNull();
  });
});

/** Gives what a part of the page gets to the test. */
function Probe({ id, tell }: { id: string | undefined; tell: (access: SavedSizeAccess) => void }) {
  tell(useSavedSize(id));
  return null;
}

describe("useSavedSize", () => {
  /** The access that a part inside the memory gets. */
  function accessOf(memory: SizeMemory, id: string | undefined) {
    let access: SavedSizeAccess | undefined;
    const tell = (given: SavedSizeAccess) => {
      access = given;
    };
    renderToString(createElement(SizeMemoryProvider, { value: memory }, createElement(Probe, { id, tell })));
    if (!access) throw new Error("not rendered");
    return access;
  }

  function memoryOf(sizes: Record<string, SavedSize>): SizeMemory {
    return {
      read: (key) => sizes[key] ?? null,
      write: (key, size) => {
        if (size) sizes[key] = size;
        else delete sizes[key];
      },
    };
  }

  it("changes only the fields it saves, and forgets a key without any", () => {
    const sizes: Record<string, SavedSize> = { picker: { width: 900, panel: 35 } };
    const access = accessOf(memoryOf(sizes), "picker");

    access.save({ panelOpen: true });
    expect(sizes.picker).toEqual({ width: 900, panel: 35, panelOpen: true });

    access.save({ width: undefined });
    expect(access.read()).toEqual({ panel: 35, panelOpen: true });

    access.save({ panel: undefined, panelOpen: undefined });
    expect(sizes).toEqual({});
    expect(access.read()).toEqual({});
  });

  it("remembers nothing without a key", () => {
    const sizes: Record<string, SavedSize> = {};
    const access = accessOf(memoryOf(sizes), undefined);

    access.save({ width: 900 });

    expect(sizes).toEqual({});
    expect(access.read()).toEqual({});
  });
});
