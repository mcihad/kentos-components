import {
  ArrowDownAZIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  EllipsisVerticalIcon,
  InfoIcon,
  LayoutListIcon,
} from "lucide-react";
import {
  type ComponentType,
  createContext,
  type KeyboardEvent,
  memo,
  type ReactNode,
  type Ref,
  useCallback,
  useContext,
  useId,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  type InspectorEntry,
  type InspectorGroup,
  type InspectorView,
  inspectorSections,
  searchProperties,
} from "../lib/inspector";
import { startPointerDrag } from "../lib/pointer-drag";
import { cn } from "../lib/utils";
import { type KitSay, sayTurkish, useKitWords } from "../lib/words";
import { ActionMenu, type MenuEntry } from "./action-menu";
import { SearchInput } from "./input-group";
import { MarkedText } from "./marked-text";

/*
 * The properties of whatever is selected on a drawing, a form or a map, as
 * a list of names and cells: headings that fold, what is offered first on top,
 * a search, the alphabetical view, parts of a property under it, and a line
 * below that explains the one in hand. It knows nothing of the thing itself:
 * the application gives each property its name and its editor, which is one of
 * `inspector-fields` or its own, and hears of a change from that editor.
 *
 *   <ObjectInspector
 *     label="Özellikler" storageKey="plan.inspector" groups={groups}
 *     properties={[{ id: "width", label: "Genişlik", group: "layout", modified: true,
 *       editor: () => <InspectorNumber value={width} unit="mm" onValueChange={setWidth} /> }]}
 *   />
 *
 * Tab goes from cell to cell, Ctrl with the up and down arrows from one row to
 * the next whatever the cell does with the arrows itself.
 */

/** A small button between a property and its menu: the value comes from a formula, a style, a link. */
export type InspectorMarker = {
  icon: ComponentType<{ className?: string }>;
  label: string;
  /** Drawn in colour: it is in use. */
  active?: boolean;
  onSelect: () => void;
};

/** One property: its name, what explains it, and its cell. */
export type InspectorProperty = Omit<InspectorEntry, "children"> & {
  description?: ReactNode;
  /** Somebody decided its value; one that has its starting value is written lighter. */
  modified?: boolean;
  /** The cell. A function is called only while the row is on the screen. */
  editor?: ReactNode | (() => ReactNode);
  children?: readonly InspectorProperty[];
  marker?: InspectorMarker;
  /** The row's menu: back to the starting value, copy, pin. Asked for when it opens. */
  menu?: () => MenuEntry[];
};

/** What an application may ask of an inspector. */
export type ObjectInspectorHandle = {
  /** Shows a property, opening what hides it, and puts the caret into its cell. */
  focusProperty: (id: string) => void;
};

type Remembered = {
  view: InspectorView;
  /** The width of the names in percent. */
  names: number;
  folded: string[];
  /** Those of `foldedAtFirst` that somebody opened. */
  opened: string[];
  explain: boolean;
};

/** The width of the names in percent until somebody moves their edge. */
const NAMES = 42;

function read(key: string | undefined, start: Remembered): Remembered {
  if (!key) return start;
  try {
    const kept: unknown = JSON.parse(localStorage.getItem(key) ?? "null");
    return kept && typeof kept === "object" ? { ...start, ...kept } : start;
  } catch {
    return start;
  }
}

/** The row a cell is in, for editors of an application's own: the id of the name that labels them. */
const Row = createContext<{ labelId: string } | null>(null);

/** The words of the cells of `inspector-fields` that belong to no single property. */
export type InspectorCellLabels = {
  /** The things selected do not agree. */
  mixed: string;
  loading: string;
  openList: string;
  noChoices: string;
  edit: string;
  opacity: string;
  transparent: string;
  family: string;
  size: string;
  bold: string;
  italic: string;
  underline: string;
  strikeout: string;
  left: string;
  top: string;
  right: string;
  bottom: string;
  /** The button of a box that draws all four lines, and the one that keeps its four spaces alike. */
  allEdges: string;
  sameEdges: string;
  /** Where a text stands in its box, with `top`, `bottom`, `left` and `right`. */
  middle: string;
  center: string;
  justify: string;
  /** The language of these words, for the ones that follow another in small letters. */
  locale: string;
};

