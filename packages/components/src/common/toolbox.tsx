import { ChevronDownIcon } from "lucide-react";
import { type ComponentType, type KeyboardEvent, type ReactNode, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePortalContainer } from "../lib/fullscreen";
import { startPointerDrag } from "../lib/pointer-drag";
import { matchesQuery } from "../lib/search";
import { cn } from "../lib/utils";
import { useKitWords } from "../lib/words";
import { Popover, PopoverAnchor, PopoverContent } from "../ui/popover";

/*
 * The box of things that can be put on a drawing: the controls of a form, the
 * symbols of a plan. A press arms a tool, so the next press on the drawing puts
 * it there; a double press (or Enter) adds it where the application thinks
 * best; and a tool can be dragged out of the box to its place. A tool that has
 * to ask something first, such as a table how large it is, brings a `panel`: a
 * press opens it beside the tool. One tab stop: the arrow keys walk through
 * the tools. With `foldable` groups the ones used every day stand open and the
 * rest are a press away; a search looks into all of them. Names longer than
 * those of tools, such as the columns of a table, stand one under the other
 * with `layout="list"`; without `onArmedChange` a press arms nothing.
 *
 *   <Toolbox label="Araç kutusu" groups={groups} armed={tool} onArmedChange={setTool} onAdd={add}
 *     onDrag={(tool, step) => (step.phase === "end" ? drop(tool, step.x, step.y) : preview(step))} />
 */

export type ToolboxItem = {
  id: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
  /** What it is for, as its tooltip. */
  description?: string;
  /** Extra words the search matches. */
  keywords?: readonly string[];
  /** What it asks before it is used; a press opens this and arms nothing. It can still be dragged. */
  panel?: (close: () => void) => ReactNode;
  disabled?: boolean;
};

export type ToolboxGroup = {
  id: string;
  /** Empty for a group that needs no heading. */
  label: string;
  items: readonly ToolboxItem[];
  /** Its heading opens and closes it; it begins closed. */
  foldable?: boolean;
};

/** Where a tool that is being dragged out of the box is, from the corner of the window. */
export type ToolboxDrag = {
  phase: "move" | "end" | "cancel";
  x: number;
  y: number;
  /** Alt is held: put it down without lining it up. */
  altKey: boolean;
};

function readOpen(key: string | undefined): string[] {
  if (!key) return [];
  try {
    const kept: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(kept) ? kept.filter((one) => typeof one === "string") : [];
  } catch {
    return [];
  }
}

