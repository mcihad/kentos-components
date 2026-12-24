import { ArrowRightToLineIcon, ChevronsUpDownIcon, FoldHorizontalIcon, ListXIcon, XIcon } from "lucide-react";
import {
  type ComponentProps,
  type ComponentType,
  type KeyboardEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  ActionSheet,
  ActionSheetContent,
  ActionSheetGroup,
  ActionSheetItem,
  ActionSheetSeparator,
  ActionSheetTrigger,
} from "../common/action-sheet";
import { useIsMobile } from "../lib/use-mobile";
import { cn } from "../lib/utils";
import { useKitWords } from "../lib/words";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "../ui/context-menu";
import { useAppShell } from "./app-shell";

/*
 * The pages a user has open, as tabs at the top of an AppShell with
 * pageHeader="tabs". On desktop they stand on the sidebar's colour, and the
 * current tab has the page's colour and curves into the page below it, as
 * the tabs of a browser do. The application keeps the list and the current
 * tab (it knows its router); the kit only draws them:
 *
 *   <AppShellHeader>
 *     <AppShellMenuButton />
 *     <PageTabs tabs={tabs} value={current} onValueChange={open} onClose={close} />
 *   </AppShellHeader>
 *
 * Each tab has a menu (a right click, the menu key or a long press) whose
 * commands close it, the others, those to its right, or all, as far as the
 * application passes their handlers.
 */

type Icon = ComponentType<{ className?: string }>;

// The width of the fade at an end of the strip that hides tabs, in pixels, as in its mask-image.
const fade = 32;

/** One open page. */
export type PageTab = {
  /** A stable key, such as the page's address. */
  id: string;
  label: string;
  icon?: Icon;
  /** false keeps the tab open, such as the home page. Default true. */
  closable?: boolean;
  /**
   * A narrow tab of its icon alone, as a pinned tab of a browser, such as the
   * home page: its label is its tooltip and its name for screen readers. Needs
   * an icon. On phones it shows its label.
   */
  pinned?: boolean;
};

/**
 * Which tab to show after `closing` is closed: the current one if another tab
 * closes, otherwise its right neighbour, or its left one at the end.
 * Undefined when no tab is left.
 */
export function tabAfterClose(
  tabs: readonly PageTab[],
  closing: string,
  current: string,
): string | undefined {
  const rest = tabs.filter((tab) => tab.id !== closing);
  if (closing !== current) return rest.some((tab) => tab.id === current) ? current : rest[0]?.id;
  const index = tabs.findIndex((tab) => tab.id === closing);
  return (rest[index] ?? rest[index - 1] ?? rest.at(-1))?.id;
}

type PageTabsProps = Omit<ComponentProps<"div">, "children"> & {
  tabs: readonly PageTab[];
  /** The id of the current tab. */
  value: string;
  onValueChange: (id: string) => void;
  /** Closes a tab; without it no tab shows a close button. */
  onClose?: (id: string) => void;
  /** Closes every closable tab but the given one: in the menu of a tab and in the phone sheet. */
  onCloseOthers?: (id: string) => void;
  /** Closes the closable tabs to the right of the given one: in the menu of a tab. */
  onCloseToRight?: (id: string) => void;
  /** Closes every closable tab: in the menu of a tab and in the phone sheet. */
  onCloseAll?: () => void;
  /** Name of the tab list and title of the phone sheet. */
  label?: string;
  closeLabel?: string;
  closeOthersLabel?: string;
  closeToRightLabel?: string;
  closeAllLabel?: string;
  /** Forces the phone (true) or desktop (false) form. */
  mobile?: boolean;
};

/**
 * The open pages as tabs above the page: on desktop a row of tabs on the
 * sidebar's colour, the current one in the page's colour and joined to it,
 * with close buttons, arrow keys, Delete and the middle button to close, and
 * a menu on each tab that closes it, the others, those to its right, or all;
 * on phones one button naming the current page that opens a bottom sheet to
 * switch or close pages.
 */
