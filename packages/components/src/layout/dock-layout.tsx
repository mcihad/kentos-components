import {
  ChevronDownIcon,
  PanelBottomIcon,
  PanelLeftCloseIcon,
  PanelLeftIcon,
  PanelRightCloseIcon,
  PanelRightIcon,
  RotateCcwIcon,
} from "lucide-react";
import {
  type ComponentProps,
  type ComponentType,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  type RefObject,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { ActionContextMenu, type MenuEntry } from "../common/action-menu";
import { type Dock, type DockSide, dockSizes } from "../lib/dock";
import { startPointerDrag } from "../lib/pointer-drag";
import { cn } from "../lib/utils";
import { useKitWords } from "../lib/words";
import { Tooltip, TooltipContent, TooltipTrigger } from "../ui/tooltip";

/*
 * A work area with panels around it: a drawing between its tools and the
 * properties of what is selected, a map between its layers and its results.
 * Each side shows one panel at a time under a row of tabs, folds away to a
 * narrow bar of its icons, and is made wider at its edge. A panel goes to
 * another side by dragging its tab there, or by the menu of the tab; `useDock`
 * keeps all of that in the browser and lets the application's own menu open a
 * panel.
 *
 * In a narrow window the panels lie over the work area, one at a time and
 * without a backdrop, so what is under them can still be used; on a phone they
 * come from below and a bar at the bottom opens them.
 *
 *   const dock = useDock({ storageKey: "plan.panels", panels: places, defaultShown: { left: "layers" } });
 *   <DockLayout dock={dock} label="Plan" panels={[{ id: "layers", title: "Katmanlar", icon: LayersIcon, content: … }]}>
 *     …the plan…
 *   </DockLayout>
 */

type Icon = ComponentType<{ className?: string }>;

/** A panel: what its tab says and what it shows. Its side is where `useDock` was told it stands. */
export type DockPanel = {
  id: string;
  title: string;
  icon: Icon;
  /** Beside the title: a count, a dot. */
  badge?: ReactNode;
  /** Buttons at the end of the panel's row of tabs. */
  actions?: ReactNode;
  content: ReactNode;
};

/** Below this width the panels come from the bottom. */
const PHONE = 600;

/** What the menu of a tab offers. */
export type DockMoveLabels = Record<DockSide | "reset", string>;
const sides = [
  { side: "left", icon: PanelLeftIcon },
  { side: "right", icon: PanelRightIcon },
  { side: "bottom", icon: PanelBottomIcon },
] as const;

/** Panels around a work area: tabs, folding, resizing; sheets over it in a narrow window. */
export function DockLayout({
  dock,
  panels,
  label,
  status,
  narrowBelow = 900,
  foldLabel: ownFoldLabel,
  resizeLabel: ownResizeLabel,
  moveLabels: ownMoveLabels,
  className,
  children,
  ...props
}: Omit<ComponentProps<"div">, "children"> & {
  dock: Dock;
  panels: readonly DockPanel[];
  /** Accessible name of the bars that open panels. */
  label: string;
  /** At the end of the bar along the bottom: where the pointer is, whether the work is saved. */
  status?: ReactNode;
  /** The layout's own width in pixels below which the panels lie over the work area. */
  narrowBelow?: number;
  foldLabel?: string;
  resizeLabel?: string;
  moveLabels?: DockMoveLabels;
  children: ReactNode;
}) {
  const say = useKitWords();
  const moveLabels = ownMoveLabels ?? {
    left: say("Sola taşı"),
    right: say("Sağa taşı"),
    bottom: say("Alta taşı"),
    reset: say("Panelleri ilk yerlerine al"),
  };
  const foldLabel = ownFoldLabel ?? say("Paneli gizle");
  const resizeLabel = ownResizeLabel ?? say("Paneli boyutlandır");
  const root = useRef<HTMLDivElement>(null);
  const [carried, setCarried] = useState<Carried | null>(null);
  const [width, setWidth] = useState<number | null>(null);
  const { setNarrow } = dock;
  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const watch = new ResizeObserver(([entry]) => {
      if (!entry) return;
      setWidth(entry.contentRect.width);
      setNarrow(entry.contentRect.width < narrowBelow);
    });
    watch.observe(element);
    return () => watch.disconnect();
  }, [setNarrow, narrowBelow]);

  const phone = width !== null && width < PHONE;
  const at = (side: DockSide) =>
    dock.panels
      .filter((place) => place.side === side)
      .flatMap((place) => panels.find((p) => p.id === place.id) ?? []);
  const over = dock.narrow ? (panels.find((panel) => panel.id === dock.over) ?? null) : null;
  const overSide = dock.panels.find((place) => place.id === over?.id)?.side ?? "right";
  const bottom = at("bottom");
  const move = (id: string, side: DockSide) => {
    dock.move(id, side);
    // Its tab is another one now; the menu gives the focus back to what is gone.
    setTimeout(() =>
      root.current?.querySelector<HTMLElement>(`[data-dock-tab="${CSS.escape(id)}"]`)?.focus(),
    );
  };
  const mover: Mover = { dock, labels: moveLabels, root, move, carry: setCarried };
  const shared = { dock, foldLabel, resizeLabel, mover };

  return (
    <div
      ref={root}
      data-slot="dock"
      data-mode={phone ? "phone" : dock.narrow ? "narrow" : "wide"}
      className={cn("flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden", className)}
      {...props}
    >
      <div className="relative flex min-h-0 flex-1">
        {phone ? null : <Side side="left" panels={at("left")} label={label} {...shared} />}
        <div className="flex min-w-0 flex-1 flex-col">
          <div data-slot="dock-main" className="relative flex min-h-0 min-w-0 flex-1 flex-col">
            {children}
          </div>
          {dock.narrow ? null : <Side side="bottom" panels={bottom} label={label} {...shared} />}
        </div>
        {phone ? null : <Side side="right" panels={at("right")} label={label} {...shared} />}
        {over ? (
          <section
            aria-label={over.title}
            data-slot="dock-over"
            onKeyDown={(e) => {
              if (e.key !== "Escape" || e.defaultPrevented) return;
              e.stopPropagation();
              dock.hide(over.id);
            }}
            className={cn(
              "absolute z-20 flex flex-col overflow-hidden border bg-(--surface-card) shadow-(--shadow-lg)",
              phone || overSide === "bottom"
                ? "inset-x-0 bottom-0 h-[62%] rounded-t-xl border-x-0 border-b-0"
                : cn("inset-y-0 w-[min(22rem,85%)] border-y-0", overSide === "left" ? "left-9" : "right-9"),
            )}
          >
            <PanelHeader
              panels={phone ? [over] : at(overSide)}
              shown={over}
              side={phone ? "bottom" : overSide}
              onShow={dock.show}
              onFold={() => dock.hide(over.id)}
              foldLabel={foldLabel}
              mover={phone ? undefined : mover}
            />
            <PanelBody panel={over} />
          </section>
        ) : null}
        {carried ? <Zones carried={carried} /> : null}
      </div>
      {phone ? (
        <PhoneBar
          panels={dock.panels.flatMap((place) => panels.find((p) => p.id === place.id) ?? [])}
          dock={dock}
          label={label}
        />
      ) : bottom.length > 0 || status ? (
        <div
          data-slot="dock-status"
          className="flex h-[max(var(--control-h-sm),1.75rem)] shrink-0 items-center gap-1 border-t bg-(--surface-muted) px-1.5 text-muted-foreground text-xs"
        >
          {bottom.map((panel) => (
            <Movable key={panel.id} panel={panel} side="bottom" mover={mover}>
              <button
                type="button"
                data-dock-tab={panel.id}
                onPointerDown={(e) => carry(e, panel, "bottom", mover)}
                aria-pressed={dock.isShown(panel.id)}
                onClick={() => dock.toggle(panel.id)}
                className={cn(
                  "flex h-full items-center gap-1.5 rounded-sm px-2 outline-none transition-colors duration-(--duration-fast) hover:bg-(--surface-hover) hover:text-foreground focus-visible:shadow-(--focus-shadow-inset)",
                  dock.isShown(panel.id) && "text-(--text-brand)",
                )}
              >
                <panel.icon className="size-3.5" />
                {panel.title}
                {panel.badge}
              </button>
            </Movable>
          ))}
          <div className="flex h-full min-w-0 flex-1 items-center justify-end gap-3">{status}</div>
        </div>
      ) : null}
    </div>
  );
}

