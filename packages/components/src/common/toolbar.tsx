import { ChevronDownIcon } from "lucide-react";
import { Slot, Toolbar as ToolbarPrimitive } from "radix-ui";
import {
  type ComponentProps,
  type ComponentType,
  createContext,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
  useCallback,
  useContext,
  useRef,
  useState,
} from "react";
import { useIsMobile } from "../lib/use-mobile";
import { useScrolls } from "../lib/use-scrolls";
import { cn, switchedOff } from "../lib/utils";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "../ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover";
import { Tooltip, TooltipContent, TooltipTrigger } from "../ui/tooltip";
import { ActionMenu, type MenuEntry } from "./action-menu";
import { ActionSheet, ActionSheetContent, ActionSheetTrigger } from "./action-sheet";
import { DisabledReason } from "./disabled-reason";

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
const KeepFocusContext = createContext(false);
/** Where the controls say their names beside their icons, as `showLabel` does for one: `FoldingToolbar` for what has folded. */
export const ToolbarNames = createContext(false);

/**
 * What a control of a toolbar with `keepFocus` does about the focus: a press
 * with the mouse leaves it where it is, and what the press opened gives it back
 * there. With the keyboard the focus is on the control, as in every toolbar.
 */
function useKeptFocus() {
  const keep = useContext(KeepFocusContext);
  const from = useRef<HTMLElement | null>(null);
  if (!keep) return { trigger: {}, content: {} };
  return {
    trigger: {
      // Before the press: a menu opens on it, and takes the focus.
      onPointerDown: () => {
        const { activeElement } = document;
        from.current = activeElement instanceof HTMLElement ? activeElement : null;
      },
      onMouseDown: (event: MouseEvent) => event.preventDefault(),
    },
    content: {
      onCloseAutoFocus: (event: Event) => {
        const back = from.current;
        from.current = null;
        if (!back?.isConnected || back === document.body) return;
        event.preventDefault();
        back.focus({ preventScroll: true });
      },
    },
  };
}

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

const cornersInFrame = "rounded-[max(calc(var(--radius-md)-2px),0px)]";