const labelsIn = (say: KitSay): InspectorCellLabels => ({
  mixed: say("Karışık"),
  loading: say("Yükleniyor…"),
  openList: say("Listeyi aç"),
  noChoices: say("Seçenek yok."),
  edit: say("Düzenle"),
  opacity: say("Opaklık"),
  transparent: say("Saydam"),
  family: say("Yazı ailesi"),
  size: say("Boyut"),
  bold: say("Kalın"),
  italic: say("Eğik"),
  underline: say("Altı çizili"),
  strikeout: say("Üstü çizili"),
  left: say("Sol"),
  top: say("Üst"),
  right: say("Sağ"),
  bottom: say("Alt"),
  allEdges: say("Tümü"),
  sameEdges: say("Dört kenar birlikte"),
  middle: say("Orta"),
  center: say("Orta"),
  justify: say("İki yana yaslı"),
  locale: say("tr-TR"),
});
export const inspectorCellLabels = labelsIn(sayTurkish);

const CellLabels = createContext<InspectorCellLabels | null>(null);

/** The words of the cells: the inspector's own set, or those of the application's language. */
export function useInspectorCellLabels(): InspectorCellLabels {
  const own = useContext(CellLabels);
  const say = useKitWords();
  return useMemo(() => own ?? labelsIn(say), [own, say]);
}

/** The id of the name beside a cell: give it to a control of your own as `aria-labelledby`. */
export function useInspectorLabel(): string | undefined {
  return useContext(Row)?.labelId;
}