type Shared = { dock: Dock; foldLabel: string; resizeLabel: string; mover: Mover };

function Side({
  side,
  panels,
  label,
  dock,
  foldLabel,
  resizeLabel,
  mover,
}: Shared & { side: DockSide; panels: readonly DockPanel[]; label: string }) {
  if (panels.length === 0) return null;
  const shown = dock.narrow ? undefined : panels.find((panel) => panel.id === dock.state.shown[side]);
  if (!shown) {
    // The bottom folds into the bar that is there anyway.
    return side === "bottom" ? null : (
      <Rail side={side} panels={panels} dock={dock} label={label} mover={mover} />
    );
  }

  const size = dock.state.size[side];
  const edge = <Edge side={side} size={size} dock={dock} label={`${shown.title}: ${resizeLabel}`} />;
  return (
    <>
      {side === "left" ? null : edge}
      <section
        aria-label={shown.title}
        data-slot="dock-panel"
        data-side={side}
        style={side === "bottom" ? { height: size } : { width: size }}
        className={cn(
          "flex shrink-0 flex-col overflow-hidden bg-(--surface-card)",
          side === "bottom" ? "max-h-[70%]" : "max-w-[45%]",
        )}
      >
        <PanelHeader
          panels={panels}
          shown={shown}
          side={side}
          onShow={dock.show}
          onFold={() => dock.hide(shown.id)}
          foldLabel={foldLabel}
          mover={mover}
        />
        <PanelBody panel={shown} />
      </section>
      {side === "left" ? edge : null}
    </>
  );
}

