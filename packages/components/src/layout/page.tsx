import { ChevronDownIcon, ChevronRightIcon, EllipsisIcon } from "lucide-react";
import { Slot } from "radix-ui";
import {
  Children,
  type ComponentProps,
  type ComponentType,
  cloneElement,
  createContext,
  Fragment,
  isValidElement,
  type ReactElement,
  type ReactNode,
  useContext,
  useEffect,
  useRef,
} from "react";
import { createPortal } from "react-dom";
import {
  ActionSheet,
  ActionSheetContent,
  ActionSheetGroup,
  ActionSheetItem,
  ActionSheetSeparator,
  ActionSheetTrigger,
} from "../common/action-sheet";
import { DisabledReason } from "../common/disabled-reason";
import { Fab, useFabRoom, useHideOnScroll } from "../common/fab";
import { OverflowTip } from "../common/overflow-tip";
import {
  Toolbar,
  ToolbarButton,
  ToolbarGroup,
  ToolbarMenu,
  ToolbarSeparator,
  type ToolbarTone,
} from "../common/toolbar";
import { useIsMobile, useIsNarrow } from "../lib/use-mobile";
import { cn } from "../lib/utils";
import { Button } from "../ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "../ui/tooltip";
import { useAppShell } from "./app-shell";

/*
 * The frame of a content page: a header (icon, title, tagline, actions), a
 * body that fills the width, and an optional footer that can stay fixed at
 * the bottom, level with the sidebar footer. On phones the header actions
 * move into a floating action button that opens a bottom sheet.
 *
 * In an AppShell with pageHeader="bar" the page has no big header: the app
 * bar shows where it is (AppShellBreadcrumb) and the page opens with a slim
 * row, the icon and title on the left on a thin rule, their accent line
 * sitting on it like the current tab, the meta beside them, and the filters
 * and the actions as a toolbar on the right. On phones the app bar names the
 * page. The description is read by screen readers only, unless the shell's
 * pageDescription or the page's showDescription shows it under the row.
 * showHeader brings the big header back for one page.
 *
 * With pageHeader="tabs" the page's tab names it, so it shows no title (its
 * h1 is for screen readers). On desktop its actions stand at the end of the
 * tabs (AppShellPageActions), and the slim row keeps the meta and the
 * filters; it is left out when both are empty, and without that slot it
 * keeps the actions too. On phones the actions are the floating button. Its title reaches AppShell's onPageTitle, so the
 * application can name the tab after a record. A tab cuts a long name off: `subject` says it whole at the start of the
 * slim row, with a quieter line under it.
 *
 * Actions are described once with PageAction, PageActionMenu,
 * PageActionToolbar and PageActionSeparator; each renders itself for where it
 * ends up: buttons in the header, toolbar buttons and menus, items in a
 * dropdown, or rows of the bottom sheet. `hidden` leaves one out (a user
 * without the permission), `disabled` shows it inactive.
 *
 *   <PageWrapper
 *     icon={BoxesIcon}
 *     title="Projeler"
 *     description="Hata toplayan uygulamalar"
 *     actions={
 *       <>
 *         <PageActionMenu label="Diğer" icon={EllipsisIcon} hideLabel>
 *           <PageAction icon={DownloadIcon} label="Dışa aktar" onClick={exportCsv} />
 *         </PageActionMenu>
 *         <PageAction icon={PlusIcon} label="Proje oluştur" variant="default" onClick={create} />
 *       </>
 *     }
 *     footer={<Pagination />}
 *     footerFixed
 *   >
 *     …
 *   </PageWrapper>
 */

type Icon = ComponentType<{ className?: string }>;

const defaultActionsLabel = "İşlemler";

// Over a body that fills the page the floating button stands in line with the buttons of a map, above the line of small text
// at its edge.
const fabPlace = (raised: boolean) => (raised ? "absolute right-3 bottom-9" : "absolute right-4 bottom-4");

// Where an action is being rendered: header buttons (bar), the page toolbar
// (strip), an icon group inside it or a joined toolbar (toolbar), a dropdown
// (menu) or the phone sheet (sheet).
type Surface = "bar" | "strip" | "menu" | "toolbar" | "sheet";
const SurfaceContext = createContext<Surface>("bar");
// A disabled PageActionMenu disables the actions in it.
const DisabledContext = createContext(false);
// Beside a subject with little room, only the primary action says its name; the others say it in a tooltip.
const IconsContext = createContext(false);
const MobileContext = createContext<boolean | undefined>(undefined);

function usePageMobile() {
  const forced = useContext(MobileContext);
  return useIsMobile(forced);
}

function present(node: ReactNode) {
  return node !== undefined && node !== null && node !== false;
}

// The actions as a flat list: fragments opened, keys kept unique.
function flattenActions(node: ReactNode, prefix = ""): ReactNode[] {
  return Children.toArray(node).flatMap((child, index) => {
    if (!isValidElement<{ children?: ReactNode }>(child)) return [child];
    const key = `${prefix}${child.key ?? index}`;
    return child.type === Fragment
      ? flattenActions(child.props.children, `${key}/`)
      : [cloneElement(child, { key })];
  });
}

// Left out with `hidden` (only the kit's own action elements can tell).
function isShown(node: ReactNode) {
  return !(
    isValidElement<{ hidden?: boolean }>(node) &&
    (node.type === PageAction || node.type === PageActionMenu || node.type === PageActionToolbar) &&
    node.props.hidden
  );
}

function isPrimary(node: ReactNode) {
  return (
    isValidElement<{ variant?: ButtonVariant }>(node) &&
    (node.type === PageAction || node.type === PageActionMenu) &&
    node.props.variant === "default"
  );
}