/** Names and cells for the properties of what is selected. */
export function ObjectInspector({
  properties,
  groups,
  label,
  header,
  storageKey,
  foldedAtFirst = [],
  explainAtFirst = true,
  searchPlaceholder = "Özellik ara",
  favoritesLabel = "Sık kullanılanlar",
  emptyText = "Gösterilecek özellik yok.",
  noMatchText = "Eşleşen özellik yok.",
  groupedLabel = "Kategorilere göre",
  alphabeticalLabel = "Alfabetik",
  explainLabel = "Açıklamayı göster",
  explainHint = "Açıklamasını okumak için bir özellik seçin.",
  menuLabel = "Özellik menüsü",
  resizeLabel = "Ad sütununu boyutlandır",
  cellLabels,
  ref,
  className,
}: {
  properties: readonly InspectorProperty[];
  groups: readonly InspectorGroup[];
  /** Accessible name of the list. */
  label: string;
  /** Above the search: what is selected. */
  header?: ReactNode;
  /** Remembers the view, the width of the names and what is folded in the browser. */
  storageKey?: string;
  /**
   * Groups that are folded until somebody opens them, wherever there are favourites above them: with only those open there
   * is little to read. A thing without any shows all it has.
   */
  foldedAtFirst?: readonly string[];
  /** Whether the help area is there before anybody chose. */
  explainAtFirst?: boolean;
  searchPlaceholder?: string;
  favoritesLabel?: string;
  emptyText?: ReactNode;
  noMatchText?: ReactNode;
  groupedLabel?: string;
  alphabeticalLabel?: string;
  explainLabel?: string;
  /** In the help area while no property is in hand. */
  explainHint?: string;
  menuLabel?: string;
  resizeLabel?: string;
  /** The words of the cells, for an application in another language. */
  cellLabels?: Partial<InspectorCellLabels>;
  ref?: Ref<ObjectInspectorHandle>;
  className?: string;
}) {
  const outer = useInspectorCellLabels();
  const words = useMemo(() => ({ ...outer, ...cellLabels }), [outer, cellLabels]);
  const [kept, setKept] = useState(() =>
    read(storageKey, { view: "grouped", names: NAMES, folded: [], opened: [], explain: explainAtFirst }),
  );
  const [query, setQuery] = useState("");
  const [current, setCurrent] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set());
  const box = useRef<HTMLDivElement>(null);

  const keep = useCallback(
    (change: Partial<Remembered>) =>
      setKept((before) => {
        const next = { ...before, ...change };
        if (storageKey) {
          try {
            localStorage.setItem(storageKey, JSON.stringify(next));
          } catch {
            // Not remembered; still applied.
          }
        }
        return next;
      }),
    [storageKey],
  );

  const searching = query.trim() !== "";
  const sections = useMemo(
    () => inspectorSections(searchProperties(properties, query), groups, { view: kept.view, favoritesLabel }),
    [properties, query, groups, kept.view, favoritesLabel],
  );

  const favored = properties.some((one) => one.favorite);
  const isFolded = (group: string) =>
    kept.folded.includes(group) || (favored && foldedAtFirst.includes(group) && !kept.opened.includes(group));
  const fold = (group: string, on: boolean) => {
    const [folded, opened] = [kept.folded, kept.opened].map((list) => list.filter((one) => one !== group));
    keep(
      on ? { folded: [...(folded ?? []), group], opened } : { folded, opened: [...(opened ?? []), group] },
    );
  };

  const cellOf = (id: string) =>
    box.current?.querySelector<HTMLElement>(`[data-property="${CSS.escape(id)}"]`);
  const enter = (row: HTMLElement | null | undefined) => {
    const cell = row?.querySelector<HTMLElement>(
      '[data-slot="inspector-cell"] :is(input, textarea, select, button):not([disabled])',
    );
    cell?.focus();
    if (cell instanceof HTMLInputElement && cell.type === "text") cell.select();
  };

  useImperativeHandle(ref, () => ({
    focusProperty: (id) => {
      const parent = properties.find((one) => one.children?.some((part) => part.id === id));
      const top = properties.find((one) => one.id === id) ?? parent;
      setQuery("");
      if (parent) setOpen((before) => new Set([...before, parent.id]));
      if (top?.group && !top.favorite && isFolded(top.group)) fold(top.group, false);
      setCurrent(id);
      // After the row is there.
      requestAnimationFrame(() => {
        const row = cellOf(id);
        row?.scrollIntoView({ block: "nearest" });
        enter(row);
      });
    },
  }));

  const find = (list: readonly InspectorProperty[]): InspectorProperty | undefined => {
    for (const one of list) {
      if (one.id === current) return one;
      const part = find(one.children ?? []);
      if (part) return part;
    }
    return undefined;
  };
  const explained = find(properties);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!(e.ctrlKey || e.metaKey) || (e.key !== "ArrowDown" && e.key !== "ArrowUp")) return;
    const rows = [...(box.current?.querySelectorAll<HTMLElement>("[data-property]") ?? [])];
    const at = rows.findIndex((row) => row.contains(document.activeElement));
    const next = rows[at + (e.key === "ArrowDown" ? 1 : -1)];
    if (at < 0 || !next) return;
    e.preventDefault();
    next.scrollIntoView({ block: "nearest" });
    enter(next);
  };

  const rows = (list: readonly InspectorProperty[], depth: number): ReactNode =>
    list.map((property) => {
      const parts = property.children ?? [];
      const isOpen = parts.length > 0 && (searching || open.has(property.id));
      return (
        <div key={property.id} role="none">
          <PropertyRow
            property={property}
            depth={depth}
            query={query}
            open={parts.length > 0 ? isOpen : null}
            // The menu of a row is made when somebody comes to it: a hundred closed menus are slow.
            reached={current === property.id || hovered === property.id}
            current={current === property.id}
            menuLabel={menuLabel}
            onReach={setCurrent}
            onHover={setHovered}
            onToggle={(id) =>
              setOpen((before) => {
                const next = new Set(before);
                if (!next.delete(id)) next.add(id);
                return next;
              })
            }
          />
          {isOpen ? rows(parts, depth + 1) : null}
        </div>
      );
    });

  return (
    <CellLabels.Provider value={words}>
      <div data-slot="object-inspector" className={cn("flex min-h-0 min-w-0 flex-1 flex-col", className)}>
        {header}
        <div className="flex shrink-0 items-center gap-1 border-b p-1.5">
          <SearchInput
            value={query}
            onValueChange={setQuery}
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
            className="h-[max(var(--control-h-sm),2.25rem)] min-w-0 flex-1 md:h-(--control-h-sm)"
          />
          <ToolbarToggle
            icon={LayoutListIcon}
            label={groupedLabel}
            pressed={kept.view === "grouped"}
            onPress={() => keep({ view: "grouped" })}
          />
          <ToolbarToggle
            icon={ArrowDownAZIcon}
            label={alphabeticalLabel}
            pressed={kept.view === "alphabetical"}
            onPress={() => keep({ view: "alphabetical" })}
          />
          <ToolbarToggle
            icon={InfoIcon}
            label={explainLabel}
            pressed={kept.explain}
            onPress={() => keep({ explain: !kept.explain })}
            className="max-md:hidden"
          />
        </div>

        <div className="relative min-h-0 flex-1" style={{ "--inspector-names": `${kept.names}%` } as object}>
          {/* biome-ignore lint/a11y/useSemanticElements: a <fieldset> cannot scroll its own rows. */}
          <div
            ref={box}
            role="group"
            aria-label={label}
            data-slot="inspector-rows"
            onKeyDown={onKeyDown}
            onPointerLeave={() => setHovered(null)}
            // A row keeps its own height in a window as well, whose other fields are as tall as those of a form.
            className="absolute inset-0 overflow-y-auto overscroll-contain [--inspector-h:var(--control-h-sm)] [--inspector-r:var(--radius-sm)]"
          >
            {sections.length === 0 ? (
              <p className="px-4 py-8 text-center text-muted-foreground text-sm">
                {searching ? noMatchText : emptyText}
              </p>
            ) : null}
            {sections.map((section) => {
              const folded = !searching && isFolded(section.id);
              return (
                <section key={section.id} aria-label={section.label || undefined}>
                  {section.label ? (
                    <button
                      type="button"
                      aria-expanded={!folded}
                      disabled={searching}
                      onClick={() => fold(section.id, !folded)}
                      className="sticky top-0 z-10 flex h-7 w-full items-center gap-1 border-b bg-(--surface-muted) px-1.5 text-left font-medium text-foreground text-xs outline-none focus-visible:shadow-(--focus-shadow-inset) pointer-coarse:h-10"
                    >
                      <ChevronDownIcon
                        aria-hidden
                        className={cn(
                          "size-3.5 text-muted-foreground transition-transform duration-(--duration-fast)",
                          folded && "-rotate-90",
                        )}
                      />
                      {section.label}
                    </button>
                  ) : null}
                  {folded ? null : rows(section.properties, 0)}
                </section>
              );
            })}
          </div>
          {sections.length > 0 ? (
            <NamesEdge names={kept.names} label={resizeLabel} onResize={(names) => keep({ names })} />
          ) : null}
        </div>

        {kept.explain ? (
          <div
            data-slot="inspector-explain"
            aria-live="polite"
            // A phone has no room for it beside the rows.
            className="relative h-20 shrink-0 overflow-y-auto border-t px-3 py-2 max-md:hidden"
          >
            {explained ? (
              <>
                <p className="font-medium text-sm text-strong">{explained.label}</p>
                <p className="text-muted-foreground text-xs leading-normal">{explained.description}</p>
              </>
            ) : (
              <p className="text-muted-foreground text-xs leading-normal">{explainHint}</p>
            )}
          </div>
        ) : null}
      </div>
    </CellLabels.Provider>
  );
}

