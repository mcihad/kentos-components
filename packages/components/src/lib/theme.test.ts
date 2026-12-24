// kit-lint-ignore-file hex-colour: the colour of an institution is a value that an application gives.
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  type AppearanceOptions,
  classesOf,
  configureAppearance,
  defaultAppearance,
  useAppearance,
} from "./theme";

function AppearanceProbe() {
  const { appearance, resolved } = useAppearance();
  return createElement("span", null, `${appearance.mode}/${appearance.accent}/${resolved}`);
}

function AccentsProbe() {
  return createElement("span", null, useAppearance().choices.accent.join(" "));
}

describe("useAppearance", () => {
  it("renders the defaults during server rendering instead of throwing", () => {
    expect(renderToString(createElement(AppearanceProbe))).toBe("<span>system/navy/light</span>");
  });
});

describe("useAppearance on a server", () => {
  afterEach(() => configureAppearance({ storageKey: "kentos-appearance" }));

  it("offers the institution's colour where the application has one, as the browser does", () => {
    expect(renderToString(createElement(AccentsProbe))).not.toContain("brand");
    configureAppearance({ storageKey: "test-appearance", brandColor: "#7a1f3d" });
    expect(renderToString(createElement(AccentsProbe))).toContain("brand navy");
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
async function browserStore({
  fades = false,
  still = false,
  prefersDark = false,
  saved,
  onPage,
  options,
}: {
  fades?: boolean;
  still?: boolean;
  prefersDark?: boolean;
  /** What the browser holds before the page opens, by its key. */
  saved?: Record<string, string>;
  /** The colour that theme-init.js has put on the page. */
  onPage?: string;
  /** Null for an application that configures nothing. */
  options?: Omit<AppearanceOptions, "storageKey"> | null;
} = {}) {
  const classes = new Set<string>();
  const attributes = new Set<string>();
  const properties = new Map<string, string>(onPage ? [["--brand-seed", onPage]] : []);
  const storage = new Map<string, string>(Object.entries(saved ?? {}));
  const events = new Map<string, () => void>();
  const running: { draw: () => void; finish: () => Promise<void> }[] = [];
  vi.stubGlobal("window", {
    matchMedia: (query: string) => ({
      matches: query.includes("prefers-reduced-motion") ? still : prefersDark,
      addEventListener: () => {},
    }),
    addEventListener: (name: string, listener: () => void) => events.set(name, listener),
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
      style: {
        getPropertyValue: (name: string) => properties.get(name) ?? "",
        setProperty: (name: string, value: string) => properties.set(name, value),
        removeProperty: (name: string) => properties.delete(name),
      },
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
  if (options !== null) theme.configureAppearance({ storageKey: "test-appearance", ...options });
  const stored = () => JSON.parse(storage.get("test-appearance") ?? "null");
  return { theme, classes, attributes, properties, storage, running, stored, events };
}

describe("an appearance kept elsewhere", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("tells the listeners each change of the user, with the whole appearance", async () => {
    const { theme, stored } = await browserStore();
    const seen: unknown[] = [];
    const own: unknown[] = [];
    const stop = theme.onAppearanceChange((appearance, chosen) => {
      seen.push(appearance);
      own.push(chosen);
    });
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
    // And apart from it what the user chose, which is what is worth keeping.
    expect(own).toEqual([{ density: "compact" }, { density: "compact", mode: "dark" }, {}]);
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
    expect(stored()).toEqual({ density: "roomy", mode: "dark", partial: true });
    theme.restoreAppearance("garbage");
    expect([...classes]).toEqual([]);
    expect(stored()).toEqual({ partial: true });
  });
});

describe("what the application decides", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("starts with the institution's colour, which users can leave for another accent", async () => {
    const { theme, classes, properties, stored } = await browserStore({ options: { brandColor: "#7a1f3d" } });
    expect(properties.get("--brand-seed")).toBe("#7a1f3d");
    expect([...classes]).toEqual(["accent-brand"]);
    theme.setAppearance({ accent: "teal" });
    expect([...classes]).toEqual(["accent-teal"]);
    theme.resetAppearance();
    expect([...classes]).toEqual(["accent-brand"]);
    expect(stored()).toBeNull();
  });

  it("starts with other defaults, and leaves what the user chose", async () => {
    const options = { defaults: { density: "compact", radius: "soft" } } as const;
    const fresh = await browserStore({ options });
    expect([...fresh.classes].sort()).toEqual(["density-compact", "radius-soft"]);
    const own = JSON.stringify({ density: "roomy", radius: "moderate", partial: true });
    const used = await browserStore({ options, saved: { "test-appearance": own } });
    expect([...used.classes]).toEqual(["density-roomy"]);
  });

  it("keeps only what the user chose, so the rest follows the application", async () => {
    const before = await browserStore();
    before.theme.setTheme("dark");
    // The whole look with one part changed, as a form of settings may give it.
    before.theme.setAppearance({ ...defaultAppearance, mode: "dark", density: "compact" });
    expect(before.stored()).toEqual({ mode: "dark", density: "compact", partial: true });
    // The institution gives its colour later: nobody had chosen navy.
    const saved = Object.fromEntries(before.storage);
    const options = { brandColor: "#7a1f3d" };
    const { theme, classes, storage } = await browserStore({ options, saved });
    expect([...classes].sort()).toEqual(["accent-brand", "dark", "density-compact"]);
    // Who then chooses navy has it on the next page too.
    theme.setAppearance({ accent: "navy" });
    const next = await browserStore({ options, saved: Object.fromEntries(storage) });
    expect([...next.classes].sort()).toEqual(["dark", "density-compact"]);
  });

  it("takes what differs from the kit as chosen in a copy of 0.4.0, which held every part", async () => {
    const own = JSON.stringify({ ...defaultAppearance, mode: "dark", radius: "soft" });
    const { classes } = await browserStore({
      options: { brandColor: "#7a1f3d", defaults: { density: "compact" } },
      saved: { "test-appearance": own },
    });
    expect([...classes].sort()).toEqual(["accent-brand", "dark", "density-compact", "radius-soft"]);
  });

  it("knows the colour that theme-init.js found, also where the application configures nothing", async () => {
    const { theme, classes } = await browserStore({ options: null, onPage: "#7a1f3d" });
    theme.setTheme("dark");
    expect([...classes].sort()).toEqual(["accent-brand", "dark"]);
  });

  it("leaves a part as it is when it is given a value that nobody offers", async () => {
    const { theme, classes } = await browserStore();
    theme.setAppearance({ accent: "teal" });
    theme.setAppearance({ accent: "pink" as never, density: "compact" });
    expect([...classes].sort()).toEqual(["accent-teal", "density-compact"]);
  });

  it("holds everyone to a choice with one value, whatever is saved, set or restored", async () => {
    const own = JSON.stringify({ ...defaultAppearance, accent: "green", font: "plex" });
    const { theme, classes } = await browserStore({
      options: { brandColor: "#7a1f3d", choices: { accent: ["brand"], font: ["inter", "jakarta"] } },
      saved: { "test-appearance": own },
    });
    expect([...classes]).toEqual(["accent-brand"]);
    theme.setAppearance({ accent: "teal", font: "inter" });
    expect([...classes].sort()).toEqual(["accent-brand", "font-inter"]);
    theme.restoreAppearance({ accent: "amber", font: "plex" });
    expect([...classes]).toEqual(["accent-brand"]);
  });

  it("falls back to the first value offered when the kit's default is not among them", async () => {
    const { classes } = await browserStore({ options: { choices: { density: ["compact", "roomy"] } } });
    expect([...classes]).toEqual(["density-compact"]);
  });

  it("takes a colour that arrives later, keeps it for the next page, and gives it back", async () => {
    const { theme, classes, properties, storage } = await browserStore();
    const seen: unknown[] = [];
    theme.onAppearanceChange((appearance) => seen.push(appearance));
    expect([...classes]).toEqual([]);
    theme.setBrandColor("#00573f");
    expect([...classes]).toEqual(["accent-brand"]);
    expect(storage.get("test-appearance-brand")).toBe("#00573f");
    theme.setBrandColor(null);
    expect([...classes]).toEqual([]);
    expect(properties.has("--brand-seed")).toBe(false);
    expect(storage.has("test-appearance-brand")).toBe(false);
    // Nothing changed for the user.
    expect(seen).toEqual([]);
  });

  it("opens with the colour that arrived last time, not with the application's own", async () => {
    const options = { brandColor: "#7a1f3d" };
    const { theme, properties } = await browserStore({
      options,
      saved: { "test-appearance-brand": "#00573f" },
    });
    expect(properties.get("--brand-seed")).toBe("#00573f");
    theme.setBrandColor(null);
    expect(properties.get("--brand-seed")).toBe("#7a1f3d");
  });

  it("opens with that colour also where theme-init.js is an older copy, which does not know it", async () => {
    // The page came without the class: an application that configures no colour, only `setBrandColor` last time.
    const { classes, properties } = await browserStore({ saved: { "test-appearance-brand": "#00573f" } });
    expect(properties.get("--brand-seed")).toBe("#00573f");
    expect([...classes]).toEqual(["accent-brand"]);
  });

  it("keeps a saved institution accent while its colour is still to come", async () => {
    const own = JSON.stringify({ ...defaultAppearance, accent: "brand" });
    const { theme, classes, stored } = await browserStore({ saved: { "test-appearance": own } });
    theme.setAppearance({ density: "compact" });
    expect(stored().accent).toBe("brand");
    expect([...classes].sort()).toEqual(["accent-brand", "density-compact"]);
  });
});

describe("theme-init.js", () => {
  afterEach(() => vi.unstubAllGlobals());

  // It runs before the store and must come to the same look: what the user sees first is what React then draws.
  const appearances = [
    undefined,
    "garbage",
    JSON.stringify({ mode: "dark" }),
    JSON.stringify({ ...defaultAppearance, density: "roomy", accent: "purple" }),
    JSON.stringify({ ...defaultAppearance, mode: "light", accent: "brand", textSize: "large", mono: "fira" }),
    JSON.stringify({ mode: "system", font: "inter", radius: "square", elevation: "flat", accent: "teal" }),
    JSON.stringify({ mode: "system", accent: "navy", density: "standard", partial: true }),
  ];
  const optionSets: Omit<AppearanceOptions, "storageKey">[] = [
    {},
    { brandColor: "#7a1f3d" },
    { defaults: { density: "compact", accent: "violet", mode: "light" } },
    { brandColor: "#7a1f3d", choices: { accent: ["brand"], font: ["inter"] } },
    { choices: { mode: ["light"], density: ["compact", "roomy"], accent: [] } },
    { brandColor: "#7a1f3d", defaults: { accent: "teal" }, choices: { accent: ["navy", "teal"] } },
  ];

  it("puts the same look on the page as the store", async () => {
    const nodeFs: string = "node:fs";
    const { readFileSync } = (await import(/* @vite-ignore */ nodeFs)) as {
      readFileSync: (path: URL, encoding: "utf8") => string;
    };
    const source = readFileSync(new URL("../theme-init.js", import.meta.url), "utf8");
    for (const own of appearances) {
      for (const options of optionSets) {
        for (const brand of [undefined, "#00573f"]) {
          const saved = {
            ...(own ? { "test-appearance": own } : {}),
            ...(brand ? { "test-appearance-brand": brand } : {}),
          };
          const { classes, properties } = await browserStore({ prefersDark: true, saved });
          classes.clear();
          properties.clear();
          Object.assign(document, {
            currentScript: {
              dataset: {
                storageKey: "test-appearance",
                brandColor: options.brandColor,
                defaults: options.defaults && JSON.stringify(options.defaults),
                choices: options.choices && JSON.stringify(options.choices),
              },
            },
          });
          Function(source)();
          const early = [[...classes].sort(), properties.get("--brand-seed")];
          const { theme } = await import("./theme").then((module) => ({ theme: module }));
          theme.configureAppearance({ storageKey: "test-appearance", ...options });
          // The colour that is there already draws the whole look: the store's own, without another choice.
          theme.setBrandColor(brand ?? null);
          const late = [[...classes].sort(), properties.get("--brand-seed")];
          expect(early, JSON.stringify({ own, options, brand })).toEqual(late);
        }
      }
    }
  });
});

describe("a page on paper", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("prints a dark page in its light colours, and turns back", async () => {
    const { theme, classes, events } = await browserStore();
    theme.setAppearance({ mode: "dark", accent: "teal" });
    events.get("beforeprint")?.();
    expect([...classes]).toEqual(["accent-teal"]);
    events.get("afterprint")?.();
    expect([...classes].sort()).toEqual(["accent-teal", "dark"]);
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
