import { ArrowUpRightIcon, SearchXIcon, StarIcon } from "lucide-react";
import {
  type ComponentType,
  type CSSProperties,
  createContext,
  type KeyboardEvent,
  type ReactNode,
  useCallback,
  useContext,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { foldText } from "../lib/search";
import { useShortcutFocus } from "../lib/shortcut";
import { cn } from "../lib/utils";
import { Badge, BadgeAnchor } from "../ui/badge";
import { Button } from "../ui/button";
import { FilterChipGroup, FilterChipItem } from "./filter-chip";
import { SearchInput } from "./input-group";
import { avatarTone } from "./user-avatar";

/*
 * The applications (modules) a user can open, as a searchable grid of tiles:
 * the home screen of a KentOS installation, or an app switcher in a popover.
 * Each tile shows the module's icon on a plate in its colour (or a picture of
 * its own on a neutral one), its name, a short description and, when there is
 * work waiting, a count on the icon.
 *
 * Search is Turkish-aware and ignores diacritics ("cevre" finds "Çevre
 * Temizlik Vergisi"); every word must match the name, a keyword, the group or
 * the description, and results are ranked (name first). "/" focuses the box,
 * Enter opens the first result, arrow keys move between tiles across rows and
 * sections, Escape on a tile goes back to the box.
 *
 *   <ModuleLauncher
 *     modules={modules}
 *     groups={[{ id: "gelir", label: "Gelir ve tahsilat", tone: 3 }]}
 *     favorites={favorites}
 *     onFavoritesChange={setFavorites}
 *     renderLink={(m, props) => <Link to={m.href} {...props} />}
 *   />
 *
 * ModuleGrid, ModuleTile and ModuleGroup build other layouts (a "recent" row, a
 * fixed list, a page with a heading per category). Tiles lay out as cards when their grid is at least 36rem wide and
 * as rows (icon beside the text) below that, so the same tiles fit a phone
 * or a narrow popover.
 */

type Icon = ComponentType<{ className?: string; strokeWidth?: number }>;

/** A module (application) on the launcher. */
export type LauncherModule = {
  id: string;
  name: string;
  description?: string;
  icon: Icon;
  /**
   * The address of a square picture (also `data:`), such as the logo of the application. It stands whole on a light
   * plate in place of the icon, which shows when the picture cannot be loaded.
   */
  picture?: string;
  /** Id of a LauncherGroup. */
  group?: string;
  /** Extra search terms that are not shown ("iskân", "ÇTV"). */
  keywords?: readonly string[];
  /** 1–8 (a categorical colour) or any CSS colour; default: the group's, else derived from the name. */
  tone?: number | string;
  href?: string;
  /** Opens in a new tab; shows an arrow after the name. */
  external?: boolean;
  /** Work waiting in the module, shown on the icon. */
  count?: number;
  /** What the count counts, read by screen readers: "bekleyen evrak". */
  countLabel?: string;
  /** A short label after the name ("Yeni", "Beta"). */
  badge?: ReactNode;
  /** Shown but cannot be opened (maintenance, no permission); say why in `note`. */
  disabled?: boolean;
  /** A short line under the description; a narrow tile gives it two. */
  note?: ReactNode;
};

/** A section of the launcher. */
export type LauncherGroup = {
  id: string;
  label: string;
  /** Colour of the group's modules unless they set their own. */
  tone?: number | string;
};

/** What renderLink receives: spread it on the link element. */
export type ModuleLinkProps = {
  className: string;
  children: ReactNode;
  onClick: () => void;
  "data-module-action": "";
};

type Layout = "auto" | "card" | "row";
type Variant = "card" | "ghost";

/* ---------------------------------------------------------------- search */

function tokensOf(query: string): string[] {
  return foldText(query.trim()).split(/\s+/).filter(Boolean);
}

const boundary = /[\s\-/(.,'’]/;

function startsWord(text: string, token: string): boolean {
  for (let at = text.indexOf(token); at >= 0; at = text.indexOf(token, at + 1)) {
    if (at === 0 || boundary.test(text[at - 1] ?? "")) return true;
  }
  return false;
}

function tokenScore(m: LauncherModule, groupLabel: string | undefined, token: string): number {
  const name = foldText(m.name);
  if (name.startsWith(token)) return 100;
  if (startsWord(name, token)) return 70;
  if (name.includes(token)) return 45;
  const keywords = (m.keywords ?? []).map(foldText);
  if (keywords.some((k) => k.startsWith(token))) return 35;
  if (keywords.some((k) => k.includes(token))) return 22;
  if (groupLabel && startsWord(foldText(groupLabel), token)) return 12;
  if (m.description && foldText(m.description).includes(token)) return 8;
  return 0;
}

/**
 * The modules matching every word of the query, best first (a match at the
 * start of the name, then inside it, then keywords, the group label and the
 * description; ties keep the given order). An empty query returns all.
 */
export function searchModules(
  modules: readonly LauncherModule[],
  query: string,
  groups: readonly LauncherGroup[] = [],
): LauncherModule[] {
  const tokens = tokensOf(query);
  if (tokens.length === 0) return [...modules];
  const labels = new Map(groups.map((g) => [g.id, g.label]));
  const ranked: { module: LauncherModule; score: number; index: number }[] = [];
  modules.forEach((m, index) => {
    const label = m.group ? labels.get(m.group) : undefined;
    let score = 0;
    for (const token of tokens) {
      const s = tokenScore(m, label, token);
      if (s === 0) return;
      score += s;
    }
    ranked.push({ module: m, score, index });
  });
  ranked.sort((a, b) => b.score - a.score || a.index - b.index);
  return ranked.map((r) => r.module);
}

/** Where the words occur in the text, merged, as [start, end) pairs. */
function rangesOf(text: string, tokens: readonly string[]): [number, number][] {
  if (tokens.length === 0) return [];
  const folded = foldText(text);
  const found: [number, number][] = [];
  for (const t of tokens) {
    for (let at = folded.indexOf(t); at >= 0; at = folded.indexOf(t, at + t.length))
      found.push([at, at + t.length]);
  }
  found.sort((a, b) => a[0] - b[0]);
  const merged: [number, number][] = [];
  for (const r of found) {
    const last = merged.at(-1);
    if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]);
    else merged.push([r[0], r[1]]);
  }
  return merged;
}

function Highlighted({ text, tokens }: { text: string; tokens: readonly string[] }) {
  const ranges = rangesOf(text, tokens);
  if (ranges.length === 0) return <>{text}</>;
  const parts: ReactNode[] = [];
  let at = 0;
  for (const [start, end] of ranges) {
    if (start > at) parts.push(text.slice(at, start));
    parts.push(
      <mark
        key={start}
        className="rounded-[2px] bg-[color-mix(in_oklab,var(--cat-4)_26%,transparent)] text-inherit"
      >
        {text.slice(start, end)}
      </mark>,
    );
    at = end;
  }
  if (at < text.length) parts.push(text.slice(at));
  return <>{parts}</>;
}

/** The first keyword that matched a word the name and description do not contain. */
function hiddenMatch(m: LauncherModule, tokens: readonly string[]): string | undefined {
  const shown = foldText(`${m.name} ${m.description ?? ""}`);
  for (const t of tokens) {
    if (shown.includes(t)) continue;
    const k = m.keywords?.find((kw) => foldText(kw).includes(t));
    if (k) return k;
  }
  return undefined;
}

/* ------------------------------------------------------------------ tile */

function toneOf(tone: number | string | undefined, name: string): string {
  if (typeof tone === "string") return tone;
  return `var(--cat-${typeof tone === "number" ? tone : avatarTone(name)})`;
}

// Class sets for the two layouts; "auto" switches on the grid's width
// (the @container/modules on ModuleGrid).
const layouts = {
  tile: {
    row: "flex-row items-center gap-3 p-3",
    card: "flex-col items-start gap-3.5 p-4",
    auto: "flex-row items-center gap-3 p-3 @xl/modules:flex-col @xl/modules:items-start @xl/modules:gap-3.5 @xl/modules:p-4",
  },
  starred: {
    row: "pr-12",
    card: "",
    auto: "pr-12 @xl/modules:pr-4",
  },
  plate: {
    row: "size-10 rounded-md [&>img]:size-6 [&>svg]:size-5",
    card: "size-11 rounded-lg [&>img]:size-7 [&>svg]:size-[1.375rem]",
    auto: "size-10 rounded-md [&>img]:size-6 [&>svg]:size-5 @xl/modules:size-11 @xl/modules:rounded-lg @xl/modules:[&>img]:size-7 @xl/modules:[&>svg]:size-[1.375rem]",
  },
  text: {
    row: "content-center",
    card: "content-start",
    auto: "content-center @xl/modules:content-start",
  },
  description: {
    row: "line-clamp-1",
    card: "line-clamp-2",
    auto: "line-clamp-1 @xl/modules:line-clamp-2",
  },
  // Card tiles say what is waiting in a footer; rows keep the count on the icon.
  footer: {
    row: "hidden",
    card: "flex",
    auto: "hidden @xl/modules:flex",
  },
  corner: {
    row: "",
    card: "[&>[data-slot=badge-anchor-count]]:hidden",
    auto: "@xl/modules:[&>[data-slot=badge-anchor-count]]:hidden",
  },
  star: {
    row: "top-1/2 right-1.5 -translate-y-1/2",
    card: "top-3 right-3",
    auto: "top-1/2 right-1.5 -translate-y-1/2 @xl/modules:top-3 @xl/modules:right-3 @xl/modules:translate-y-0",
  },
} as const;

/**
 * One module: a link (href), a router link (renderLink) or a button
 * (onOpen only). With onFavoriteChange a star toggles it in the favourites;
 * it shows on hover and focus, always on touch screens and once starred.
 */
export function ModuleTile({
  module: m,
  query = "",
  tone,
  layout = "auto",
  variant = "card",
  favorite = false,
  onFavoriteChange,
  onOpen,
  renderLink,
  className,
}: {
  module: LauncherModule;
  /** Highlights these words in the name and description. */
  query?: string;
  /** Overrides the module's colour (the launcher passes the group's). */
  tone?: number | string;
  /** "auto": a row below a 36rem wide grid, a card above. */
  layout?: Layout;
  /** "ghost": no border or fill until hovered, for menus and popovers. */
  variant?: Variant;
  favorite?: boolean;
  onFavoriteChange?: (favorite: boolean) => void;
  /** Called whenever the tile is opened (also for links). */
  onOpen?: (module: LauncherModule) => void;
  renderLink?: (module: LauncherModule, props: ModuleLinkProps) => ReactNode;
  className?: string;
}) {
  const tokens = tokensOf(query);
  const [brokenPicture, setBrokenPicture] = useState<string>();
  const picture = m.picture && m.picture !== brokenPicture ? m.picture : undefined;
  const ModuleIcon = m.icon;
  const enabled = !m.disabled;
  const style = { "--tone": toneOf(m.tone ?? tone, m.name) } as CSSProperties;
  const matchedKeyword = tokens.length ? hiddenMatch(m, tokens) : undefined;
  const hasCount = m.count !== undefined && m.count > 0;

  const tileClass = cn(
    "relative flex h-full w-full min-w-0 rounded-lg border text-left outline-none",
    "transition-[border-color,box-shadow,background-color] duration-(--duration-base) ease-(--ease-out)",
    layouts.tile[layout],
    onFavoriteChange && layouts.starred[layout],
    variant === "card"
      ? "border-(--card-border-color) bg-(--card-bg) shadow-(--card-shadow)"
      : "border-transparent bg-transparent",
    enabled
      ? [
          "cursor-pointer focus-visible:border-(--focus-ring) focus-visible:shadow-(--focus-shadow-bordered)",
          variant === "card"
            ? "hover:border-[color-mix(in_oklab,var(--tone)_50%,var(--border-default))] hover:shadow-(--shadow-sm) active:bg-(--surface-sunken)"
            : "hover:bg-(--surface-hover) active:bg-(--surface-active)",
        ]
      : variant === "card"
        ? "cursor-not-allowed bg-(--surface-sunken) shadow-none"
        : "cursor-not-allowed opacity-70",
  );

  const plate = (
    <span
      aria-hidden
      className={cn(
        "grid shrink-0 place-items-center transition-[background-color,color,box-shadow] duration-(--duration-base) ease-(--ease-out)",
        layouts.plate[layout],
        picture
          ? [
              // Most pictures are drawn for a white page and would sink into a dark plate: it stays light in the dark.
              "bg-(--surface-muted) shadow-[inset_0_0_0_1px_var(--border-subtle)] dark:bg-foreground dark:shadow-none",
              !enabled && "opacity-50 grayscale",
            ]
          : enabled
            ? [
                "bg-[color-mix(in_oklab,var(--tone)_13%,var(--surface-card))] text-[color-mix(in_oklab,var(--tone)_78%,var(--text-strong))]",
                "shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--tone)_20%,transparent)]",
                "group-hover/tile:bg-(--tone) group-hover/tile:text-white group-hover/tile:shadow-none",
                "group-has-[[data-module-action]:focus-visible]/tile:bg-(--tone) group-has-[[data-module-action]:focus-visible]/tile:text-white",
              ]
            : "bg-(--surface-muted) text-muted-foreground",
      )}
    >
      {picture ? (
        <img
          src={picture}
          alt=""
          loading="lazy"
          decoding="async"
          draggable={false}
          onError={() => setBrokenPicture(picture)}
          className="object-contain"
        />
      ) : (
        <ModuleIcon strokeWidth={1.75} />
      )}
    </span>
  );

  const body = (
    <>
      {hasCount ? (
        <BadgeAnchor
          count={m.count}
          variant="default"
          label={` ${m.countLabel ?? "bekleyen iş"}`}
          className={cn("shrink-0", layouts.corner[layout])}
        >
          {plate}
        </BadgeAnchor>
      ) : (
        plate
      )}
      <span className={cn("grid min-w-0 flex-1 gap-0.5 self-stretch", layouts.text[layout])}>
        <span className="flex min-w-0 items-center gap-1.5">
          <span
            className={cn(
              "truncate font-semibold text-md",
              enabled ? "text-strong" : "text-muted-foreground",
            )}
          >
            <Highlighted text={m.name} tokens={tokens} />
          </span>
          {m.external ? (
            <>
              <ArrowUpRightIcon aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />
              <span className="sr-only">(yeni sekmede açılır)</span>
            </>
          ) : null}
          {typeof m.badge === "string" ? (
            <Badge variant="brand" size="sm" className="shrink-0">
              {m.badge}
            </Badge>
          ) : (
            m.badge
          )}
        </span>
        {m.description ? (
          <span className={cn("text-muted-foreground text-sm leading-snug", layouts.description[layout])}>
            <Highlighted text={m.description} tokens={tokens} />
          </span>
        ) : null}
        {matchedKeyword ? (
          <span className="truncate text-muted-foreground text-xs">
            Eşleşen terim: <Highlighted text={matchedKeyword} tokens={tokens} />
          </span>
        ) : null}
        {m.note ? <span className="line-clamp-2 pt-0.5 text-muted-foreground text-xs">{m.note}</span> : null}
      </span>
      {hasCount ? (
        <span
          className={cn(
            "mt-auto items-center gap-1.5 rounded-full py-0.5 pr-2.5 pl-2 text-xs",
            "bg-[color-mix(in_oklab,var(--tone)_10%,var(--surface-card))] text-[color-mix(in_oklab,var(--tone)_75%,var(--text-strong))]",
            layouts.footer[layout],
          )}
        >
          <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-(--tone) forced-color-adjust-none" />
          <span>
            <span className="tabular font-semibold">{m.count?.toLocaleString("tr")}</span>{" "}
            {m.countLabel ?? "bekleyen iş"}
          </span>
        </span>
      ) : null}
    </>
  );

  let action: ReactNode;
  if (!enabled) {
    action = <div className={tileClass}>{body}</div>;
  } else {
    const props: ModuleLinkProps = {
      className: tileClass,
      children: body,
      onClick: () => onOpen?.(m),
      "data-module-action": "",
    };
    if (renderLink && m.href) action = renderLink(m, props);
    else if (m.href)
      action = (
        <a
          href={m.href}
          target={m.external ? "_blank" : undefined}
          rel={m.external ? "noreferrer" : undefined}
          {...props}
        />
      );
    else action = <button type="button" {...props} />;
  }

  return (
    <li
      data-slot="module-tile"
      data-disabled={m.disabled || undefined}
      style={style}
      className={cn("group/tile relative min-w-0", className)}
    >
      {action}
      {onFavoriteChange ? (
        <button
          type="button"
          aria-pressed={favorite}
          aria-label={
            favorite ? `${m.name}: sık kullanılanlardan çıkar` : `${m.name}: sık kullanılanlara ekle`
          }
          onClick={() => onFavoriteChange(!favorite)}
          className={cn(
            "absolute z-10 grid size-8 place-items-center rounded-md outline-none pointer-coarse:size-10",
            "transition-[opacity,color,background-color] duration-(--duration-fast) hover:bg-(--surface-hover) focus-visible:opacity-100 focus-visible:shadow-(--focus-shadow)",
            layouts.star[layout],
            favorite
              ? "text-(--cat-4)"
              : "text-muted-foreground hover:text-foreground pointer-fine:opacity-0 pointer-fine:group-focus-within/tile:opacity-100 pointer-fine:group-hover/tile:opacity-100",
          )}
        >
          <StarIcon aria-hidden className={cn("size-4", favorite && "fill-current")} />
        </button>
      ) : null}
    </li>
  );
}

/* ------------------------------------------------------------------ grid */

// Inside a launcher the launcher moves focus (across sections), not each grid.
const InLauncher = createContext(false);

function actionsIn(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>("[data-module-action]")];
}

