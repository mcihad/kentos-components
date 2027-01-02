import { EyeIcon, EyeOffIcon, MinusIcon, PlusIcon, SearchIcon, XIcon } from "lucide-react";
import {
  type ComponentProps,
  type ComponentType,
  type KeyboardEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { readNumber } from "../lib/range";
import {
  ariaShortcut,
  formatShortcut,
  matchesShortcut,
  typesText,
  useShortcutFocus,
  useShortcuts,
} from "../lib/shortcut";
import { cn } from "../lib/utils";
import { useKitWords } from "../lib/words";
import { Button } from "../ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "../ui/tooltip";
import { Kbd } from "./kbd";

/*
 * Inputs with things attached: an icon or text before and after (a search
 * glass, "₺", ".kentos.dev"), small buttons inside (clear, show password,
 * + / −) and full-height buttons joined to its edges ("Ara", "Kopyala").
 * The group draws the field's border, hover and focus ring, and the invalid
 * state when the input has aria-invalid; the input inside stays bare.
 *
 *   <InputGroup>
 *     <InputGroupAddon><GlobeIcon /></InputGroupAddon>
 *     <InputGroupInput placeholder="alt-alan" />
 *     <InputGroupAddon align="end">.kentos.dev</InputGroupAddon>
 *   </InputGroup>
 *
 * Ready-made: ButtonInput, SearchInput, PasswordInput, NumberInput.
 */

export function InputGroup({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="input-group"
      className={cn(
        "group/input-group relative flex h-[max(var(--control-h-md),2.5rem)] w-full min-w-0 items-stretch rounded-md border border-(--input-border) bg-(--input-bg) text-foreground transition-[box-shadow,border-color] duration-(--duration-fast) md:h-(--control-h-md)",
        "hover:border-(--input-border-hover) has-[input:focus-visible]:border-(--input-border-focus) has-[input:focus-visible]:shadow-(--focus-shadow-bordered)",
        "has-[[aria-invalid=true]]:border-(--input-border-invalid) has-[[aria-invalid=true]]:bg-(--input-bg-invalid) has-[[aria-invalid=true]]:has-[input:focus-visible]:border-destructive has-[[aria-invalid=true]]:has-[input:focus-visible]:shadow-(--shadow-focus-danger-bordered)",
        "has-[input:disabled]:cursor-not-allowed has-[input:disabled]:bg-(--surface-muted) has-[input:disabled]:opacity-70",
        className,
      )}
      {...props}
    />
  );
}

/** The bare input inside a group. */
export function InputGroupInput({ className, ...props }: ComponentProps<"input">) {
  return (
    <input
      data-slot="input-group-input"
      className={cn(
        "min-w-0 flex-1 text-ellipsis bg-transparent px-2.5 text-base outline-none placeholder:text-subtle disabled:cursor-not-allowed md:text-sm",
        "[[data-align=start]+&]:pl-2 [&:has(+[data-align=end])]:pr-1.5",
        className,
      )}
      {...props}
    />
  );
}

/** An icon, text or buttons before (start) or after (end) the input. */
export function InputGroupAddon({
  align = "start",
  className,
  ...props
}: ComponentProps<"div"> & { align?: "start" | "end" }) {
  return (
    <div
      data-slot="input-group-addon"
      data-align={align}
      className={cn(
        "flex shrink-0 select-none items-center gap-1 text-muted-foreground text-sm [&>svg:not([class*='size-'])]:size-4",
        align === "start" ? "order-first pl-2.5" : "order-last pr-1",
        className,
      )}
      {...props}
    />
  );
}

/** A small button inside a group (clear, reveal, step). */
export function InputGroupButton({ className, ...props }: ComponentProps<"button">) {
  return (
    <button
      type="button"
      data-slot="input-group-button"
      className={cn(
        "relative grid size-9 shrink-0 place-items-center rounded-sm text-muted-foreground outline-none transition-colors duration-(--duration-fast) after:absolute after:content-[''] hover:bg-(--surface-hover) hover:text-foreground focus-visible:shadow-(--focus-shadow) disabled:pointer-events-none disabled:opacity-40 max-md:after:-inset-0.5 md:size-7 md:pointer-coarse:after:-inset-1.5 [&>svg]:size-4",
        className,
      )}
      {...props}
    />
  );
}

/**
 * A full-height button joined to an edge of the group ("Ara", "Kopyala"),
 * divided from the field by a hairline. Write start actions before the input
 * and end actions after it.
 */
export function InputGroupAction({
  align = "end",
  variant = "ghost",
  className,
  ...props
}: Omit<ComponentProps<typeof Button>, "size"> & { align?: "start" | "end" }) {
  return (
    <Button
      type="button"
      variant={variant}
      className={cn(
        "h-auto min-w-[max(var(--control-h-md),2.5rem)] self-stretch rounded-none focus-visible:relative focus-visible:z-10 md:h-auto md:min-w-(--control-h-md)",
        // The group already fades a disabled field; do not fade its buttons twice.
        "group-has-[input:disabled]/input-group:disabled:opacity-100",
        // Outer corners follow the group's radius, inside its 1px border.
        align === "start"
          ? "order-first first:rounded-l-[calc(var(--radius-md)-1px)]"
          : "order-last last:rounded-r-[calc(var(--radius-md)-1px)]",
        // Solid buttons stand apart by their fill; quiet ones need the line.
        variant !== "default" &&
          variant !== "destructive" &&
          (align === "start" ? "border-r-(--input-border)" : "border-l-(--input-border)"),
        className,
      )}
      {...props}
      data-slot="input-group-action"
      data-edge={align}
    />
  );
}

/** One button of a ButtonInput. */
export type InputAction = {
  /** Keeps the button's identity when labels change or actions come and go. */
  id?: string;
  /** What it does: the button's text, or an icon-only button's name and tooltip. */
  label: string;
  icon?: ComponentType<{ className?: string }>;
  /** Side of the field; "end" (right) by default. */
  align?: "start" | "end";
  variant?: "ghost" | "secondary" | "default" | "destructive";
  /** Only the icon (needs `icon`). Phones do this for every action with an icon. */
  iconOnly?: boolean;
  /** Presses the button: "enter", "escape", "mod+k", "alt+n" (lib/shortcut). */
  shortcut?: string;
  /** Where the shortcut works: while typing in this field (default) or on the whole page. */
  shortcutScope?: "field" | "page";
  onSelect?: () => void;
  /** "submit" sends the surrounding form. */
  type?: "button" | "submit";
  disabled?: boolean;
  loading?: boolean;
};

function ActionButton({
  action,
  index,
  disabled,
}: {
  action: InputAction;
  index: number;
  disabled?: boolean;
}) {
  const { label, icon: Icon, align = "end", variant = "ghost", shortcut } = action;
  const iconOnly = Boolean(action.iconOnly && Icon);
  const solid = variant === "default" || variant === "destructive";
  const button = (
    <InputGroupAction
      align={align}
      variant={variant}
      type={action.type ?? "button"}
      onClick={() => action.onSelect?.()}
      disabled={disabled || action.disabled}
      loading={action.loading}
      aria-label={iconOnly ? label : undefined}
      aria-keyshortcuts={shortcut ? ariaShortcut(shortcut) : undefined}
      data-action={index}
      className={cn(iconOnly && "px-0", Icon && "max-md:px-0")}
    >
      {Icon ? <Icon /> : null}
      {iconOnly ? null : <span className={cn(Icon && "max-md:sr-only")}>{label}</span>}
      {shortcut && !iconOnly ? (
        <span aria-hidden className="max-md:hidden">
          <Kbd className={cn(solid && "border-current/30 bg-transparent text-current")}>
            {formatShortcut(shortcut)}
          </Kbd>
        </span>
      ) : null}
    </InputGroupAction>
  );
  if (!iconOnly) return button;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{button}</TooltipTrigger>
      <TooltipContent side="bottom">
        {label}
        {shortcut ? <span className="ml-2 opacity-70">{formatShortcut(shortcut)}</span> : null}
      </TooltipContent>
    </Tooltip>
  );
}

