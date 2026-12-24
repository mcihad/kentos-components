import { ChevronRightIcon, EllipsisIcon } from "lucide-react";
import {
  type ComponentProps,
  type ComponentType,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useIsMobile } from "../lib/use-mobile";
import { cn } from "../lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "../ui/sheet";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "../ui/tooltip";
import { useAppShell } from "./app-shell";

/*
 * The navigation rail, from data: a narrow column of a few main sections,
 * an icon over a short label, for applications whose menu is short enough
 * not to need the Sidebar. A pill slides to the open section; a section with
 * pages of its own opens a panel beside the rail. On phones it is the bottom
 * tab bar, and what does not fit goes into "Diğer".
 *
 *   <AppShell>
 *     <NavRail
 *       brand={<Logo />}
 *       action={{ label: "Yeni", icon: PlusIcon, onSelect: create }}
 *       items={[
 *         { label: "Özet", icon: HomeIcon, href: "/", current: true },
 *         { label: "Raporlar", icon: ChartIcon, children: [{ label: "Aylık", href: "/raporlar/aylik" }] },
 *       ]}
 *       footerItems={[{ label: "Ayarlar", icon: SettingsIcon, href: "/ayarlar" }]}
 *     />
 *     <AppShellHeader>…</AppShellHeader>
 *     <AppShellMain>…</AppShellMain>
 *   </AppShell>
 */

type Icon = ComponentType<{ className?: string }>;

/** A page in the panel of a rail section. */
export type NavRailLink = {
  label: string;
  href: string;
  description?: string;
  /** The page that is open. */
  current?: boolean;
  /** A count beside the link. */
  badge?: number;
};

/** A section of the rail: a link (`href`), or a panel of pages (`children`). */
export type NavRailEntry = {
  /** One or two short words: the label sits under the icon in 80px. */
  label: string;
  icon: Icon;
  href?: string;
  current?: boolean;
  /** A count on the icon. */
  badge?: number;
  /** What the count means for screen readers, e.g. "12 açık başvuru". */
  badgeLabel?: string;
  /** danger (default) for counts that need attention, neutral for plain totals. */
  badgeTone?: "danger" | "neutral";
  /** Pages of the section: a panel beside the rail, a sheet on phones. The entry is then not a link itself. */
  children?: readonly NavRailLink[];
};

/** The main action at the top of the rail: a link (`href`) or a button (`onSelect`). */
export type NavRailAction = {
  label: string;
  icon: Icon;
  href?: string;
  onSelect?: () => void;
};

type Anchor = ComponentType<ComponentProps<"a">>;
const PlainAnchor: Anchor = (props) => <a {...props} />;

const isCurrent = (entry: NavRailEntry) => !!entry.current || !!entry.children?.some((link) => link.current);

/**
 * The navigation rail: a narrow column of main sections on desktop, the
 * bottom tab bar on phones. Inside AppShell it takes the sidebar's place.
 */
export function NavRail({
  items,
  footerItems = [],
  brand,
  action,
  footer,
  label = "Ana menü",
  moreLabel = "Diğer",
  linkComponent = PlainAnchor,
  mobile,
  className,
  ...props
}: Omit<ComponentProps<"nav">, "children"> & {
  /** The main sections; up to seven reads well. */
  items: readonly NavRailEntry[];
  /** Sections at the bottom of the rail, an icon alone with a tooltip: settings, help. In "Diğer" on phones. */
  footerItems?: readonly NavRailEntry[];
  /** The logo mark at the top, as high as the app bar. Desktop only. */
  brand?: ReactNode;
  /**
   * The main action, a tile above the sections named by a tooltip. Desktop
   * only: on phones the page's floating button (PageAction) carries it.
   */
  action?: NavRailAction;
  /** Under the rail: the account button. In "Diğer" on phones. */
  footer?: ReactNode;
  /** Accessible name of the menu. */
  label?: string;
  /** The last tab on phones, for what does not fit. */
  moreLabel?: string;
  /** Draws the links, for a router: takes the props of an `<a>`. */
  linkComponent?: Anchor;
  /** Forces the phone (true) or desktop (false) presentation. */
  mobile?: boolean;
}) {
  const shell = useAppShell();
  const phone = useIsMobile(mobile ?? shell?.mobile);
  const register = shell?.register;
  // The tab bar is the shell's bottom bar: page footers and FABs move above it.
  useLayoutEffect(() => {
    if (!register || !phone) return;
    return register("bottomNav");
  }, [register, phone]);
  const parts = { items, footerItems, footer, label, A: linkComponent, inShell: !!shell, className, props };
  return phone ? (
    <PhoneBar {...parts} moreLabel={moreLabel} />
  ) : (
    <Rail {...parts} brand={brand} action={action} />
  );
}