/** The tile in the nearest row above or below, closest horizontally. */
function verticalNeighbour(items: HTMLElement[], from: HTMLElement, down: boolean): HTMLElement | undefined {
  const r = from.getBoundingClientRect();
  const cx = r.left + r.width / 2;
  const rects = items.map((el) => [el, el.getBoundingClientRect()] as const);
  const ahead = rects.filter(([, b]) => (down ? b.top > r.top + 2 : b.top < r.top - 2));
  if (ahead.length === 0) return undefined;
  const tops = ahead.map(([, b]) => b.top);
  const row = down ? Math.min(...tops) : Math.max(...tops);
  let best: HTMLElement | undefined;
  let bestDx = Number.POSITIVE_INFINITY;
  for (const [el, b] of ahead) {
    if (Math.abs(b.top - row) > 2) continue;
    const dx = Math.abs(b.left + b.width / 2 - cx);
    if (dx < bestDx) {
      bestDx = dx;
      best = el;
    }
  }
  return best;
}

/**
 * Arrow keys between tiles: left/right in reading order, up/down to the
 * nearest tile in the row above or below, Home/End to the ends. Returns
 * "top" when ArrowUp has no row above.
 */
function moveBetweenTiles(e: KeyboardEvent<HTMLElement>, root: HTMLElement): "top" | undefined {
  const from = (e.target as HTMLElement).closest<HTMLElement>("[data-module-action]");
  if (!from || !root.contains(from)) return;
  const items = actionsIn(root);
  const i = items.indexOf(from);
  let to: HTMLElement | undefined;
  switch (e.key) {
    case "ArrowRight":
      to = items[i + 1];
      break;
    case "ArrowLeft":
      to = items[i - 1];
      break;
    case "Home":
      to = items[0];
      break;
    case "End":
      to = items.at(-1);
      break;
    case "ArrowDown":
    case "ArrowUp":
      to = verticalNeighbour(items, from, e.key === "ArrowDown");
      if (!to && e.key === "ArrowUp") return "top";
      break;
    default:
      return;
  }
  if (to) {
    e.preventDefault();
    to.focus();
  }
}