function PanelBody({ panel }: { panel: DockPanel }) {
  return (
    <div
      key={panel.id}
      data-slot="dock-panel-body"
      className="relative flex min-h-0 flex-1 flex-col overflow-hidden"
    >
      {panel.content}
    </div>
  );
}

const foldIcon = { left: PanelLeftCloseIcon, right: PanelRightCloseIcon, bottom: ChevronDownIcon };

/** The tabs of a side. With more than two only the one that shows is written out; the others are their icons. */
function PanelHeader({
  panels,
  shown,
  side,
  onShow,
  onFold,
  foldLabel,
  mover,
}: {
  panels: readonly DockPanel[];
  shown: DockPanel;
  side: DockSide;
  onShow: (id: string) => void;
  onFold: () => void;
  foldLabel: string;
  /** Without it the panel stays where it is, as on a phone. */
  mover?: Mover;
}) {
  const base = useId();
  const tabs = useRef<HTMLDivElement>(null);
  const FoldIcon = foldIcon[side];
  const move = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    const next = panels[(panels.indexOf(shown) + step + panels.length) % panels.length];
    if (!step || !next) return;
    e.preventDefault();
    onShow(next.id);
    tabs.current?.querySelector<HTMLElement>(`#${CSS.escape(`${base}-${next.id}`)}`)?.focus();
  };
  return (
    <div
      data-slot="dock-panel-header"
      className="flex h-[max(var(--control-h-md),2.25rem)] shrink-0 items-center gap-1 border-b px-1"
    >
      <div
        ref={tabs}
        role="tablist"
        onKeyDown={move}
        className="flex h-full min-w-0 flex-1 items-stretch gap-0.5"
      >
        {panels.map((panel) => {
          const current = panel === shown;
          const written = current || panels.length < 3;
          const tab = (
            <button
              key={panel.id}
              id={`${base}-${panel.id}`}
              type="button"
              role="tab"
              aria-selected={current}
              aria-label={written ? undefined : panel.title}
              tabIndex={current ? 0 : -1}
              data-dock-tab={panel.id}
              onPointerDown={(e) => mover && carry(e, panel, side, mover)}
              onClick={() => onShow(panel.id)}
              className={cn(
                "relative flex min-w-0 items-center gap-1.5 px-1.5 text-muted-foreground text-sm outline-none transition-colors duration-(--duration-fast) hover:text-foreground focus-visible:shadow-(--focus-shadow-inset) pointer-coarse:min-w-10 pointer-coarse:justify-center",
                current && "font-medium text-strong",
                // The line under the tab that shows, over the line of the row.
                current &&
                  panels.length > 1 &&
                  "after:absolute after:inset-x-1.5 after:-bottom-px after:h-0.5 after:rounded-full after:bg-primary",
              )}
            >
              <panel.icon className="size-4 shrink-0" />
              {written ? <span className="truncate">{panel.title}</span> : null}
              {panel.badge}
            </button>
          );
          return (
            <Movable key={panel.id} panel={panel} side={side} mover={mover}>
              {written ? (
                tab
              ) : (
                <Tooltip>
                  <TooltipTrigger asChild>{tab}</TooltipTrigger>
                  <TooltipContent>{panel.title}</TooltipContent>
                </Tooltip>
              )}
            </Movable>
          );
        })}
      </div>
      {shown.actions}
      <button
        type="button"
        aria-label={foldLabel}
        title={foldLabel}
        onClick={onFold}
        className="grid size-7 shrink-0 place-items-center rounded-sm text-muted-foreground outline-none transition-colors duration-(--duration-fast) hover:bg-(--surface-hover) hover:text-foreground focus-visible:shadow-(--focus-shadow) pointer-coarse:size-10"
      >
        <FoldIcon aria-hidden className="size-4" />
      </button>
    </div>
  );
}