type Parts = {
  items: readonly NavRailEntry[];
  footerItems: readonly NavRailEntry[];
  footer?: ReactNode;
  label: string;
  A: Anchor;
  inShell: boolean;
  className?: string;
  props: Omit<ComponentProps<"nav">, "children">;
};

// Moves focus between the sections with the arrow keys.
function moveFocus(event: KeyboardEvent<HTMLElement>, selector: string) {
  if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
  const all = [...event.currentTarget.querySelectorAll<HTMLElement>(selector)];
  const at = all.indexOf(document.activeElement as HTMLElement);
  if (at < 0) return;
  event.preventDefault();
  all[(at + (event.key === "ArrowDown" ? 1 : all.length - 1)) % all.length]?.focus();
}

/* ------------------------------------------------------------ desktop rail */

const railItemClass = cn(
  "group/rail-item relative flex w-full flex-col items-center gap-1 rounded-md py-1 font-medium text-(--sidebar-fg-muted) text-tab outline-none transition-colors duration-(--duration-fast)",
  "hover:text-(--sidebar-item-active-fg) data-[state=open]:text-(--sidebar-item-active-fg)",
  "data-current:font-semibold data-current:text-(--sidebar-item-active-fg)",
);

const railPillClass = cn(
  "relative grid h-8 w-14 place-items-center rounded-full transition-colors duration-(--duration-fast)",
  "group-hover/rail-item:bg-(--sidebar-item-hover) group-data-[state=open]/rail-item:bg-(--sidebar-item-hover)",
  "group-data-current/rail-item:bg-transparent group-focus-visible/rail-item:shadow-(--focus-shadow)",
);

