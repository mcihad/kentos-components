import { ArrowUpIcon, ChevronRightIcon, EllipsisIcon, HouseIcon } from "lucide-react";
import {
  type ComponentProps,
  createContext,
  type DragEvent,
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { nameAfter, tileAfter } from "../lib/grid-focus";
import { cn } from "../lib/utils";
import { Button } from "../ui/button";
import { ActionContextMenu, ActionMenu, type MenuEntry } from "./action-menu";

/*
 * Folders and what is in them, side by side, gone through as on a desktop: a folder opens in place, the path above says
 * where one is and leads back.
 *
 *   <ExplorerPath root="Raporlar" path={path} onGo={open} end="3 dizin, 12 rapor" />
 *   <Explorer label="Tahsilat" onUp={up}>
 *     <ExplorerItem glyph={<FolderGlyph sheets={2} />} name="Dönemsel Özetler" detail="12 rapor" onOpen={open} entries={…} />
 *     <ExplorerItem glyph={<SheetGlyph kind="chart" />} name="Birim Bütçe Grafiği" onOpen={show} entries={…} />
 *   </Explorer>
 *
 * One tab stop: the arrows go from tile to tile, Enter opens, Backspace goes up, a letter leads to the next name that begins
 * with it. The menu of a tile opens on its three dots, with the right button, the menu key, or a long press.
 */

// ── Pictures ───────────────────────────────────────────────────────────────

/** A folder in two tones of the brand. Papers show in it when it holds something; under the pointer it opens a little. */
export function FolderGlyph({
  sheets = 0,
  className,
  ...props
}: Omit<ComponentProps<"svg">, "children"> & {
  /** How full it looks. */
  sheets?: 0 | 1 | 2;
}) {
  return (
    <svg
      viewBox="0 0 72 56"
      aria-hidden
      data-slot="folder-glyph"
      className={cn("h-15 w-19 shrink-0 overflow-visible", className)}
      {...props}
    >
      <path
        className="fill-(--folder-back)"
        d="M5 10a5 5 0 0 1 5-5h13.6a5 5 0 0 1 3.7 1.7l2.6 2.9a5 5 0 0 0 3.7 1.6H62a5 5 0 0 1 5 5v29.3a5 5 0 0 1-5 5H10a5 5 0 0 1-5-5Z"
      />
      {sheets > 1 ? (
        <rect
          x="16"
          y="13"
          width="44"
          height="30"
          rx="2"
          className="fill-(--paper-tint) transition-transform duration-(--duration-base) group-hover/item:-translate-y-1 motion-reduce:transform-none"
        />
      ) : null}
      {sheets > 0 ? (
        <g className="transition-transform duration-(--duration-base) group-hover/item:-translate-y-0.5 motion-reduce:transform-none">
          <rect x="11.5" y="15.5" width="49" height="30" rx="2" className="fill-(--paper)" />
          <path
            d="M16.5 19.8h18M16.5 23.3h34"
            strokeLinecap="round"
            strokeWidth="1.6"
            className="stroke-(--paper-line)"
          />
        </g>
      ) : null}
      <g className="origin-bottom transition-transform duration-(--duration-base) [transform-box:fill-box] group-hover/item:scale-y-90 motion-reduce:transform-none">
        <path
          className="fill-(--folder-front)"
          d="M5 30.5a4.5 4.5 0 0 1 4.5-4.5h53a4.5 4.5 0 0 1 4.5 4.5v15a5 5 0 0 1-5 5H10a5 5 0 0 1-5-5Z"
        />
        <path
          className="fill-(--folder-edge)"
          d="M5 30.5a4.5 4.5 0 0 1 4.5-4.5h53a4.5 4.5 0 0 1 4.5 4.5v1.2a4.5 4.5 0 0 0-4.5-4.5h-53A4.5 4.5 0 0 0 5 31.7Z"
        />
      </g>
    </svg>
  );
}

/** What stands on a page, for the picture it has beside others. */
export type SheetKind = "document" | "list" | "crossTab" | "chart" | "map" | "label" | "letter";

const lines = "fill-none stroke-(--paper-line)";
const ink = "fill-(--paper-ink)";
const tint = "fill-(--paper-tint)";

/** What each kind of page looks like from afar. */
const pages: Record<SheetKind, ReactNode> = {
  document: (
    <>
      <rect x="9" y="16" width="26" height="5.5" rx="1" className={lines} strokeWidth="1.2" />
      <rect x="9" y="25" width="11.5" height="5.5" rx="1" className={lines} strokeWidth="1.2" />
      <rect x="23.5" y="25" width="11.5" height="5.5" rx="1" className={lines} strokeWidth="1.2" />
      <path d="M9 37h11M9 41.5h8" strokeLinecap="round" strokeWidth="1.6" className={lines} />
      <circle cx="30" cy="40" r="4.6" className={tint} />
    </>
  ),
  list: (
    <>
      <rect x="9" y="15.5" width="26" height="4.6" rx="1" className={tint} />
      <path
        d="M9.8 25.2h9M23 25.2h4M31 25.2h3.2M9.8 30h7M23 30h4M31 30h3.2M9.8 34.8h10M23 34.8h4M31 34.8h3.2M9.8 39.6h8M23 39.6h4M31 39.6h3.2M9.8 44.4h6M23 44.4h4M31 44.4h3.2"
        strokeLinecap="round"
        strokeWidth="1.6"
        className={lines}
      />
    </>
  ),
  crossTab: (
    <>
      <path
        d="M9 17a1.5 1.5 0 0 1 1.5-1.5h23A1.5 1.5 0 0 1 35 17v4.5H16V45h-5.5A1.5 1.5 0 0 1 9 43.5Z"
        className={tint}
      />
      <path
        d="M9 21.5h26M9 27.4h26M9 33.3h26M9 39.2h26M16 15.5V45M22.3 15.5V45M28.7 15.5V45"
        strokeWidth="1.1"
        className={lines}
      />
      <rect x="9" y="15.5" width="26" height="29.5" rx="1.5" className={lines} strokeWidth="1.2" />
    </>
  ),
  chart: (
    <>
      <path d="M9 44.5h26" strokeLinecap="round" strokeWidth="1.6" className={lines} />
      <rect x="11" y="31" width="4.4" height="12" rx="1" className={tint} />
      <rect x="17.2" y="23.5" width="4.4" height="19.5" rx="1" className={ink} />
      <rect x="23.4" y="28" width="4.4" height="15" rx="1" className={tint} />
      <rect x="29.6" y="17" width="4.4" height="26" rx="1" className={ink} />
    </>
  ),
  map: (
    <>
      <path d="M9 17.5l9.5-2 3 9.5-9.5 5-3-1.5Z" className={tint} />
      <path d="M20.5 15.5H35v9l-11.5.5Z" className="fill-(--paper-shade)" />
      <path
        d="M9 31.5l2.5 1 10.5-5.5 1.5 6-3 11.5H10.5A1.5 1.5 0 0 1 9 43Z"
        className="fill-(--paper-shade)"
      />
      <path d="M24.5 27.5 35 27v16a1.5 1.5 0 0 1-1.5 1.5H23l3-10.5Z" className={tint} />
      <path
        d="M26 20.5a5.2 5.2 0 0 1 5.2 5.2c0 3.9-5.2 8.8-5.2 8.8s-5.2-4.9-5.2-8.8a5.2 5.2 0 0 1 5.2-5.2Z"
        className={ink}
      />
      <circle cx="26" cy="25.7" r="1.9" className="fill-(--paper)" />
    </>
  ),
  label: (
    <>
      {[15.5, 26, 36.5].flatMap((y) =>
        [9, 23].map((x) => (
          <g key={`${x} ${y}`}>
            <rect x={x} y={y} width="12" height="8" rx="1.5" className={lines} strokeWidth="1.2" />
            <rect x={x + 2} y={y + 2.2} width="3.6" height="3.6" rx=".5" className={ink} />
            <path
              d={`M${x + 7.4} ${y + 3.2}h2.6M${x + 7.4} ${y + 5.4}h1.6`}
              strokeLinecap="round"
              strokeWidth="1.1"
              className={lines}
            />
          </g>
        )),
      )}
    </>
  ),
  letter: (
    <>
      <path
        d="M9.8 18h24.4M9.8 22.2h24.4M9.8 26.4h15M9.8 32h24.4M9.8 36.2h19"
        strokeLinecap="round"
        strokeWidth="1.6"
        className={lines}
      />
      <path
        d="M23 43.5c1.5-3 3-3 2.5-.500s1.5 1.5 2.5 0 1.5-.500 2 .300 1.8.500 3.5-.800"
        strokeLinecap="round"
        strokeWidth="1.4"
        className="fill-none stroke-(--paper-ink)"
      />
    </>
  ),
};

/** A page as it looks from afar: rows, a chart, a map, labels. The paper stays white in the dark. */
export function SheetGlyph({
  kind = "document",
  className,
  ...props
}: Omit<ComponentProps<"svg">, "children"> & { kind?: SheetKind }) {
  return (
    <svg
      viewBox="0 0 44 52"
      aria-hidden
      data-slot="sheet-glyph"
      className={cn("h-15 w-13 shrink-0", className)}
      {...props}
    >
      <path
        className="fill-(--paper) stroke-(--paper-edge)"
        strokeWidth="1"
        d="M4.5 3.5a2.5 2.5 0 0 1 2.5-2.5h23.5l9 9V48.5a2.5 2.5 0 0 1-2.5 2.5H7a2.5 2.5 0 0 1-2.5-2.5Z"
      />
      <path
        className="fill-(--paper-shade) stroke-(--paper-edge)"
        strokeWidth="1"
        strokeLinejoin="round"
        d="M30.5 1v6.5a2.5 2.5 0 0 0 2.5 2.5h6.5Z"
      />
      <rect x="9" y="7.5" width="14" height="3.2" rx="1" className={ink} />
      {pages[kind]}
    </svg>
  );
}

// ── Moving ─────────────────────────────────────────────────────────────────

type Moves = {
  /** What is under way, by the `moveId` of its tile. */
  moved: string | null;
  setMoved: (id: string | null) => void;
  accepts: (what: string, into: string) => boolean;
  onMove: (what: string, into: string) => void;
};

const MovesContext = createContext<Moves | null>(null);

/**
 * Around the tiles and the path: a tile with a `moveId` can be dragged with the mouse onto a tile with a `dropId` or onto a
 * folder of the path. `accepts` says where it may go, and only such a place answers. A finger and the keyboard move through
 * the menu of the tile, so give it an entry for that.
 */
export function ExplorerMoves({
  accepts,
  onMove,
  children,
}: {
  accepts: (what: string, into: string) => boolean;
  onMove: (what: string, into: string) => void;
  children: ReactNode;
}) {
  const [moved, setMoved] = useState<string | null>(null);
  return <MovesContext value={{ moved, setMoved, accepts, onMove }}>{children}</MovesContext>;
}

/** What makes an element a place to drop on. `isOver` while something that it accepts is held over it. */
function useDropPlace(id: string | undefined) {
  const moves = useContext(MovesContext);
  const [isOver, setOver] = useState(false);
  const takes = moves !== null && moves.moved !== null && id !== undefined && moves.accepts(moves.moved, id);
  if (!takes) return { isOver: false, place: {} };
  return {
    isOver,
    place: {
      onDragOver: (event: DragEvent) => {
        event.preventDefault();
        event.dataTransfer.dropEffect = "move";
        if (!isOver) setOver(true);
      },
      onDragLeave: (event: DragEvent) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOver(false);
      },
      onDrop: (event: DragEvent) => {
        event.preventDefault();
        setOver(false);
        const what = moves.moved;
        moves.setMoved(null);
        if (what !== null) moves.onMove(what, id);
      },
    },
  };
}