/**
 * A field with its buttons joined to it as one control, on either side, each
 * with an optional keyboard shortcut. `shortcut` focuses the field from
 * anywhere on the page. Icon-only actions need a `TooltipProvider`.
 */
export function ButtonInput({
  actions,
  shortcut,
  prefix,
  suffix,
  onValueChange,
  onChange,
  onKeyDown,
  disabled,
  className,
  inputClassName,
  ...props
}: Omit<ComponentProps<"input">, "prefix"> & {
  /** Buttons in reading order; each says its side with `align`. */
  actions: readonly InputAction[];
  /** Focuses the field, e.g. "/" or "mod+k". */
  shortcut?: string;
  /** Icon or text before the value. */
  prefix?: ReactNode;
  /** Icon or text after the value. */
  suffix?: ReactNode;
  onValueChange?: (value: string) => void;
  /** Classes of the inner input; `className` styles the whole control. */
  inputClassName?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const find = (selector: string) => ref.current?.querySelector<HTMLElement>(selector);
  const input = () => find("[data-slot=input-group-input]");
  // A shortcut clicks its button, so submit and loading behave as with a pointer.
  const press = (index: number) => find(`[data-action="${index}"]`)?.click();
  // A loading button keeps its shortcut: the key must not fall through to the
  // form or the browser, and clicking the waiting button does nothing.
  const usable = (a: InputAction) => !disabled && !a.disabled;

  useShortcuts(
    [
      ...(shortcut && !disabled ? [{ shortcut, run: () => input()?.focus() }] : []),
      ...actions.flatMap((a, i) =>
        a.shortcut && a.shortcutScope === "page" && usable(a)
          ? [{ shortcut: a.shortcut, run: () => press(i) }]
          : [],
      ),
    ],
    ref,
  );

  /** Presses the action a key typed in the input belongs to, if any. */
  const take = (e: globalThis.KeyboardEvent) => {
    if (e.defaultPrevented || e.isComposing) return;
    const index = actions.findIndex(
      (a) => a.shortcut && !typesText(a.shortcut) && usable(a) && matchesShortcut(e, a.shortcut),
    );
    if (index < 0) return;
    e.preventDefault();
    if (!e.repeat) press(index);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    onKeyDown?.(e);
    take(e.nativeEvent);
  };

  // Dialogs and sheets close on Escape before the input hears it (Radix listens
  // on the document while capturing), so an Escape action takes the key first.
  useEffect(() => {
    const first = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape" && e.target === input()) take(e);
    };
    window.addEventListener("keydown", first, true);
    return () => window.removeEventListener("keydown", first, true);
  });

  const side = (align: "start" | "end") =>
    actions.map((action, index) =>
      (action.align ?? "end") === align ? (
        <ActionButton key={action.id ?? action.label} action={action} index={index} disabled={disabled} />
      ) : null,
    );

  return (
    <InputGroup ref={ref} className={className}>
      {side("start")}
      {prefix ? <InputGroupAddon>{prefix}</InputGroupAddon> : null}
      <InputGroupInput
        disabled={disabled}
        aria-keyshortcuts={shortcut ? ariaShortcut(shortcut) : undefined}
        // For a panel around it that closes on Escape too and may hear of it first (common/side-panel).
        data-own-escape={
          actions.some((a) => a.shortcut && usable(a) && ariaShortcut(a.shortcut).endsWith("Escape"))
            ? ""
            : undefined
        }
        onChange={(e) => {
          onChange?.(e);
          onValueChange?.(e.target.value);
        }}
        onKeyDown={handleKeyDown}
        className={inputClassName}
        {...props}
      />
      {suffix ? <InputGroupAddon align="end">{suffix}</InputGroupAddon> : null}
      {shortcut && !disabled ? (
        <InputGroupAddon
          align="end"
          aria-hidden
          className="pr-2 group-has-[input:focus]/input-group:hidden max-md:hidden"
        >
          <Kbd>{formatShortcut(shortcut)}</Kbd>
        </InputGroupAddon>
      ) : null}
      {side("end")}
    </InputGroup>
  );
}

