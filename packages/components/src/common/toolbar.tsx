import { ChevronDownIcon } from "lucide-react";
import { Slot, Toolbar as ToolbarPrimitive } from "radix-ui";
import {
  type ComponentProps,
  type ComponentType,
  createContext,
  type ReactElement,
  type ReactNode,
  useCallback,
  useContext,
} from "react";
import { useScrolls } from "../lib/use-scrolls";
import { cn } from "../lib/utils";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "../ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "../ui/tooltip";
import { ActionMenu, type MenuEntry } from "./action-menu";

/*
 * A row of controls: one tab stop, arrow keys move between the controls.
 *
 *   <Toolbar aria-label="Liste">
 *     <ToolbarToggleGroup type="single" value={view} onValueChange={setView}>
 *       <ToolbarToggleItem value="list" icon={ListIcon} label="Liste" />
 *       <ToolbarToggleItem value="grid" icon={LayoutGridIcon} label="Izgara" />
 *     </ToolbarToggleGroup>
 *     <ToolbarSeparator />
 *     <ToolbarButton icon={RefreshCwIcon} label="Yenile" onClick={refetch} />
 *     <ToolbarMenu icon={DownloadIcon} label="Dışa aktar" showLabel>
 *       <DropdownMenuItem onSelect={exportCsv}>CSV</DropdownMenuItem>
 *     </ToolbarMenu>
 *   </Toolbar>
 *
 * By default the controls share one bordered frame. With framed={false}
 * framed groups and standalone buttons sit side by side, e.g. a page's
 * secondary actions in a frame and its primary action beside it.
 *
 * Controls a user may not use are left out (or get `hidden`): a separator
 * shows only between two visible controls, and a toolbar or group left with
 * nothing to show disappears. "Visible" means not a separator and not an
 * empty group.
 */

type Icon = ComponentType<{ className?: string }>;
type Size = "sm" | "md";

/** Colour intent of a control: neutral, the page's primary action, or a destructive one. */
export type ToolbarTone = "neutral" | "primary" | "danger";

const SizeContext = createContext<Size>("sm");
// Inside a bordered frame (inner corners) or standing alone (full corners).
const FramedContext = createContext(true);

// Written out in full so that Tailwind finds them: a toolbar or group with no
// visible control left draws nothing.
const collapseEmpty = "[&:not(:has(>:not([data-slot=toolbar-separator],:empty)))]:hidden";

const frame = "rounded-md border border-(--border-default) bg-(--neutral-bg) p-0.5 shadow-(--shadow-xs)";

// Below md the row is 6px taller than a touch target, so controls inside a
// frame (1px border, 2px padding) still reach 36 / 40px (DESIGN.md M2); an icon
// alone is as wide. On a tablet the row stays as high as the buttons beside it,
// and the hit area of a control reaches over the frame (controlClass).
const heights: Record<Size, string> = {
  sm: "h-[max(var(--control-h-sm),2.625rem)] md:h-(--control-h-sm)",
  md: "h-[max(var(--control-h-md),2.875rem)] md:h-(--control-h-md)",
};

function controlClass(size: Size, framed: boolean, tone: ToolbarTone) {
  return cn(
    "inline-flex h-full shrink-0 items-center justify-center gap-1.5 font-semibold outline-none transition-colors duration-(--duration-fast) focus-visible:shadow-(--focus-shadow) disabled:pointer-events-none disabled:opacity-50 [&_svg:not([class*='size-'])]:size-4 [&_svg]:shrink-0",
    framed
      ? "relative rounded-[max(calc(var(--radius-md)-2px),0px)] after:absolute after:inset-x-0 after:content-[''] md:pointer-coarse:after:-inset-y-0.75"
      : "rounded-md",
    size === "sm"
      ? "min-w-[calc(max(var(--control-h-sm),2.625rem)-6px)] px-2 text-xs md:min-w-[calc(var(--control-h-sm)-6px)] md:pointer-coarse:min-w-(--control-h-sm)"
      : "min-w-[calc(max(var(--control-h-md),2.875rem)-6px)] px-2.5 text-sm md:min-w-[calc(var(--control-h-md)-6px)] md:pointer-coarse:min-w-(--control-h-md)",
    tone === "neutral" &&
      cn(
        "hover:bg-(--surface-hover) hover:text-foreground data-[state=on]:bg-(--surface-selected) data-[state=open]:bg-(--surface-selected) data-[state=on]:text-strong data-[state=open]:text-strong",
        size === "sm"
          ? "text-muted-foreground"
          : "text-foreground [&_svg]:text-muted-foreground hover:[&_svg]:text-foreground",
      ),
    tone === "primary" &&
      "bg-primary px-3 text-primary-foreground hover:bg-(--brand-bg-hover) active:bg-(--brand-bg-active)",
    tone === "danger" && "text-(--danger-ink) hover:bg-(--status-danger-bg)",
  );
}