export function PageTabs({ mobile, ...props }: PageTabsProps) {
  const shell = useAppShell();
  const isMobile = useIsMobile(mobile ?? shell?.mobile);
  return isMobile ? <PageTabsSheet {...props} /> : <PageTabsStrip {...props} />;
}

function PageTabsStrip({
  tabs,
  value,
  onValueChange,
  onClose,
  onCloseOthers,
  onCloseToRight,
  onCloseAll,
  label: ownLabel,
  closeLabel: ownCloseLabel,
  closeOthersLabel: ownCloseOthersLabel,
  closeToRightLabel: ownCloseToRightLabel,
  closeAllLabel: ownCloseAllLabel,
  className,
  ...props
}: Omit<PageTabsProps, "mobile">) {
  const say = useKitWords();
  const label = ownLabel ?? say("Açık sayfalar");
  const closeLabel = ownCloseLabel ?? say("Kapat");
  const closeOthersLabel = ownCloseOthersLabel ?? say("Diğerlerini kapat");
  const closeToRightLabel = ownCloseToRightLabel ?? say("Sağdakileri kapat");
  const closeAllLabel = ownCloseAllLabel ?? say("Tümünü kapat");
  const list = useRef<HTMLDivElement>(null);
  // A tab has a menu once the application can close tabs with one of its commands.
  const menu = !!(onClose || onCloseOthers || onCloseToRight || onCloseAll);
  // Which ends hide tabs; they fade there.
  const [hidden, setHidden] = useState({ start: false, end: false });

  // Keep the current tab in view, clear of the fades: when it changes, such as a page opened from the menu
  // at the end, and when the strip narrows, such as when the page's actions take room beside it.
  const currentIndex = tabs.findIndex((tab) => tab.id === value);
  // The tabs as they are drawn: a tab added, closed or renamed changes the room they take.
  const drawn = tabs.map((tab) => `${tab.id}\n${tab.label}`).join("\n");
  // biome-ignore lint/correctness/useExhaustiveDependencies: `drawn` changes when the tabs need measuring again.
  useEffect(() => {
    const strip = list.current;
    if (!strip) return;
    const update = () => {
      const end = strip.scrollWidth - strip.clientWidth;
      setHidden((was) => {
        const now = { start: strip.scrollLeft > 1, end: strip.scrollLeft < end - 1 };
        return now.start === was.start && now.end === was.end ? was : now;
      });
    };
    const keepInView = () => {
      const tab = strip.querySelectorAll<HTMLElement>('[data-slot="page-tab-item"]')[currentIndex];
      if (tab) {
        const left = tab.offsetLeft - fade;
        const right = tab.offsetLeft + tab.offsetWidth + fade;
        if (left < strip.scrollLeft) strip.scrollLeft = left;
        else if (right > strip.scrollLeft + strip.clientWidth) strip.scrollLeft = right - strip.clientWidth;
      }
      update();
    };
    keepInView();
    const resize = new ResizeObserver(keepInView);
    resize.observe(strip);
    // The strip keeps its width while its tabs change theirs (a tab named after its record loads).
    for (const item of strip.children) resize.observe(item);
    strip.addEventListener("scroll", update, { passive: true });
    return () => {
      resize.disconnect();
      strip.removeEventListener("scroll", update);
    };
  }, [currentIndex, drawn]);

  const focusTab = (index: number) => {
    list.current?.querySelectorAll<HTMLElement>('[data-slot="page-tab"]')[index]?.focus();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const last = tabs.length - 1;
    const keys: Record<string, number> = {
      ArrowRight: index === last ? 0 : index + 1,
      ArrowLeft: index === 0 ? last : index - 1,
      Home: 0,
      End: last,
    };
    const next = keys[event.key];
    if (next !== undefined) {
      event.preventDefault();
      focusTab(next);
      return;
    }
    const tab = tabs[index];
    if ((event.key === "Delete" || event.key === "Backspace") && tab && tab.closable !== false && onClose) {
      event.preventDefault();
      onClose(tab.id);
      // Focus stays in the strip, on the tab that takes the closed one's place.
      requestAnimationFrame(() => focusTab(Math.min(index, tabs.length - 2)));
    }
  };

  return (
    <div
      ref={list}
      role="tablist"
      aria-label={label}
      data-slot="page-tabs"
      className={cn(
        // The room at the sides keeps the curves of the first and the last tab in view, and the pixel below the bar the
        // foot of the current one.
        "scrollbar-none relative -mb-px flex min-w-40 flex-1 items-end gap-0.5 self-stretch overflow-x-auto overflow-y-hidden px-(--radius-lg) pt-1.5 pb-px",
        hidden.start &&
          hidden.end &&
          "[mask-image:linear-gradient(to_right,transparent,black_32px,black_calc(100%-32px),transparent)]",
        hidden.start && !hidden.end && "[mask-image:linear-gradient(to_right,transparent,black_32px)]",
        !hidden.start &&
          hidden.end &&
          "[mask-image:linear-gradient(to_right,black_calc(100%-32px),transparent)]",
        className,
      )}
      {...props}
    >
      {tabs.map((tab, index) => {
        const active = tab.id === value;
        const closable = tab.closable !== false && !!onClose;
        const TabIcon = tab.icon;
        const pinned = !!tab.pinned && !!TabIcon;
        const item = (
          <div
            key={tab.id}
            data-slot="page-tab-item"
            data-active={active || undefined}
            data-pinned={pinned || undefined}
            className={cn(
              // Between a lower and an upper width, with the label at the start and the close button at
              // the end, the tabs keep one calm rhythm: a short name is not a stub, a long one shortens.
              "group/tab relative flex h-(--page-tab-h) shrink-0 items-center rounded-t-lg font-medium text-(--sidebar-fg-muted) text-sm transition-colors duration-(--duration-fast) hover:text-(--sidebar-fg)",
              pinned ? "w-11" : "min-w-32 max-w-48",
              // The other tabs: a soft pill on hover, and a thin line between two of them that gives way
              // beside the current and the hovered tab.
              "before:absolute before:inset-x-0.5 before:inset-y-1 before:rounded-lg before:transition-colors before:duration-(--duration-fast) hover:before:bg-(--sidebar-item-hover) data-active:before:hidden",
              "after:absolute after:top-1/2 after:-right-px after:h-4 after:w-px after:-translate-y-1/2 after:bg-(--sidebar-tree-line) last:after:hidden hover:after:hidden data-active:after:hidden [&:has(+:hover)]:after:hidden [&:has(+[data-active])]:after:hidden",
              // The current tab has the page's colour and runs into the page below it.
              "data-active:z-10 data-active:bg-background data-active:text-strong",
              // The tab whose menu is open keeps the pill of the hover, so the menu shows whose it is.
              "data-[state=open]:text-(--sidebar-fg) data-[state=open]:before:bg-(--sidebar-item-hover)",
            )}
          >
            {active ? (
              // The tab, its curves, and the page are one surface. The curves reach into the tab and over the foot of the
              // bar: where their edges only met, the bar behind them would show as a thin line between two pixels.
              <>
                <span
                  aria-hidden="true"
                  data-slot="page-tab-curve"
                  className="pointer-events-none absolute -bottom-px -left-(--radius-lg) -z-10 h-[calc(var(--radius-lg)+1px)] w-[calc(var(--radius-lg)+2px)] bg-[radial-gradient(circle_at_0_0,transparent_calc(var(--radius-lg)-0.5px),var(--background)_var(--radius-lg))] bg-no-repeat"
                />
                <span
                  aria-hidden="true"
                  data-slot="page-tab-curve"
                  className="pointer-events-none absolute -right-(--radius-lg) -bottom-px -z-10 h-[calc(var(--radius-lg)+1px)] w-[calc(var(--radius-lg)+2px)] bg-[radial-gradient(circle_at_100%_0,transparent_calc(var(--radius-lg)-0.5px),var(--background)_var(--radius-lg))] bg-no-repeat"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 -bottom-px -z-10 h-0.75 bg-background"
                />
              </>
            ) : null}
            <button
              type="button"
              role="tab"
              data-slot="page-tab"
              aria-selected={active}
              aria-keyshortcuts={closable ? "Delete" : undefined}
              tabIndex={active ? 0 : -1}
              title={tab.label}
              onClick={() => onValueChange(tab.id)}
              onAuxClick={(event) => {
                // The middle button closes a tab, as in a browser.
                if (event.button === 1 && closable) {
                  event.preventDefault();
                  onClose?.(tab.id);
                }
              }}
              onKeyDown={(event) => onKeyDown(event, index)}
              className={cn(
                "relative flex h-full min-w-0 flex-1 items-center gap-2 rounded-[inherit] outline-none focus-visible:shadow-(--focus-shadow-inset)",
                // The current tab has the page's colour, and so its ring: the bar's is too light on it.
                "group-data-active/tab:focus-visible:shadow-[inset_0_0_0_var(--border-w-focus)_var(--ring)]",
                pinned ? "justify-center" : closable ? "pr-1 pl-3" : "px-3",
              )}
            >
              {TabIcon ? (
                <TabIcon className="size-4 shrink-0 group-data-active/tab:text-(--tabs-fg-active)" />
              ) : null}
              <span className={pinned ? "sr-only" : "min-w-0 flex-1 truncate text-left"}>{tab.label}</span>
            </button>
            {closable ? (
              <button
                type="button"
                tabIndex={-1}
                aria-label={`${closeLabel}: ${tab.label}`}
                title={closeLabel}
                onClick={() => onClose?.(tab.id)}
                className={cn(
                  // A round button with a fine cross, shown on the current tab and on hover; it gives a
                  // little when pressed.
                  // On a touch screen the small cross is hit within 40px (DESIGN §2).
                  "relative mr-2 grid size-5 shrink-0 place-items-center rounded-full after:absolute after:content-[''] pointer-coarse:after:-inset-2.5 text-(--sidebar-fg-muted) transition-[color,background-color,opacity,scale] duration-(--duration-fast) hover:bg-(--sidebar-item-active-bg) hover:text-(--sidebar-item-active-fg) active:scale-90 motion-reduce:transition-none",
                  "group-data-active/tab:text-muted-foreground group-data-active/tab:hover:bg-(--surface-active) group-data-active/tab:hover:text-foreground",
                  "pointer-fine:opacity-0 pointer-fine:group-hover/tab:opacity-100 pointer-fine:group-data-active/tab:opacity-100",
                )}
              >
                <XIcon className="size-3" strokeWidth={2.5} />
              </button>
            ) : null}
          </div>
        );
        if (!menu) return item;
        // The commands that have nothing to close stay in their place, disabled, so the menu keeps one order.
        const others = tabs.some((other) => other.id !== tab.id && other.closable !== false);
        const right = tabs.slice(index + 1).some((other) => other.closable !== false);
        const any = tabs.some((other) => other.closable !== false);
        return (
          <ContextMenu key={tab.id}>
            <ContextMenuTrigger asChild>{item}</ContextMenuTrigger>
            <ContextMenuContent data-slot="page-tab-menu" aria-label={tab.label}>
              {onClose ? (
                <ContextMenuItem disabled={!closable} onSelect={() => onClose(tab.id)}>
                  <XIcon />
                  {closeLabel}
                </ContextMenuItem>
              ) : null}
              {onCloseOthers ? (
                <ContextMenuItem disabled={!others} onSelect={() => onCloseOthers(tab.id)}>
                  <FoldHorizontalIcon />
                  {closeOthersLabel}
                </ContextMenuItem>
              ) : null}
              {onCloseToRight ? (
                <ContextMenuItem disabled={!right} onSelect={() => onCloseToRight(tab.id)}>
                  <ArrowRightToLineIcon />
                  {closeToRightLabel}
                </ContextMenuItem>
              ) : null}
              {onCloseAll ? (
                <>
                  {onClose || onCloseOthers || onCloseToRight ? <ContextMenuSeparator /> : null}
                  <ContextMenuItem disabled={!any} onSelect={onCloseAll}>
                    <ListXIcon />
                    {closeAllLabel}
                  </ContextMenuItem>
                </>
              ) : null}
            </ContextMenuContent>
          </ContextMenu>
        );
      })}
    </div>
  );
}

