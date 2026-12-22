import { createContext, useContext, useMemo, useRef } from "react";

/*
 * What remembers the sizes people give to parts of the page: a window they
 * made wider, a drawer, the panel beside a table. Each part has a key, reads
 * its size as it opens and saves what its user changed. By default the
 * browser remembers; an application that keeps the settings of its users on
 * a server gives its own memory to the parts inside `SizeMemoryProvider`, so
 * the sizes follow the user to another computer.
 *
 *   <SizeMemoryProvider value={{ read: (key) => sizes[key] ?? null, write: (key, size) => save(key, size) }}>
 */

/** The size a person gave a part of the page. Each part uses only its own fields. */
export type SavedSize = {
  /** A window: its width and height in pixels. */
  width?: number;
  height?: number;
  /** A window: whether it fills the screen. */
  full?: boolean;
  /** A drawer: its width, or its height at the top or the bottom, in pixels. */
  size?: number;
  /** The panel at the right of a `SidePanelArea`: its share in percent. */
  panel?: number;
  /** The panel at the right of a `SidePanelArea`: whether it was left open. */
  panelOpen?: boolean;
};

/** Where the sizes are kept. `read` is called as a part opens, `write` after each change; null forgets the key. */
export type SizeMemory = {
  read: (key: string) => SavedSize | null;
  write: (key: string, size: SavedSize | null) => void;
};

const positive = (value: unknown, most = Number.POSITIVE_INFINITY) =>
  typeof value === "number" && Number.isFinite(value) && value > 0 && value <= most ? value : undefined;

const flag = (value: unknown) => (typeof value === "boolean" ? value : undefined);

/** The size in a stored value of any origin: only its known fields, each only when it makes sense; null when none does. */
export function toSavedSize(value: unknown): SavedSize | null {
  // A drawer used to store its size alone.
  if (typeof value === "number") return positive(value) ? { size: value } : null;
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const given = value as Record<string, unknown>;
  const size: SavedSize = {
    width: positive(given.width),
    height: positive(given.height),
    full: flag(given.full),
    size: positive(given.size),
    panel: positive(given.panel, 100),
    panelOpen: flag(given.panelOpen),
  };
  const known = Object.entries(size).filter(([, field]) => field !== undefined);
  return known.length > 0 ? (Object.fromEntries(known) as SavedSize) : null;
}

/** The memory of the browser: each size as JSON in localStorage under its key. */
export const browserSizeMemory: SizeMemory = {
  read: (key) => {
    try {
      return toSavedSize(JSON.parse(localStorage.getItem(key) ?? "null"));
    } catch {
      // Unreadable: the part opens at its own size.
      return null;
    }
  },
  write: (key, size) => {
    try {
      if (size) localStorage.setItem(key, JSON.stringify(size));
      else localStorage.removeItem(key);
    } catch {
      // Not remembered; still applied.
    }
  },
};

const SizeMemoryContext = createContext<SizeMemory>(browserSizeMemory);

/** Gives the parts inside it another memory than the browser's, such as the settings of the user on the server. */
export const SizeMemoryProvider = SizeMemoryContext.Provider;

/** What `useSavedSize` gives a part of the page. */
export type SavedSizeAccess = {
  /** The remembered size as it is now; empty when there is none. */
  read: () => SavedSize;
  /** Remembers these fields and keeps the others; `undefined` forgets a field. */
  save: (change: SavedSize) => void;
};

/** Reads and saves the size of the part of the page with this key; without a key nothing is remembered. */
export function useSavedSize(key: string | undefined): SavedSizeAccess {
  const given = useContext(SizeMemoryContext);
  // The same access for as long as the key stays, also with a memory that is a new object on every render: a part that
  // follows its access, such as a drawer, would take its size again while its user pulls it.
  const memory = useRef(given);
  memory.current = given;
  return useMemo(
    () => ({
      read: () => (key ? memory.current.read(key) : null) ?? {},
      save: (change) => {
        if (key) memory.current.write(key, toSavedSize({ ...memory.current.read(key), ...change }));
      },
    }),
    [key],
  );
}