function withTooltip(element: ReactElement, label: string, show: boolean) {
  if (!show) return element;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{element}</TooltipTrigger>
      <TooltipContent side="bottom">{label}</TooltipContent>
    </Tooltip>
  );
}

/** The toolbar; give it an aria-label. */
export function Toolbar({
  size = "sm",
  framed = true,
  className,
  children,
  ref,
  ...props
}: ComponentProps<typeof ToolbarPrimitive.Root> & {
  /** sm: compact controls in content (default); md: a page's actions. */
  size?: Size;
  /** One frame around every control (default); false: framed groups and standalone buttons side by side. */
  framed?: boolean;
}) {
  const { ref: watch, scrolls } = useScrolls("x");
  const attach = useCallback(
    (el: HTMLDivElement | null) => {
      watch(el);
      if (typeof ref === "function") ref(el);
      else if (ref) ref.current = el;
    },
    [watch, ref],
  );
  return (
    <SizeContext.Provider value={size}>
      <FramedContext.Provider value={framed}>
        <ToolbarPrimitive.Root
          ref={attach}
          data-slot="toolbar"
          data-size={size}
          className={cn(
            "inline-flex max-w-full shrink-0 items-center",
            // Too many controls scroll inside the toolbar (DESIGN.md M7). On a wider screen only when they have to:
            // a box that scrolls cuts the focus rings at its edge. Never up and down: the target of a finger reaches a
            // little out of the frame.
            "max-md:scrollbar-none max-md:shrink max-md:overflow-x-auto max-md:overflow-y-hidden",
            scrolls && "scrollbar-none overflow-x-auto overflow-y-hidden",
            heights[size],
            framed ? cn(frame, "gap-0.5") : "gap-2",
            collapseEmpty,
            className,
          )}
          {...props}
        >
          {children}
        </ToolbarPrimitive.Root>
      </FramedContext.Provider>
    </SizeContext.Provider>
  );
}

/**
 * Related controls. In a toolbar with framed={false}, framed draws them in
 * their own frame.
 */
export function ToolbarGroup({
  framed = false,
  className,
  children,
  ...props
}: ComponentProps<"div"> & { framed?: boolean }) {
  const inFrame = useContext(FramedContext);
  return (
    <FramedContext.Provider value={framed || inFrame}>
      {/* biome-ignore lint/a11y/useSemanticElements: a fieldset would add form semantics to a toolbar. */}
      <div
        role="group"
        data-slot="toolbar-group"
        className={cn("flex h-full items-center gap-0.5", framed && frame, collapseEmpty, className)}
        {...props}
      >
        {children}
      </div>
    </FramedContext.Provider>
  );
}

/**
 * A toolbar button. With an icon it shows only the icon (label in a tooltip)
 * unless showLabel; with asChild it renders the given link. `hidden` leaves
 * it out.
 */
export function ToolbarButton({
  icon: ButtonIcon,
  label,
  showLabel = false,
  tone = "neutral",
  asChild = false,
  hidden = false,
  className,
  children,
  ...props
}: Omit<ComponentProps<typeof ToolbarPrimitive.Button>, "title"> & {
  icon?: Icon;
  label: string;
  showLabel?: boolean;
  tone?: ToolbarTone;
}) {
  const size = useContext(SizeContext);
  const framed = useContext(FramedContext);
  if (hidden) return null;
  const iconOnly = !!ButtonIcon && !showLabel;
  const Inner = asChild ? Slot.Root : "span";
  const element = (
    <ToolbarPrimitive.Button
      data-slot="toolbar-button"
      data-tone={tone}
      aria-label={iconOnly ? label : undefined}
      className={cn(controlClass(size, framed, tone), className)}
      asChild={asChild}
      {...props}
    >
      {asChild ? (
        <Inner>
          {ButtonIcon ? <ButtonIcon /> : null}
          <Slot.Slottable>{children}</Slot.Slottable>
          {iconOnly ? null : label}
        </Inner>
      ) : (
        <>
          {ButtonIcon ? <ButtonIcon /> : null}
          {iconOnly ? null : label}
        </>
      )}
    </ToolbarPrimitive.Button>
  );
  return withTooltip(element, label, iconOnly);
}

/**
 * A button that opens a menu: the label with a chevron, or only the icon
 * (label in a tooltip) unless showLabel. Describe the menu with `entries`
 * (MenuEntry[]) to get a dropdown on desktop and a bottom sheet on phones;
 * children (DropdownMenu items) stay a dropdown everywhere.
 */
