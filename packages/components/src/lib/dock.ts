import { useCallback, useMemo, useState } from "react";

/*
 * Which panels stand around a work area and how large they are: the state
 * behind `DockLayout`, for an application whose menu and shortcuts open a panel
 * as well. A side shows one of its panels or none, and comes back with the one
 * it had. A panel can be put on another side, and stays there. In a narrow
 * window the panels lie over the work area, one at a time, and what was open
 * there is not remembered.
 */

export type DockSide = "left" | "right" | "bottom";

/** What is remembered in the browser. */
export type DockState = {
  /** The panel each side shows, or null for a side that is folded away. */
  shown: Record<DockSide, string | null>;
  /** The panel a side showed last. */
  last: Record<DockSide, string | null>;
  /** The width of the sides and the height of the bottom, in pixels. */
  size: Record<DockSide, number>;
  /** The side somebody gave a panel, for those that are not where the application put them. */
  moved: Readonly<Record<string, DockSide>>;
};

/** How large a side starts out and how small it may be made, in pixels. */
export const dockSizes: Record<DockSide, { start: number; min: number }> = {
  // Room for five tabs, with the one that shows written out.
  left: { start: 288, min: 200 },
  right: { start: 328, min: 240 },
  bottom: { start: 208, min: 112 },
};

/** The panels and their sides, as the layout and its state both need them. */
export type DockPlace = { id: string; side: DockSide };

const sides: readonly DockSide[] = ["left", "right", "bottom"];

/** Where the panels stand now: at home, or where somebody put them. */
export const placesOf = (panels: readonly DockPlace[], moved: DockState["moved"]): DockPlace[] =>
  panels.map(({ id, side }) => ({ id, side: moved[id] ?? side }));

/** The state a browser kept, made to fit the panels there are today; the defaults for what is missing. */
export function readDock(
  text: string | null,
  panels: readonly DockPlace[],
  defaults: Partial<Record<DockSide, string | null>>,
): DockState {
  let kept: Partial<{ [K in keyof DockState]: Partial<DockState[K]> }> = {};
  try {
    const parsed: unknown = JSON.parse(text ?? "null");
    if (parsed && typeof parsed === "object") kept = parsed;
  } catch {
    // Unreadable: the defaults.
  }
  const moved = Object.fromEntries(
    panels.flatMap(({ id, side }) => {
      const to = sides.find((one) => one === kept.moved?.[id]);
      return to && to !== side ? [[id, to]] : [];
    }),
  );
  const places = placesOf(panels, moved);
  const known = (side: DockSide, id: unknown): string | null =>
    typeof id === "string" && places.some((panel) => panel.id === id && panel.side === side) ? id : null;
  const state: DockState = {
    shown: { left: null, right: null, bottom: null },
    last: { left: null, right: null, bottom: null },
    size: { left: dockSizes.left.start, right: dockSizes.right.start, bottom: dockSizes.bottom.start },
    moved,
  };
  for (const side of sides) {
    const first = places.find((panel) => panel.side === side)?.id ?? null;
    const given = kept.shown?.[side];
    state.shown[side] =
      given === undefined ? known(side, defaults[side]) : given === null ? null : known(side, given);
    state.last[side] =
      known(side, kept.last?.[side]) ?? state.shown[side] ?? known(side, defaults[side]) ?? first;
    const size = kept.size?.[side];
    if (typeof size === "number" && Number.isFinite(size))
      state.size[side] = Math.max(dockSizes[side].min, size);
  }
  return state;
}

/** The state after a panel was asked for: its side shows it. */
export function showPanel(state: DockState, panel: DockPlace): DockState {
  return {
    ...state,
    shown: { ...state.shown, [panel.side]: panel.id },
    last: { ...state.last, [panel.side]: panel.id },
  };
}

