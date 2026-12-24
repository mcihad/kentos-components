import { useSyncExternalStore } from "react";

/*
 * Appearance: the KentOS design system's theme scopes. Each choice is one
 * class on <html> (see styles/tokens.css); theme-init.js applies the same
 * classes before first paint and must stay in step with `classesOf` below.
 * The browser keeps what the user chose in localStorage; the parts that nobody
 * touched follow the application. An application that keeps the choice
 * elsewhere too (the user's settings on its server) saves it from
 * `onAppearanceChange` and brings it back with `restoreAppearance`. It can
 * also bring the colour of its institution, start with other values and offer
 * fewer of them (`configureAppearance`).
 */

export type ThemeMode = "light" | "dark" | "system";
export type FontChoice = "jakarta" | "inter" | "plex";
/** The monospaced family for code, identifiers and figures. */
export type MonoChoice = "jetbrains" | "fira" | "plex" | "system";
export type Density = "compact" | "standard" | "roomy";
export type Radius = "square" | "tight" | "moderate" | "soft";
/** `brand` is the institution's own colour, for an application that gives one (`brandColor`, `setBrandColor`). */
export type Accent = "navy" | "teal" | "violet" | "green" | "amber" | "neutral" | "brand";
export type Elevation = "flat" | "bordered" | "raised";
/** The size of all text (the root font size): 87.5%, 100%, 112.5% and 125%. */
export type TextSize = "small" | "standard" | "large" | "larger";

export type Appearance = {
  mode: ThemeMode;
  font: FontChoice;
  mono: MonoChoice;
  /** Optional so that appearances written before it still type-check; the store always fills it. */
  textSize?: TextSize;
  density: Density;
  radius: Radius;
  accent: Accent;
  elevation: Elevation;
};

export const defaultAppearance: Appearance = {
  mode: "system",
  font: "jakarta",
  mono: "jetbrains",
  textSize: "standard",
  density: "standard",
  radius: "moderate",
  accent: "navy",
  elevation: "bordered",
};

/** The values that a user can choose from, in every part of the appearance. */
export type AppearanceChoices = {
  readonly [K in keyof Appearance]-?: readonly NonNullable<Appearance[K]>[];
};

/** What an application decides about the appearance. theme-init.js takes the same as `data-` attributes. */
export type AppearanceOptions = {
  /** The localStorage key of the user's choice (default "kentos-appearance"). */
  storageKey: string;
  /** An older key holding only "light" or "dark", read when the main key is unset. */
  legacyKey?: string;
  /**
   * The colour of the institution, in any CSS notation ("#7a1f3d"). The accent `brand` draws every tone of the
   * interface from it, and is what users start with. The statuses keep their own colours.
   */
  brandColor?: string;
  /** What a user has who chose nothing, where it differs from the kit's; `resetAppearance` goes back to it. */
  defaults?: Partial<Appearance>;
  /**
   * What users can choose from, where that is less than everything: `{ accent: ["brand"] }`. A choice with one value
   * is the same for everyone, whatever they chose before, and AppearancePanel leaves it out.
   */
  choices?: Partial<AppearanceChoices>;
};

let storageKey = "kentos-appearance";
let legacyKey: string | null = null;
let options: Omit<AppearanceOptions, "storageKey" | "legacyKey"> = {};
const scopePattern = /^(font|mono|textsize|density|radius|accent|elevation)-/;
const media = typeof window !== "undefined" ? window.matchMedia("(prefers-color-scheme: dark)") : null;
const listeners = new Set<() => void>();
const changeListeners = new Set<(appearance: Appearance, chosen: Partial<Appearance>) => void>();

const every: AppearanceChoices = {
  mode: ["light", "dark", "system"],
  font: ["jakarta", "inter", "plex"],
  mono: ["jetbrains", "fira", "plex", "system"],
  textSize: ["small", "standard", "large", "larger"],
  density: ["compact", "standard", "roomy"],
  radius: ["square", "tight", "moderate", "soft"],
  accent: ["brand", "navy", "teal", "violet", "green", "amber", "neutral"],
  elevation: ["flat", "bordered", "raised"],
};
const parts = Object.keys(every) as (keyof Appearance)[];