/** A box of tools in groups: press to arm, double press to add, drag to place. */
export function Toolbox({
  groups,
  label,
  layout = "grid",
  armed = null,
  onArmedChange,
  onAdd,
  onDrag,
  query = "",
  emptyText: ownEmptyText,
  storageKey,
  className,
}: {
  groups: readonly ToolboxGroup[];
  /** Accessible name of the box. */
  label: string;
  /** Side by side as far as there is room, or one under the other. */
  layout?: "grid" | "list";
  /** The tool the next press on the drawing uses. */
  armed?: string | null;
  onArmedChange?: (id: string | null) => void;
  /** A double press or Enter. */
  onAdd: (item: ToolboxItem) => void;
  /**
   * The tool is on its way to the drawing. Answers `true` where the drawing shows the tool itself: its name does not
   * follow the pointer there.
   */
  onDrag?: (item: ToolboxItem, step: ToolboxDrag) => unknown;
  /** Shows only the tools that match. */
  query?: string;
  emptyText?: string;
  /** Remembers in the browser which foldable groups are open. */
  storageKey?: string;
  className?: string;
}) {
  const say = useKitWords();
  const emptyText = ownEmptyText ?? say("Eşleşen araç yok.");
  const [open, setOpen] = useState(() => readOpen(storageKey));
  const searching = query.trim() !== "";
  const isOpen = (group: ToolboxGroup) => !group.foldable || searching || open.includes(group.id);
  const unfold = (id: string) => {
    const next = open.includes(id) ? open.filter((one) => one !== id) : [...open, id];
    setOpen(next);
    if (!storageKey) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // Not remembered; still open.
    }
  };
  const shown = useMemo(
    () =>
      groups
        .map((group) => ({
          ...group,
          items: group.items.filter((item) => matchesQuery(query, item.label, item.keywords)),
        }))
        .filter((group) => group.items.length > 0),
    [groups, query],
  );
  const flat = shown.filter(isOpen).flatMap((group) => group.items);
  const [focused, setFocused] = useState<string | null>(null);
  const stop = flat.some((item) => item.id === focused) ? focused : flat[0]?.id;
  const box = useRef<HTMLDivElement>(null);
  const [dragged, setDragged] = useState<{ item: ToolboxItem; x: number; y: number } | null>(null);
  const [asking, setAsking] = useState<string | null>(null);
  const container = usePortalContainer();

  const go = (index: number) => {
    const next = flat[Math.max(0, Math.min(flat.length - 1, index))];
    if (!next) return;
    setFocused(next.id);
    box.current?.querySelector<HTMLElement>(`[data-tool="${CSS.escape(next.id)}"]`)?.focus();
  };

  const arm = (item: ToolboxItem) => onArmedChange?.(armed === item.id ? null : item.id);
  const use = (item: ToolboxItem, how: (item: ToolboxItem) => void) => {
    if (!item.panel) return how(item);
    onArmedChange?.(null);
    setAsking(item.id);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    // What a panel is asked goes to the panel, which stands in the page elsewhere and in React here.
    if (!(e.target instanceof Element) || !box.current?.contains(e.target)) return;
    // Nor is a heading a tool: Enter on it opens or closes what is under it.
    if (!e.target.closest("[data-tool]")) return;
    const at = flat.findIndex((item) => item.id === stop);
    const item = flat[at];
    if (!item) return;
    switch (e.key) {
      case "ArrowDown":
      case "ArrowRight":
        go(at + 1);
        break;
      case "ArrowUp":
      case "ArrowLeft":
        go(at - 1);
        break;
      case "Home":
        go(0);
        break;
      case "End":
        go(flat.length - 1);
        break;
      case "Enter":
        if (!item.disabled) use(item, onAdd);
        break;
      case " ":
        if (!item.disabled) use(item, arm);
        break;
      default:
        return;
    }
    e.preventDefault();
  };

  if (shown.length === 0)
    return <p className="px-3 py-6 text-center text-muted-foreground text-sm">{emptyText}</p>;

  return (
    <div
      ref={box}
      role="toolbar"
      aria-label={label}
      data-slot="toolbox"
      onKeyDown={onKeyDown}
      className={cn("@container flex flex-col gap-2 p-2", className)}
    >
      {shown.map((group) => (
        // biome-ignore lint/a11y/useSemanticElements: a <fieldset> is for the fields of a form.
        <div key={group.id} role="group" aria-label={group.label} data-slot="toolbox-group">
          {group.label === "" ? null : group.foldable ? (
            <button
              type="button"
              aria-expanded={isOpen(group)}
              disabled={searching}
              onClick={() => unfold(group.id)}
              className="flex h-7 w-full items-center gap-1 rounded-sm px-1 text-left font-medium text-muted-foreground text-xs outline-none hover:bg-(--surface-hover) hover:text-foreground focus-visible:shadow-(--focus-shadow) disabled:pointer-events-none max-md:h-10"
            >
              <ChevronDownIcon
                aria-hidden
                className={cn(
                  "size-3.5 transition-transform duration-(--duration-fast)",
                  !isOpen(group) && "-rotate-90",
                )}
              />
              {group.label}
            </button>
          ) : (
            <div className="px-1.5 pt-1 pb-0.5 font-medium text-muted-foreground text-xs">{group.label}</div>
          )}
          <div
            className={cn(
              "grid gap-px",
              layout === "list"
                ? "grid-cols-1"
                : "grid-cols-2 @3xs:grid-cols-[repeat(auto-fill,minmax(7.25rem,1fr))]",
            )}
          >
            {(isOpen(group) ? group.items : []).map((item) => {
              const tool = (
                <button
                  key={item.id}
                  type="button"
                  data-tool={item.id}
                  aria-pressed={onArmedChange ? armed === item.id : undefined}
                  disabled={item.disabled}
                  title={item.description ?? item.label}
                  tabIndex={item.id === stop ? 0 : -1}
                  onFocus={() => setFocused(item.id)}
                  onPointerDown={(e) => {
                    // A finger that moves here scrolls the box; a tool goes out with a mouse or a pen.
                    if (e.button !== 0 || !onDrag || e.pointerType === "touch") return;
                    startPointerDrag(e, {
                      cursor: "grabbing",
                      onStart: () => onArmedChange?.(null),
                      onMove: ({ x, y, altKey }) => {
                        const shown = onDrag(item, { phase: "move", x, y, altKey }) === true;
                        setDragged(shown ? null : { item, x, y });
                      },
                      onEnd: ({ x, y, altKey }) => {
                        setDragged(null);
                        onDrag(item, { phase: "end", x, y, altKey });
                      },
                      onCancel: () => {
                        setDragged(null);
                        onDrag(item, { phase: "cancel", x: 0, y: 0, altKey: false });
                      },
                    });
                  }}
                  onClick={(e) => {
                    // The second click of a double one, and a press of Enter, are not a second arming.
                    if (e.detail > 1 || e.detail === 0) return;
                    use(item, arm);
                  }}
                  onDoubleClick={() => {
                    if (item.panel) return;
                    onArmedChange?.(null);
                    onAdd(item);
                  }}
                  className={cn(
                    "flex min-h-(--control-h-sm) min-w-0 cursor-pointer items-center gap-2 rounded-sm px-1.5 py-0.5 text-left text-sm outline-none transition-colors duration-(--duration-fast) max-md:min-h-10",
                    "hover:bg-(--surface-hover) focus-visible:shadow-(--focus-shadow) disabled:pointer-events-none disabled:opacity-50",
                    armed === item.id &&
                      "bg-(--surface-brand-subtle) font-medium text-(--text-brand) hover:bg-(--surface-brand-subtle)",
                  )}
                >
                  <item.icon
                    className={cn(
                      "size-4 shrink-0 text-muted-foreground",
                      armed === item.id && "text-(--text-brand)",
                    )}
                  />
                  {/* Two lines before a name is cut: tools of one family begin with the same words. */}
                  <span className="wrap-anywhere line-clamp-2 leading-tight">{item.label}</span>
                </button>
              );
              return item.panel ? (
                <Popover
                  key={item.id}
                  open={asking === item.id}
                  onOpenChange={(open) => setAsking(open ? item.id : null)}
                >
                  <PopoverAnchor asChild>{tool}</PopoverAnchor>
                  <PopoverContent side="right" align="start" aria-label={item.label} className="w-auto p-3">
                    {item.panel(() => setAsking(null))}
                  </PopoverContent>
                </Popover>
              ) : (
                tool
              );
            })}
          </div>
        </div>
      ))}
      {dragged
        ? createPortal(
            <div
              aria-hidden
              data-slot="toolbox-drag"
              style={{ left: dragged.x + 12, top: dragged.y + 12 }}
              className="pointer-events-none fixed z-50 flex items-center gap-2 rounded-md border bg-popover px-2 py-1 text-popover-foreground text-sm shadow-(--shadow-lg)"
            >
              <dragged.item.icon className="size-4 text-muted-foreground" />
              {dragged.item.label}
            </div>,
            container ?? document.body,
          )
        : null}
    </div>
  );
}