/**
 * A responsive grid of ModuleTile: as many 16rem+ columns as fit; tiles
 * become cards from 36rem. Arrow keys move between its tiles.
 */
export function ModuleGrid({
  className,
  label,
  children,
}: {
  className?: string;
  /** Accessible name of the list. */
  label?: string;
  children: ReactNode;
}) {
  const inLauncher = useContext(InLauncher);
  return (
    <ul
      data-slot="module-grid"
      aria-label={label}
      onKeyDown={inLauncher ? undefined : (e) => moveBetweenTiles(e, e.currentTarget)}
      className={cn(
        "@container/modules grid grid-cols-[repeat(auto-fill,minmax(min(100%,16rem),1fr))] gap-3",
        className,
      )}
    >
      {children}
    </ul>
  );
}

/* -------------------------------------------------------------- launcher */

/**
 * A named group of tiles: a heading with an optional count, a short text that says what belongs here, and below it a
 * ModuleGrid, or anything else, such as a hint while the group is empty. The launcher shows its groups with it.
 */
export function ModuleGroup({
  title,
  description,
  count,
  marker,
  headingClassName,
  className,
  children,
}: {
  title: ReactNode;
  /** One sentence under the title. */
  description?: ReactNode;
  count?: number;
  /** A small mark before the title: the group's colour, a star, an icon. */
  marker?: ReactNode;
  headingClassName?: string;
  className?: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section data-slot="module-group" aria-labelledby={id} className={cn("grid min-w-0 gap-3", className)}>
      <div className={cn("grid gap-0.5", headingClassName)}>
        <h2 id={id} className="flex items-center gap-2 font-semibold text-sm text-strong">
          {marker}
          {title}
          {count !== undefined ? (
            <span className="font-normal text-muted-foreground text-xs tabular">
              {count.toLocaleString("tr")}
            </span>
          ) : null}
        </h2>
        {description ? <p className="text-muted-foreground text-sm">{description}</p> : null}
      </div>
      {children}
    </section>
  );
}