// What the application leaves to the user, what of it the panel shows, and what the page has before the user chooses:
// in this browser, and as a server draws it. `settle` keeps them.
let choices: AppearanceChoices = every;
let offered: AppearanceChoices = { ...every, accent: every.accent.filter((accent) => accent !== "brand") };
let serverOffered: AppearanceChoices = offered;
let start: Appearance = defaultAppearance;
let serverStart: Appearance = defaultAppearance;

/** The parts of `raw` that the application offers. */
function sanitize(raw: unknown): Partial<Appearance> {
  const out: Record<string, unknown> = {};
  if (!raw || typeof raw !== "object") return out;
  for (const part of parts) {
    const v = (raw as Record<string, unknown>)[part];
    if ((choices[part] as readonly unknown[]).includes(v)) out[part] = v;
  }
  return out;
}

// The colour of the institution stands on <html>, where the scope .accent-brand reads it. theme-init.js puts it there
// before the first paint, from its tag or from the copy of `setBrandColor`.
const brandToken = "--brand-seed";
const brandKey = () => `${storageKey}-brand`;
const hasBrand = () =>
  typeof document !== "undefined" && document.documentElement.style.getPropertyValue(brandToken) !== "";
/** The colour that `setBrandColor` kept for the next page. */
function brandCopy(): string | null {
  try {
    return localStorage.getItem(brandKey());
  } catch {
    return null;
  }
}

/** Works out what the application's options and the colour on the page leave open, and what the page starts with. */
function settle() {
  const lists: Record<string, readonly unknown[]> = {};
  for (const part of parts) {
    const own = options.choices?.[part] as readonly unknown[] | undefined;
    const list = own ? (every[part] as readonly unknown[]).filter((v) => own.includes(v)) : every[part];
    lists[part] = list.length ? list : [defaultAppearance[part]];
  }
  choices = lists as unknown as AppearanceChoices;
  const brand = hasBrand();
  start = startWith(brand);
  serverStart = startWith(!!options.brandColor);
  // No swatch for a colour that is not there. A user's own `brand` is kept: the colour may still come from a server.
  const without = { ...choices, accent: choices.accent.filter((accent) => accent !== "brand") };
  offered = brand ? choices : without;
  serverOffered = options.brandColor ? choices : without;
}

function startWith(brand: boolean): Appearance {
  const out: Record<string, unknown> = {
    ...defaultAppearance,
    ...(brand ? { accent: "brand" } : null),
    ...options.defaults,
  };
  for (const part of parts) {
    const list: readonly unknown[] = choices[part];
    if (!list.includes(out[part])) out[part] = list[0];
  }
  return out as Appearance;
}

/** What the browser kept of the user's choice. */
function read(): Partial<Appearance> {
  try {
    const stored = localStorage.getItem(storageKey);
    if (stored) {
      const raw = JSON.parse(stored);
      const own = sanitize(raw);
      // Up to 0.4.0 the copy held every part, touched or not. What is as in the kit there was not chosen: these users
      // get the colour of their institution as well.
      if (!raw?.partial)
        for (const part of parts) if (own[part] === defaultAppearance[part]) delete own[part];
      return own;
    }
    // Before appearance settings there was only the light/dark choice.
    const legacy = legacyKey ? localStorage.getItem(legacyKey) : null;
    if (legacy === "dark" || legacy === "light") return sanitize({ mode: legacy });
  } catch {
    // Storage can be unavailable (private mode) or hold garbage; use defaults.
  }
  return {};
}

// theme-init.js may have put the colour of the institution on the page, also for an application that configures nothing.
settle();
// What the user chose, part by part, and the whole look with it.
let chosen: Partial<Appearance> = typeof window !== "undefined" ? read() : {};
let current: Appearance = { ...start, ...chosen };
// What the page shows, and what components read: a frame behind `current` while the browser takes the picture of the
// old page that it fades from, so nobody reads the new choice together with the old colours.
let shown: Appearance = current;
let shownMode = resolveMode(current.mode);

/**
 * Sets where the appearance is kept in localStorage, and what the application
 * decides about it: the institution's colour, other defaults, fewer choices.
 * Call it once at startup, before rendering, with what the tag of the page's
 * theme-init.js says.
 */