function Rail({
  items,
  footerItems,
  footer,
  brand,
  action,
  label,
  A,
  inShell,
  className,
  props,
}: Parts & { brand?: ReactNode; action?: NavRailAction }) {
  const body = useRef<HTMLDivElement>(null);
  const mark = useRef<HTMLSpanElement>(null);
  const at = [...items, ...footerItems].findIndex(isCurrent);

  // The pill behind the open section: one element that slides between them.
  // biome-ignore lint/correctness/useExhaustiveDependencies: placed again when the open section changes.
  useLayoutEffect(() => {
    const box = body.current;
    const pill = mark.current;
    if (!box || !pill) return;
    const place = () => {
      const target = box.querySelector<HTMLElement>("[data-current] [data-slot=nav-rail-pill]");
      pill.style.opacity = target ? "1" : "0";
      if (target) {
        const top = target.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop;
        pill.style.translate = `0 ${top}px`;
      }
    };
    place();
    // Slide from the second placement on, not in from the top on the first.
    const frame = requestAnimationFrame(() => pill.setAttribute("data-ready", ""));
    const resize = new ResizeObserver(place);
    for (const el of [box, ...box.children]) resize.observe(el);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
    };
  }, [at]);

  return (
    <TooltipProvider>
      <nav
        aria-label={label}
        data-slot="nav-rail"
        onKeyDown={(event) => moveFocus(event, "[data-slot=nav-rail-item]")}
        className={cn(
          "on-dark flex w-20 shrink-0 flex-col border-(--sidebar-border) border-r bg-(--sidebar-bg) text-(--sidebar-fg) print:hidden",
          inShell ? "sticky top-0 h-(--shell-h) self-start [grid-area:sidebar]" : "h-full",
          className,
        )}
        {...props}
      >
        {brand ? (
          <div data-slot="nav-rail-brand" className="grid h-(--topbar-h) shrink-0 place-items-center">
            {brand}
          </div>
        ) : null}
        {action ? <RailAction action={action} A={A} first={!brand} /> : null}
        <div
          ref={body}
          data-slot="nav-rail-body"
          className="relative flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain px-1 py-1"
        >
          <span
            ref={mark}
            aria-hidden
            data-slot="nav-rail-indicator"
            className="pointer-events-none absolute inset-x-0 top-0 h-8 opacity-0 data-ready:transition-[translate,opacity] data-ready:duration-(--duration-base) data-ready:ease-(--ease-out)"
          >
            <span className="absolute inset-y-1.5 left-0 w-0.5 rounded-r-full bg-(--sidebar-accent-fg)" />
            <span className="mx-auto block h-8 w-14 rounded-full bg-(--sidebar-item-active-bg)" />
          </span>
          <ul className="grid gap-0.5">
            {items.map((entry) => (
              <li key={entry.label}>
                <RailItem entry={entry} A={A} />
              </li>
            ))}
          </ul>
          {footerItems.length > 0 ? (
            <ul className="mt-auto grid gap-0.5">
              {footerItems.map((entry) => (
                <li key={entry.label}>
                  <RailItem entry={entry} A={A} compact />
                </li>
              ))}
            </ul>
          ) : null}
        </div>
        {footer ? (
          <div
            data-slot="nav-rail-footer"
            className="grid shrink-0 place-items-center border-(--sidebar-border) border-t py-3"
          >
            {footer}
          </div>
        ) : null}
      </nav>
    </TooltipProvider>
  );
}

// The main action: a raised tile, named by a tooltip so the sections keep the room.
function RailAction({ action, A, first }: { action: NavRailAction; A: Anchor; first: boolean }) {
  const { icon: Icon, label, href, onSelect } = action;
  const className =
    "grid size-14 place-items-center rounded-xl bg-(--sidebar-accent-fg) text-(--sidebar-bg) shadow-(--shadow-md) outline-none transition-[background-color,scale] duration-(--duration-fast) hover:bg-(--sidebar-item-active-fg) focus-visible:shadow-(--focus-shadow) active:scale-95";
  const body = (
    <>
      <Icon className="size-6" />
      <span className="sr-only">{label}</span>
    </>
  );
  return (
    <div
      data-slot="nav-rail-action"
      className={cn("flex shrink-0 justify-center px-1 pb-3", first && "pt-3")}
    >
      <Tooltip>
        <TooltipTrigger asChild>
          {href ? (
            <A href={href} onClick={onSelect} className={className}>
              {body}
            </A>
          ) : (
            <button type="button" onClick={onSelect} className={className}>
              {body}
            </button>
          )}
        </TooltipTrigger>
        <TooltipContent side="right">{label}</TooltipContent>
      </Tooltip>
    </div>
  );
}

function Count({ entry, className }: { entry: NavRailEntry; className?: string }) {
  if (!entry.badge) return null;
  return (
    <span
      aria-hidden={entry.badgeLabel ? true : undefined}
      className={cn(
        "absolute -top-1 right-1.5 inline-flex h-[1.125rem] min-w-[1.125rem] items-center justify-center rounded-full px-1 font-semibold text-2xs tabular leading-none",
        entry.badgeTone === "neutral"
          ? "bg-(--surface-active) text-foreground shadow-[0_0_0_1px_var(--border-default)]"
          : "bg-(--danger-bg) text-(--danger-fg)",
        className,
      )}
    >
      {entry.badge > 99 ? "99+" : entry.badge}
    </span>
  );
}