const ALL = "__all";
const OTHER = "__other";

/** One list for every render: with a new one the modules would be searched again each time. */
const noGroups: readonly LauncherGroup[] = [];

/**
 * The searchable module screen: a search box, group chips, favourites and
 * one section per group (in `groups` order; modules without a known group
 * last, under `otherLabel`). While searching, one ranked list.
 */
export function ModuleLauncher({
  modules,
  groups = noGroups,
  favorites,
  onFavoritesChange,
  onOpen,
  renderLink,
  query: controlledQuery,
  onQueryChange,
  layout = "auto",
  variant = "card",
  showGroupFilter = true,
  autoFocus = false,
  shortcut = "/",
  placeholder = "Uygulama ara",
  favoritesLabel = "Sık kullanılanlar",
  favoritesHint = "Sık açtığınız uygulamaları yıldızına basarak buraya sabitleyin.",
  allLabel = "Tümü",
  otherLabel = "Diğer",
  className,
}: {
  modules: readonly LauncherModule[];
  groups?: readonly LauncherGroup[];
  /** Ids of favourite modules, shown first in this order. */
  favorites?: readonly string[];
  /** Enables the stars; receives the new list of ids. */
  onFavoritesChange?: (ids: string[]) => void;
  onOpen?: (module: LauncherModule) => void;
  /** Renders router links; spread the props on the link. */
  renderLink?: (module: LauncherModule, props: ModuleLinkProps) => ReactNode;
  /** Controlled search text. */
  query?: string;
  onQueryChange?: (query: string) => void;
  layout?: Layout;
  /** Tile look; "ghost" suits a popover. */
  variant?: Variant;
  /** Chips to narrow to one group (shown with two or more groups). */
  showGroupFilter?: boolean;
  autoFocus?: boolean;
  /** A key that focuses the search from anywhere on the page; false for none. */
  shortcut?: string | false;
  placeholder?: string;
  favoritesLabel?: string;
  favoritesHint?: string | false;
  allLabel?: string;
  otherLabel?: string;
  className?: string;
}) {
  const [ownQuery, setOwnQuery] = useState("");
  const query = controlledQuery ?? ownQuery;
  const setQuery = (q: string) => {
    if (controlledQuery === undefined) setOwnQuery(q);
    onQueryChange?.(q);
  };
  const [group, setGroup] = useState(ALL);
  const root = useRef<HTMLDivElement>(null);
  const searchBox = useRef<HTMLDivElement>(null);
  const focusSearch = () => searchBox.current?.querySelector("input")?.focus();

  const focusBox = useCallback(() => searchBox.current?.querySelector("input")?.focus(), []);
  useShortcutFocus(shortcut || undefined, focusBox);

  const searching = tokensOf(query).length > 0;
  const matched = useMemo(() => searchModules(modules, query, groups), [modules, query, groups]);
  const known = new Set(groups.map((g) => g.id));
  const groupOf = (m: LauncherModule) => (m.group && known.has(m.group) ? m.group : OTHER);
  const toneOfGroup = new Map(groups.map((g) => [g.id, g.tone]));
  const sections: LauncherGroup[] = [...groups];
  if (modules.some((m) => groupOf(m) === OTHER)) sections.push({ id: OTHER, label: otherLabel });

  const counts = new Map<string, number>();
  for (const m of matched) counts.set(groupOf(m), (counts.get(groupOf(m)) ?? 0) + 1);
  const visible = group === ALL ? matched : matched.filter((m) => groupOf(m) === group);

  const favoriteSet = new Set(favorites ?? []);
  const byId = new Map(modules.map((m) => [m.id, m]));
  const favoriteModules = (favorites ?? []).flatMap((id) => byId.get(id) ?? []);
  const toggleFavorite = (id: string, on: boolean) => {
    const list = (favorites ?? []).filter((f) => f !== id);
    onFavoritesChange?.(on ? [...list, id] : list);
  };

  const tile = (m: LauncherModule) => (
    <ModuleTile
      key={m.id}
      module={m}
      query={query}
      tone={m.group ? toneOfGroup.get(m.group) : undefined}
      layout={layout}
      variant={variant}
      favorite={favoriteSet.has(m.id)}
      onFavoriteChange={onFavoritesChange ? (on) => toggleFavorite(m.id, on) : undefined}
      onOpen={onOpen}
      renderLink={renderLink}
    />
  );

  const onSearchKey = (e: KeyboardEvent<HTMLInputElement>) => {
    const items = root.current ? actionsIn(root.current) : [];
    if (e.key === "ArrowDown" && items[0]) {
      e.preventDefault();
      items[0].focus();
    } else if (e.key === "Enter" && searching && items[0]) {
      e.preventDefault();
      items[0].click();
    }
  };

  const onRootKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const onTile = (e.target as HTMLElement).closest("[data-module-action]");
    if (!onTile) return;
    if (e.key === "Escape") {
      e.preventDefault();
      focusSearch();
      return;
    }
    if (moveBetweenTiles(e, e.currentTarget) === "top") {
      e.preventDefault();
      focusSearch();
    }
  };

  const showChips = showGroupFilter && sections.length > 1;
  // Ghost tiles are menu rows: tighter, with headings over their icons.
  const gridClass = variant === "ghost" ? "gap-1" : undefined;
  const headingClass = variant === "ghost" ? "px-3" : undefined;
  const hiddenElsewhere = group !== ALL ? matched.length - visible.length : 0;

  let content: ReactNode;
  if (visible.length === 0) {
    content = (
      <div className="flex flex-col items-center gap-2.5 rounded-lg border border-dashed bg-(--card-bg) px-6 py-12 text-center">
        <span className="mb-0.5 grid size-12 place-items-center rounded-lg bg-(--surface-muted) text-muted-foreground">
          <SearchXIcon aria-hidden className="size-6" strokeWidth={1.75} />
        </span>
        <p className="font-semibold text-md text-strong">
          {searching ? `“${query.trim()}” ile eşleşen uygulama yok` : "Bu grupta uygulama yok"}
        </p>
        <p className="max-w-sm text-muted-foreground text-sm">
          {hiddenElsewhere > 0
            ? `Diğer gruplarda ${hiddenElsewhere.toLocaleString("tr")} sonuç var.`
            : "Başka bir kelimeyle ya da daha kısa yazarak deneyin."}
        </p>
        <div className="flex flex-wrap justify-center gap-2 pt-1">
          {hiddenElsewhere > 0 ? (
            <Button size="sm" onClick={() => setGroup(ALL)}>
              Tüm gruplarda göster
            </Button>
          ) : null}
          {searching ? (
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setQuery("");
                focusSearch();
              }}
            >
              Aramayı temizle
            </Button>
          ) : null}
        </div>
      </div>
    );
  } else if (searching) {
    content = (
      <ModuleGroup headingClassName={headingClass} title={`${visible.length.toLocaleString("tr")} sonuç`}>
        <ModuleGrid className={gridClass} label="Arama sonuçları">
          {visible.map(tile)}
        </ModuleGrid>
      </ModuleGroup>
    );
  } else {
    const showFavorites =
      group === ALL && (favoriteModules.length > 0 || (onFavoritesChange && favoritesHint));
    content = (
      <>
        {showFavorites ? (
          <ModuleGroup
            headingClassName={headingClass}
            title={favoritesLabel}
            count={favoriteModules.length || undefined}
            marker={<StarIcon aria-hidden className="size-3.5 fill-current text-(--cat-4)" />}
          >
            {favoriteModules.length > 0 ? (
              <ModuleGrid className={gridClass} label={favoritesLabel}>
                {favoriteModules.map(tile)}
              </ModuleGrid>
            ) : (
              <p className="flex items-center gap-2.5 rounded-lg border border-dashed px-4 py-3 text-muted-foreground text-sm">
                <StarIcon aria-hidden className="size-4 shrink-0" />
                {favoritesHint}
              </p>
            )}
          </ModuleGroup>
        ) : null}
        {sections.map((g) => {
          const list = visible.filter((m) => groupOf(m) === g.id);
          if (list.length === 0) return null;
          return (
            <ModuleGroup
              headingClassName={headingClass}
              key={g.id}
              title={g.label}
              count={list.length}
              marker={
                g.tone !== undefined ? (
                  <span
                    aria-hidden
                    className="size-2.5 shrink-0 rounded-[3px] bg-(--tone) forced-color-adjust-none"
                    style={{ "--tone": toneOf(g.tone, g.label) } as CSSProperties}
                  />
                ) : undefined
              }
            >
              <ModuleGrid className={gridClass} label={g.label}>
                {list.map(tile)}
              </ModuleGrid>
            </ModuleGroup>
          );
        })}
      </>
    );
  }

  return (
    <InLauncher.Provider value={true}>
      {/* biome-ignore lint/a11y/noStaticElementInteractions: delegates arrow keys and Escape from the tiles inside. */}
      <div
        ref={root}
        data-slot="module-launcher"
        onKeyDown={onRootKey}
        className={cn("grid min-w-0 content-start gap-7", className)}
      >
        <div className="grid min-w-0 gap-3">
          <div ref={searchBox} className="min-w-0 max-w-2xl">
            <SearchInput
              value={query}
              onValueChange={setQuery}
              onKeyDown={onSearchKey}
              placeholder={placeholder}
              aria-label={placeholder}
              shortcut={shortcut || undefined}
              autoFocus={autoFocus}
              className="h-11 rounded-lg shadow-(--shadow-xs) md:h-11 [&_input]:md:text-base"
            />
          </div>
          {showChips ? (
            <FilterChipGroup
              type="single"
              value={group}
              onValueChange={(v) => setGroup(v || ALL)}
              aria-label="Gruplar"
              className="relative -mx-1 min-w-0 flex-nowrap overflow-x-auto px-1 py-0.5 [scrollbar-width:none] max-sm:pr-6 max-sm:[mask-image:linear-gradient(to_right,black_calc(100%-1.5rem),transparent)] sm:flex-wrap"
            >
              <FilterChipItem value={ALL} count={matched.length}>
                {allLabel}
              </FilterChipItem>
              {sections.map((g) => {
                const n = counts.get(g.id) ?? 0;
                return (
                  <FilterChipItem key={g.id} value={g.id} count={n} disabled={n === 0 && group !== g.id}>
                    {g.label}
                  </FilterChipItem>
                );
              })}
            </FilterChipGroup>
          ) : null}
        </div>
        {content}
        <p className="sr-only" aria-live="polite">
          {searching ? `${visible.length.toLocaleString("tr")} uygulama bulundu` : ""}
        </p>
      </div>
    </InLauncher.Provider>
  );
}