export function configureAppearance({ storageKey: key, legacyKey: legacy, ...rest }: AppearanceOptions) {
  storageKey = key;
  legacyKey = legacy ?? null;
  options = rest;
  if (typeof window === "undefined") return settle();
  const brand = brandCopy() || rest.brandColor;
  if (brand) document.documentElement.style.setProperty(brandToken, brand);
  settle();
  chosen = read();
  current = { ...start, ...chosen };
  // theme-init.js has put this look on the page already, unless its tag says less than what came here, or it is an
  // older copy that knows no colour of an institution.
  if (brand || rest.defaults || rest.choices) return apply();
  shown = current;
  shownMode = resolveMode(current.mode);
}

/**
 * The institution's colour, where the application learns it after the page has
 * opened, such as from the settings on its server; null goes back to its
 * `brandColor`, or to none. The browser keeps a copy, so the next page opens
 * with it, whatever `brandColor` says. Users who chose an accent keep theirs,
 * unless `choices` offers `brand` alone.
 */
export function setBrandColor(color: string | null) {
  if (typeof window === "undefined") return;
  const { style } = document.documentElement;
  const brand = color || options.brandColor;
  if (brand) style.setProperty(brandToken, brand);
  else style.removeProperty(brandToken);
  try {
    if (color) localStorage.setItem(brandKey(), color);
    else localStorage.removeItem(brandKey());
  } catch {
    // Not remembered; still applied for this page.
  }
  settle();
  current = { ...start, ...sanitize(chosen) };
  change(false, true);
}

function resolveMode(mode: ThemeMode): "dark" | "light" {
  if (mode === "system") return media?.matches ? "dark" : "light";
  return mode;
}

/** The scope classes an appearance puts on <html>; defaults need none. */
export function classesOf(a: Appearance): string[] {
  const out: string[] = [];
  if (a.font !== "jakarta") out.push(`font-${a.font}`);
  if (a.mono !== "jetbrains") out.push(`mono-${a.mono}`);
  if (a.textSize && a.textSize !== "standard") out.push(`textsize-${a.textSize}`);
  if (a.density !== "standard") out.push(`density-${a.density}`);
  if (a.radius !== "moderate") out.push(`radius-${a.radius}`);
  if (a.accent !== "navy") out.push(`accent-${a.accent}`);
  if (a.elevation !== "bordered") out.push(`elevation-${a.elevation}`);
  return out;
}

function apply() {
  const root = document.documentElement;
  shown = current;
  shownMode = resolveMode(current.mode);
  for (const c of Array.from(root.classList)) if (scopePattern.test(c)) root.classList.remove(c);
  root.classList.add(...classesOf(current));
  root.classList.toggle("dark", shownMode === "dark");
  root.style.colorScheme = shownMode;
  for (const l of listeners) l();
}

// Stands on <html> while the look changes (styles/tokens.css): no element runs a transition of its own then.
const changing = "data-appearance-change";
// How long it stands without a fade, in milliseconds: until the page has been drawn in its new look.
const settleTime = 100;
let changes = 0;

/**
 * Puts the look on the page in one step. Left alone, every element with a transition fades its own colours: thousands
 * of animations on a page with a table, each of them drawn anew in every frame. With `fade` the browser lays a picture
 * of the old page over the new one and fades that out, which is work for the GPU. `recoloured`: the classes may stay
 * while their colours change.
 */
function change(fade: boolean, recoloured = false) {
  const look = (a: Appearance, mode: string) => [mode, ...classesOf(a)].join(" ");
  // Such as "system" chosen on a computer that is dark already.
  if (!recoloured && look(current, resolveMode(current.mode)) === look(shown, shownMode)) return apply();
  const root = document.documentElement;
  const turn = ++changes;
  // The attribute comes and goes at the cost of every element's style: together with the classes, then in a quiet moment.
  const dress = () => {
    root.setAttribute(changing, "");
    apply();
  };
  const undress = () => {
    // A second change during the first one takes over.
    if (turn === changes) root.removeAttribute(changing);
  };
  const done = () => {
    if (typeof requestIdleCallback === "function") requestIdleCallback(undress, { timeout: 1000 });
    else undress();
  };
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (fade && !still && typeof document.startViewTransition === "function") {
    const transition = document.startViewTransition(dress);
    // Skipped, such as in a tab in the background: the look is applied all the same.
    transition.ready.catch(() => {});
    transition.finished.then(done, done);
    return;
  }
  dress();
  setTimeout(done, settleTime);
}