function controlClass(size: Size, framed: boolean, tone: ToolbarTone) {
  return cn(
    "inline-flex h-full shrink-0 items-center justify-center gap-1.5 font-semibold outline-none transition-colors duration-(--duration-fast) focus-visible:shadow-(--focus-shadow) disabled:pointer-events-none disabled:opacity-50 [&_svg:not([class*='size-'])]:size-4 [&_svg]:shrink-0",
    framed
      ? cn(
          cornersInFrame,
          "relative after:absolute after:inset-x-0 after:content-[''] md:pointer-coarse:after:-inset-y-0.75",
        )
      : "rounded-md",
    size === "sm"
      ? "min-w-[calc(max(var(--control-h-sm),2.625rem)-6px)] px-2 text-xs md:min-w-[calc(var(--control-h-sm)-6px)] md:pointer-coarse:min-w-(--control-h-sm)"
      : "min-w-[calc(max(var(--control-h-md),2.875rem)-6px)] px-2.5 text-sm md:min-w-[calc(var(--control-h-md)-6px)] md:pointer-coarse:min-w-(--control-h-md)",
    tone === "neutral" &&
      cn(
        // By what is said to everybody and not by data-state: the tooltip of an icon writes its own over that.
        "hover:bg-(--surface-hover) hover:text-foreground aria-checked:bg-(--surface-selected) aria-expanded:bg-(--surface-selected) aria-pressed:bg-(--surface-selected) aria-checked:text-strong aria-expanded:text-strong aria-pressed:text-strong",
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
  keepFocus = false,
  className,
  children,
  ref,
  ...props
}: ComponentProps<typeof ToolbarPrimitive.Root> & {
  /** sm: compact controls in content (default); md: a page's actions. */
  size?: Size;
  /** One frame around every control (default); false: framed groups and standalone buttons side by side. */
  framed?: boolean;
  /** A press with the mouse leaves the focus where the work is: in a text, on a drawing. */
  keepFocus?: boolean;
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
        <KeepFocusContext.Provider value={keepFocus}>
          <ToolbarPrimitive.Root
            ref={attach}
            data-slot="toolbar"
            data-size={size}
            className={cn(
              "relative inline-flex max-w-full shrink-0 items-center",
              // Too many controls scroll inside the toolbar (DESIGN.md M7), on a wider screen only when they have to. A box
              // that scrolls cuts off what reaches out of it, so there the focus rings are inside. Never up and down: the
              // target of a finger reaches a little out of the frame.
              "max-md:scrollbar-none max-md:shrink max-md:overflow-x-auto max-md:overflow-y-hidden max-md:[--focus-shadow-bordered:var(--focus-shadow-inset)] max-md:[--focus-shadow:var(--focus-shadow-inset)]",
              scrolls &&
                "scrollbar-none overflow-x-auto overflow-y-hidden [--focus-shadow-bordered:var(--focus-shadow-inset)] [--focus-shadow:var(--focus-shadow-inset)]",
              heights[size],
              framed ? cn(frame, "gap-0.5") : "gap-2",
              collapseEmpty,
              className,
            )}
            {...props}
          >
            {children}
          </ToolbarPrimitive.Root>
        </KeepFocusContext.Provider>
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
 * it out; `disabledReason` says why it is `disabled`. `className` is for its
 * place and width: where it can be off, the box around the button gets it.
 */
export function ToolbarButton({
  icon: ButtonIcon,
  label,
  showLabel = false,
  tone = "neutral",
  pressed,
  asChild = false,
  hidden = false,
  disabledReason,
  className,
  children,
  ...props
}: Omit<ComponentProps<typeof ToolbarPrimitive.Button>, "title"> & {
  icon?: Icon;
  label: string;
  showLabel?: boolean;
  tone?: ToolbarTone;
  /** For a button that is on or off by itself, such as bold; several together are a ToolbarToggleGroup. */
  pressed?: boolean;
  /**
   * Why it is `disabled`, in its tooltip: the arrow keys reach it then, and a screen reader says it. Give it always,
   * `null` while there is none.
   */
  disabledReason?: ReactNode;
}) {
  const size = useContext(SizeContext);
  const framed = useContext(FramedContext);
  const named = useContext(ToolbarNames);
  const { trigger } = useKeptFocus();
  if (hidden) return null;
  const iconOnly = !!ButtonIcon && !showLabel && !named;
  // The box is there at all times then: the button stays the same one as its reason comes and goes.
  const boxed = disabledReason !== undefined;
  const reason = props.disabled ? disabledReason : undefined;
  // With a reason the box switches a link off, and the keys still reach it.
  const linkOff = asChild && props.disabled && !reason;
  const element = (
    <ToolbarPrimitive.Button
      {...trigger}
      data-slot="toolbar-button"
      data-tone={tone}
      data-state={pressed === undefined ? undefined : pressed ? "on" : "off"}
      aria-pressed={pressed}
      aria-label={iconOnly ? label : undefined}
      className={cn(
        controlClass(size, framed, tone),
        linkOff && "pointer-events-none opacity-50",
        !boxed && className,
      )}
      asChild={asChild}
      {...props}
    >
      {asChild ? (
        <Slot.Root {...(linkOff && { ...switchedOff, disabled: undefined })}>
          {ButtonIcon ? <ButtonIcon /> : null}
          <Slot.Slottable>{children}</Slot.Slottable>
          {iconOnly ? null : <span className="min-w-0 truncate">{label}</span>}
        </Slot.Root>
      ) : (
        <>
          {ButtonIcon ? <ButtonIcon /> : null}
          {iconOnly ? null : <span className="min-w-0 truncate">{label}</span>}
        </>
      )}
    </ToolbarPrimitive.Button>
  );
  if (boxed) {
    return (
      <DisabledReason
        reason={reason}
        label={iconOnly ? label : undefined}
        className={cn("h-full", framed && cornersInFrame, className)}
      >
        {element}
      </DisabledReason>
    );
  }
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
  const named = useContext(ToolbarNames);
  const focus = useKeptFocus();
  if (hidden) return null;
  const iconOnly = !!MenuIcon && !showLabel && !named;
  const button = (
    <ToolbarPrimitive.Button
      {...focus.trigger}
      data-slot="toolbar-menu"
      data-tone={tone}
      aria-label={iconOnly ? label : undefined}
      disabled={disabled}
      className={cn(controlClass(size, framed, tone), className)}
    >
      {MenuIcon ? <MenuIcon /> : null}
      {iconOnly ? null : (
        <>
          <span className="min-w-0 truncate">{label}</span>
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
        {...focus.content}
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
      <DropdownMenuContent align={align} className={cn("min-w-52", contentClassName)} {...focus.content}>
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * A button that opens a small panel of its own: a palette, a picture to pick
 * from, a few fields. On phones the panel is a bottom sheet. `mark` draws a
 * colour under the icon, as the letter and the bucket of a text editor carry
 * theirs. With a function as its children the panel can close itself.
 */
export function ToolbarPanel({
  icon: PanelIcon,
  label,
  showLabel = false,
  mark,
  tone = "neutral",
  align = "start",
  disabled = false,
  hidden = false,
  className,
  contentClassName,
  children,
}: {
  icon?: Icon;
  label: string;
  showLabel?: boolean;
  /** A colour under the icon; null draws an empty line, for none. */
  mark?: string | null;
  tone?: ToolbarTone;
  align?: "start" | "center" | "end";
  disabled?: boolean;
  hidden?: boolean;
  className?: string;
  contentClassName?: string;
  children: ReactNode | ((close: () => void) => ReactNode);
}) {
  const size = useContext(SizeContext);
  const framed = useContext(FramedContext);
  const named = useContext(ToolbarNames);
  const [open, setOpen] = useState(false);
  const sheet = useIsMobile();
  const focus = useKeptFocus();
  if (hidden) return null;
  const iconOnly = !!PanelIcon && !showLabel && !named;
  const content = typeof children === "function" ? children(() => setOpen(false)) : children;
  const button = (
    <ToolbarPrimitive.Button
      {...focus.trigger}
      data-slot="toolbar-panel"
      data-tone={tone}
      aria-label={iconOnly ? label : undefined}
      disabled={disabled}
      className={cn(controlClass(size, framed, tone), className)}
    >
      {PanelIcon ? (
        mark === undefined ? (
          <PanelIcon />
        ) : (
          <span className="flex flex-col items-center gap-px">
            <PanelIcon className="size-3.5" />
            <span
              aria-hidden
              data-slot="toolbar-mark"
              style={mark === null ? undefined : { background: mark }}
              className={cn(
                "h-0.75 w-4 rounded-full forced-color-adjust-none",
                mark === null ? "border border-(--border-strong) border-dashed" : "ring-1 ring-foreground/15",
              )}
            />
          </span>
        )
      ) : null}
      {iconOnly ? null : (
        <>
          <span className="min-w-0 truncate">{label}</span>
          <ChevronDownIcon className="-mr-0.5 size-3.5 opacity-60" />
        </>
      )}
    </ToolbarPrimitive.Button>
  );
  if (sheet)
    return (
      <ActionSheet open={open} onOpenChange={setOpen}>
        <ActionSheetTrigger asChild>{button}</ActionSheetTrigger>
        <ActionSheetContent title={label}>{content}</ActionSheetContent>
      </ActionSheet>
    );
  const trigger = <PopoverTrigger asChild>{button}</PopoverTrigger>;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      {withTooltip(trigger, label, iconOnly)}
      <PopoverContent
        align={align}
        sideOffset={6}
        aria-label={label}
        // Never higher than the room beside the button: what is longer scrolls.
        className={cn(
          "max-h-(--radix-popover-content-available-height) w-auto overflow-y-auto p-3",
          contentClassName,
        )}
        {...focus.content}
      >
        {content}
      </PopoverContent>
    </Popover>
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
  const { trigger } = useKeptFocus();
  const iconOnly = !!ItemIcon && !showLabel;
  return withTooltip(
    <ToolbarPrimitive.ToggleItem
      {...trigger}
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