/**
 * A search field: glass icon, a clear button while there is text (Escape
 * clears too) and an optional shortcut hint. With focusOnShortcut, pressing
 * the shortcut key outside a field jumps to it. It finds while somebody types,
 * so Enter does not send the form around it, unless that form is the search
 * itself (role="search").
 */
export function SearchInput({
  value,
  onValueChange,
  shortcut,
  focusOnShortcut = false,
  clearLabel: ownClearLabel,
  className,
  onKeyDown,
  ...props
}: Omit<ComponentProps<"input">, "value" | "onChange" | "type"> & {
  value: string;
  onValueChange: (value: string) => void;
  /** Shown while empty, e.g. "/". */
  shortcut?: string;
  /** Pressing the shortcut key anywhere outside a field focuses the search. */
  focusOnShortcut?: boolean;
  clearLabel?: string;
}) {
  const say = useKitWords();
  const clearLabel = ownClearLabel ?? say("Aramayı temizle");
  const ref = useRef<HTMLInputElement>(null);
  const focus = useCallback(() => ref.current?.focus(), []);
  useShortcutFocus(focusOnShortcut ? shortcut : undefined, focus);
  return (
    <InputGroup className={className}>
      <InputGroupAddon>
        <SearchIcon />
      </InputGroupAddon>
      <InputGroupInput
        ref={ref}
        type="search"
        value={value}
        onChange={(e) => onValueChange(e.target.value)}
        onKeyDown={(e) => {
          onKeyDown?.(e);
          if (e.key === "Escape" && value) {
            e.preventDefault();
            onValueChange("");
          }
          if (e.key === "Enter" && !e.currentTarget.closest('search, [role="search"]')) e.preventDefault();
        }}
        autoComplete="off"
        spellCheck={false}
        className="[&::-webkit-search-cancel-button]:hidden"
        {...props}
      />
      {value ? (
        <InputGroupAddon align="end">
          <InputGroupButton
            // Escape does the same, so Tab goes straight to the next field.
            tabIndex={-1}
            aria-label={clearLabel}
            onClick={() => {
              onValueChange("");
              ref.current?.focus();
            }}
          >
            <XIcon />
          </InputGroupButton>
        </InputGroupAddon>
      ) : shortcut ? (
        <InputGroupAddon align="end" className="pr-2 max-md:hidden">
          <Kbd>{shortcut}</Kbd>
        </InputGroupAddon>
      ) : null}
    </InputGroup>
  );
}

