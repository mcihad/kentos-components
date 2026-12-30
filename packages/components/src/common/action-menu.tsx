import { CheckIcon } from "lucide-react";
import {
  type ComponentProps,
  type ComponentType,
  type PointerEvent,
  type ReactElement,
  type ReactNode,
  useRef,
  useState,
} from "react";
import { focusOrigin } from "../lib/focus-return";
import { useIsMobile } from "../lib/use-mobile";
import { cn } from "../lib/utils";
import {
  ContextMenu,
  ContextMenuCheckboxItem,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuRadioGroup,
  ContextMenuRadioItem,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
  ContextMenuTrigger,
} from "../ui/context-menu";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import {
  ActionSheet,
  ActionSheetContent,
  ActionSheetGroup,
  ActionSheetItem,
  ActionSheetSeparator,
  ActionSheetTrigger,
} from "./action-sheet";

/*
 * Menus described once as data, shown the right way for the device:
 *
 *   ActionMenu         a button's menu: a dropdown on desktop, a bottom sheet on phones
 *   ActionContextMenu  an area's menu: right-click on desktop, long-press -> bottom sheet on phones
 *
 *   const entries: MenuEntry[] = [
 *     { label: "Düzenle", icon: PencilIcon, shortcut: "E", onSelect: edit },
 *     { type: "submenu", label: "Taşı", icon: FolderIcon, items: [...] },
 *     { type: "checkbox", label: "Sabitle", checked: pinned, onCheckedChange: setPinned },
 *     { type: "radio", label: "Öncelik", value: p, onValueChange: setP, options: [...] },
 *     { type: "separator" },
 *     { label: "Sil", icon: Trash2Icon, variant: "destructive", onSelect: remove },
 *   ];
 *   <ActionMenu entries={entries} title="Proje"><Button …/></ActionMenu>
 *   <ActionContextMenu entries={entries} title="KALEM-1B"><IssueRow …/></ActionContextMenu>
 *
 * On phones shortcuts are left out, submenus become titled groups and
 * choices show a check. An entry that opens a page is a real link with
 * `renderLink`.
 */

type Icon = ComponentType<{ className?: string }>;

/** What an entry's `renderLink` receives: spread it on the link element (a router link). */
export type MenuLinkProps = { children?: ReactNode };

export type MenuEntry =
  | {
      type?: "item";
      label: string;
      icon?: Icon;
      /** Drawn in place of `icon`: an avatar, a flag. */
      media?: ReactNode;
      /** Second line in the phone sheet, and in the dropdown with `showDescriptions`. */
      description?: string;
      /** Shown on desktop only: "E", or `formatShortcut("mod+e")` (lib/shortcut). */
      shortcut?: string;
      variant?: "default" | "destructive";
      disabled?: boolean;
      /** The one of several in use now (an organization, a view): ends with a check when true. */
      checked?: boolean;
      onSelect?: () => void;
      /**
       * An entry that opens a page: `(props) => <Link to="/hesap" {...props} />` makes it a real
       * link, which also opens in a new tab.
       */
      renderLink?: (props: MenuLinkProps) => ReactElement;
    }
  | { type: "separator" }
  | { type: "label"; label: string }
  | {
      type: "checkbox";
      label: string;
      icon?: Icon;
      /** What the choice does, as the second line of an item. */
      description?: string;
      checked: boolean;
      onCheckedChange: (checked: boolean) => void;
      disabled?: boolean;
      /** Closes the menu, for a choice that stands alone; otherwise it stays open, so several change in a row. */
      closes?: boolean;
    }
  | {
      type: "radio";
      /** Heading of the choice. */
      label: string;
      value: string;
      onValueChange: (value: string) => void;
      options: { value: string; label: string; icon?: Icon; disabled?: boolean }[];
      /** Closes the menu with a choice, for one that stands alone; otherwise it stays open. */
      closes?: boolean;
    }
  | { type: "submenu"; label: string; icon?: Icon; items: MenuEntry[] };

// Dropdown and context menu parts share their API; one renderer serves both.
const dropdownParts = {
  Item: DropdownMenuItem,
  CheckboxItem: DropdownMenuCheckboxItem,
  RadioGroup: DropdownMenuRadioGroup,
  RadioItem: DropdownMenuRadioItem,
  Label: DropdownMenuLabel,
  Separator: DropdownMenuSeparator,
  Shortcut: DropdownMenuShortcut,
  Sub: DropdownMenuSub,
  SubTrigger: DropdownMenuSubTrigger,
  SubContent: DropdownMenuSubContent,
};
const contextParts = {
  Item: ContextMenuItem,
  CheckboxItem: ContextMenuCheckboxItem,
  RadioGroup: ContextMenuRadioGroup,
  RadioItem: ContextMenuRadioItem,
  Label: ContextMenuLabel,
  Separator: ContextMenuSeparator,
  Shortcut: ContextMenuShortcut,
  Sub: ContextMenuSub,
  SubTrigger: ContextMenuSubTrigger,
  SubContent: ContextMenuSubContent,
};
type Parts = typeof dropdownParts | typeof contextParts;