// ── Tiles ──────────────────────────────────────────────────────────────────

/** The tiles, in a grid that wraps as the width allows. */
export function Explorer({
  label,
  onUp,
  className,
  children,
  ...props
}: Omit<ComponentProps<"ul">, "onKeyDown"> & {
  /** What the tiles are, for screen readers: the name of the folder that stands open. */
  label: string;
  /** Backspace: the folder that this one is in. */
  onUp?: () => void;
}) {
  const root = useRef<HTMLUListElement>(null);
  const typed = useRef({ text: "", at: 0 });
  const doors = () => [...(root.current?.querySelectorAll<HTMLElement>("[data-explorer-door]") ?? [])];
  const enter = (door: HTMLElement | undefined) => {
    if (!door) return;
    for (const other of doors()) other.tabIndex = other === door ? 0 : -1;
  };

  // Whether the focus was on a tile, and the folder that stood open then.
  const last = useRef({ inside: false, label });
  // One of the tiles can always be reached with Tab. When another folder opens under the hands of whoever goes through them
  // with the keys, the focus goes on: to the first tile, and on the way up to the folder that was left.
  useEffect(() => {
    const all = doors();
    // What stands in the folder is on its way.
    if (all.length === 0) return;
    const left = last.current.label;
    if (left !== label && last.current.inside) {
      last.current = { inside: true, label };
      const next = all.find((door) => door.dataset.explorerDoor === left) ?? all[0];
      enter(next);
      next?.focus({ preventScroll: true });
      return;
    }

    last.current.label = label;
    if (!all.some((door) => door.tabIndex === 0)) enter(all[0]);
  });

  const onKeyDown = (event: KeyboardEvent<HTMLUListElement>) => {
    const all = doors();
    const from = all.indexOf(document.activeElement as HTMLElement);
    if (from < 0 || event.ctrlKey || event.metaKey) return;
    if (onUp && (event.key === "Backspace" || (event.altKey && event.key === "ArrowUp"))) {
      event.preventDefault();
      onUp();
      return;
    }

    if (event.altKey) return;
    let to = from;
    if (event.key.length === 1 && event.key !== " ") {
      const now = Date.now();
      typed.current = {
        text: now - typed.current.at < 700 ? typed.current.text + event.key : event.key,
        at: now,
      };
      to = nameAfter(
        all.map((door) => door.dataset.explorerDoor ?? ""),
        from,
        typed.current.text,
      );
    } else {
      to = tileAfter(
        all.map((door) => {
          const { left, top, width } = (door.closest("li") ?? door).getBoundingClientRect();
          return { left, top, width };
        }),
        from,
        event.key,
      );
    }

    if (to >= 0 && to !== from) {
      event.preventDefault();
      enter(all[to]);
      all[to]?.focus();
    }
  };

  return (
    <ul
      ref={root}
      data-slot="explorer"
      aria-label={label}
      onKeyDown={onKeyDown}
      onFocus={(event) => {
        if (!event.target.matches("[data-explorer-door]")) return;
        last.current.inside = true;
        enter(event.target);
      }}
      // A tile that goes away with its folder takes the focus with it and tells nobody: only a focus that went elsewhere left.
      onBlur={(event) => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget as Node))
          last.current.inside = false;
      }}
      className={cn("grid grid-cols-3 gap-1 sm:grid-cols-[repeat(auto-fill,minmax(8.25rem,1fr))]", className)}
      {...props}
    >
      {children}
    </ul>
  );
}