/** A password field with a show / hide button. */
export function PasswordInput({
  className,
  showLabel: ownShowLabel,
  hideLabel: ownHideLabel,
  ...props
}: Omit<ComponentProps<"input">, "type"> & { showLabel?: string; hideLabel?: string }) {
  const say = useKitWords();
  const showLabel = ownShowLabel ?? say("Parolayı göster");
  const hideLabel = ownHideLabel ?? say("Parolayı gizle");
  const [shown, setShown] = useState(false);
  return (
    <InputGroup className={className}>
      <InputGroupInput
        type={shown ? "text" : "password"}
        spellCheck={false}
        autoCapitalize="off"
        {...props}
      />
      <InputGroupAddon align="end">
        <InputGroupButton
          aria-label={shown ? hideLabel : showLabel}
          aria-pressed={shown}
          onClick={() => setShown(!shown)}
        >
          {shown ? <EyeOffIcon /> : <EyeIcon />}
        </InputGroupButton>
      </InputGroupAddon>
    </InputGroup>
  );
}

const trNumber = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 6, useGrouping: false });

/**
 * A number field with − / + buttons, arrow keys (Shift for ×10), numbers as
 * people write them ("1.250,5"), clamping to min/max when the field is left,
 * and optional text around the value (prefix "₺", suffix "gün").
 */