/** A side that is folded away, or that lies over the work area when it opens: its panels as icons. */
function Rail({
  side,
  panels,
  dock,
  label,
  mover,
}: {
  side: "left" | "right";
  panels: readonly DockPanel[];
  dock: Dock;
  label: string;
  mover: Mover;
}) {
  return (
    <div
      role="toolbar"
      aria-label={label}
      aria-orientation="vertical"
      data-slot="dock-rail"
      data-side={side}
      className={cn(
        "flex w-9 shrink-0 flex-col items-center gap-1 bg-(--surface-muted) py-1.5",
        side === "left" ? "border-r" : "border-l",
      )}
    >
      {panels.map((panel) => (
        <Movable key={panel.id} panel={panel} side={side} mover={mover}>
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                data-dock-tab={panel.id}
                onPointerDown={(e) => carry(e, panel, side, mover)}
                aria-label={panel.title}
                aria-pressed={dock.isShown(panel.id)}
                onClick={() => dock.toggle(panel.id)}
                className={cn(
                  "relative grid size-7 place-items-center rounded-sm text-muted-foreground outline-none transition-colors duration-(--duration-fast) hover:bg-(--surface-hover) hover:text-foreground focus-visible:shadow-(--focus-shadow) pointer-coarse:my-1.5 pointer-coarse:after:absolute pointer-coarse:after:-inset-1.5 pointer-coarse:after:content-['']",
                  dock.isShown(panel.id) && "bg-(--surface-brand-subtle) text-(--text-brand)",
                )}
              >
                <panel.icon className="size-4" />
              </button>
            </TooltipTrigger>
            <TooltipContent side={side === "left" ? "right" : "left"}>{panel.title}</TooltipContent>
          </Tooltip>
        </Movable>
      ))}
    </div>
  );
}

/** What it takes to put a panel on another side. */
type Mover = {
  dock: Dock;
  labels: DockMoveLabels;
  root: RefObject<HTMLDivElement | null>;
  move: (id: string, side: DockSide) => void;
  carry: (carried: Carried | null) => void;
};

/** A panel in the hand: where it is, and the side it would go to. */
type Carried = { panel: DockPanel; x: number; y: number; to: DockSide | null };

/** The menu of a tab: the other sides, and everything back to where it was. */
function Movable({
  panel,
  side,
  mover,
  children,
}: {
  panel: DockPanel;
  side: DockSide;
  mover?: Mover;
  children: ReactNode;
}) {
  if (!mover) return children;
  const entries: MenuEntry[] = [
    ...sides
      .filter((one) => one.side !== side)
      .map((one) => ({
        label: mover.labels[one.side],
        icon: one.icon,
        onSelect: () => mover.move(panel.id, one.side),
      })),
    { type: "separator" },
    { label: mover.labels.reset, icon: RotateCcwIcon, onSelect: mover.dock.reset },
  ];
  return (
    <ActionContextMenu title={panel.title} entries={entries} className="contents">
      {children}
    </ActionContextMenu>
  );
}

/** The side a point of the window lies on: the outer quarters of the work area, and its lower third. */
function sideAt(root: HTMLElement | null, x: number, y: number): DockSide | null {
  const box = root?.getBoundingClientRect();
  if (!box || x < box.left || x > box.right || y < box.top || y > box.bottom) return null;
  const across = (x - box.left) / box.width;
  return across < 0.25 ? "left" : across > 0.75 ? "right" : y > box.top + box.height * 0.66 ? "bottom" : null;
}

/** A tab is dragged to another side with a mouse or a pen; under a finger its bar scrolls and its menu opens. */
function carry(e: PointerEvent, panel: DockPanel, from: DockSide, { root, move, carry: show }: Mover) {
  if (e.button !== 0 || e.pointerType === "touch") return;
  const at = (x: number, y: number) => {
    const to = sideAt(root.current, x, y);
    return to === from ? null : to;
  };
  startPointerDrag(e, {
    threshold: 8,
    cursor: "grabbing",
    onMove: ({ x, y }) => show({ panel, x, y, to: at(x, y) }),
    onEnd: ({ x, y }) => {
      show(null);
      const to = at(x, y);
      if (to) move(panel.id, to);
    },
    onCancel: () => show(null),
  });
}

