import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { classesOf, defaultAppearance, useAppearance } from "./theme";

function AppearanceProbe() {
  const { appearance, resolved } = useAppearance();
  return createElement("span", null, `${appearance.mode}/${appearance.accent}/${resolved}`);
}

describe("useAppearance", () => {
  it("renders the defaults during server rendering instead of throwing", () => {
    expect(renderToString(createElement(AppearanceProbe))).toBe("<span>system/navy/light</span>");
  });
});

describe("classesOf", () => {
  it("needs no scope classes for the defaults", () => {
    expect(classesOf(defaultAppearance)).toEqual([]);
  });

  it("adds one class per non-default choice", () => {
    expect(
      classesOf({
        mode: "dark",
        font: "inter",
        mono: "fira",
        density: "compact",
        radius: "soft",
        accent: "teal",
        elevation: "raised",
      }),
    ).toEqual([
      "font-inter",
      "mono-fira",
      "density-compact",
      "radius-soft",
      "accent-teal",
      "elevation-raised",
    ]);
  });

  it("scales text with a textsize class; standard and appearances without it need none", () => {
    expect(classesOf({ ...defaultAppearance, textSize: "larger" })).toEqual(["textsize-larger"]);
    expect(classesOf({ ...defaultAppearance, textSize: "standard" })).toEqual([]);
    const { textSize: _textSize, ...older } = defaultAppearance;
    expect(classesOf(older)).toEqual([]);
  });

  it("leaves the light/dark mode to the dark class", () => {
    expect(classesOf({ ...defaultAppearance, mode: "dark" })).toEqual([]);
  });
});

// The store in a browser: a minimal <html>, media query and localStorage, and a fresh module. With `fades` the browser
// has view transitions: `draw` takes the picture of the old page and then changes it, `finish` ends the fade.
async function browserStore({ fades = false, still = false } = {}) {
  const classes = new Set<string>();
  const attributes = new Set<string>();
  const storage = new Map<string, string>();
  const running: { draw: () => void; finish: () => Promise<void> }[] = [];
  vi.stubGlobal("window", {
    matchMedia: (query: string) => ({
      matches: still && query.includes("prefers-reduced-motion"),
      addEventListener: () => {},
    }),
  });
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
    removeItem: (key: string) => storage.delete(key),
  });
  vi.stubGlobal("document", {
    startViewTransition: fades
      ? (update: () => void) => {
          let end = () => {};
          const finished = new Promise<void>((resolve) => {
            end = resolve;
          });
          const finish = async () => {
            end();
            await finished;
          };
          running.push({ draw: update, finish });
          return { ready: Promise.resolve(), finished };
        }
      : undefined,
    documentElement: {
      style: {},
      setAttribute: (name: string) => attributes.add(name),
      removeAttribute: (name: string) => attributes.delete(name),
      classList: {
        [Symbol.iterator]: () => classes.values(),
        add: (...names: string[]) => {
          for (const name of names) classes.add(name);
        },
        remove: (name: string) => classes.delete(name),
        toggle: (name: string, on: boolean) => (on ? classes.add(name) : classes.delete(name)),
      },
    },
  });
  vi.resetModules();
  const theme = await import("./theme");
  theme.configureAppearance({ storageKey: "test-appearance" });
  const stored = () => JSON.parse(storage.get("test-appearance") ?? "null");
  return { theme, classes, attributes, running, stored };
}

