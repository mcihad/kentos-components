import { MenuIcon, SearchIcon, XIcon } from "lucide-react";
import { Slot } from "radix-ui";
import {
  type ComponentProps,
  type ComponentType,
  type CSSProperties,
  createContext,
  type MouseEvent,
  type ReactNode,
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
  useState,
} from "react";
import { Kbd } from "../common/kbd";
import { useScrollbarWidth } from "../lib/scrollbar";
import { formatShortcut } from "../lib/shortcut";
import { useIsMobile } from "../lib/use-mobile";
import { cn } from "../lib/utils";
import { useKitWords } from "../lib/words";
import { Breadcrumb, BreadcrumbList } from "../ui/breadcrumb";
import { Button } from "../ui/button";
import { Sheet, SheetContent, SheetTitle } from "../ui/sheet";
import { Tooltip, TooltipContent, TooltipTrigger } from "../ui/tooltip";
import { Sidebar, SidebarProvider, SidebarTrigger, useSidebar } from "./sidebar";

/*
 * The application frame. Every region is a component that appears only when
 * it is used (or hidden with `hidden`):
 *
 *   <AppShell sidebarStorageKey="app-sidebar">
 *     <AppShellSidebar>…sidebar parts…</AppShellSidebar>   left rail / phone drawer
 *     <AppShellBanner>…</AppShellBanner>                    announcement strip
 *     <AppShellHeader>                                       app bar, sticky
 *       <AppShellMenuButton /> <AppShellBrand … /> <AppShellBreadcrumb>…</AppShellBreadcrumb>
 *       <AppShellNav>…</AppShellNav> <AppShellSearch … /> <AppShellActions>…</AppShellActions>
 *     </AppShellHeader>
 *     <AppShellMain>…pages…</AppShellMain>
 *     <AppShellFooter>…</AppShellFooter>                    status line
 *     <AppShellBottomNav>…</AppShellBottomNav>              phone tab bar
 *   </AppShell>
 *
 * Each region places itself in a named grid area, so their order and any
 * wrapper components around them do not matter. Regions register with the
 * shell, so others can adapt: the menu button opens the sidebar or, without
 * one, the navigation drawer; with a bottom tab bar, page footers and
 * floating buttons move above it (--shell-bottom).
 *
 * With pageHeader="bar" pages have no big header: the app bar shows where
 * the page is (AppShellBreadcrumb) and the page opens with a slim row, its
 * icon and title on the left and its actions as a toolbar on the right.
 *
 * With pageHeader="tabs" the app bar holds the open pages as tabs
 * (PageTabs), which name the page, so pages show no title at all. On desktop
 * the tabs stand on the sidebar's colour, which frames the page, and the
 * current tab has the page's colour and runs into it. The page's search,
 * filters and actions make one toolbar row at its top; an application may
 * place the actions at the end of the tabs instead (AppShellPageActions). On
 * phones the bar is the page's colour and the tabs open from a sheet.
 */

type Part = "sidebar" | "header" | "nav" | "bottomNav" | "banner" | "footer" | "breadcrumb";

type ShellState = {
  has: (part: Part) => boolean;
  register: (part: Part) => () => void;
  navOpen: boolean;
  setNavOpen: (open: boolean) => void;
  /** The phone (true) or desktop (false) layout forced on the shell; undefined follows the viewport. */
  mobile?: boolean;
  /** The shell is the page itself and scrolls with it, not a box of a fixed height. */
  isPage: boolean;
  /** Where pages show their heading (see AppShell). */
  pageHeader: PageHeaderMode;
  /** Called by PageWrapper with its title (see AppShell's onPageTitle). */
  onPageTitle?: (title: string) => void;
  /** Pages show their description under the slim title row (see AppShell's pageDescription). */
  pageDescription: boolean;
  /** The element of AppShellPageActions, where a page puts its actions in "tabs" mode on desktop. */
  pageSlot: HTMLElement | null;
  setPageSlot: (el: HTMLElement | null) => void;
};

/** Where pages show their heading: see the pageHeader prop of AppShell. */
export type PageHeaderMode = "page" | "bar" | "tabs";

const ShellContext = createContext<ShellState | null>(null);

// Inside the app bar (true) or elsewhere, such as the navigation drawer.
const AppBarContext = createContext(false);