function ToolbarToggle({
  icon: Icon,
  label,
  pressed,
  onPress,
  className,
}: {
  icon: ComponentType<{ className?: string }>;
  label: string;
  pressed: boolean;
  onPress: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      onClick={onPress}
      className={cn(
        "grid size-(--control-h-sm) shrink-0 place-items-center rounded-sm text-muted-foreground outline-none transition-colors duration-(--duration-fast) hover:bg-(--surface-hover) hover:text-foreground focus-visible:shadow-(--focus-shadow) max-md:size-9",
        pressed && "bg-(--surface-brand-subtle) text-(--text-brand) hover:bg-(--surface-brand-subtle)",
        className,
      )}
    >
      <Icon className="size-4" />
    </button>
  );
}

const PropertyRow = memo(function PropertyRow({
  property,
  depth,
  query,
  open,
  reached,
  current,
  menuLabel,
  onReach,
  onHover,
  onToggle,
}: {
  property: InspectorProperty;
  depth: number;
  query: string;
  /** Null for a property without parts. */
  open: boolean | null;
  reached: boolean;
  current: boolean;
  menuLabel: string;
  onReach: (id: string) => void;
  onHover: (id: string) => void;
  onToggle: (id: string) => void;
}) {
  const labelId = useId();
  const { marker } = property;
  const row = useRef<HTMLDivElement>(null);
  const name = <MarkedText text={property.label} query={query} />;
  const nameClass = cn(
    "min-w-0 truncate",
    property.modified ? "font-medium text-strong" : "text-muted-foreground",
  );
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: the row only notes that somebody is in it; its controls do the rest.
    <div
      ref={row}
      data-property={property.id}
      data-slot="inspector-row"
      onFocus={() => onReach(property.id)}
      onPointerEnter={() => onHover(property.id)}
      className={cn(
        "grid min-h-(--control-h-sm) grid-cols-[var(--inspector-names)_1fr] items-stretch border-b border-(--border-subtle) text-sm max-md:min-h-10",
        current && "bg-(--surface-hover)",
      )}
    >
      <div
        style={{ paddingLeft: `${depth * 0.875 + 0.25}rem` }}
        className="flex min-w-0 items-center gap-0.5 pr-2"
      >
        {open === null ? (
          <span aria-hidden className="w-5 shrink-0" />
        ) : (
          <button
            type="button"
            aria-expanded={open}
            aria-label={property.label}
            onClick={() => onToggle(property.id)}
            className="relative grid size-5 shrink-0 place-items-center rounded-sm text-muted-foreground outline-none after:absolute after:content-[''] hover:bg-(--surface-active) focus-visible:shadow-(--focus-shadow) pointer-coarse:after:-inset-2.5"
          >
            <ChevronRightIcon
              aria-hidden
              className={cn("size-3.5 transition-transform duration-(--duration-fast)", open && "rotate-90")}
            />
          </button>
        )}
        {/* biome-ignore lint/a11y/noStaticElementInteractions: a press on the name goes to the cell, as a <label> does. */}
        {/* biome-ignore lint/a11y/useKeyWithClickEvents: the keyboard reaches the cell itself. */}
        <span
          id={labelId}
          title={property.label}
          className={nameClass}
          onClick={() => {
            onReach(property.id);
            row.current
              ?.querySelector<HTMLElement>(
                '[data-slot="inspector-cell"] :is(input, textarea, button):not([disabled])',
              )
              ?.focus();
          }}
        >
          {name}
        </span>
      </div>
      <div className="flex min-w-0 items-center border-(--border-subtle) border-l">
        <div data-slot="inspector-cell" className="flex min-w-0 flex-1 items-center">
          <Row.Provider value={{ labelId }}>
            {typeof property.editor === "function" ? property.editor() : property.editor}
          </Row.Provider>
        </div>
        {marker && (marker.active || reached) ? (
          <button
            type="button"
            aria-label={`${property.label}: ${marker.label}`}
            title={marker.label}
            aria-pressed={!!marker.active}
            onClick={marker.onSelect}
            className={cn(
              "grid size-6 shrink-0 place-items-center rounded-sm text-muted-foreground outline-none hover:bg-(--surface-active) hover:text-foreground focus-visible:shadow-(--focus-shadow) pointer-coarse:size-9",
              marker.active && "text-(--text-brand)",
            )}
          >
            <marker.icon className="size-3.5" />
          </button>
        ) : null}
        {property.menu ? (
          reached ? (
            <ActionMenu title={property.label} entries={property.menu()}>
              <button
                type="button"
                aria-label={`${property.label}: ${menuLabel}`}
                className="mr-0.5 grid size-6 shrink-0 place-items-center rounded-sm text-muted-foreground outline-none hover:bg-(--surface-active) hover:text-foreground focus-visible:shadow-(--focus-shadow) pointer-coarse:size-9"
              >
                <EllipsisVerticalIcon aria-hidden className="size-3.5" />
              </button>
            </ActionMenu>
          ) : (
            <span aria-hidden className="mr-0.5 w-6 shrink-0 pointer-coarse:w-9" />
          )
        ) : null}
      </div>
    </div>
  );
});