function toneOf(variant: ButtonVariant | undefined): ToolbarTone {
  return variant === "default" ? "primary" : variant === "destructive" ? "danger" : "neutral";
}

/** What a page is about, such as one record: its name, and in a quieter line under it what else people call it. */
export type PageSubject = { name: string; detail?: string };

/**
 * A content page. Without a title it renders only the body and footer, for
 * pages that draw their own header with PageHeader.
 */
export function PageWrapper({
  icon,
  title,
  description,
  subject,
  meta,
  breadcrumb,
  actions,
  filters,
  actionsLabel,
  fabIcon,
  showHeader,
  showDescription,
  footer,
  showFooter = false,
  footerFixed = false,
  fills = false,
  padded: hasGutters = true,
  mobile,
  className,
  bodyClassName,
  children,
  ...props
}: Omit<ComponentProps<"div">, "title"> & {
  icon?: Icon;
  title?: string;
  /** One line under the title: what the page is for. Without the header, see showDescription. */
  description?: ReactNode;
  /**
   * The name of what the page is about, at the start of the slim row in an AppShell with pageHeader="tabs", whose tab
   * cuts it off. Never more than two lines beside the actions, whatever their length and the width of the page: each
   * ends in "…", and a resting mouse or a tap shows it whole. Left out on phones, where the app bar names the page, and
   * by a page with a header.
   */
  subject?: PageSubject;
  /** Small elements beside the title, e.g. a status badge; beside the app bar's breadcrumb in bar mode. */
  meta?: ReactNode;
  /** Where the page sits, above the title: a PageBreadcrumb. Shown with the header only. */
  breadcrumb?: ReactNode;
  /** PageAction, PageActionMenu, PageActionToolbar and PageActionSeparator elements. */
  actions?: ReactNode;
  /** Selects and toggles that filter the page; they stay visible on phones. */
  filters?: ReactNode;
  /**
   * Name of the floating button and title of the sheet on phones. Default: "İşlemler", or the name and the icon of a
   * `PageActionMenu` that is the only action.
   */
  actionsLabel?: string;
  fabIcon?: Icon;
  /**
   * Shows the header (icon, title, description, meta, filters, actions) at
   * the top of the page. Default: shown, except in an AppShell with
   * pageHeader="bar", whose app bar shows the page instead. Without the
   * header the page opens with a slim row: filters on the left, actions as
   * a toolbar on the right (the meta goes beside the app bar's breadcrumb).
   */
  showHeader?: boolean;
  /**
   * In an AppShell with pageHeader="bar": shows the description under the slim row instead of only reading it to
   * screen readers. Default: the shell's pageDescription.
   */
  showDescription?: boolean;
  footer?: ReactNode;
  /** The footer is hidden unless this is set, so pages opt in (or toggle it at run time). */
  showFooter?: boolean;
  /** Keeps the footer at the bottom of the screen while the body scrolls. */
  footerFixed?: boolean;
  /** Gutters around the body; false for edge-to-edge content, such as a table. A body that `fills` its page never has any. */
  padded?: boolean;
  /**
   * The body reaches to the edges and to the bottom of the page, such as a map that is a page of its own. On phones the
   * floating button then stands over it, without an empty band under it, and a `MapView` or a `MapPanel` in its corner makes
   * room for the button. Any other body keeps `--page-fab-room` clear there: how high the button reaches, with a gap.
   */
  fills?: boolean;
  /** Forces the phone (true) or desktop (false) layout regardless of the viewport. */
  mobile?: boolean;
  bodyClassName?: string;
}) {
  const padded = hasGutters && !fills;
  const shell = useAppShell();
  const isMobile = useIsMobile(mobile ?? shell?.mobile);
  const mode = shell?.pageHeader ?? "page";
  // The shell learns the page's title, so that a tab can carry a record's name.
  const onPageTitle = shell?.onPageTitle;
  useEffect(() => {
    if (title) onPageTitle?.(title);
  }, [title, onPageTitle]);
  const inBar = mode !== "page";
  const header = !!title && (showHeader ?? !inBar);
  // Without the big header the page opens with a slim row (PageStrip): on
  // desktop the title, meta, filters and actions; on phones, where the app
  // bar names the page and the actions are the floating button, the meta and
  // filters. Outside bar mode a page without a title draws its own
  // PageHeader, so nothing moves.
  const loose = !header && (inBar || !!title);
  const hasActions = flattenActions(actions).some((item) => present(item) && isShown(item));
  // With tabs the tab names the page, and on desktop the actions go to the end of the tabs
  // (AppShellPageActions): the slim row keeps only the meta and the filters.
  const slot = loose && mode === "tabs" && !isMobile ? (shell?.pageSlot ?? null) : null;
  const stripTitle = loose && !isMobile && title && mode !== "tabs" ? title : null;
  const stripSubject = loose && !isMobile && mode === "tabs" && subject ? subject : null;
  const stripMeta = loose && present(meta) ? meta : null;
  const stripFilters = loose && present(filters) ? filters : null;
  const stripActions = loose && !isMobile && hasActions && !slot ? actions : null;
  const shownDescription =
    loose && mode === "bar" && title && description && (showDescription ?? shell?.pageDescription)
      ? description
      : null;
  const strip =
    stripTitle !== null ||
    stripSubject !== null ||
    stripMeta !== null ||
    stripFilters !== null ||
    stripActions !== null ||
    shownDescription !== null;
  const hasFooter = showFooter && present(footer);
  const fixedFooter = hasFooter && footerFixed;
  const fab = isMobile && hasActions;
  return (
    <MobileContext.Provider value={isMobile}>
      <div
        data-slot="page"
        data-mobile={isMobile || undefined}
        className={cn(
          "flex min-w-0 flex-col",
          // In an AppShell the main column already fills the window.
          shell ? "flex-1" : "min-h-[calc(100svh-var(--topbar-h))]",
          // The hidden floating button slides below its strip, and at the end
          // of the page that is below the page: unclipped, every hide made the
          // page that much longer, an empty band to scroll into. clip, not
          // hidden: no scroll container, so the strip still sticks.
          fab && "overflow-y-clip",
          fixedFooter &&
            "[--page-bottom:calc(var(--footer-h)+var(--page-safe-bottom,env(safe-area-inset-bottom))+var(--shell-bottom,0px))]",
          className,
        )}
        {...props}
      >
        {header ? (
          <PageHeader
            icon={icon}
            title={title}
            description={description}
            meta={meta}
            breadcrumb={breadcrumb}
            actions={actions}
            filters={filters}
          />
        ) : title && stripTitle === null && stripSubject === null ? (
          <div className="sr-only">
            <h1>{title}</h1>
            {description && shownDescription === null ? <p>{description}</p> : null}
          </div>
        ) : null}
        {slot && hasActions
          ? createPortal(
              <PageToolbar label={actionsLabel ?? defaultActionsLabel} size="sm">
                {actions}
              </PageToolbar>,
              slot,
            )
          : null}
        {strip ? (
          <PageStrip
            icon={icon}
            title={stripTitle}
            subject={stripSubject}
            description={description}
            shownDescription={shownDescription}
            meta={stripMeta}
            filters={stripFilters}
            actions={stripActions}
            actionsLabel={actionsLabel ?? defaultActionsLabel}
            mobile={isMobile}
            flush={!padded}
          />
        ) : null}
        <PageBody
          padded={padded}
          className={cn(
            loose && padded && (strip ? (isMobile ? "pt-3" : "pt-(--section-gap)") : "pt-4 md:pt-(--gutter)"),
            // The page ends with its last row: at the end the floating button
            // is hidden, and a band kept for it was only an empty place. Its
            // strip asks for room (56px, 16px off the edge, 16px clear of the
            // row) where the page scrolls too little to hide it. Both add the
            // safe area that the strip rises above.
            // Over a body that fills the page it stands without that room, and what lies in its corner, such as the zoom
            // buttons of a map, stands above it: 36px below the button, its 56px, and a gap of 12px.
            fab &&
              (fills
                ? "[--page-fab-room:calc(6.5rem+var(--page-safe-bottom,env(safe-area-inset-bottom)))]"
                : "pb-[calc(1.5rem+var(--page-safe-bottom,env(safe-area-inset-bottom)))] has-[+[data-slot=page-fab][data-room]]:pb-[calc(5.5rem+var(--page-safe-bottom,env(safe-area-inset-bottom)))]"),
            // For what sticks to the lower edge in here (the buttons of a form, the bar of the
            // checked rows of a table), the screen ends where the fixed footer begins.
            fixedFooter && "[--page-safe-bottom:0px] [--shell-bottom:var(--page-bottom)]",
            bodyClassName,
          )}
        >
          {children}
        </PageBody>
        {fab ? (
          <PageFab
            label={actionsLabel}
            icon={fabIcon}
            description={title}
            footerFixed={fixedFooter}
            raised={fills}
          >
            {actions}
          </PageFab>
        ) : null}
        {hasFooter ? <PageFooter fixed={footerFixed}>{footer}</PageFooter> : null}
      </div>
    </MobileContext.Provider>
  );
}