const labelClass = "font-normal text-muted-foreground text-xs";

/** The sign of a choice that has an icon stands at the end, so the icons of the menu stay in one column. */
const signAtEnd = "pr-8 pl-2 [&>span:first-child]:right-2 [&>span:first-child]:left-auto";

/** The label, over its second line where the menu shows them. */
function textOf(e: { label: string; description?: string }, descriptions: boolean): ReactNode {
  if (!descriptions || !e.description) return e.label;
  return (
    <span className="grid min-w-0">
      {e.label}
      <span className="text-muted-foreground text-xs">{e.description}</span>
    </span>
  );
}

function renderFloating(entries: readonly MenuEntry[], P: Parts, descriptions = false): ReactNode {
  return entries.map((e, i) => {
    const key = i;
    switch (e.type) {
      case "separator":
        return <P.Separator key={key} />;
      case "label":
        return (
          <P.Label key={key} className={labelClass}>
            {e.label}
          </P.Label>
        );
      case "checkbox":
        return (
          <P.CheckboxItem
            key={key}
            checked={e.checked}
            disabled={e.disabled}
            onCheckedChange={(v) => e.onCheckedChange(v === true)}
            onSelect={(ev) => {
              if (!e.closes) ev.preventDefault();
            }}
            className={e.icon ? signAtEnd : undefined}
          >
            {e.icon ? <e.icon className="text-muted-foreground" /> : null}
            {textOf(e, descriptions)}
          </P.CheckboxItem>
        );
      case "radio":
        return (
          <div key={key} role="none">
            <P.Label className={labelClass}>{e.label}</P.Label>
            <P.RadioGroup value={e.value} onValueChange={e.onValueChange}>
              {e.options.map((o) => (
                <P.RadioItem
                  key={o.value}
                  value={o.value}
                  disabled={o.disabled}
                  onSelect={(ev) => {
                    if (!e.closes) ev.preventDefault();
                  }}
                  className={o.icon ? signAtEnd : undefined}
                >
                  {o.icon ? <o.icon className="text-muted-foreground" /> : null}
                  {o.label}
                </P.RadioItem>
              ))}
            </P.RadioGroup>
          </div>
        );
      case "submenu":
        return (
          <P.Sub key={key}>
            <P.SubTrigger>
              {e.icon ? <e.icon /> : null}
              {e.label}
            </P.SubTrigger>
            <P.SubContent className="min-w-48">{renderFloating(e.items, P, descriptions)}</P.SubContent>
          </P.Sub>
        );
      default: {
        const content = (
          <>
            {e.media ?? (e.icon ? <e.icon /> : null)}
            {textOf(e, descriptions)}
            {e.shortcut ? <P.Shortcut>{e.shortcut}</P.Shortcut> : null}
            {e.checked ? <CheckIcon aria-hidden className="ml-auto text-brand-ink" /> : null}
          </>
        );
        return (
          <P.Item
            key={key}
            variant={e.variant}
            disabled={e.disabled}
            aria-current={e.checked || undefined}
            onSelect={() => e.onSelect?.()}
            asChild={!!e.renderLink}
          >
            {e.renderLink ? e.renderLink({ children: content }) : content}
          </P.Item>
        );
      }
    }
  });
}

function renderSheet(entries: readonly MenuEntry[], title?: string): ReactNode {
  return entries.map((e, i) => {
    // The sheet already carries the title; a heading repeating it is dropped.
    if (e.type === "label" && e.label === title) return null;
    const key = i;
    switch (e.type) {
      case "separator":
        return <ActionSheetSeparator key={key} />;
      case "label":
        return <ActionSheetGroup key={key} label={e.label} />;
      case "checkbox":
        return (
          <ActionSheetItem
            key={key}
            icon={e.icon}
            label={e.label}
            description={e.description}
            checked={e.checked}
            disabled={e.disabled}
            keepOpen={!e.closes}
            onClick={() => e.onCheckedChange(!e.checked)}
          />
        );
      case "radio":
        return (
          <ActionSheetGroup key={key} label={e.label === title ? undefined : e.label}>
            {e.options.map((o) => (
              <ActionSheetItem
                key={o.value}
                icon={o.icon}
                label={o.label}
                checked={o.value === e.value}
                disabled={o.disabled}
                keepOpen={!e.closes}
                onClick={() => e.onValueChange(o.value)}
              />
            ))}
          </ActionSheetGroup>
        );
      case "submenu":
        return (
          <ActionSheetGroup key={key} label={e.label}>
            {renderSheet(e.items)}
          </ActionSheetGroup>
        );
      default:
        return (
          <ActionSheetItem
            key={key}
            icon={e.media ? undefined : e.icon}
            media={e.media}
            label={e.label}
            description={e.description}
            checked={e.checked}
            variant={e.variant === "destructive" ? "destructive" : "default"}
            disabled={e.disabled}
            onClick={() => e.onSelect?.()}
            asChild={!!e.renderLink}
          >
            {e.renderLink?.({})}
          </ActionSheetItem>
        );
    }
  });
}