/** The line between the names and the cells, over the rows: drag it, or move it with the arrow keys. */
function NamesEdge({
  names,
  label,
  onResize,
}: {
  names: number;
  label: string;
  onResize: (names: number) => void;
}) {
  const clamp = (value: number) => Math.round(Math.max(22, Math.min(70, value)));
  return (
    // biome-ignore lint/a11y/useSemanticElements: an <hr> cannot be focused or dragged.
    <div
      role="separator"
      tabIndex={0}
      aria-orientation="vertical"
      aria-label={label}
      aria-valuemin={22}
      aria-valuemax={70}
      aria-valuenow={names}
      data-slot="inspector-names-edge"
      style={{ left: `${names}%` }}
      onPointerDown={(e) => {
        const width = e.currentTarget.parentElement?.getBoundingClientRect().width ?? 0;
        if (e.button !== 0 || width === 0) return;
        startPointerDrag(e, {
          threshold: 1,
          cursor: "col-resize",
          onMove: (step) => onResize(clamp(names + (step.dx / width) * 100)),
          onCancel: () => onResize(names),
        });
      }}
      onDoubleClick={() => onResize(NAMES)}
      onKeyDown={(e) => {
        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
        e.preventDefault();
        onResize(clamp(names + (e.key === "ArrowRight" ? 2 : -2)));
      }}
      className="absolute inset-y-0 z-20 -ml-1 w-2 cursor-col-resize touch-none outline-none after:absolute after:inset-y-0 after:left-1/2 after:w-px after:bg-transparent after:transition-colors hover:after:bg-(--border-brand) focus-visible:after:bg-(--border-brand) pointer-coarse:hidden"
    />
  );
}