function RailItemBody({ entry, compact }: { entry: NavRailEntry; compact: boolean }) {
  const Icon = entry.icon;
  return (
    <>
      <span data-slot="nav-rail-pill" className={railPillClass}>
        <Icon className="size-5" />
        {entry.children ? <ChevronRightIcon className="absolute right-0.5 size-3 opacity-60" /> : null}
        <Count
          entry={entry}
          className={cn(
            "ring-2 ring-(--sidebar-bg)",
            entry.badgeTone === "neutral" &&
              "bg-(--sidebar-menu-bg) text-(--sidebar-item-active-fg) shadow-none",
          )}
        />
      </span>
      <span className={compact ? "sr-only" : "line-clamp-2 w-full px-0.5 text-center"}>{entry.label}</span>
      {entry.badge && entry.badgeLabel ? <span className="sr-only">, {entry.badgeLabel}</span> : null}
    </>
  );
}

// Items at the bottom are an icon alone, named by a tooltip: settings and
// help are known by their icons, and the rail keeps its room for the sections.
function RailItem({ entry, A, compact = false }: { entry: NavRailEntry; A: Anchor; compact?: boolean }) {
  if (entry.children) return <RailBranch entry={entry} links={entry.children} A={A} compact={compact} />;
  const link = (
    <A
      href={entry.href}
      data-slot="nav-rail-item"
      data-current={entry.current ? "" : undefined}
      aria-current={entry.current ? "page" : undefined}
      className={railItemClass}
    >
      <RailItemBody entry={entry} compact={compact} />
    </A>
  );
  if (!compact) return link;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{link}</TooltipTrigger>
      <TooltipContent side="right">{entry.label}</TooltipContent>
    </Tooltip>
  );
}

const panelRowClass = cn(
  "flex items-start gap-3 rounded-md px-2.5 py-2 text-sm outline-none transition-colors duration-(--duration-fast)",
  "hover:bg-(--surface-hover) focus-visible:bg-(--surface-hover) focus-visible:shadow-(--focus-shadow)",
  "aria-[current=page]:bg-(--surface-selected) aria-[current=page]:text-(--text-brand)",
);