/**
 * A button's menu: wrap the trigger (one element). Desktop: a dropdown
 * aligned to it; phones: a bottom sheet titled `title`. Every other prop goes
 * to the trigger, which is how a `DisabledReason` around the menu reaches it.
 */
export function ActionMenu({
  entries,
  title,
  description,
  align = "end",
  side,
  mobile,
  showDescriptions = false,
  contentClassName,
  onCloseAutoFocus,
  children,
  ...trigger
}: Omit<ComponentProps<"button">, "title" | "children"> & {
  entries: readonly MenuEntry[];
  /** Heading of the phone sheet (and its accessible name). */
  title: string;
  description?: ReactNode;
  align?: "start" | "center" | "end";
  /** Where the dropdown opens (default "bottom"), such as "left" of a column of buttons that it must not cover. */
  side?: "top" | "right" | "bottom" | "left";
  /** Forces the sheet (true) or the dropdown (false). */
  mobile?: boolean;
  /** Shows the entries' second lines in the dropdown too. */
  showDescriptions?: boolean;
  contentClassName?: string;
  /** Where the focus goes when the dropdown closes: prevent the default and set it, or it is the trigger. */
  onCloseAutoFocus?: (event: Event) => void;
  /** The trigger, e.g. a Button. */
  children: ReactElement;
}) {
  const isMobile = useIsMobile(mobile);
  // Whether the last choice came from a pointer, after which the trigger has the focus again but shows no ring.
  const byPointer = useRef(false);
  if (isMobile) {
    return (
      <ActionSheet>
        <ActionSheetTrigger asChild {...trigger}>
          {children}
        </ActionSheetTrigger>
        <ActionSheetContent title={title} description={description}>
          {renderSheet(entries, title)}
        </ActionSheetContent>
      </ActionSheet>
    );
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild {...trigger}>
        {children}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align={align}
        side={side}
        className={cn("min-w-52", contentClassName)}
        onPointerUpCapture={() => {
          byPointer.current = true;
        }}
        onKeyDownCapture={() => {
          byPointer.current = false;
        }}
        onInteractOutside={() => {
          byPointer.current = false;
        }}
        onCloseAutoFocus={(event) => {
          onCloseAutoFocus?.(event);
          const opener = byPointer.current ? focusOrigin(event.target as HTMLElement) : null;
          byPointer.current = false;
          if (event.defaultPrevented || !opener) return;
          event.preventDefault();
          opener.focus({ preventScroll: true, focusVisible: false });
        }}
      >
        {renderFloating(entries, dropdownParts, showDescriptions)}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

const longPressMs = 450;

/**
 * An area's menu: right-click (or the menu key) on desktop; on phones a
 * long press opens a bottom sheet, with a short vibration where supported,
 * and the tap that ends the press does not also activate the area.
 */
export function ActionContextMenu({
  entries,
  title,
  description,
  mobile,
  disabled = false,
  className,
  children,
}: {
  entries: readonly MenuEntry[];
  title: string;
  description?: ReactNode;
  mobile?: boolean;
  disabled?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const isMobile = useIsMobile(mobile);
  const [open, setOpen] = useState(false);
  const timer = useRef(0);
  const start = useRef<{ x: number; y: number } | null>(null);
  const fired = useRef(false);

  if (disabled) return <div className={className}>{children}</div>;

  if (!isMobile) {
    return (
      <ContextMenu>
        <ContextMenuTrigger asChild>
          <div className={className}>{children}</div>
        </ContextMenuTrigger>
        <ContextMenuContent className="min-w-52">{renderFloating(entries, contextParts)}</ContextMenuContent>
      </ContextMenu>
    );
  }

  const cancel = () => {
    window.clearTimeout(timer.current);
    start.current = null;
  };
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    fired.current = false;
    start.current = { x: e.clientX, y: e.clientY };
    timer.current = window.setTimeout(() => {
      fired.current = true;
      start.current = null;
      navigator.vibrate?.(8);
      setOpen(true);
    }, longPressMs);
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const s = start.current;
    if (s && Math.hypot(e.clientX - s.x, e.clientY - s.y) > 10) cancel();
  };

  return (
    <>
      {/* biome-ignore lint/a11y/noStaticElementInteractions: a long press is an extra way to reach the menu; the items stay reachable without it. */}
      <div
        className={cn("select-none [-webkit-touch-callout:none]", className)}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={cancel}
        onPointerCancel={cancel}
        onPointerLeave={cancel}
        onContextMenu={(e) => e.preventDefault()}
        onClickCapture={(e) => {
          // The finger lifting after a long press is not a tap.
          if (fired.current) {
            e.preventDefault();
            e.stopPropagation();
            fired.current = false;
          }
        }}
      >
        {children}
      </div>
      <ActionSheet open={open} onOpenChange={setOpen}>
        <ActionSheetContent title={title} description={description}>
          {renderSheet(entries, title)}
        </ActionSheetContent>
      </ActionSheet>
    </>
  );
}