media?.addEventListener("change", () => {
  if (current.mode === "system") change(true);
});

function store() {
  try {
    localStorage.setItem(storageKey, JSON.stringify({ ...chosen, partial: true }));
    if (legacyKey) localStorage.removeItem(legacyKey);
  } catch {
    // Not persisted; still applied for this page.
  }
}

function changed() {
  for (const l of changeListeners) {
    // One failing listener must not stop the others or the click that changed the appearance.
    try {
      l(current, { ...chosen });
    } catch (error) {
      queueMicrotask(() => {
        throw error;
      });
    }
  }
}

/** Changes part of the appearance and persists it for this browser. */
export function setAppearance(patch: Partial<Appearance>) {
  const next = sanitize(patch);
  // The whole appearance may come back with one part changed: what stays as it is was not chosen by that.
  for (const part of parts) if (next[part] === current[part]) delete next[part];
  chosen = { ...chosen, ...next };
  current = { ...current, ...next };
  store();
  change(true);
  changed();
}

/** Back to the defaults: the design system's, or the application's own. */
export function resetAppearance() {
  chosen = {};
  current = { ...start };
  try {
    localStorage.removeItem(storageKey);
    if (legacyKey) localStorage.removeItem(legacyKey);
  } catch {
    // Nothing stored.
  }
  change(true);
  changed();
}

/**
 * Applies an appearance kept elsewhere, such as the user's settings on the
 * server after signing in, and keeps a copy for this browser so the next page
 * opens with it. What it does not hold, or holds with an unknown value, is as
 * the page starts. It does not call the `onAppearanceChange` listeners: nothing
 * changed for the user.
 */
export function restoreAppearance(value: unknown) {
  chosen = sanitize(value);
  current = { ...start, ...chosen };
  store();
  change(false);
}

/**
 * Calls the listener after the user changes the appearance (`setAppearance`,
 * `setTheme`, `resetAppearance`), with the whole new appearance and, as the
 * second argument, the parts that the user chose; not for `restoreAppearance`.
 * Keep the second: the rest then follows the application, such as to a colour
 * that its institution gives later. Returns the function that stops it.
 */
export function onAppearanceChange(
  listener: (appearance: Appearance, chosen: Partial<Appearance>) => void,
): () => void {
  changeListeners.add(listener);
  return () => {
    changeListeners.delete(listener);
  };
}

/** Shorthand for the light/dark choice. */
export function setTheme(mode: ThemeMode) {
  setAppearance({ mode });
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

// Paper is white: a page in the dark prints in its light colours. Charts, which draw in colours of their own, follow
// the class on <html> (charts/echart).
function onPaper(paper: boolean) {
  if (resolveMode(current.mode) === "light") return;
  const root = document.documentElement;
  shownMode = paper ? "light" : "dark";
  root.setAttribute(changing, "");
  root.classList.toggle("dark", !paper);
  root.style.colorScheme = shownMode;
  for (const l of listeners) l();
  if (!paper) setTimeout(() => root.removeAttribute(changing), settleTime);
}
if (typeof window !== "undefined") {
  window.addEventListener("beforeprint", () => onPaper(true));
  window.addEventListener("afterprint", () => onPaper(false));
}

// Server rendering (Next.js and other SSR hosts) has no storage and no media
// query: it renders the defaults, and hydration switches to the browser's
// values. theme-init.js has already put the right classes on <html>, so the
// page does not change; only components that print the appearance re-render.
const serverAppearance = (): Appearance => serverStart;
const serverResolved = (): "dark" | "light" => "light";
const whatIsOffered = (): AppearanceChoices => offered;
const serverChoices = (): AppearanceChoices => serverOffered;

/** The current appearance, the effective light/dark mode, and what the user can choose from. */
export function useAppearance() {
  const appearance = useSyncExternalStore(subscribe, () => shown, serverAppearance);
  const resolved = useSyncExternalStore(subscribe, () => shownMode, serverResolved);
  const open = useSyncExternalStore(subscribe, whatIsOffered, serverChoices);
  return { appearance, resolved, choices: open, setAppearance, resetAppearance };
}