export function ToolbarMenu({
  icon: MenuIcon,
  label,
  showLabel = false,
  tone = "neutral",
  align = "end",
  disabled = false,
  hidden = false,
  className,
  contentClassName,
  entries,
  children,
}: {
  icon?: Icon;
  label: string;
  showLabel?: boolean;
  tone?: ToolbarTone;
  align?: "start" | "center" | "end";
  disabled?: boolean;
  /** Leaves the menu out, e.g. for a user without the permission. */
  hidden?: boolean;
  className?: string;
  contentClassName?: string;
  /** The menu as data (ActionMenu): a bottom sheet on phones. Preferred. */
  entries?: readonly MenuEntry[];
  /** DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator… (when no entries). */
  children?: ReactNode;
}) {
  const size = useContext(SizeContext);
  const framed = useContext(FramedContext);
  if (hidden) return null;
  const iconOnly = !!MenuIcon && !showLabel;
  const button = (
    <ToolbarPrimitive.Button
      data-slot="toolbar-menu"
      data-tone={tone}
      aria-label={iconOnly ? label : undefined}
      disabled={disabled}
      className={cn(controlClass(size, framed, tone), className)}
    >
      {MenuIcon ? <MenuIcon /> : null}
      {iconOnly ? null : (
        <>
          {label}
          <ChevronDownIcon className="-mr-0.5 size-3.5 opacity-60" />
        </>
      )}
    </ToolbarPrimitive.Button>
  );
  if (entries) {
    // ActionMenu's trigger slot passes through TooltipTrigger to the button.
    const menu = (inner: ReactElement) => (
      <ActionMenu
        entries={entries}
        title={label}
        align={align}
        contentClassName={cn("min-w-52", contentClassName)}
      >
        {inner}
      </ActionMenu>
    );
    if (!iconOnly) return menu(button);
    return (
      <Tooltip>
        {menu(<TooltipTrigger asChild>{button}</TooltipTrigger>)}
        <TooltipContent side="bottom">{label}</TooltipContent>
      </Tooltip>
    );
  }
  const trigger = (
    <DropdownMenuTrigger asChild disabled={disabled}>
      {button}
    </DropdownMenuTrigger>
  );
  return (
    <DropdownMenu>
      {withTooltip(trigger, label, iconOnly)}
      <DropdownMenuContent align={align} className={cn("min-w-52", contentClassName)}>
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Exclusive (type="single") or independent (type="multiple") toggles. */
export function ToolbarToggleGroup({
  className,
  ...props
}: ComponentProps<typeof ToolbarPrimitive.ToggleGroup>) {
  return (
    <ToolbarPrimitive.ToggleGroup
      data-slot="toolbar-toggle-group"
      className={cn("flex h-full items-center gap-0.5", className)}
      {...props}
    />
  );
}

/** One toggle; icon only with a tooltip unless showLabel. */
export function ToolbarToggleItem({
  icon: ItemIcon,
  label,
  showLabel = false,
  className,
  ...props
}: Omit<ComponentProps<typeof ToolbarPrimitive.ToggleItem>, "title" | "children"> & {
  icon?: Icon;
  label: string;
  showLabel?: boolean;
}) {
  const size = useContext(SizeContext);
  const framed = useContext(FramedContext);
  const iconOnly = !!ItemIcon && !showLabel;
  return withTooltip(
    <ToolbarPrimitive.ToggleItem
      data-slot="toolbar-toggle-item"
      aria-label={iconOnly ? label : undefined}
      className={cn(controlClass(size, framed, "neutral"), className)}
      {...props}
    >
      {ItemIcon ? <ItemIcon /> : null}
      {iconOnly ? null : label}
    </ToolbarPrimitive.ToggleItem>,
    label,
    iconOnly,
  );
}

/**
 * A thin divider between control groups. It shows only between two visible
 * controls, so leaving controls out never strands one at an edge or doubles
 * it.
 */
export function ToolbarSeparator({ className, ...props }: ComponentProps<typeof ToolbarPrimitive.Separator>) {
  const size = useContext(SizeContext);
  return (
    <ToolbarPrimitive.Separator
      data-slot="toolbar-separator"
      className={cn(
        "w-px shrink-0 bg-border",
        size === "sm" ? "mx-0.5 h-4" : "mx-1 h-5",
        // Hidden with no visible control before it, none after it, or another separator next.
        "[&:not(:is(:not([data-slot=toolbar-separator],:empty)~*))]:hidden",
        "[&:not(:has(~:not([data-slot=toolbar-separator],:empty)))]:hidden",
        "[&:has(+[data-slot=toolbar-separator])]:hidden",
        className,
      )}
      {...props}
    />
  );
}