/** The page heading: icon tile, title, tagline and (on desktop) the actions. */
export function PageHeader({
  icon: HeaderIcon,
  title,
  description,
  meta,
  breadcrumb,
  actions,
  filters,
  className,
  children,
}: {
  icon?: Icon;
  title: string;
  description?: ReactNode;
  meta?: ReactNode;
  breadcrumb?: ReactNode;
  /** Shown on desktop; PageWrapper moves them into the floating button on phones. */
  actions?: ReactNode;
  /**
   * Controls that change what the page shows (project, environment, period):
   * beside the actions on desktop, a scrolling row under the heading on phones.
   */
  filters?: ReactNode;
  className?: string;
  /** Content under the heading, e.g. tabs or filters. */
  children?: ReactNode;
}) {
  const isMobile = usePageMobile();
  const inBar = (useAppShell()?.pageHeader ?? "page") !== "page";
  return (
    <header
      data-slot="page-header"
      className={cn("px-4 pt-4 pb-3 md:px-(--gutter) md:pt-5 md:pb-4", className)}
    >
      {breadcrumb ? <div className="mb-2.5">{breadcrumb}</div> : null}
      {/* With less than 16rem for the title, beside a menu or with large text, the actions take a row of their own. */}
      <div className="flex flex-wrap items-start gap-3 md:items-center md:gap-4">
        {HeaderIcon ? (
          <span className="grid size-10 shrink-0 place-items-center rounded-lg border border-(--border-brand)/25 bg-brand-subtle text-brand-ink md:size-11">
            <HeaderIcon className="size-5" />
          </span>
        ) : null}
        <div className="min-w-0 flex-1 self-center md:basis-64">
          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
            <h1 className="min-w-0 truncate font-semibold text-lg text-strong leading-tight tracking-(--tracking-tight) md:text-xl">
              {title}
            </h1>
            {meta}
          </div>
          {description ? (
            <p className="mt-0.5 text-muted-foreground text-sm leading-snug">{description}</p>
          ) : null}
        </div>
        {!isMobile && (filters || actions) ? (
          <div className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-2 print:hidden">
            {filters ? (
              <div data-slot="page-filters" className="flex min-w-0 flex-wrap items-center gap-2">
                {filters}
              </div>
            ) : null}
            {actions ? (
              inBar ? (
                <PageToolbar label="İşlemler">{actions}</PageToolbar>
              ) : (
                <PageActions>{actions}</PageActions>
              )
            ) : null}
          </div>
        ) : null}
      </div>
      {isMobile && filters ? (
        <div
          data-slot="page-filters"
          className="scrollbar-none relative -mx-4 mt-[calc(0.75rem-var(--ring-w))] -mb-(--ring-w) flex items-center gap-2 overflow-x-auto px-4 py-(--ring-w) [&>:not([data-slot=filter-bar])]:shrink-0 [&>[data-slot=filter-bar]]:w-full print:hidden"
        >
          {filters}
        </div>
      ) : null}
      {children ? <div className="mt-3">{children}</div> : null}
    </header>
  );
}