/** The shell's state, or null outside an AppShell. */
export function useAppShell(): ShellState | null {
  return useContext(ShellContext);
}

// Announces a region while it is mounted.
function useRegion(part: Part, active = true) {
  // Depend on the stable register function, not on the shell state, which
  // changes with every registration.
  const register = useContext(ShellContext)?.register;
  useLayoutEffect(() => {
    if (!register || !active) return;
    return register(part);
  }, [register, part, active]);
}

const areas = `"sidebar banner" "sidebar header" "sidebar main" "sidebar footer" "bottom bottom"`;

/**
 * The root: holds the sidebar state and lays the regions out. By default it
 * fills the window; with `height` it becomes a scrolling box of that height
 * (previews, embedded apps).
 */
export function AppShell({
  sidebarStorageKey,
  defaultSidebarCollapsed,
  sidebarShortcut,
  mobile,
  pageHeader = "page",
  onPageTitle,
  pageDescription = false,
  height,
  skipLinkLabel: ownSkipLinkLabel,
  className,
  style,
  children,
}: {
  sidebarStorageKey?: string;
  defaultSidebarCollapsed?: boolean;
  /** Letter toggling the sidebar with ⌘/Ctrl (default "b"); null disables it. */
  sidebarShortcut?: string | null;
  /** Forces the phone (true) or desktop (false) layout. */
  mobile?: boolean;
  /**
   * Where pages show their heading. "page" (default): PageWrapper draws a
   * header with icon, title, description and actions. "bar": the app bar
   * shows where the page is (AppShellBreadcrumb) and the page opens with a
   * slim row: icon, title and meta on the left, filters and the actions as a
   * toolbar on the right (on phones the app bar names the page and the
   * actions are the floating button). PageWrapper's big header appears only
   * with showHeader. "tabs": the app bar holds the open pages (PageTabs) on
   * the sidebar's colour, and pages show no title: their slim row is their
   * toolbar, with the meta and the filters first and the actions at the end
   * (or at the end of the tabs, where AppShellPageActions stands).
   */
  pageHeader?: PageHeaderMode;
  /**
   * Called with the title of the PageWrapper that shows, and again when it
   * changes, such as when a record has loaded: to name the page's tab or the
   * browser's tab. Pass a stable function.
   */
  onPageTitle?: (title: string) => void;
  /**
   * With pageHeader="bar", shows the description of each PageWrapper as a quiet line under its title row, on phones
   * above the filters. For an application whose users meet its words for the first time. Default: read by screen
   * readers only. A page decides for itself with its showDescription.
   */
  pageDescription?: boolean;
  /** A fixed height (e.g. "560px"); the shell then scrolls inside itself. */
  height?: string;
  skipLinkLabel?: string;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  const say = useKitWords();
  const skipLinkLabel = ownSkipLinkLabel ?? say("İçeriğe geç");
  const [counts, setCounts] = useState<Partial<Record<Part, number>>>({});
  const [navOpen, setNavOpen] = useState(false);
  const [pageSlot, setPageSlot] = useState<HTMLElement | null>(null);
  const register = useCallback((part: Part) => {
    setCounts((c) => ({ ...c, [part]: (c[part] ?? 0) + 1 }));
    return () => setCounts((c) => ({ ...c, [part]: Math.max(0, (c[part] ?? 1) - 1) }));
  }, []);
  const state = useMemo<ShellState>(
    () => ({
      has: (p) => (counts[p] ?? 0) > 0,
      register,
      navOpen,
      setNavOpen,
      mobile,
      isPage: !height,
      pageHeader,
      onPageTitle,
      pageDescription,
      pageSlot,
      setPageSlot,
    }),
    [counts, register, navOpen, mobile, height, pageHeader, onPageTitle, pageDescription, pageSlot],
  );
  const bottomNav = (counts.bottomNav ?? 0) > 0;
  useScrollbarWidth();
  // The page keeps the room of its scroll bar (`html[data-app-shell]` in tokens.css).
  useLayoutEffect(() => {
    if (height) return;
    const root = document.documentElement;
    root.toggleAttribute("data-app-shell", true);
    return () => {
      root.removeAttribute("data-app-shell");
    };
  }, [height]);

  return (
    <ShellContext.Provider value={state}>
      <SidebarProvider
        storageKey={sidebarStorageKey}
        defaultCollapsed={defaultSidebarCollapsed}
        toggleShortcut={sidebarShortcut}
        mobile={mobile}
        data-slot="app-shell"
        data-bottom-nav={bottomNav || undefined}
        className={cn(
          "grid min-h-svh w-full grid-cols-[auto_minmax(0,1fr)] grid-rows-[auto_auto_1fr_auto_auto] bg-background",
          // Room the app bar takes at the top; what sticks below it starts there.
          (counts.header ?? 0) > 0 && "[--shell-top:calc(var(--topbar-h)+env(safe-area-inset-top))]",
          // Room the bottom tab bar takes on phones; page footers and FABs add it.
          // The bar already clears the home indicator, so they must not
          // (--page-safe-bottom).
          bottomNav &&
            "max-md:[--shell-bottom:calc(4rem+env(safe-area-inset-bottom))] max-md:[--page-safe-bottom:0px]",
          bottomNav &&
            mobile &&
            "[--shell-bottom:calc(4rem+env(safe-area-inset-bottom))] [--page-safe-bottom:0px]",
          height && "relative min-h-0 overflow-y-auto overscroll-contain",
          className,
        )}
        style={{
          gridTemplateAreas: areas,
          ["--shell-h" as string]: height ?? "100svh",
          ...(height ? { height } : null),
          ...style,
        }}
      >
        <a
          href="#app-main"
          className="sr-only z-50 rounded-md bg-primary px-3 py-2 font-semibold text-primary-foreground text-sm focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
        >
          {skipLinkLabel}
        </a>
        {children}
      </SidebarProvider>
    </ShellContext.Provider>
  );
}

/** The left rail (a drawer on phones). Children are the sidebar parts (SidebarHeader, SidebarContent…). */
export function AppShellSidebar({
  hidden = false,
  className,
  ...props
}: ComponentProps<typeof Sidebar> & { hidden?: boolean }) {
  useRegion("sidebar", !hidden);
  const { isMobile } = useSidebar();
  const tabs = useAppShell()?.pageHeader === "tabs";
  if (hidden) return null;
  // The grid placement and shell height are for the desktop rail only: the
  // phone drawer is portalled out of the shell and sizes to the viewport.
  // With tabs the rail and the tabs are one frame, with no line between them.
  return (
    <Sidebar
      className={cn(
        !isMobile && "[grid-area:sidebar] h-(--shell-h) self-start",
        !isMobile && tabs && "border-r-0",
        className,
      )}
      {...props}
    />
  );
}

/** A strip above the app bar for announcements (maintenance, trial ends). */
export function AppShellBanner({
  hidden = false,
  tone = "info",
  className,
  children,
  ...props
}: ComponentProps<"div"> & { hidden?: boolean; tone?: "info" | "warning" | "danger" | "brand" }) {
  useRegion("banner", !hidden);
  if (hidden) return null;
  return (
    <div
      role="status"
      data-slot="app-shell-banner"
      className={cn(
        "flex min-h-10 items-center justify-center gap-2 px-4 py-2 text-center text-sm [grid-area:banner] print:hidden",
        tone === "info" && "bg-(--status-info-bg) text-(--status-info-fg)",
        tone === "warning" && "bg-(--status-warning-bg) text-(--status-warning-fg)",
        tone === "danger" && "bg-(--status-danger-bg) text-(--status-danger-fg)",
        tone === "brand" && "bg-primary text-primary-foreground",
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

/** The app bar: sticky at the top of the content column. */
export function AppShellHeader({
  hidden = false,
  className,
  children,
  ...props
}: ComponentProps<"header"> & { hidden?: boolean }) {
  useRegion("header", !hidden);
  const shell = useAppShell();
  // Measured here, not read from the sidebar, so the header also works without a SidebarProvider.
  const isMobile = useIsMobile(shell?.mobile);
  const mode = shell?.pageHeader;
  // With tabs on desktop it is no bar of its own: the tabs stand on the sidebar's colour, which frames the
  // page, and the frame rounds into the page at its top left. On phones it is the page's colour.
  const frame = mode === "tabs" && !isMobile;
  if (hidden) return null;
  return (
    <header
      data-slot="app-shell-header"
      data-frame={frame || undefined}
      className={cn(
        "sticky top-0 z-30 flex h-[calc(var(--topbar-h)+env(safe-area-inset-top))] min-w-0 shrink-0 items-center gap-2 px-2 pt-[env(safe-area-inset-top)] [grid-area:header] md:gap-3 md:px-4 print:hidden",
        mode !== "tabs" && "border-(--topbar-border) border-b bg-(--topbar-bg) shadow-(--topbar-shadow)",
        mode === "tabs" && !frame && "bg-background",
        frame && "on-dark gap-1 bg-(--sidebar-bg) pl-1.5 text-(--sidebar-fg) md:gap-1 md:pr-2 md:pl-1.5",
        // Up to the edge of the screen, also over the room that the page keeps for its scroll bar. One surface with the
        // bar, above it: where two parts only met, the light page would show between them as a line.
        frame &&
          shell?.isPage &&
          "after:pointer-events-none after:fixed after:top-0 after:right-0 after:-z-10 after:h-[calc(var(--topbar-h)+env(safe-area-inset-top))] after:w-1/2 after:bg-(--sidebar-bg) print:after:hidden",
        // The corner of the page, drawn like the foot of a tab (`kentos-page-tab`). It reaches over the edges of the bar
        // and the menu, so no light line shows between them.
        frame &&
          "before:pointer-events-none before:absolute before:top-full before:left-0 before:size-(--frame-r) before:rounded-tl-(--frame-r) before:shadow-[0_0_0_var(--frame-r)_var(--sidebar-bg)] before:[clip-path:inset(-1px_1px_1px_-1px)]",
        className,
      )}
      {...props}
    >
      <AppBarContext.Provider value={true}>{children}</AppBarContext.Provider>
    </header>
  );
}

/**
 * Opens the sidebar on phones and collapses it on desktop; without a sidebar
 * it opens the navigation drawer on phones. Renders nothing when there is
 * neither. On the frame of the tabs it stands in their band, so its icon
 * shares the line of theirs.
 */
export function AppShellMenuButton({ className }: { className?: string }) {
  const say = useKitWords();
  const shell = useAppShell();
  const isMobile = useIsMobile(shell?.mobile);
  const onFrame = shell?.pageHeader === "tabs" && !isMobile;
  if (shell?.has("sidebar")) {
    // On the frame of the tabs it takes the sidebar's colours.
    const trigger = (
      <SidebarTrigger
        className={cn(
          onFrame &&
            "text-(--sidebar-fg-muted) hover:bg-(--sidebar-item-hover) hover:text-(--sidebar-fg) active:bg-(--sidebar-item-active-bg)",
          className,
        )}
      />
    );
    // There it stands in the band of the tabs at the foot of the bar, not in the middle of the bar, so its icon and
    // the icons of the tabs share one line.
    return onFrame ? (
      <div data-slot="app-shell-menu-button" className="flex h-(--page-tab-h) shrink-0 items-center self-end">
        {trigger}
      </div>
    ) : (
      trigger
    );
  }
  if (shell?.has("nav"))
    return (
      <Button
        variant="ghost"
        size="icon"
        aria-label={say("Menüyü aç")}
        aria-expanded={shell.navOpen}
        onClick={() => shell.setNavOpen(true)}
        className={cn("md:hidden", className)}
      >
        <MenuIcon className="size-5" />
      </Button>
    );
  return null;
}

/**
 * Logo and name in the app bar. With a sidebar (which shows the brand on
 * desktop) it appears on phones only; followed by an AppShellBreadcrumb it
 * shrinks to the logo on phones, beside the page's title.
 */
export function AppShellBrand({
  logo,
  title,
  asChild = false,
  className,
  children,
  ...props
}: Omit<ComponentProps<"a">, "title"> & {
  logo?: ReactNode;
  title: ReactNode;
  /** Render the child element (a router link to the home page). */
  asChild?: boolean;
}) {
  const shell = useAppShell();
  const inBar = useContext(AppBarContext);
  const isMobile = useIsMobile(shell?.mobile);
  const logoOnly = inBar && isMobile && !!logo && !!shell?.has("breadcrumb");
  const Comp = asChild ? Slot.Root : "a";
  return (
    <Comp
      data-slot="app-shell-brand"
      className={cn(
        "flex min-h-10 min-w-0 shrink-0 items-center gap-2 rounded-md outline-none focus-visible:shadow-(--focus-shadow) md:min-h-(--touch-min)",
        // On a phone the name gives way to the buttons beside it.
        isMobile && !logoOnly && "shrink",
        logoOnly && "min-w-10 justify-center md:min-w-(--touch-min)",
        shell?.has("sidebar") && "md:hidden",
        className,
      )}
      {...props}
    >
      {logo ? <span className="grid size-7 shrink-0 place-items-center">{logo}</span> : null}
      <Slot.Slottable>{children}</Slot.Slottable>
      <span className={cn("truncate font-semibold text-lg text-strong", logoOnly && "sr-only")}>{title}</span>
    </Comp>
  );
}

/** A flexible gap pushing what follows to the end of the app bar. */
export function AppShellSpacer() {
  return <div aria-hidden className="flex-1" />;
}

/**
 * The search entry of the app bar: a wide field-like button on desktop, an
 * icon on phones. It opens whatever search the application has (a command
 * palette); the shortcut is only displayed.
 */
export function AppShellSearch({
  placeholder: ownPlaceholder,
  shortcut = formatShortcut("mod+k"),
  onClick,
  className,
}: {
  placeholder?: string;
  shortcut?: string | null;
  onClick: () => void;
  className?: string;
}) {
  const say = useKitWords();
  const placeholder = ownPlaceholder ?? say("Ara");
  return (
    <>
      <button
        type="button"
        onClick={onClick}
        className={cn(
          "@container/search hidden h-(--control-h-sm) w-[min(21rem,38vw)] min-w-(--control-h-sm) items-center gap-2 rounded-md border border-(--input-border) bg-(--input-bg) px-2.5 text-muted-foreground text-sm transition-colors duration-(--duration-fast) hover:border-(--input-border-hover) hover:text-foreground focus-visible:shadow-(--focus-shadow) focus-visible:outline-none md:flex",
          className,
        )}
      >
        <SearchIcon className="size-4 shrink-0" />
        <span className="flex-1 truncate text-left">{placeholder}</span>
        {shortcut ? <Kbd className="@max-[9rem]/search:hidden">{shortcut}</Kbd> : null}
      </button>
      <Button variant="ghost" size="icon" className="md:hidden" onClick={onClick} aria-label={placeholder}>
        <SearchIcon className="size-5" />
      </Button>
    </>
  );
}

/**
 * Where the current page is, in the app bar: BreadcrumbItem, BreadcrumbLink,
 * BreadcrumbPage and BreadcrumbSeparator from ui/breadcrumb, the current page
 * last. On phones only that last item shows, as the screen's title. After an
 * AppShellBrand, start with a separator.
 */
export function AppShellBreadcrumb({
  label: ownLabel,
  className,
  children,
}: {
  label?: string;
  className?: string;
  children: ReactNode;
}) {
  const say = useKitWords();
  const label = ownLabel ?? say("Konum");
  useRegion("breadcrumb");
  const shell = useAppShell();
  const isMobile = useIsMobile(shell?.mobile);
  return (
    <div data-slot="app-shell-breadcrumb" className={cn("flex min-w-0 items-center", className)}>
      <Breadcrumb aria-label={label} className="min-w-0">
        <BreadcrumbList
          className={cn(
            // One line: the pages above give way first, the current page truncates last.
            "flex-nowrap [&>[data-slot=breadcrumb-item]:not(:last-child)]:max-w-max [&>[data-slot=breadcrumb-item]:not(:last-child)]:flex-[1_1_0%]",
            isMobile &&
              "[&>li:not(:last-child)]:hidden [&_[data-slot=breadcrumb-page]]:font-semibold [&_[data-slot=breadcrumb-page]]:text-base",
          )}
        >
          {children}
        </BreadcrumbList>
      </Breadcrumb>
    </div>
  );
}

/**
 * Where the current page puts its actions with pageHeader="tabs": place it
 * last in AppShellHeader. On desktop it is the page's corner of the frame: in
 * the page's colour and curving into the page like the current tab, so the
 * actions read as the page's own, and it is there only while the page has
 * actions. On phones it is left out: the actions are the floating button.
 */
export function AppShellPageActions({ className, children, ...props }: ComponentProps<"div">) {
  const shell = useAppShell();
  const isMobile = useIsMobile(shell?.mobile);
  const setPageSlot = shell?.setPageSlot;
  const ref = useCallback((el: HTMLDivElement | null) => setPageSlot?.(el), [setPageSlot]);
  if (isMobile) return null;
  return (
    <div
      data-slot="app-shell-page-actions"
      className={cn(
        "relative isolate -mr-2 flex h-(--page-tab-h) min-w-0 max-w-[50%] shrink-0 self-end [&:has(>[data-page-slot]:empty)]:hidden",
        className,
      )}
      {...props}
    >
      <span
        aria-hidden="true"
        className="kentos-page-tab"
        data-edge={shell?.isPage && shell.pageHeader === "tabs" ? "screen" : "page"}
      />
      <div
        ref={ref}
        data-page-slot=""
        className="scrollbar-none relative flex min-w-0 items-center overflow-x-auto px-2"
      >
        {children}
      </div>
    </div>
  );
}

/** Whether the app bar is the dark frame around the tabs of the pages, as on a desktop with `pageHeader="tabs"`. */
function useOnFrame(): boolean {
  const shell = useAppShell();
  const isMobile = useIsMobile(shell?.mobile);
  return shell?.pageHeader === "tabs" && !isMobile;
}

/** Buttons at the end of the app bar (notifications, appearance, account). Beside the tabs of the pages they share their line. */
export function AppShellActions({ className, ...props }: ComponentProps<"div">) {
  const onFrame = useOnFrame();
  return (
    <div
      data-slot="app-shell-actions"
      className={cn(
        "ml-auto flex shrink-0 items-center gap-1",
        onFrame && "h-(--page-tab-h) self-end",
        className,
      )}
      {...props}
    />
  );
}

/** A button of the app bar with an icon alone and its name in a tooltip, in the colours of the bar or of the frame around the tabs. */
export function AppShellAction({
  icon: Icon,
  label,
  className,
  ...props
}: Omit<ComponentProps<typeof Button>, "children" | "variant" | "size" | "title"> & {
  icon: ComponentType<{ className?: string }>;
  label: string;
}) {
  const onFrame = useOnFrame();
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size={onFrame ? "icon-sm" : "icon"}
          aria-label={label}
          data-slot="app-shell-action"
          className={cn(
            onFrame &&
              "text-(--sidebar-fg-muted) hover:bg-(--sidebar-item-hover) hover:text-(--sidebar-fg) active:bg-(--sidebar-item-active-bg)",
            className,
          )}
          {...props}
        >
          <Icon />
        </Button>
      </TooltipTrigger>
      <TooltipContent side="bottom">{label}</TooltipContent>
    </Tooltip>
  );
}

type NavPlace = "bar" | "drawer";
const NavPlaceContext = createContext<NavPlace>("bar");

/**
 * Horizontal navigation in the app bar for applications without a sidebar.
 * On phones the same items move into a drawer opened by AppShellMenuButton.
 */
export function AppShellNav({
  label: ownLabel,
  hidden = false,
  drawerHeader,
  className,
  children,
}: {
  label?: string;
  hidden?: boolean;
  /** Shown at the top of the phone drawer, e.g. the brand. */
  drawerHeader?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  const say = useKitWords();
  const label = ownLabel ?? say("Ana menü");
  useRegion("nav", !hidden);
  const shell = useAppShell();
  const sidebar = useSidebar();
  if (hidden) return null;
  const drawer = sidebar.isMobile && !shell?.has("sidebar");
  return (
    <>
      <nav
        aria-label={label}
        data-slot="app-shell-nav"
        className={cn(
          // As high as the bar, so the line under the current page is not cut off; the room at the sides is for the
          // focus ring of the first and the last item.
          "scrollbar-none relative -mx-(--ring-w) hidden min-w-0 items-center gap-0.5 self-stretch overflow-x-auto overflow-y-hidden px-(--ring-w) md:flex",
          sidebar.isMobile && "md:hidden",
          className,
        )}
      >
        <NavPlaceContext.Provider value="bar">{children}</NavPlaceContext.Provider>
      </nav>
      {drawer && shell ? (
        <Sheet open={shell.navOpen} onOpenChange={shell.setNavOpen}>
          <SheetContent
            side="left"
            showCloseButton={false}
            aria-describedby={undefined}
            className="w-[min(20rem,86vw)] gap-0 p-0 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] sm:max-w-none"
          >
            <SheetTitle className="sr-only">{label}</SheetTitle>
            <div className="flex items-center gap-2 border-b px-3 py-2.5">
              <AppBarContext.Provider value={false}>
                <div className="min-w-0 flex-1">{drawerHeader}</div>
              </AppBarContext.Provider>
              <button
                type="button"
                onClick={() => shell.setNavOpen(false)}
                aria-label={say("Menüyü kapat")}
                className="grid size-10 place-items-center rounded-md text-muted-foreground hover:bg-(--surface-hover) hover:text-foreground"
              >
                <XIcon className="size-5" />
              </button>
            </div>
            <nav aria-label={label} className="relative grid gap-0.5 overflow-y-auto p-2">
              <NavPlaceContext.Provider value="drawer">{children}</NavPlaceContext.Provider>
            </nav>
          </SheetContent>
        </Sheet>
      ) : null}
    </>
  );
}

/**
 * One navigation link: a compact tab in the app bar, a full row in the phone
 * drawer. Marks the current page with `active` or aria-current from a router
 * link (asChild).
 */
export function AppShellNavItem({
  icon: Icon,
  label,
  active,
  asChild = false,
  className,
  children,
  onClick,
  ...props
}: Omit<ComponentProps<"a">, "children"> & {
  icon?: ComponentType<{ className?: string }>;
  label: string;
  active?: boolean;
  asChild?: boolean;
  children?: ReactNode;
}) {
  const place = useContext(NavPlaceContext);
  const shell = useAppShell();
  const Comp = asChild ? Slot.Root : "a";
  const current = active ? { "aria-current": "page" as const } : {};
  return (
    <Comp
      data-slot="app-shell-nav-item"
      {...current}
      onClick={(e: MouseEvent<HTMLAnchorElement>) => {
        onClick?.(e);
        if (place === "drawer") shell?.setNavOpen(false);
      }}
      className={cn(
        "relative flex shrink-0 items-center gap-2 rounded-md font-medium text-muted-foreground text-sm outline-none transition-colors duration-(--duration-fast) hover:bg-(--surface-hover) hover:text-foreground focus-visible:shadow-(--focus-shadow) [&_svg]:size-4 [&_svg]:shrink-0",
        "aria-[current=page]:text-(--tabs-fg-active)",
        place === "bar"
          ? "h-(--control-h-sm) px-3 after:absolute after:inset-x-3 after:-bottom-[calc((var(--topbar-h)-var(--border-w)-var(--control-h-sm))/2)] after:h-0.5 after:rounded-full after:bg-(--tabs-indicator) after:opacity-0 aria-[current=page]:after:opacity-100"
          : "h-11 px-3 aria-[current=page]:bg-(--surface-selected)",
        className,
      )}
      {...props}
    >
      {Icon ? <Icon /> : null}
      <Slot.Slottable>{children}</Slot.Slottable>
      <span className="truncate">{label}</span>
    </Comp>
  );
}

/**
 * The content column; `contained` keeps it within --content-max-wide beside an open sidebar. The frame keeps that largest
 * width: a collapsed sidebar gives the page the width that it gave up, instead of wider gutters.
 */
export function AppShellMain({
  contained = true,
  className,
  children,
  ...props
}: ComponentProps<"main"> & { contained?: boolean }) {
  return (
    <main
      id="app-main"
      tabIndex={-1}
      data-slot="app-shell-main"
      className={cn("flex min-w-0 flex-col outline-none [grid-area:main]", className)}
      {...props}
    >
      <div
        className={cn(
          "flex w-full flex-1 flex-col",
          contained && [
            "mx-auto max-w-(--content-max-wide)",
            "[[data-sidebar=collapsed]>*>&]:max-w-[calc(var(--content-max-wide)+var(--sidebar-w)-var(--sidebar-w-collapsed))]",
            "[[data-sidebar=drawer]>*>&]:max-w-[calc(var(--content-max-wide)+var(--sidebar-w))]",
          ],
        )}
      >
        {children}
      </div>
    </main>
  );
}

/** A quiet status line under the content (version, connection, legal links). */
export function AppShellFooter({
  hidden = false,
  className,
  ...props
}: ComponentProps<"footer"> & { hidden?: boolean }) {
  useRegion("footer", !hidden);
  if (hidden) return null;
  return (
    <footer
      data-slot="app-shell-footer"
      className={cn(
        "flex min-h-9 flex-wrap items-center gap-x-4 gap-y-1 border-t px-4 py-2 text-muted-foreground text-xs [grid-area:footer] md:px-(--gutter) print:hidden",
        className,
      )}
      {...props}
    />
  );
}

/**
 * The phone tab bar: up to five primary destinations at the bottom, in
 * thumb reach. Hidden from md up (the sidebar or app bar navigation takes
 * over) unless `always`.
 */
export function AppShellBottomNav({
  label: ownLabel,
  hidden = false,
  always = false,
  className,
  children,
}: {
  label?: string;
  hidden?: boolean;
  always?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const say = useKitWords();
  const label = ownLabel ?? say("Alt menü");
  const sidebar = useSidebar();
  const visible = !hidden && (always || sidebar.isMobile);
  useRegion("bottomNav", visible);
  if (!visible) return null;
  return (
    <nav
      aria-label={label}
      data-slot="app-shell-bottom-nav"
      className={cn(
        "sticky bottom-0 z-30 grid auto-cols-fr grid-flow-col border-(--topbar-border) border-t bg-(--topbar-bg) pb-[env(safe-area-inset-bottom)] shadow-(--bottom-nav-shadow) [grid-area:bottom] print:hidden",
        className,
      )}
    >
      {children}
    </nav>
  );
}

/** One destination of the tab bar: icon over a short label, with an optional count. */
export function AppShellBottomNavItem({
  icon: Icon,
  label,
  badge,
  badgeLabel,
  badgeTone = "danger",
  active,
  asChild = false,
  className,
  children,
  ...props
}: Omit<ComponentProps<"a">, "children"> & {
  icon: ComponentType<{ className?: string }>;
  label: string;
  badge?: number;
  /** What the count means for screen readers, e.g. "12 açık hata". */
  badgeLabel?: string;
  /** danger for counts that need attention, neutral for plain totals. */
  badgeTone?: "danger" | "neutral";
  active?: boolean;
  asChild?: boolean;
  children?: ReactNode;
}) {
  const Comp = asChild ? Slot.Root : "a";
  const current = active ? { "aria-current": "page" as const } : {};
  return (
    <Comp
      data-slot="app-shell-bottom-nav-item"
      {...current}
      className={cn(
        "group/bottom relative flex h-16 min-w-0 flex-col items-center justify-center gap-1 font-medium text-muted-foreground text-tab outline-none transition-colors duration-(--duration-fast) focus-visible:bg-(--surface-hover) focus-visible:shadow-(--focus-shadow-inset) aria-[current=page]:text-(--tabs-fg-active)",
        className,
      )}
      {...props}
    >
      <span className="relative grid h-7 w-14 max-w-full place-items-center rounded-full transition-colors duration-(--duration-fast) group-aria-[current=page]/bottom:bg-brand-subtle">
        <Icon className="size-5" />
        {badge ? (
          <span
            aria-hidden={badgeLabel ? true : undefined}
            className={cn(
              "absolute -top-1 right-1.5 inline-flex h-[1.125rem] min-w-[1.125rem] items-center justify-center rounded-full px-1 font-semibold text-2xs tabular leading-none",
              badgeTone === "danger"
                ? "bg-(--danger-bg) text-(--danger-fg)"
                : "bg-(--surface-active) text-foreground shadow-[0_0_0_1px_var(--border-default)]",
            )}
          >
            {badge > 99 ? "99+" : badge}
          </span>
        ) : null}
      </span>
      <Slot.Slottable>{children}</Slot.Slottable>
      <span className="max-w-full truncate">{label}</span>
      {badge && badgeLabel ? <span className="sr-only">, {badgeLabel}</span> : null}
    </Comp>
  );
}