// A section with pages: its panel opens on hover (mouse), press and the keyboard.
function RailBranch({
  entry,
  links,
  A,
  compact,
}: {
  entry: NavRailEntry;
  links: readonly NavRailLink[];
  A: Anchor;
  compact: boolean;
}) {
  const [open, setOpen] = useState(false);
  // Opened by the mouse resting on it: leaving closes it, a press keeps it.
  const byHover = useRef(false);
  const timer = useRef(0);
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const later = (run: () => void, ms: number) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(run, ms);
  };
  const enter = (event: PointerEvent) => {
    if (event.pointerType !== "mouse") return;
    if (open) window.clearTimeout(timer.current);
    else
      later(() => {
        byHover.current = true;
        setOpen(true);
      }, 120);
  };
  const leave = (event: PointerEvent) => {
    if (event.pointerType !== "mouse") return;
    window.clearTimeout(timer.current);
    if (open && byHover.current) later(() => setOpen(false), 200);
  };
  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        window.clearTimeout(timer.current);
        byHover.current = false;
        setOpen(next);
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          data-slot="nav-rail-item"
          data-current={isCurrent(entry) ? "" : undefined}
          onPointerEnter={enter}
          onPointerLeave={leave}
          onClick={(event) => {
            window.clearTimeout(timer.current);
            // The press after the mouse opened it keeps it open.
            if (open && byHover.current) {
              event.preventDefault();
              byHover.current = false;
            }
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowRight") {
              event.preventDefault();
              byHover.current = false;
              setOpen(true);
            }
          }}
          className={railItemClass}
        >
          <RailItemBody entry={entry} compact={compact} />
        </button>
      </PopoverTrigger>
      <PopoverContent
        side="right"
        align="start"
        sideOffset={8}
        data-slot="nav-rail-panel"
        className="w-64 p-1.5"
        onPointerEnter={(event) => event.pointerType === "mouse" && window.clearTimeout(timer.current)}
        onPointerLeave={leave}
        ref={panel}
        onOpenAutoFocus={(event) => {
          // Radix would focus the panel itself (it skips links): the open page or the first one.
          event.preventDefault();
          if (byHover.current) return;
          const links = [...(panel.current?.querySelectorAll<HTMLElement>("a") ?? [])];
          (links.find((link) => link.getAttribute("aria-current") === "page") ?? links[0])?.focus();
        }}
        onCloseAutoFocus={(event) => {
          if (byHover.current) event.preventDefault();
        }}
        onKeyDown={(event) => {
          if (event.key === "ArrowLeft") {
            event.preventDefault();
            setOpen(false);
          } else moveFocus(event, "a");
        }}
      >
        <p className="px-2.5 pt-1.5 pb-1 font-semibold text-strong text-sm">{entry.label}</p>
        <ul className="grid gap-0.5">
          {links.map((link) => (
            <li key={link.href}>
              <A
                href={link.href}
                aria-current={link.current ? "page" : undefined}
                onClick={() => setOpen(false)}
                className={panelRowClass}
              >
                <LinkBody link={link} />
              </A>
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}

function LinkBody({ link }: { link: NavRailLink }) {
  return (
    <>
      <span className="grid min-w-0 flex-1 gap-0.5">
        <span className="font-medium">{link.label}</span>
        {link.description ? <span className="text-muted-foreground text-xs">{link.description}</span> : null}
      </span>
      {link.badge ? <span className="pt-px text-muted-foreground text-xs tabular">{link.badge}</span> : null}
    </>
  );
}

/* ------------------------------------------------------------ phone tab bar */

const tabClass = cn(
  "group/tab relative flex h-16 min-w-0 flex-col items-center justify-center gap-1 font-medium text-muted-foreground text-tab outline-none transition-colors duration-(--duration-fast) focus-visible:bg-(--surface-hover) focus-visible:shadow-(--focus-shadow-inset)",
  "data-current:text-(--tabs-fg-active)",
);

function TabBody({ entry }: { entry: NavRailEntry }) {
  const Icon = entry.icon;
  return (
    <>
      <span className="relative grid h-7 w-14 max-w-full place-items-center rounded-full transition-colors duration-(--duration-fast) group-data-current/tab:bg-brand-subtle">
        <Icon className="size-5" />
        <Count entry={entry} />
      </span>
      <span className="max-w-full truncate">{entry.label}</span>
      {entry.badge && entry.badgeLabel ? <span className="sr-only">, {entry.badgeLabel}</span> : null}
    </>
  );
}

const MORE = "\u0000more";

const rowClass = cn(
  "flex min-h-12 w-full items-center gap-3 rounded-md px-2 text-left text-sm outline-none transition-colors duration-(--duration-fast)",
  "hover:bg-(--surface-hover) focus-visible:bg-(--surface-hover) focus-visible:shadow-(--focus-shadow)",
  "aria-[current=page]:bg-(--surface-selected) aria-[current=page]:font-semibold aria-[current=page]:text-(--text-brand)",
);

function PhoneBar({
  items,
  footerItems,
  footer,
  label,
  moreLabel,
  A,
  inShell,
  className,
  props,
}: Parts & { moreLabel: string }) {
  // Which sheet: a section's pages or "Diğer"; kept while the sheet slides out.
  const [sheet, setSheet] = useState(MORE);
  const [open, setOpen] = useState(false);
  const show = (which: string) => {
    setSheet(which);
    setOpen(true);
  };
  // At most five tabs: four and "Diğer" when the rest would not fit.
  const more = items.length > 5 || footerItems.length > 0 || footer != null;
  const shown = more ? items.slice(0, 4) : items;
  const rest = more ? [...items.slice(4), ...footerItems] : [];
  const branch = items.find((entry) => entry.label === sheet && entry.children);
  const close = () => setOpen(false);

  return (
    <>
      <nav
        aria-label={label}
        data-slot="nav-rail"
        data-variant="tabs"
        className={cn(
          "sticky bottom-0 z-30 grid auto-cols-fr grid-flow-col border-(--topbar-border) border-t bg-(--topbar-bg) pb-[env(safe-area-inset-bottom)] shadow-(--bottom-nav-shadow) print:hidden",
          inShell && "[grid-area:bottom]",
          className,
        )}
        {...props}
      >
        {shown.map((entry) =>
          entry.children ? (
            <button
              key={entry.label}
              type="button"
              data-slot="nav-rail-item"
              data-current={isCurrent(entry) ? "" : undefined}
              aria-haspopup="dialog"
              onClick={() => show(entry.label)}
              className={tabClass}
            >
              <TabBody entry={entry} />
            </button>
          ) : (
            <A
              key={entry.label}
              href={entry.href}
              data-slot="nav-rail-item"
              data-current={entry.current ? "" : undefined}
              aria-current={entry.current ? "page" : undefined}
              className={tabClass}
            >
              <TabBody entry={entry} />
            </A>
          ),
        )}
        {more ? (
          <button
            type="button"
            data-slot="nav-rail-item"
            data-current={rest.some(isCurrent) ? "" : undefined}
            aria-haspopup="dialog"
            onClick={() => show(MORE)}
            className={tabClass}
          >
            <TabBody entry={{ label: moreLabel, icon: EllipsisIcon }} />
          </button>
        ) : null}
      </nav>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="bottom" className="gap-0 rounded-t-xl">
          <SheetHeader>
            <SheetTitle>{branch ? branch.label : moreLabel}</SheetTitle>
            <SheetDescription className="sr-only">{label}</SheetDescription>
          </SheetHeader>
          <div className="grid gap-0.5 px-3 pb-3">
            {branch?.children
              ? branch.children.map((link) => (
                  <A
                    key={link.href}
                    href={link.href}
                    aria-current={link.current ? "page" : undefined}
                    onClick={close}
                    className={cn(rowClass, "items-start py-2.5")}
                  >
                    <LinkBody link={link} />
                  </A>
                ))
              : rest.map((entry) => <SheetEntry key={entry.label} entry={entry} A={A} close={close} />)}
          </div>
          {!branch && footer ? (
            <div data-slot="nav-rail-footer" className="border-t px-4 py-3">
              {footer}
            </div>
          ) : null}
        </SheetContent>
      </Sheet>
    </>
  );
}

function SheetEntry({ entry, A, close }: { entry: NavRailEntry; A: Anchor; close: () => void }) {
  const Icon = entry.icon;
  const icon = (
    <span className="grid size-9 shrink-0 place-items-center rounded-md bg-(--surface-muted) text-muted-foreground">
      <Icon className="size-4.5" />
    </span>
  );
  const count = entry.badge ? (
    <span className="ml-auto text-muted-foreground text-xs tabular">
      {entry.badge}
      {entry.badgeLabel ? <span className="sr-only">, {entry.badgeLabel}</span> : null}
    </span>
  ) : null;
  if (!entry.children) {
    return (
      <A
        href={entry.href}
        aria-current={entry.current ? "page" : undefined}
        onClick={close}
        className={cn(rowClass, "font-medium")}
      >
        {icon}
        {entry.label}
        {count}
      </A>
    );
  }
  return (
    <div className="grid gap-0.5 py-1">
      <p className="flex min-h-10 items-center gap-3 px-2 font-semibold text-sm text-strong">
        {icon}
        {entry.label}
        {count}
      </p>
      {entry.children.map((link) => (
        <A
          key={link.href}
          href={link.href}
          aria-current={link.current ? "page" : undefined}
          onClick={close}
          className={cn(rowClass, "min-h-11 pl-14")}
        >
          {link.label}
        </A>
      ))}
    </div>
  );
}