/**
 * Links to the pages above this one, separated by chevrons; the last child
 * is the current page.
 *
 *   <PageBreadcrumb>
 *     <Link to="/projects">Projeler</Link>
 *     <span className="font-mono">e-belediye</span>
 *   </PageBreadcrumb>
 */
export function PageBreadcrumb({ className, children }: { className?: string; children: ReactNode }) {
  const items = Children.toArray(children);
  return (
    <nav
      aria-label="Konum"
      data-slot="page-breadcrumb"
      className={cn(
        "flex min-w-0 items-center gap-1.5 text-muted-foreground text-sm [&_a:hover]:text-foreground [&_a]:-my-2 [&_a]:py-2 [&_a]:transition-colors",
        className,
      )}
    >
      {items.map((item, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: positions are the identity of breadcrumb steps.
        <Fragment key={i}>
          {i > 0 ? <ChevronRightIcon aria-hidden className="size-3.5 shrink-0" /> : null}
          <span className={cn("min-w-0 truncate", i === items.length - 1 && i > 0 && "text-foreground")}>
            {item}
          </span>
        </Fragment>
      ))}
    </nav>
  );
}

// A page without its big header opens with a slim row. On desktop: the icon
// and title on the left, standing on a thin rule with an accent line under
// them like the current tab, the meta beside them, the filters and the
// actions on the right. When the room gets short, the search of a joined
// FilterBar gives up its own first. The row wraps upwards (wrap-reverse), so
// whatever then does not fit moves above, the filters before the actions, and
// the title keeps its place on the rule. On phones the app bar names the page:
// the meta, then the filters in a row that scrolls sideways. A subject keeps
// the row to one line of parts: its own two lines end in "…", and before they
// get too short to say anything, the secondary actions give up their names, and
// then their places in the row.
/** What the page is for, as a quiet line: under the slim row, on phones above the filters. */
function StripDescription({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <p
      data-slot="page-description"
      className={cn("max-w-prose text-pretty text-muted-foreground text-sm leading-snug", className)}
    >
      {children}
    </p>
  );
}