/** Where the panel in the hand would go, and its name beside the pointer. */
function Zones({ carried: { panel, x, y, to } }: { carried: Carried }) {
  return (
    <div aria-hidden data-slot="dock-zones" className="pointer-events-none absolute inset-0 z-30">
      {to ? (
        <div
          data-side={to}
          className={cn(
            "absolute rounded-md border-2 border-(--border-brand) bg-(--surface-brand-subtle) opacity-60",
            to === "bottom" ? "inset-x-1 bottom-1 h-1/3" : "inset-y-1 w-1/4",
            to === "left" && "left-1",
            to === "right" && "right-1",
          )}
        />
      ) : null}
      <div
        style={{ left: x + 12, top: y + 12 }}
        className="fixed flex items-center gap-2 rounded-md border bg-popover px-2 py-1 text-popover-foreground text-sm shadow-(--shadow-lg)"
      >
        <panel.icon className="size-4 text-muted-foreground" />
        {panel.title}
      </div>
    </div>
  );
}

function PhoneBar({ panels, dock, label }: { panels: readonly DockPanel[]; dock: Dock; label: string }) {
  return (
    <div
      role="toolbar"
      aria-label={label}
      data-slot="dock-phone-bar"
      className="flex shrink-0 items-stretch border-t bg-(--surface-card)"
    >
      {panels.map((panel) => (
        <button
          key={panel.id}
          type="button"
          aria-pressed={dock.isShown(panel.id)}
          onClick={() => dock.toggle(panel.id)}
          className={cn(
            "flex h-12 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-1 text-2xs text-muted-foreground outline-none focus-visible:shadow-(--focus-shadow-inset)",
            dock.isShown(panel.id) && "text-(--text-brand)",
          )}
        >
          <span className="relative">
            <panel.icon className="size-5" />
            {panel.badge ? <span className="absolute -top-1 left-full ml-0.5">{panel.badge}</span> : null}
          </span>
          <span className="max-w-full truncate">{panel.title}</span>
        </button>
      ))}
    </div>
  );
}

/** The line between a side and the work area: drag it, or move it with the arrow keys; a double click resets it. */
function Edge({ side, size, dock, label }: { side: DockSide; size: number; dock: Dock; label: string }) {
  const vertical = side !== "bottom";
  const grow = side === "left" ? 1 : -1;
  return (
    // biome-ignore lint/a11y/useSemanticElements: an <hr> cannot be focused or dragged.
    <div
      role="separator"
      tabIndex={0}
      aria-orientation={vertical ? "vertical" : "horizontal"}
      aria-label={label}
      aria-valuemin={dockSizes[side].min}
      aria-valuenow={Math.round(size)}
      data-slot="dock-edge"
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        // The panel may be narrower than it was asked to be: a drag begins with what is on the screen.
        const panel =
          side === "left" ? e.currentTarget.previousElementSibling : e.currentTarget.nextElementSibling;
        const box = panel?.getBoundingClientRect();
        const start = (vertical ? box?.width : box?.height) ?? size;
        startPointerDrag(e, {
          threshold: 1,
          cursor: vertical ? "col-resize" : "row-resize",
          onMove: (step) => dock.resize(side, start + grow * (vertical ? step.dx : step.dy)),
          onCancel: () => dock.resize(side, start),
        });
      }}
      onDoubleClick={() => dock.resize(side, dockSizes[side].start)}
      onKeyDown={(e) => {
        const step = e.shiftKey ? 48 : 12;
        const [back, forward] = vertical ? ["ArrowLeft", "ArrowRight"] : ["ArrowUp", "ArrowDown"];
        if (e.key !== back && e.key !== forward) return;
        e.preventDefault();
        dock.resize(side, size + grow * (e.key === forward ? step : -step));
      }}
      className={cn(
        "relative z-10 shrink-0 touch-none select-none bg-border outline-none transition-colors duration-(--duration-fast) hover:bg-(--border-brand) focus-visible:bg-(--border-brand) active:bg-(--border-brand)",
        vertical
          ? "w-px cursor-col-resize after:absolute after:inset-y-0 after:-inset-x-1 pointer-coarse:after:-inset-x-3"
          : "h-px cursor-row-resize after:absolute after:inset-x-0 after:-inset-y-1 pointer-coarse:after:-inset-y-3",
      )}
    />
  );
}