describe("an appearance kept elsewhere", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("tells the listeners each change of the user, with the whole appearance", async () => {
    const { theme, stored } = await browserStore();
    const seen: unknown[] = [];
    const stop = theme.onAppearanceChange((appearance) => seen.push(appearance));
    theme.setAppearance({ density: "compact" });
    theme.setTheme("dark");
    theme.resetAppearance();
    stop();
    theme.setAppearance({ accent: "teal" });
    expect(seen).toEqual([
      { ...theme.defaultAppearance, density: "compact" },
      { ...theme.defaultAppearance, density: "compact", mode: "dark" },
      theme.defaultAppearance,
    ]);
    expect(stored().accent).toBe("teal");
  });

  it("tells every listener even when one of them fails", async () => {
    const { theme } = await browserStore();
    const seen: string[] = [];
    const failed = new Promise((resolve) => vi.stubGlobal("queueMicrotask", resolve));
    theme.onAppearanceChange(() => {
      throw new Error("kayıt yok");
    });
    theme.onAppearanceChange((appearance) => seen.push(appearance.density));
    expect(() => theme.setAppearance({ density: "compact" })).not.toThrow();
    expect(seen).toEqual(["compact"]);
    const rethrow = (await failed) as () => void;
    expect(rethrow).toThrow("kayıt yok");
  });

  it("restores a value from elsewhere quietly, keeps a copy, and drops what it does not know", async () => {
    const { theme, classes, stored } = await browserStore();
    const seen: unknown[] = [];
    theme.onAppearanceChange((appearance) => seen.push(appearance));
    theme.restoreAppearance({ density: "roomy", accent: "purple", mode: "dark", extra: 1 });
    expect(seen).toEqual([]);
    expect([...classes].sort()).toEqual(["dark", "density-roomy"]);
    expect(stored()).toEqual({ ...theme.defaultAppearance, density: "roomy", mode: "dark" });
    theme.restoreAppearance("garbage");
    expect([...classes]).toEqual([]);
    expect(stored()).toEqual(theme.defaultAppearance);
  });
});

describe("the change on the page", () => {
  const mark = "data-appearance-change";
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("comes at once without view transitions, and holds the transitions of the elements back meanwhile", async () => {
    vi.useFakeTimers();
    const { theme, classes, attributes } = await browserStore();
    theme.setTheme("dark");
    expect([...classes]).toEqual(["dark"]);
    expect([...attributes]).toEqual([mark]);
    vi.runAllTimers();
    expect([...attributes]).toEqual([]);
  });

  it("is one fade of the whole page where the browser has view transitions", async () => {
    const { theme, classes, attributes, running, stored } = await browserStore({ fades: true });
    theme.setTheme("dark");
    // Chosen and kept, while the page still stands for the picture that the fade starts from.
    expect(stored().mode).toBe("dark");
    expect([...classes]).toEqual([]);
    expect(running).toHaveLength(1);
    running[0]?.draw();
    expect([...classes]).toEqual(["dark"]);
    expect([...attributes]).toEqual([mark]);
    await running[0]?.finish();
    expect([...attributes]).toEqual([]);
  });

  it("ends with the last of two quick changes", async () => {
    const { theme, classes, attributes, running } = await browserStore({ fades: true });
    theme.setTheme("dark");
    theme.setAppearance({ accent: "teal" });
    running[0]?.draw();
    await running[0]?.finish();
    // The second fade is still to come: nothing may move by itself in between.
    expect([...attributes]).toEqual([mark]);
    running[1]?.draw();
    await running[1]?.finish();
    expect([...classes].sort()).toEqual(["accent-teal", "dark"]);
    expect([...attributes]).toEqual([]);
  });

  it("does not fade when the page looks the same, for a user without motion, or for a restored value", async () => {
    const same = await browserStore({ fades: true });
    same.theme.setTheme("light");
    expect(same.stored().mode).toBe("light");
    expect(same.running).toHaveLength(0);
    expect([...same.attributes]).toEqual([]);
    same.theme.restoreAppearance({ mode: "dark" });
    expect([...same.classes]).toEqual(["dark"]);
    expect(same.running).toHaveLength(0);

    const calm = await browserStore({ fades: true, still: true });
    calm.theme.setTheme("dark");
    expect([...calm.classes]).toEqual(["dark"]);
    expect(calm.running).toHaveLength(0);
  });
});