function PageStrip({
  icon: TitleIcon,
  title,
  subject,
  description,
  shownDescription,
  meta,
  filters,
  actions,
  actionsLabel,
  mobile,
  flush,
}: {
  icon?: Icon;
  title: string | null;
  subject: PageSubject | null;
  description?: ReactNode;
  shownDescription: ReactNode;
  meta: ReactNode;
  filters: ReactNode;
  actions: ReactNode;
  actionsLabel: string;
  mobile: boolean;
  /** The body fills the page to its edges, such as a map, so the room between the two is the row's. */
  flush: boolean;
}) {
  const row = useRef<HTMLDivElement>(null);
  const iconsOnly = useIsNarrow(row, roomForNames(actions), subject ? undefined : false);
  const inMenu = useIsNarrow(row, roomForIcons(actions), subject ? undefined : false);
  if (mobile) {
    return (
      <div
        data-slot="page-strip"
        className={cn("flex min-w-0 flex-col gap-3 px-4 pt-4 md:px-(--gutter) print:hidden", flush && "pb-3")}
      >
        {meta !== null ? <div className="flex min-w-0 flex-wrap items-center gap-2">{meta}</div> : null}
        {shownDescription !== null ? <StripDescription>{shownDescription}</StripDescription> : null}
        {filters !== null ? (
          <div
            data-slot="page-filters"
            className="scrollbar-none relative -mx-4 -my-(--ring-w) flex items-center gap-2 overflow-x-auto px-4 py-(--ring-w) md:-mx-(--gutter) md:px-(--gutter) [&>:not([data-slot=filter-bar])]:shrink-0 [&>[data-slot=filter-bar]]:w-full"
          >
            {filters}
          </div>
        ) : null}
      </div>
    );
  }
  // Without a title (with tabs, or a page that leaves it out) the row has no rule: it is only the meta,
  // the filters and the actions.
  const ruled = title !== null;
  const pad = ruled ? "pb-3" : undefined;
  // With a joined FilterBar the filters may stand above the actions beside the title: the title and its meta then keep
  // to the line of the actions, at the foot of the row, which is the start of a row that wraps upwards.
  const foot =
    "group-has-data-joined/strip:min-h-[calc(var(--control-h-md)+0.75rem)] group-has-data-joined/strip:self-start";
  return (
    // A subject is printed with the page, which says the name of the record nowhere else.
    <div
      data-slot="page-strip"
      className={cn(
        "px-4 pt-(--section-gap) md:px-(--gutter)",
        flush && !ruled && "pb-(--section-gap)",
        !subject && "print:hidden",
      )}
    >
      <div
        ref={row}
        className={cn(
          "group/strip flex min-w-0 gap-x-4",
          // A title keeps the actions on its line, wrapping the rest above it; a toolbar row keeps its order:
          // the filters first, the actions after them. Beside a subject nothing wraps.
          subject
            ? "items-center"
            : ruled
              ? "flex-wrap-reverse items-stretch border-(--border-default) border-b"
              : "flex-wrap items-stretch gap-y-2",
        )}
      >
        {subject !== null ? (
          <Subject icon={TitleIcon} name={subject.name} detail={subject.detail} description={description} />
        ) : null}
        {title !== null ? (
          <div
            data-slot="page-title"
            className={cn(
              "relative flex min-w-0 items-center gap-2.5 pb-3 after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:rounded-full after:bg-primary",
              foot,
            )}
          >
            {TitleIcon ? (
              <span className="grid size-7 shrink-0 place-items-center rounded-md border border-(--border-brand)/25 bg-brand-subtle text-brand-ink">
                <TitleIcon className="size-4" />
              </span>
            ) : null}
            <h1 className="min-w-0 truncate font-semibold text-lg text-strong leading-tight tracking-(--tracking-tight)">
              {title}
            </h1>
            {description && shownDescription === null ? <p className="sr-only">{description}</p> : null}
          </div>
        ) : null}
        {meta !== null ? (
          <div className={cn("flex min-w-0 flex-wrap items-center gap-2", pad, ruled && foot)}>{meta}</div>
        ) : null}
        {title === null ? (
          // Without a title the row is the page's own toolbar: what narrows the content (the search and
          // the filters of a list) at the start, taking the room, and the actions at the end.
          <>
            {filters !== null ? (
              <div
                data-slot="page-filters"
                className="flex min-w-0 flex-[1_1_20rem] flex-wrap items-center gap-2 print:hidden"
              >
                {filters}
              </div>
            ) : null}
            {actions !== null ? (
              <div className="ml-auto flex min-w-0 items-start">
                <PageToolbar label={actionsLabel} iconsOnly={iconsOnly} inMenu={inMenu}>
                  {actions}
                </PageToolbar>
              </div>
            ) : null}
          </>
        ) : filters !== null || actions !== null ? (
          // A joined FilterBar asks for its smallest width, with 10rem for the search, and grows from there to its own.
          // So the search gives up its room before the filters move above the line of the title and the actions.
          <div
            className={cn(
              "ml-auto flex min-w-0 flex-wrap items-center justify-end gap-2 has-data-joined:max-w-max has-data-joined:flex-[1_1_min-content]",
              pad,
            )}
          >
            {filters !== null ? (
              <div
                data-slot="page-filters"
                className="flex min-w-0 flex-wrap items-center gap-2 has-data-joined:max-w-max has-data-joined:flex-[1_1_min-content] has-data-joined:flex-nowrap *:data-joined:flex-nowrap"
              >
                {filters}
              </div>
            ) : null}
            {actions !== null ? <PageToolbar label={actionsLabel}>{actions}</PageToolbar> : null}
          </div>
        ) : null}
      </div>
      {shownDescription !== null ? (
        <StripDescription className="pt-2">{shownDescription}</StripDescription>
      ) : null}
    </div>
  );
}

// Below these widths of the row, in rem, a subject has less than 16rem beside
// the names of the actions, each about 8.5rem wide, and less than 12rem beside
// the icons of the secondary ones.
const shownActions = (actions: ReactNode) =>
  flattenActions(actions).filter((item) => present(item) && isShown(item));
const roomForNames = (actions: ReactNode) => 16 + 8.5 * shownActions(actions).length;
function roomForIcons(actions: ReactNode) {
  const shown = shownActions(actions);
  const primary = shown.filter(isPrimary).length;
  return 12 + 8.5 * primary + 2.5 * (shown.length - primary);
}