/** The state after a panel was put on another side: it shows there, and its old side shows the next one it has. */
export function movePanel(
  state: DockState,
  panels: readonly DockPlace[],
  id: string,
  side: DockSide,
): DockState {
  const from = placesOf(panels, state.moved).find((panel) => panel.id === id)?.side;
  if (!from || from === side) return state;
  const { [id]: _, ...others } = state.moved;
  const isHome = panels.some((panel) => panel.id === id && panel.side === side);
  const moved = isHome ? others : { ...others, [id]: side };
  const next = placesOf(panels, moved).find((panel) => panel.side === from)?.id ?? null;
  const without = (shown: DockState["shown"]) => ({
    ...shown,
    [from]: shown[from] === id ? next : shown[from],
  });
  return showPanel({ ...state, moved, shown: without(state.shown), last: without(state.last) }, { id, side });
}

/** The state after a side was folded away. */
export function foldSide(state: DockState, side: DockSide): DockState {
  return { ...state, shown: { ...state.shown, [side]: null } };
}

/** What `useDock` gives: hand it to `DockLayout`, and use it for the menu of the application. */
export type Dock = {
  /** Every panel, with the side it stands on now. */
  panels: readonly DockPlace[];
  state: DockState;
  /** The window is too narrow for panels beside the work area; the layout says so. */
  narrow: boolean;
  setNarrow: (narrow: boolean) => void;
  /** The panel over the work area in a narrow window. */
  over: string | null;
  isShown: (id: string) => boolean;
  show: (id: string) => void;
  hide: (id: string) => void;
  toggle: (id: string) => void;
  resize: (side: DockSide, size: number) => void;
  /** Puts a panel on another side and shows it there. */
  move: (id: string, side: DockSide) => void;
  /** Back to how the panels stood at first. */
  reset: () => void;
};

function read(key: string | undefined): string | null {
  if (!key) return null;
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string | undefined, state: DockState) {
  if (!key) return;
  try {
    localStorage.setItem(key, JSON.stringify(state));
  } catch {
    // Not remembered; still applied.
  }
}

/** One object for every render: with a new one the dock itself would be a new one each time. */
const nothingShown: Partial<Record<DockSide, string | null>> = {};

/** The panels around a work area: which are open, how large, remembered under `storageKey`. */
export function useDock({
  panels: home,
  defaultShown = nothingShown,
  storageKey,
}: {
  panels: readonly DockPlace[];
  /** What each side shows at first; a side left out is folded away. */
  defaultShown?: Partial<Record<DockSide, string | null>>;
  storageKey?: string;
}): Dock {
  const [state, setState] = useState(() => readDock(read(storageKey), home, defaultShown));
  const [narrow, setNarrow] = useState(false);
  const [over, setOver] = useState<string | null>(null);
  const panels = useMemo(() => placesOf(home, state.moved), [home, state.moved]);

  const change = useCallback(
    (next: (state: DockState) => DockState) =>
      setState((current) => {
        const changed = next(current);
        write(storageKey, changed);
        return changed;
      }),
    [storageKey],
  );

  const show = useCallback(
    (id: string) => {
      const panel = panels.find((one) => one.id === id);
      if (!panel) return;
      if (narrow) setOver(id);
      else change((current) => showPanel(current, panel));
    },
    [change, narrow, panels],
  );

  const hide = useCallback(
    (id: string) => {
      const panel = panels.find((one) => one.id === id);
      if (narrow) setOver((current) => (current === id ? null : current));
      else if (panel)
        change((current) => (current.shown[panel.side] === id ? foldSide(current, panel.side) : current));
    },
    [change, narrow, panels],
  );

  const isShown = useCallback(
    (id: string) => (narrow ? over === id : sides.some((side) => state.shown[side] === id)),
    [narrow, over, state],
  );

  return useMemo(
    () => ({
      panels,
      state,
      narrow,
      setNarrow,
      over,
      isShown,
      show,
      hide,
      toggle: (id: string) => (isShown(id) ? hide(id) : show(id)),
      resize: (side: DockSide, size: number) =>
        change((current) => ({
          ...current,
          size: { ...current.size, [side]: Math.max(dockSizes[side].min, Math.round(size)) },
        })),
      move: (id: string, side: DockSide) => change((current) => movePanel(current, home, id, side)),
      reset: () => {
        setOver(null);
        change(() => readDock(null, home, defaultShown));
      },
    }),
    [change, defaultShown, hide, home, isShown, narrow, over, panels, show, state],
  );
}