function PageTabsSheet({
  tabs,
  value,
  onValueChange,
  onClose,
  onCloseOthers,
  // The tabs to the right are a desktop idea: the sheet lists them from top to bottom.
  onCloseToRight: _closeToRight,
  onCloseAll,
  label: ownLabel,
  closeLabel: ownCloseLabel,
  closeOthersLabel: ownCloseOthersLabel,
  closeToRightLabel: _closeToRightLabel,
  closeAllLabel: ownCloseAllLabel,
  className,
  ...props
}: Omit<PageTabsProps, "mobile">) {
  const say = useKitWords();
  const label = ownLabel ?? say("Açık sayfalar");
  const closeLabel = ownCloseLabel ?? say("Kapat");
  const closeOthersLabel = ownCloseOthersLabel ?? say("Diğerlerini kapat");
  const closeAllLabel = ownCloseAllLabel ?? say("Tümünü kapat");
  const [open, setOpen] = useState(false);
  const current = tabs.find((tab) => tab.id === value);
  const CurrentIcon = current?.icon;
  const others = tabs.some((tab) => tab.id !== value && tab.closable !== false);
  const any = tabs.some((tab) => tab.closable !== false);
  return (
    <div data-slot="page-tabs" className={cn("flex min-w-0 flex-1", className)} {...props}>
      <ActionSheet open={open} onOpenChange={setOpen}>
        <ActionSheetTrigger asChild>
          <button
            type="button"
            className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-md px-2.5 text-left font-medium text-sm text-strong outline-none transition-colors duration-(--duration-fast) hover:bg-(--surface-hover) focus-visible:shadow-(--focus-shadow) active:bg-(--surface-active)"
          >
            {CurrentIcon ? <CurrentIcon className="size-4 shrink-0 text-(--tabs-fg-active)" /> : null}
            {/* The name starts with what the button shows, so voice control finds it by its words. */}
            <span className="truncate">
              {current ? <span className="sr-only">{label}: </span> : null}
              {current?.label ?? label}
            </span>
            <span className="grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-(--surface-selected) px-1.5 font-semibold text-(--tabs-fg-active) text-2xs tabular-nums">
              {tabs.length}
            </span>
            <ChevronsUpDownIcon className="ml-auto size-4 shrink-0 text-muted-foreground" />
          </button>
        </ActionSheetTrigger>
        <ActionSheetContent title={label}>
          <ActionSheetGroup>
            {tabs.map((tab) => {
              const closable = tab.closable !== false && !!onClose;
              return (
                <div key={tab.id} data-slot="page-tab-row" className="flex items-center gap-2">
                  <ActionSheetItem
                    icon={tab.icon}
                    label={tab.label}
                    checked={tab.id === value}
                    onClick={() => onValueChange(tab.id)}
                    className="min-w-0 flex-1"
                  />
                  {closable ? (
                    <button
                      type="button"
                      aria-label={`${closeLabel}: ${tab.label}`}
                      onClick={() => onClose?.(tab.id)}
                      className="grid size-11 shrink-0 place-items-center rounded-xl text-muted-foreground outline-none transition-colors duration-(--duration-fast) hover:bg-(--surface-hover) hover:text-foreground focus-visible:shadow-(--focus-shadow) active:bg-(--surface-active)"
                    >
                      <XIcon className="size-5" />
                    </button>
                  ) : null}
                </div>
              );
            })}
          </ActionSheetGroup>
          {(onCloseOthers && others) || (onCloseAll && any) ? (
            <>
              <ActionSheetSeparator />
              {onCloseOthers && others ? (
                <ActionSheetItem
                  icon={FoldHorizontalIcon}
                  label={closeOthersLabel}
                  onClick={() => onCloseOthers(value)}
                />
              ) : null}
              {onCloseAll && any ? (
                <ActionSheetItem icon={ListXIcon} label={closeAllLabel} onClick={onCloseAll} />
              ) : null}
            </>
          ) : null}
        </ActionSheetContent>
      </ActionSheet>
    </div>
  );
}