export function NumberInput({
  value,
  onValueChange,
  min,
  max,
  step = 1,
  prefix,
  suffix,
  steppers = true,
  decrementLabel: ownDecrementLabel,
  incrementLabel: ownIncrementLabel,
  className,
  disabled,
  ...props
}: Omit<ComponentProps<"input">, "value" | "onChange" | "type" | "min" | "max" | "step" | "prefix"> & {
  value: number | null;
  onValueChange: (value: number | null) => void;
  min?: number;
  max?: number;
  step?: number;
  prefix?: ReactNode;
  suffix?: ReactNode;
  /** The − and + buttons (default true). Without them two numbers have room side by side, such as a range on a phone. */
  steppers?: boolean;
  decrementLabel?: string;
  incrementLabel?: string;
}) {
  const say = useKitWords();
  const decrementLabel = ownDecrementLabel ?? say("Azalt");
  const incrementLabel = ownIncrementLabel ?? say("Artır");
  const [text, setText] = useState(value === null ? "" : trNumber.format(value));
  const editing = useRef(false);
  // Follow outside changes while the user is not typing.
  useEffect(() => {
    if (!editing.current) setText(value === null ? "" : trNumber.format(value));
  }, [value]);

  const clamp = (n: number) =>
    Math.min(max ?? Number.POSITIVE_INFINITY, Math.max(min ?? Number.NEGATIVE_INFINITY, n));
  const round = (n: number) => Number.parseFloat(n.toFixed(6));
  const commit = (n: number | null) => {
    const v = n === null ? null : round(clamp(n));
    onValueChange(v);
    setText(v === null ? "" : trNumber.format(v));
  };
  const nudge = (dir: 1 | -1, big = false) => commit((value ?? min ?? 0) + dir * step * (big ? 10 : 1));
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      nudge(e.key === "ArrowUp" ? 1 : -1, e.shiftKey);
    }
  };

  return (
    <InputGroup className={className}>
      {prefix ? <InputGroupAddon>{prefix}</InputGroupAddon> : null}
      <InputGroupInput
        type="text"
        inputMode="decimal"
        role="spinbutton"
        aria-valuenow={value ?? undefined}
        aria-valuemin={min}
        aria-valuemax={max}
        value={text}
        disabled={disabled}
        onFocus={() => {
          editing.current = true;
        }}
        onChange={(e) => {
          setText(e.target.value);
          onValueChange(readNumber(e.target.value));
        }}
        onBlur={() => {
          editing.current = false;
          commit(readNumber(text));
        }}
        onKeyDown={onKey}
        className="tabular"
        {...props}
      />
      {suffix || steppers ? (
        <InputGroupAddon align="end" className="gap-0.5">
          {suffix ? <span className={steppers ? "pr-1" : "pr-1.5"}>{suffix}</span> : null}
          {steppers ? (
            <>
              <InputGroupButton
                aria-label={decrementLabel}
                tabIndex={-1}
                disabled={disabled || (min !== undefined && value !== null && value <= min)}
                onClick={() => nudge(-1)}
              >
                <MinusIcon />
              </InputGroupButton>
              <InputGroupButton
                aria-label={incrementLabel}
                tabIndex={-1}
                disabled={disabled || (max !== undefined && value !== null && value >= max)}
                onClick={() => nudge(1)}
              >
                <PlusIcon />
              </InputGroupButton>
            </>
          ) : null}
        </InputGroupAddon>
      ) : null}
    </InputGroup>
  );
}