/** What an `ExplorerItem` gives the link that `renderLink` draws. */
export type ExplorerDoorProps = {
  className: string;
  title: string | undefined;
  tabIndex: number;
  "data-explorer-door": string;
  "aria-current": true | undefined;
  children: ReactNode;
};

/** One folder or one page: its picture, its name below, and a menu of what can be done to it. */
export function ExplorerItem({
  glyph,
  name,
  detail,
  hint,
  mark,
  markLabel,
  current = false,
  entries = [],
  menuLabel = "İşlemler",
  moveId,
  dropId,
  onOpen,
  renderLink,
  className,
}: {
  glyph: ReactNode;
  name: string;
  /** A few words below the name: how much it holds, where it is. */
  detail?: ReactNode;
  /** What stands under the pointer after the name, such as a description. */
  hint?: string;
  /** A small sign at the foot of the picture: a star, a lock. Say what it means in `markLabel`. */
  mark?: ReactNode;
  /** The meaning of `mark`, read out after the name. */
  markLabel?: string;
  /** What a panel beside the tiles shows. */
  current?: boolean;
  /** What can be done to it: on the three dots, the right button, the menu key and a long press. */
  entries?: readonly MenuEntry[];
  menuLabel?: string;
  /** Inside `ExplorerMoves`: what `onMove` is told when this tile was dropped somewhere. */
  moveId?: string;
  /** Inside `ExplorerMoves`: what `onMove` is told when something was dropped on this tile. */
  dropId?: string;
  onOpen?: () => void;
  /** A tile that leads to an address: `(props) => <Link to="…" {...props} />`. Instead of `onOpen`. */
  renderLink?: (props: ExplorerDoorProps) => ReactElement;
  className?: string;
}) {
  const moves = useContext(MovesContext);
  const { isOver, place } = useDropPlace(dropId);
  const isMovable = moves !== null && moveId !== undefined;
  const door: ExplorerDoorProps = {
    className:
      "flex size-full flex-col items-center gap-1.5 rounded-lg px-1.5 pt-3 pb-2 text-center outline-none focus-visible:shadow-(--focus-shadow)",
    title: hint ? `${name}\n${hint}` : name,
    tabIndex: -1,
    "data-explorer-door": name,
    "aria-current": current || undefined,
    children: (
      <>
        <span aria-hidden className="relative grid h-15 place-items-center">
          {glyph}
          {mark ? <span className="absolute -right-1 -bottom-1 grid place-items-center">{mark}</span> : null}
        </span>
        <span className="line-clamp-2 w-full break-words font-medium text-foreground text-sm leading-snug">
          {name}
        </span>
        {detail ? (
          <span className="-mt-1 line-clamp-2 w-full text-muted-foreground text-xs">{detail}</span>
        ) : null}
        {markLabel ? <span className="sr-only">{markLabel}</span> : null}
      </>
    ),
  };
  return (
    <li
      data-slot="explorer-item"
      data-drop={isOver ? "" : undefined}
      draggable={isMovable || undefined}
      onDragStart={
        isMovable
          ? (event) => {
              event.dataTransfer.effectAllowed = "move";
              event.dataTransfer.setData("text/plain", name);
              moves.setMoved(moveId);
            }
          : undefined
      }
      onDragEnd={isMovable ? () => moves.setMoved(null) : undefined}
      {...place}
      className={cn(
        "group/item relative min-w-0 rounded-lg transition-colors duration-(--duration-fast) hover:bg-(--surface-hover) has-data-[state=open]:bg-(--surface-hover)",
        current && "bg-(--surface-selected) hover:bg-(--surface-selected)",
        isMovable && moves.moved === moveId && "opacity-50",
        isOver &&
          "bg-(--surface-brand-subtle) shadow-[inset_0_0_0_2px_var(--border-brand)] hover:bg-(--surface-brand-subtle)",
        className,
      )}
    >
      <ActionContextMenu entries={entries} title={name} disabled={entries.length === 0} className="h-full">
        {renderLink ? renderLink(door) : <button type="button" onClick={onOpen} {...door} />}
      </ActionContextMenu>
      {entries.length > 0 ? (
        <ActionMenu entries={entries} title={name}>
          <Button
            variant="ghost"
            size="icon-sm"
            tabIndex={-1}
            aria-label={`${menuLabel}: ${name}`}
            className="absolute top-1 right-1 opacity-0 focus-visible:opacity-100 group-hover/item:opacity-100 data-[state=open]:opacity-100 pointer-coarse:top-0 pointer-coarse:right-0 pointer-coarse:items-start pointer-coarse:justify-end pointer-coarse:p-1.5 pointer-coarse:opacity-100"
          >
            <EllipsisIcon />
          </Button>
        </ActionMenu>
      ) : null}
    </li>
  );
}

