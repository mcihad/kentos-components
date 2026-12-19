import { useSyncExternalStore } from "react";

/*
 * Appearance: the KentOS design system's theme scopes. Each choice is one
 * class on <html> (see styles/tokens.css); theme-init.js applies the same
 * classes before first paint and must stay in step with `classesOf` below.
 * The browser keeps the choice in localStorage. An application that keeps it
 * elsewhere too (the user's settings on its server) saves it from
 * `onAppearanceChange` and brings it back with `restoreAppearance`.
 */

export type ThemeMode = "light" | "dark" | "system";
export type FontChoice = "jakarta" | "inter" | "plex";
/** The monospaced family for code, identifiers and figures. */
export type MonoChoice = "jetbrains" | "fira" | "plex" | "system";
export type Density = "compact" | "standard" | "roomy";
export type Radius = "square" | "tight" | "moderate" | "soft";
export type Accent = "navy" | "teal" | "violet" | "green" | "amber" | "neutral";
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

let storageKey = "kentos-appearance";
// An older key holding only "light" or "dark", read when the main key is unset.
let legacyKey: string | null = null;
const scopePattern = /^(font|mono|textsize|density|radius|accent|elevation)-/;
const media = typeof window !== "undefined" ? window.matchMedia("(prefers-color-scheme: dark)") : null;
const listeners = new Set<() => void>();
const changeListeners = new Set<(appearance: Appearance) => void>();

const allowed: { [K in keyof Appearance]: readonly Appearance[K][] } = {
  mode: ["light", "dark", "system"],
  font: ["jakarta", "inter", "plex"],
  mono: ["jetbrains", "fira", "plex", "system"],
  textSize: ["small", "standard", "large", "larger"],
  density: ["compact", "standard", "roomy"],
  radius: ["square", "tight", "moderate", "soft"],
  accent: ["navy", "teal", "violet", "green", "amber", "neutral"],
  elevation: ["flat", "bordered", "raised"],
};

function sanitize(raw: unknown): Appearance {
  const out = { ...defaultAppearance };
  if (!raw || typeof raw !== "object") return out;
  for (const key of Object.keys(allowed) as (keyof Appearance)[]) {
    const v = (raw as Record<string, unknown>)[key];
    if ((allowed[key] as readonly unknown[]).includes(v)) (out as Record<string, unknown>)[key] = v;
  }
  return out;
}

function read(): Appearance {
  try {
    const stored = localStorage.getItem(storageKey);
    if (stored) return sanitize(JSON.parse(stored));
    // Before appearance settings there was only the light/dark choice.
    const legacy = legacyKey ? localStorage.getItem(legacyKey) : null;
    if (legacy === "dark" || legacy === "light") return { ...defaultAppearance, mode: legacy };
  } catch {
    // Storage can be unavailable (private mode) or hold garbage; use defaults.
  }
  return { ...defaultAppearance };
}

let current: Appearance = typeof window !== "undefined" ? read() : { ...defaultAppearance };

/**
 * Sets where the appearance is kept in localStorage (default
 * "kentos-appearance"). Call it once at startup, before rendering, with the
 * same key the page's theme-init.js reads.
 */
export function configureAppearance(options: { storageKey: string; legacyKey?: string }) {
  storageKey = options.storageKey;
  legacyKey = options.legacyKey ?? null;
  if (typeof window !== "undefined") current = read();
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
  const dark = resolveMode(current.mode) === "dark";
  for (const c of Array.from(root.classList)) if (scopePattern.test(c)) root.classList.remove(c);
  root.classList.add(...classesOf(current));
  root.classList.toggle("dark", dark);
  root.style.colorScheme = dark ? "dark" : "light";
  for (const l of listeners) l();
}

media?.addEventListener("change", () => {
  if (current.mode === "system") apply();
});

function store() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(current));
    if (legacyKey) localStorage.removeItem(legacyKey);
  } catch {
    // Not persisted; still applied for this page.
  }
}

function changed() {
  for (const l of changeListeners) {
    // One failing listener must not stop the others or the click that changed the appearance.
    try {
      l(current);
    } catch (error) {
      queueMicrotask(() => {
        throw error;
      });
    }
  }
}

/** Changes part of the appearance and persists it for this browser. */
export function setAppearance(patch: Partial<Appearance>) {
  current = { ...current, ...patch };
  store();
  apply();
  changed();
}

/** Back to the design system's defaults. */
export function resetAppearance() {
  current = { ...defaultAppearance };
  try {
    localStorage.removeItem(storageKey);
    if (legacyKey) localStorage.removeItem(legacyKey);
  } catch {
    // Nothing stored.
  }
  apply();
  changed();
}

/**
 * Applies an appearance kept elsewhere, such as the user's settings on the
 * server after signing in, and keeps a copy for this browser so the next page
 * opens with it. Unknown or invalid values fall back to the defaults. It does
 * not call the `onAppearanceChange` listeners: nothing changed for the user.
 */
export function restoreAppearance(value: unknown) {
  current = sanitize(value);
  store();
  apply();
}

/**
 * Calls the listener after the user changes the appearance (`setAppearance`,
 * `setTheme`, `resetAppearance`), with the whole new appearance; not for
 * `restoreAppearance`. Returns the function that stops it.
 */
export function onAppearanceChange(listener: (appearance: Appearance) => void): () => void {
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

// Server rendering (Next.js and other SSR hosts) has no storage and no media
// query: it renders the defaults, and hydration switches to the browser's
// values. theme-init.js has already put the right classes on <html>, so the
// page does not change; only components that print the appearance re-render.
const serverAppearance = (): Appearance => defaultAppearance;
const serverResolved = (): "dark" | "light" => "light";

/** The current appearance and the effective light/dark mode. */
export function useAppearance() {
  const appearance = useSyncExternalStore(subscribe, () => current, serverAppearance);
  const resolved = useSyncExternalStore(subscribe, () => resolveMode(current.mode), serverResolved);
  return { appearance, resolved, setAppearance, resetAppearance };
}