// The name of what the page is about: the icon in a tile, and beside it two
// lines at most, whatever their length. It keeps 8rem whatever the actions
// need; should even the menu and the primary one ask for more, they scroll in
// their toolbar.
function Subject({
  icon: SubjectIcon,
  name,
  detail,
  description,
}: PageSubject & { icon?: Icon; description?: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  return (
    <div ref={box} data-slot="page-subject" className="flex min-w-32 flex-1 items-center gap-2.5">
      {SubjectIcon ? (
        <span
          aria-hidden
          className="grid size-9 shrink-0 place-items-center rounded-md border border-(--border-default) bg-(--surface-card) text-brand-ink shadow-(--shadow-xs)"
        >
          <SubjectIcon className="size-4.5" />
        </span>
      ) : null}
      <div className="min-w-0 flex-1">
        <h1 className="truncate font-semibold text-base text-strong leading-snug">{name}</h1>
        {detail ? <p className="truncate text-muted-foreground text-xs">{detail}</p> : null}
        {description ? <p className="sr-only">{description}</p> : null}
      </div>
      <OverflowTip box={box} item="h1, h1 + p" tap />
    </div>
  );
}

// The secondary actions in frames: a PageActionToolbar, such as the switch between a list and its map, has one of its own,
// or an action beside it would look like another view. The others share one.
function inFrames(actions: ReactNode[]): ReactNode[] {
  const frames: ReactNode[] = [];
  let shared: ReactNode[] = [];
  const close = () => {
    if (shared.length) {
      frames.push(
        <ToolbarGroup key={`shared-${frames.length}`} framed>
          {shared}
        </ToolbarGroup>,
      );
    }
    shared = [];
  };
  for (const action of actions.filter(isShown)) {
    if (isValidElement(action) && action.type === PageActionToolbar) {
      close();
      frames.push(action);
    } else shared.push(action);
  }
  close();
  return frames;
}

// The page's actions as one toolbar: the secondary ones in frames, the
// primary one (an action or a menu with variant "default", passed directly)
// beside them as a filled button. A single tab stop; arrow keys move between the actions.
function PageToolbar({
  label,
  size = "md",
  iconsOnly = false,
  inMenu = false,
  className,
  children,
}: {
  label: string;
  /** sm at the end of the tabs, whose height it shares. */
  size?: "sm" | "md";
  /** The secondary actions say their names in a tooltip. */
  iconsOnly?: boolean;
  /** Several secondary actions stand in a menu, so nothing cuts off the primary one. */
  inMenu?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const items = flattenActions(children);
  const primary = items.filter(isPrimary);
  const rest = items.filter((item) => !isPrimary(item));
  return (
    <Toolbar
      aria-label={label}
      size={size}
      framed={false}
      data-slot="page-toolbar"
      className={cn("print:hidden", className)}
    >
      <SurfaceContext.Provider value="strip">
        <IconsContext.Provider value={iconsOnly}>
          {inMenu && rest.filter(isShown).length > 1 ? (
            <ToolbarGroup framed>
              <PageActionMenu icon={EllipsisIcon} label={label} hideLabel>
                {rest}
              </PageActionMenu>
            </ToolbarGroup>
          ) : (
            inFrames(rest)
          )}
          {primary}
        </IconsContext.Provider>
      </SurfaceContext.Provider>
    </Toolbar>
  );
}

/** The actions row of a header; wraps on narrow desktops. */
export function PageActions({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div
      data-slot="page-actions"
      className={cn("flex max-w-full shrink-0 flex-wrap items-center justify-end gap-2", className)}
    >
      <SurfaceContext.Provider value="bar">{children}</SurfaceContext.Provider>
    </div>
  );
}

/** The content area: fills the width, with density-aware gutters unless padded is false. */
export function PageBody({
  padded = true,
  className,
  ...props
}: ComponentProps<"div"> & { padded?: boolean }) {
  return (
    <div
      data-slot="page-body"
      className={cn("min-w-0 flex-1", padded && "px-4 pb-6 md:px-(--gutter)", className)}
      {...props}
    />
  );
}

/**
 * Bottom bar of the page (pagination, save and cancel, totals). Its height
 * is --footer-h, the same as the sidebar footer; fixed keeps it on screen.
 */
export function PageFooter({
  fixed = false,
  className,
  ...props
}: ComponentProps<"footer"> & { fixed?: boolean }) {
  return (
    <footer
      data-slot="page-footer"
      data-fixed={fixed || undefined}
      className={cn(
        "mt-auto flex min-h-[calc(var(--footer-h)+var(--page-safe-bottom,env(safe-area-inset-bottom)))] shrink-0 items-center justify-between gap-3 border-t bg-(--surface-card) px-4 pb-[var(--page-safe-bottom,env(safe-area-inset-bottom))] md:px-(--gutter) print:hidden",
        fixed && "sticky bottom-(--shell-bottom,0px) z-20",
        className,
      )}
      {...props}
    />
  );
}

// The floating button sits in a zero-height sticky strip after the body, so
// it stays above the fixed footer (or the bottom edge) of whatever scrolls:
// the window in an application, a framed preview in a showcase.
function PageFab({
  label,
  icon,
  description,
  footerFixed,
  raised,
  children,
}: {
  label?: string;
  icon?: Icon;
  description?: string;
  footerFixed: boolean;
  /** Over a body that fills the page, see fabPlace. */
  raised: boolean;
  children: ReactNode;
}) {
  const strip = useRef<HTMLDivElement>(null);
  // Over a body that fills the page nothing scrolls. Where the body keeps room for the button, it always stands there.
  const room = useFabRoom(strip) && !raised;
  const hidden = useHideOnScroll(strip) && !room;
  const single = soleAction(children);
  const menu = soleMenu(children)?.props;
  const name = label ?? menu?.label ?? defaultActionsLabel;
  return (
    <div
      ref={strip}
      data-slot="page-fab"
      data-room={room || undefined}
      className={cn(
        "pointer-events-none sticky z-30 h-0 print:hidden",
        footerFixed
          ? "bottom-[calc(var(--footer-h)+var(--page-safe-bottom,env(safe-area-inset-bottom))+var(--shell-bottom,0px))]"
          : "bottom-[calc(var(--page-safe-bottom,env(safe-area-inset-bottom))+var(--shell-bottom,0px))]",
      )}
    >
      {single ? (
        <SingleActionFab action={single} hidden={hidden} raised={raised} />
      ) : (
        <ActionSheet>
          <ActionSheetTrigger asChild>
            <Fab
              icon={icon ?? menu?.icon ?? EllipsisIcon}
              label={name}
              extended
              hidden={hidden}
              className={cn("pointer-events-auto", fabPlace(raised))}
            />
          </ActionSheetTrigger>
          <ActionSheetContent title={name} description={description}>
            <SurfaceContext.Provider value="sheet">
              <DisabledContext.Provider value={menu?.disabled ?? false}>
                {menu ? menu.children : children}
              </DisabledContext.Provider>
            </SurfaceContext.Provider>
          </ActionSheetContent>
        </ActionSheet>
      )}
    </div>
  );
}

/**
 * The page's only action, when `actions` is exactly one PageAction (directly
 * or inside fragments). On phones the floating button then is that action:
 * one tap instead of opening a sheet with a single row.
 */
export function soleAction(actions: ReactNode): ReactElement<PageActionProps> | null {
  const items = flattenActions(actions).filter(isShown);
  const [only] = items;
  return items.length === 1 && isValidElement<PageActionProps>(only) && only.type === PageAction
    ? only
    : null;
}

/**
 * The page's only menu, when `actions` is exactly one PageActionMenu that says
 * its name, such as "Ekle". On phones the floating button then has its icon and
 * name, and the sheet its actions, without a group that says the name again.
 * One with `hideLabel` holds what else there is: its name means nothing alone.
 */
export function soleMenu(actions: ReactNode): ReactElement<PageActionMenuProps> | null {
  const items = flattenActions(actions).filter(isShown);
  const [only] = items;
  return items.length === 1 &&
    isValidElement<PageActionMenuProps>(only) &&
    only.type === PageActionMenu &&
    !only.props.hideLabel
    ? only
    : null;
}

// The floating button runs a sole PageAction itself: its icon, label and
// handler, or its link (asChild). While it is off, a tap says why.
function SingleActionFab({
  action,
  hidden,
  raised,
}: {
  action: ReactElement<PageActionProps>;
  hidden: boolean;
  raised: boolean;
}) {
  const {
    icon,
    label,
    asChild,
    children,
    description,
    variant: _variant,
    hideLabel: _hideLabel,
    hidden: _hidden,
    className: _className,
    ...props
  } = action.props;
  const place = fabPlace(raised);
  const boxed = props.disabled !== undefined;
  const button = (
    <Fab
      icon={icon}
      label={label}
      extended
      hidden={hidden}
      asChild={asChild}
      className={cn("pointer-events-auto", !boxed && place)}
      {...props}
    >
      {children}
    </Fab>
  );
  if (!boxed) return button;
  return (
    <DisabledReason
      reason={props.disabled ? description : undefined}
      // The box would keep the taps of the place that a hidden button has left.
      className={cn("rounded-2xl", place, !hidden && "pointer-events-auto")}
    >
      {button}
    </DisabledReason>
  );
}

type ButtonVariant = "default" | "secondary" | "outline" | "ghost" | "destructive";

/**
 * One action. In the header it is a small button (variant default for the
 * page's primary action); in a menu an item; in a toolbar an icon button; in
 * the phone sheet a row with its description. While it is disabled, its
 * description says why everywhere: in a tooltip where it is a button. An action
 * that can be off gets `disabled` at all times (`disabled={!ready}`), so its
 * button keeps the focus as that changes.
 */
export type PageActionProps = Omit<ComponentProps<"button">, "title"> & {
  icon?: Icon;
  label: string;
  /** Second line in the phone sheet. While the action is disabled, also in a menu and in the tooltip of a button: say why there. */
  description?: ReactNode;
  variant?: ButtonVariant;
  /** Icon-only button with a tooltip in the header and the page toolbar. */
  hideLabel?: boolean;
  /** Render the child element (a link). */
  asChild?: boolean;
  /** Leaves the action out everywhere, e.g. hidden={!can("…")}. */
  hidden?: boolean;
};

export function PageAction({
  icon: ActionIcon,
  label,
  description,
  variant = "outline",
  hideLabel = false,
  asChild = false,
  hidden = false,
  className,
  children,
  disabled: ownDisabled,
  ...props
}: PageActionProps) {
  const surface = useContext(SurfaceContext);
  const iconsOnly = useContext(IconsContext);
  const inheritedDisabled = useContext(DisabledContext);
  const disabled = ownDisabled || inheritedDisabled;
  const reason = ownDisabled ? description : undefined;
  // Where it can be off, the box of the reason is there at all times: the button stays the same one as that changes.
  const boxed = ownDisabled !== undefined;
  if (hidden) return null;

  if (surface === "sheet") {
    return (
      <ActionSheetItem
        icon={ActionIcon}
        label={label}
        description={description}
        variant={variant === "default" ? "primary" : variant === "destructive" ? "destructive" : "default"}
        asChild={asChild}
        disabled={disabled}
        className={className}
        {...props}
      >
        {children}
      </ActionSheetItem>
    );
  }

  if (surface === "strip" || surface === "toolbar") {
    // The page toolbar shows labels unless hideLabel, or without the room for them; an icon group only icons.
    return (
      <ToolbarButton
        icon={ActionIcon}
        label={label}
        showLabel={surface === "strip" && !hideLabel && (variant === "default" || !iconsOnly)}
        tone={toneOf(variant)}
        asChild={asChild}
        disabled={disabled}
        disabledReason={boxed ? (description ?? null) : undefined}
        className={className}
        {...props}
      >
        {children}
      </ToolbarButton>
    );
  }

  const Comp = asChild ? Slot.Root : "button";
  if (surface === "menu") {
    return (
      <DropdownMenuItem
        asChild
        disabled={disabled}
        variant={variant === "destructive" ? "destructive" : "default"}
        // The action is dimmed, not the reason: that is there to be read.
        className={reason ? "data-[disabled]:opacity-100 [&>svg]:opacity-50" : undefined}
      >
        <Comp type={asChild ? undefined : "button"} className={cn("w-full", className)} {...props}>
          {ActionIcon ? <ActionIcon className="size-4" /> : null}
          <Slot.Slottable>{children}</Slot.Slottable>
          {reason ? (
            <span className="grid min-w-0 max-w-64 text-left">
              <span className="opacity-50">{label}</span>
              <span className="text-muted-foreground text-xs">{reason}</span>
            </span>
          ) : (
            label
          )}
        </Comp>
      </DropdownMenuItem>
    );
  }

  const iconOnly = hideLabel && !!ActionIcon;
  const button = (
    <Button
      variant={variant}
      size={iconOnly ? "icon-sm" : "sm"}
      asChild={asChild}
      disabled={disabled}
      aria-label={iconOnly ? label : undefined}
      className={boxed ? undefined : className}
      {...props}
    >
      {ActionIcon ? <ActionIcon /> : null}
      <Slot.Slottable>{children}</Slot.Slottable>
      {iconOnly ? null : label}
    </Button>
  );
  if (boxed) {
    return (
      <DisabledReason reason={reason} label={iconOnly ? label : undefined} className={className}>
        {button}
      </DisabledReason>
    );
  }
  if (!iconOnly) return button;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{button}</TooltipTrigger>
      <TooltipContent side="bottom">{label}</TooltipContent>
    </Tooltip>
  );
}

type PageActionMenuProps = {
  icon?: Icon;
  label: string;
  variant?: ButtonVariant;
  hideLabel?: boolean;
  align?: "start" | "center" | "end";
  /** Shows the menu inactive; in the phone sheet its actions are inactive. */
  disabled?: boolean;
  /** Leaves the menu out everywhere. */
  hidden?: boolean;
  /** PageAction and PageActionSeparator elements. */
  children: ReactNode;
};

/**
 * Actions under one button: a dropdown in the header and the page toolbar
 * (use an ellipsis icon with hideLabel for "more"), a titled group in the
 * phone sheet. As the page's only action it is the floating button of a phone.
 */
export function PageActionMenu({
  icon: MenuIcon,
  label,
  variant = "outline",
  hideLabel = false,
  align = "end",
  disabled = false,
  hidden = false,
  children,
}: PageActionMenuProps) {
  const surface = useContext(SurfaceContext);
  const iconsOnly = useContext(IconsContext);
  if (hidden) return null;
  const items = (inner: Surface) => (
    <DisabledContext.Provider value={disabled}>
      <SurfaceContext.Provider value={inner}>{children}</SurfaceContext.Provider>
    </DisabledContext.Provider>
  );
  if (surface === "sheet") {
    return <ActionSheetGroup label={label}>{items("sheet")}</ActionSheetGroup>;
  }
  if (surface === "menu") {
    return (
      <>
        <DropdownMenuLabel className="font-normal text-muted-foreground text-xs">{label}</DropdownMenuLabel>
        {items("menu")}
      </>
    );
  }
  if (surface === "strip" || surface === "toolbar") {
    return (
      <ToolbarMenu
        icon={MenuIcon}
        label={label}
        showLabel={surface === "strip" && !hideLabel && (variant === "default" || !iconsOnly)}
        tone={toneOf(variant)}
        align={align}
        disabled={disabled}
      >
        <SurfaceContext.Provider value="menu">{children}</SurfaceContext.Provider>
      </ToolbarMenu>
    );
  }
  const iconOnly = hideLabel && !!MenuIcon;
  const trigger = (
    <DropdownMenuTrigger asChild disabled={disabled}>
      <Button
        variant={variant}
        size={iconOnly ? "icon-sm" : "sm"}
        disabled={disabled}
        aria-label={iconOnly ? label : undefined}
      >
        {MenuIcon ? <MenuIcon /> : null}
        {iconOnly ? null : (
          <>
            {label}
            <ChevronDownIcon className="-mr-0.5 opacity-60" />
          </>
        )}
      </Button>
    </DropdownMenuTrigger>
  );
  return (
    <DropdownMenu>
      {iconOnly ? (
        <Tooltip>
          <TooltipTrigger asChild>{trigger}</TooltipTrigger>
          <TooltipContent side="bottom">{label}</TooltipContent>
        </Tooltip>
      ) : (
        trigger
      )}
      <DropdownMenuContent align={align} className="min-w-52">
        <SurfaceContext.Provider value="menu">{children}</SurfaceContext.Provider>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * Related actions as icon buttons: a joined toolbar in the header, a group
 * with a frame of its own in the page toolbar, a titled group in the phone sheet.
 */
export function PageActionToolbar({
  label,
  className,
  hidden = false,
  children,
}: {
  /** Accessible name of the toolbar and heading of the group in the sheet. */
  label: string;
  className?: string;
  /** Leaves the group out everywhere. */
  hidden?: boolean;
  /** PageAction and PageActionSeparator elements, or toolbar controls. */
  children: ReactNode;
}) {
  const surface = useContext(SurfaceContext);
  if (hidden) return null;
  if (surface === "strip") {
    return (
      <ToolbarGroup framed aria-label={label} className={className}>
        <SurfaceContext.Provider value="toolbar">{children}</SurfaceContext.Provider>
      </ToolbarGroup>
    );
  }
  if (surface === "sheet") {
    return (
      <ActionSheetGroup label={label}>
        <SurfaceContext.Provider value="sheet">{children}</SurfaceContext.Provider>
      </ActionSheetGroup>
    );
  }
  if (surface === "menu") return children;
  return (
    <Toolbar aria-label={label} className={className}>
      <SurfaceContext.Provider value="toolbar">{children}</SurfaceContext.Provider>
    </Toolbar>
  );
}

/** A divider that suits where it is rendered. */
export function PageActionSeparator() {
  const surface = useContext(SurfaceContext);
  if (surface === "sheet") return <ActionSheetSeparator />;
  if (surface === "menu") return <DropdownMenuSeparator />;
  if (surface === "toolbar" || surface === "strip") return <ToolbarSeparator />;
  return <span aria-hidden className="mx-0.5 h-5 w-px bg-border" />;
}

/** Content that only appears in the header (desktop), e.g. a search field. */
export function PageActionDesktop({ children }: { children: ReactNode }) {
  const surface = useContext(SurfaceContext);
  return surface === "sheet" ? null : children;
}