// ── The way here ───────────────────────────────────────────────────────────

/** One folder of the way to where one is. */
export interface ExplorerStep {
  id: string;
  name: string;
}

/** Where one is, folder by folder. Every one but the last leads back to it; the arrow goes up one. */
export function ExplorerPath({
  root,
  path,
  onGo,
  upLabel = "Üst klasör",
  label = "Bulunduğunuz yer",
  end,
  className,
}: {
  /** What stands above every folder. */
  root: string;
  path: readonly ExplorerStep[];
  /** To a folder of the way, or to the root. */
  onGo: (id: string | null) => void;
  upLabel?: string;
  label?: string;
  /** At the end of the row: how much is here, or a control. */
  end?: ReactNode;
  className?: string;
}) {
  const above = path.length < 2 ? null : (path.at(-2)?.id ?? null);
  const step =
    "min-w-0 truncate rounded-sm px-1.5 py-1 text-sm outline-none focus-visible:shadow-(--focus-shadow)";
  return (
    <div data-slot="explorer-path" className={cn("flex min-w-0 flex-wrap items-center gap-1", className)}>
      <Button
        variant="ghost"
        size="icon-sm"
        disabled={path.length === 0}
        aria-label={upLabel}
        title={upLabel}
        onClick={() => onGo(above)}
      >
        <ArrowUpIcon />
      </Button>
      {/* Where the way would get less than this, what stands at the end goes under it. */}
      <nav aria-label={label} className="min-w-0 flex-1 basis-32">
        <ol className="flex min-w-0 items-center">
          <Step
            dropId={path.length === 0 ? undefined : ""}
            className={path.length === 0 ? undefined : "shrink-0"}
          >
            {path.length === 0 ? (
              <span
                aria-current="page"
                className={cn(step, "inline-flex items-center gap-1.5 font-semibold text-strong")}
              >
                <HouseIcon className="size-4 shrink-0 text-muted-foreground" />
                <span className="truncate">{root}</span>
              </span>
            ) : (
              <button
                type="button"
                onClick={() => onGo(null)}
                className={cn(
                  step,
                  "relative inline-flex items-center gap-1.5 text-muted-foreground hover:bg-(--surface-hover) hover:text-foreground",
                )}
              >
                <HouseIcon className="size-4 shrink-0" />
                <span className="max-md:sr-only">{root}</span>
              </button>
            )}
          </Step>
          {path.map(({ id, name }, at) => (
            <Step key={id} dropId={at < path.length - 1 ? id : undefined}>
              <ChevronRightIcon aria-hidden className="size-3.5 shrink-0 text-(--text-subtle)" />
              {at === path.length - 1 ? (
                <span aria-current="page" className={cn(step, "font-semibold text-strong")}>
                  {name}
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => onGo(id)}
                  className={cn(
                    step,
                    "text-muted-foreground hover:bg-(--surface-hover) hover:text-foreground",
                  )}
                >
                  {name}
                </button>
              )}
            </Step>
          ))}
        </ol>
      </nav>
      {end ? (
        <div className="ml-auto flex shrink-0 items-center gap-2 text-muted-foreground text-sm tabular">
          {end}
        </div>
      ) : null}
    </div>
  );
}

/** One folder of the path, which takes what is dropped on it as its tile would. The root is dropped on as "". */
function Step({
  dropId,
  className,
  children,
}: {
  dropId: string | undefined;
  className?: string;
  children: ReactNode;
}) {
  const { isOver, place } = useDropPlace(dropId);
  return (
    <li
      {...place}
      data-drop={isOver ? "" : undefined}
      className={cn(
        "flex min-w-0 items-center rounded-sm",
        isOver && "bg-(--surface-brand-subtle) shadow-[inset_0_0_0_2px_var(--border-brand)]",
        className,
      )}
    >
      {children}
    </li>
  );
}
