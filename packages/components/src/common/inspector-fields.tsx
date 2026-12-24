import {
  AlignCenterIcon,
  AlignJustifyIcon,
  AlignLeftIcon,
  AlignRightIcon,
  BoldIcon,
  ChevronDownIcon,
  EllipsisIcon,
  ItalicIcon,
  LinkIcon,
  StrikethroughIcon,
  UnderlineIcon,
  UnlinkIcon,
  XIcon,
} from "lucide-react";
import {
  type ComponentType,
  type KeyboardEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import type { ColorSwatch } from "../lib/color";
import { readCellNumber, writeCellNumber } from "../lib/inspector";
import { matchesQuery } from "../lib/search";
import { useIsMobile } from "../lib/use-mobile";
import { cn } from "../lib/utils";
import { useKitWords } from "../lib/words";
import { Checkbox } from "../ui/checkbox";
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from "../ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";
import { ActionSheet, ActionSheetContent, ActionSheetTrigger } from "./action-sheet";
import { ColorPalette } from "./color-picker";
import { type InspectorCellLabels, useInspectorCellLabels, useInspectorLabel } from "./object-inspector";
import { Spinner } from "./spinner";

/*
 * The cells of an ObjectInspector: a text, a number with its unit, a choice, a
 * colour with its opacity, a typeface, the edges of a box and the space inside
 * it, where a text stands, several choices, and a button for what needs a
 * window. They have no frame of their own, because the row they are in has one,
 * and take their name from it. Each works outside an inspector as well, with an
 * `aria-label`.
 *
 * A cell shows what it is given: `value` and `onValueChange`, `undefined` for a
 * value that is empty. `mixed` says that the things selected differ, and any
 * change makes them alike.
 */

type FieldBase = {
  /** The things selected do not agree. */
  mixed?: boolean;
  readOnly?: boolean;
  /** Shown while there is no value: what holds instead. */
  placeholder?: string;
  "aria-label"?: string;
  className?: string;
};

// In a grid of properties the row is low and has no frame. In a window (`WindowDialogBody`) the same field stands among the
// inputs of a form: it takes their height and corners, and with `border` their frame.
const cellBase =
  "h-(--inspector-h,var(--control-h-sm)) w-full min-w-0 rounded-(--inspector-r,var(--radius-sm)) border-(--input-border) bg-transparent px-2 text-base text-foreground outline-none transition-[box-shadow,background-color] duration-(--duration-fast) placeholder:text-subtle max-md:h-10 md:text-sm hover:bg-(--surface-hover) focus-visible:bg-(--input-bg) focus-visible:shadow-(--focus-shadow-inset) disabled:cursor-not-allowed disabled:opacity-60";

/** Around a cell with something of its own beside it - a unit, a caret - which takes the frame then. */
const wrapClass =
  "relative flex w-full min-w-0 items-center rounded-(--inspector-r,var(--radius-sm)) border-(--input-border)";

const cellClass = cn(cellBase, "read-only:text-muted-foreground");

// A button matches `:read-only` always, so what somebody chose would look switched off.
const cellButtonClass = cn(
  cellBase,
  "flex cursor-pointer items-center gap-2 text-left data-[state=open]:bg-(--input-bg) data-[state=open]:shadow-(--focus-shadow-inset)",
);

/** The name of a cell: its own, or the row's. */
function useName(own: string | undefined): { "aria-label"?: string; "aria-labelledby"?: string } {
  const row = useInspectorLabel();
  return own ? { "aria-label": own } : row ? { "aria-labelledby": row } : {};
}

/** The name of a cell that is a button: what it is called and, after that, what it says. */
function useButtonName(own: string | undefined, text: string): { labelledBy?: string; spoken?: ReactNode } {
  const row = useInspectorLabel();
  return own
    ? { spoken: <span className="sr-only">{own}: </span> }
    : row
      ? { labelledBy: `${row} ${text}` }
      : {};
}

/**
 * What somebody is typing, before it is a value. It is written after a short
 * rest, on Enter and when the cell is left; Escape puts back what was there. A
 * value that changes from outside shows at once, unless it is the one being typed.
 */
function useTyped<T>({
  shown,
  read,
  onWrite,
  delay,
}: {
  shown: string;
  /** The value of a text; null for a text that is none, which is put back. */
  read: (text: string) => { value: T } | null;
  onWrite: (value: T) => void;
  /** Milliseconds of rest before it is written; null waits for Enter or for the cell to be left. */
  delay: number | null;
}) {
  const [typed, setTyped] = useState<string | null>(null);
  const [wrong, setWrong] = useState(false);
  const timer = useRef(0);
  const before = useRef(shown);
  const write = useCallback(
    (text: string) => {
      const result = read(text);
      setWrong(!result);
      if (result) onWrite(result.value);
      return !!result;
    },
    [read, onWrite],
  );
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return {
    value: typed ?? shown,
    wrong,
    onChange: (text: string) => {
      // What Escape goes back to is what was there when this typing began.
      if (typed === null) before.current = shown;
      setTyped(text);
      setWrong(false);
      window.clearTimeout(timer.current);
      if (delay !== null) timer.current = window.setTimeout(() => write(text), delay);
    },
    onBlur: () => {
      window.clearTimeout(timer.current);
      if (typed !== null && typed !== shown) write(typed);
      setTyped(null);
      setWrong(false);
    },
    commit: () => {
      window.clearTimeout(timer.current);
      if (typed !== null && write(typed)) setTyped(null);
    },
    revert: () => {
      window.clearTimeout(timer.current);
      if (typed !== null && shown !== before.current) write(before.current);
      setTyped(null);
      setWrong(false);
    },
    /** Takes a value from elsewhere, an arrow key or a list, without waiting. */
    take: (text: string) => {
      window.clearTimeout(timer.current);
      setTyped(null);
      write(text);
    },
  };
}

/** A line of text; several lines with `multiline`, in which Enter breaks the line and Ctrl+Enter writes. */
export function InspectorText({
  value,
  onValueChange,
  mixed,
  readOnly,
  placeholder,
  multiline = false,
  mono = false,
  delay = 150,
  className,
  ...aria
}: FieldBase & {
  value: string | undefined;
  onValueChange: (value: string) => void;
  multiline?: boolean;
  /** For code and identifiers. */
  mono?: boolean;
  /** Milliseconds of rest after which what is typed is written; null waits until the cell is left. */
  delay?: number | null;
}) {
  const labels = useInspectorCellLabels();
  const name = useName(aria["aria-label"]);
  const read = useCallback((text: string) => ({ value: text }), []);
  const typed = useTyped({ shown: mixed ? "" : (value ?? ""), read, onWrite: onValueChange, delay });
  const shared = {
    ...name,
    value: typed.value,
    readOnly,
    placeholder: mixed ? labels.mixed : placeholder,
    spellCheck: false,
    onBlur: typed.onBlur,
    onKeyDown: (e: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      if (e.key === "Enter" && (!multiline || e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        typed.commit();
      } else if (e.key === "Escape" && typed.value !== (value ?? "")) {
        e.stopPropagation();
        typed.revert();
      }
    },
  };
  if (multiline)
    return (
      <textarea
        data-slot="inspector-text"
        rows={Math.min(5, Math.max(1, typed.value.split("\n").length))}
        onChange={(e) => typed.onChange(e.target.value)}
        className={cn(
          cellClass,
          "h-auto resize-none py-1 leading-snug max-md:h-auto",
          mono && "font-mono",
          className,
        )}
        {...shared}
      />
    );
  return (
    <input
      type="text"
      data-slot="inspector-text"
      onChange={(e) => typed.onChange(e.target.value)}
      className={cn(cellClass, mono && "font-mono", className)}
      {...shared}
    />
  );
}

/**
 * A number, with its unit at the end. It reads "12,5" and "12.5", a sum
 * ("210/2") and, with `units`, another unit ("2 cm"); the up and down arrows
 * change it by `step`, ten times as much with Shift.
 */
export function InspectorNumber({
  value,
  onValueChange,
  unit,
  units,
  step = 1,
  min = Number.NEGATIVE_INFINITY,
  max = Number.POSITIVE_INFINITY,
  decimals = 4,
  mixed,
  readOnly,
  placeholder,
  className,
  ...aria
}: FieldBase & {
  value: number | undefined;
  /** `undefined` when the cell was emptied. */
  onValueChange: (value: number | undefined) => void;
  unit?: string;
  /** What other units are worth in this one: `{ cm: 10 }` in a cell of millimetres. */
  units?: Readonly<Record<string, number>>;
  step?: number;
  min?: number;
  max?: number;
  decimals?: number;
}) {
  const labels = useInspectorCellLabels();
  const name = useName(aria["aria-label"]);
  const point = useKitWords()(",");
  const shown = mixed || value === undefined ? "" : writeCellNumber(value, decimals, point);
  const read = useCallback(
    (text: string): { value: number | undefined } | null => {
      if (text.trim() === "") return { value: undefined };
      const number = readCellNumber(text, units);
      return number === null
        ? null
        : { value: Number(Math.min(max, Math.max(min, number)).toFixed(decimals)) };
    },
    [units, min, max, decimals],
  );
  const typed = useTyped({ shown, read, onWrite: onValueChange, delay: null });
  return (
    <div className={cn(wrapClass, className)}>
      <input
        type="text"
        inputMode="decimal"
        data-slot="inspector-number"
        aria-invalid={typed.wrong || undefined}
        value={typed.value}
        readOnly={readOnly}
        placeholder={mixed ? labels.mixed : placeholder}
        onBlur={typed.onBlur}
        onChange={(e) => typed.onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            typed.commit();
          } else if (e.key === "Escape" && typed.value !== shown) {
            e.stopPropagation();
            typed.revert();
          } else if (
            (e.key === "ArrowUp" || e.key === "ArrowDown") &&
            !e.ctrlKey &&
            !e.metaKey &&
            !readOnly
          ) {
            e.preventDefault();
            const from = readCellNumber(typed.value, units) ?? value ?? 0;
            typed.take(
              writeCellNumber(
                from + (e.key === "ArrowUp" ? 1 : -1) * step * (e.shiftKey ? 10 : 1),
                decimals,
                point,
              ),
            );
          }
        }}
        className={cn(cellClass, "tabular aria-invalid:text-(--status-danger-fg)", unit && "pr-9")}
        {...name}
      />
      {unit ? (
        <span aria-hidden className="pointer-events-none absolute right-2 text-muted-foreground text-xs">
          {unit}
        </span>
      ) : null}
    </div>
  );
}

/** Yes or no, as a check box. */
export function InspectorSwitch({
  value,
  onValueChange,
  mixed,
  readOnly,
  className,
  ...aria
}: FieldBase & { value: boolean | undefined; onValueChange: (value: boolean) => void }) {
  const name = useName(aria["aria-label"]);
  return (
    <div
      className={cn("flex h-(--inspector-h,var(--control-h-sm)) items-center px-2 max-md:h-10", className)}
    >
      <Checkbox
        data-slot="inspector-switch"
        checked={mixed ? "indeterminate" : !!value}
        disabled={readOnly}
        onCheckedChange={(checked) => onValueChange(checked === true)}
        {...name}
      />
    </div>
  );
}

export type InspectorOption = {
  value: string;
  label: string;
  icon?: ComponentType<{ className?: string }>;
};

const NONE = "__none__";

/** One of a few. With `noneLabel` it can be none of them, which is `undefined`. */
export function InspectorSelect({
  value,
  onValueChange,
  options,
  noneLabel,
  mixed,
  readOnly,
  placeholder,
  className,
  ...aria
}: FieldBase & {
  value: string | undefined;
  onValueChange: (value: string | undefined) => void;
  options: readonly InspectorOption[];
  /** The name of the choice that takes the value away. */
  noneLabel?: string;
}) {
  const labels = useInspectorCellLabels();
  const name = useName(aria["aria-label"]);
  return (
    <Select
      // Radix keeps the last text when the value becomes empty; another key begins anew.
      key={mixed ? "mixed" : "one"}
      value={mixed || value === undefined ? "" : value}
      disabled={readOnly}
      onValueChange={(next) => onValueChange(next === NONE ? undefined : next)}
    >
      <SelectTrigger
        size="sm"
        data-slot="inspector-select"
        className={cn(
          cellButtonClass,
          "w-full border-0 max-md:data-[size=sm]:h-10 md:data-[size=sm]:h-(--inspector-h,var(--control-h-sm)) md:data-[size=sm]:text-sm [&>svg]:size-3.5 [&>svg]:opacity-100",
          className,
        )}
        {...name}
      >
        <SelectValue placeholder={mixed ? labels.mixed : (placeholder ?? noneLabel)} />
      </SelectTrigger>
      <SelectContent position="popper" align="start">
        {noneLabel ? (
          <SelectItem value={NONE} className="text-muted-foreground">
            {noneLabel}
          </SelectItem>
        ) : null}
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.icon ? <option.icon className="size-4" /> : null}
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/**
 * A text with a list of what it usually is: a field's name, a style, a code of
 * a catalog. The list opens at the arrow and narrows with what is typed;
 * `options` can be a promise, asked for each time it opens. Anything else may be
 * typed as well.
 */
export function InspectorChoice({
  value,
  onValueChange,
  options,
  mixed,
  readOnly,
  placeholder,
  mono,
  openLabel: ownOpenLabel,
  emptyText: ownEmptyText,
  className,
  ...aria
}: FieldBase & {
  value: string | undefined;
  onValueChange: (value: string) => void;
  options: readonly InspectorOption[] | (() => Promise<readonly InspectorOption[]>);
  mono?: boolean;
  openLabel?: string;
  emptyText?: string;
}) {
  const labels = useInspectorCellLabels();
  const openLabel = ownOpenLabel ?? labels.openList;
  const emptyText = ownEmptyText ?? labels.noChoices;
  const name = useName(aria["aria-label"]);
  const list = useId();
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState<readonly InspectorOption[] | null>(null);
  const [at, setAt] = useState(-1);
  // Everything is offered until something is typed: the arrow asks "what is there", not "what begins like this".
  const [narrowed, setNarrowed] = useState(false);
  const read = useCallback((text: string) => ({ value: text }), []);
  const typed = useTyped({ shown: mixed ? "" : (value ?? ""), read, onWrite: onValueChange, delay: null });
  const known = typeof options === "function" ? loaded : options;
  const shown = useMemo(
    () => (known ?? []).filter((one) => !narrowed || matchesQuery(typed.value, one.label, [one.value])),
    [known, narrowed, typed.value],
  );

  const unfold = (narrow: boolean) => {
    setNarrowed(narrow);
    setAt(-1);
    if (open) return;
    setOpen(true);
    if (typeof options === "function") {
      setLoaded(null);
      options().then(setLoaded, () => setLoaded([]));
    }
  };
  const pick = (option: InspectorOption) => {
    typed.take(option.value);
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverAnchor asChild>
        <div className={cn("group/choice", wrapClass, className)}>
          <input
            type="text"
            role="combobox"
            aria-expanded={open}
            aria-controls={open ? list : undefined}
            aria-activedescendant={open && at >= 0 ? `${list}-${at}` : undefined}
            data-slot="inspector-choice"
            spellCheck={false}
            value={typed.value}
            readOnly={readOnly}
            placeholder={mixed ? labels.mixed : placeholder}
            onBlur={() => typed.onBlur()}
            onChange={(e) => {
              typed.onChange(e.target.value);
              unfold(true);
            }}
            onKeyDown={(e) => {
              if ((e.key === "ArrowDown" || e.key === "ArrowUp") && !e.ctrlKey && !e.metaKey && !readOnly) {
                e.preventDefault();
                if (!open) unfold(false);
                else
                  setAt((now) =>
                    Math.max(-1, Math.min(shown.length - 1, now + (e.key === "ArrowDown" ? 1 : -1))),
                  );
              } else if (e.key === "Enter") {
                e.preventDefault();
                const option = open ? shown[at] : undefined;
                if (option) pick(option);
                else {
                  typed.commit();
                  setOpen(false);
                }
              } else if (e.key === "Escape" && (open || typed.value !== (value ?? ""))) {
                e.stopPropagation();
                if (open) setOpen(false);
                else typed.revert();
              }
            }}
            className={cn(cellClass, "pr-7", mono && "font-mono")}
            {...name}
          />
          {readOnly ? null : (
            <button
              type="button"
              tabIndex={-1}
              aria-label={openLabel}
              // The caret stays in the text: a press here is a question to the same field.
              onPointerDown={(e) => {
                e.preventDefault();
                if (open) setOpen(false);
                else {
                  unfold(false);
                  e.currentTarget.parentElement?.querySelector("input")?.focus();
                }
              }}
              className="absolute right-0.5 grid size-6 place-items-center rounded-sm text-muted-foreground hover:bg-(--surface-active) hover:text-foreground pointer-coarse:size-9"
            >
              <ChevronDownIcon aria-hidden className="size-3.5" />
            </button>
          )}
        </div>
      </PopoverAnchor>
      <PopoverContent
        align="start"
        sideOffset={2}
        onOpenAutoFocus={(e) => e.preventDefault()}
        onCloseAutoFocus={(e) => e.preventDefault()}
        onInteractOutside={(e) => {
          // The field and its arrow belong to the list.
          if (
            e.target instanceof Element &&
            e.target.closest('[class*="group/choice"]')?.contains(document.activeElement)
          )
            e.preventDefault();
        }}
        className="max-h-72 w-(--radix-popover-trigger-width) min-w-56 overflow-y-auto p-1"
      >
        <div id={list} role="listbox" aria-label={openLabel}>
          {known === null ? (
            <div className="flex items-center gap-2 px-2 py-1.5 text-muted-foreground text-sm">
              <Spinner />
              {labels.loading}
            </div>
          ) : shown.length === 0 ? (
            <p className="px-2 py-1.5 text-muted-foreground text-sm">{emptyText}</p>
          ) : (
            shown.map((option, index) => (
              // biome-ignore lint/a11y/useKeyWithClickEvents: the field handles the keys and names the option in hand.
              <div
                key={option.value}
                id={`${list}-${index}`}
                role="option"
                tabIndex={-1}
                aria-selected={option.value === value}
                ref={(element) => {
                  if (index === at) element?.scrollIntoView({ block: "nearest" });
                }}
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => pick(option)}
                className={cn(
                  "flex min-h-8 cursor-pointer items-center gap-2 rounded-sm px-2 py-1 text-sm hover:bg-(--surface-hover) pointer-coarse:min-h-10",
                  index === at && "bg-(--surface-hover)",
                  option.value === value && "font-medium text-(--text-brand)",
                )}
              >
                {option.icon ? <option.icon className="size-4 shrink-0 text-muted-foreground" /> : null}
                <span
                  className={cn("min-w-0 truncate", mono && option.label === option.value && "font-mono")}
                >
                  {option.label}
                </span>
                {option.label === option.value || option.label.includes(option.value) ? null : (
                  <span className="ml-auto shrink-0 font-mono text-muted-foreground text-xs">
                    {option.value}
                  </span>
                )}
              </div>
            ))
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

/** A cell that says what is chosen and opens a small panel to choose it: below the cell, on phones from below. */
export function InspectorPanelField({
  text,
  leading,
  title,
  readOnly,
  children,
  contentClassName,
  className,
  ...aria
}: {
  /** What is chosen, in words; `null` shows it as empty. */
  text: ReactNode;
  /** Drawn before the text: a colour, an icon. */
  leading?: ReactNode;
  /** Title of the panel on phones. */
  title: string;
  readOnly?: boolean;
  children: ReactNode;
  contentClassName?: string;
  className?: string;
  "aria-label"?: string;
}) {
  const words = useId();
  const { labelledBy, spoken } = useButtonName(aria["aria-label"], words);
  const sheet = useIsMobile();
  const cell = (
    <button
      type="button"
      data-slot="inspector-panel-field"
      disabled={readOnly}
      aria-labelledby={labelledBy}
      className={cn(cellButtonClass, className)}
    >
      {leading}
      {spoken}
      <span id={words} className="min-w-0 flex-1 truncate">
        {text}
      </span>
      <ChevronDownIcon aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />
    </button>
  );
  if (sheet)
    return (
      <ActionSheet>
        <ActionSheetTrigger asChild>{cell}</ActionSheetTrigger>
        <ActionSheetContent title={title}>{children}</ActionSheetContent>
      </ActionSheet>
    );
  return (
    <Popover>
      <PopoverTrigger asChild>{cell}</PopoverTrigger>
      <PopoverContent
        align="end"
        aria-label={title}
        className={cn(
          "max-h-(--radix-popover-content-available-height) w-auto overflow-y-auto p-3",
          contentClassName,
        )}
      >
        {children}
      </PopoverContent>
    </Popover>
  );
}

const empty = (text: string) => <span className="text-subtle">{text}</span>;

/** A colour as "#rrggbb" and how much shows through it, or none. */
export type InspectorColorValue = { color: string; opacity: number };

/** A colour with its opacity. `noneLabel` names having none; `transparentLabel` a colour that is not there. */
export function InspectorColor({
  value,
  onValueChange,
  mixed,
  readOnly,
  title: ownTitle,
  noneLabel: ownNoneLabel,
  transparentLabel: ownTransparentLabel,
  opacityLabel: ownOpacityLabel,
  nullable = true,
  swatches,
  className,
  ...aria
}: FieldBase & {
  value: InspectorColorValue | undefined;
  onValueChange: (value: InspectorColorValue | undefined) => void;
  title?: string;
  noneLabel?: string;
  transparentLabel?: string;
  opacityLabel?: string;
  /** Whether it can have no colour of its own. */
  nullable?: boolean;
  /** The ready colours, when they are not the kit's. */
  swatches?: readonly ColorSwatch[];
}) {
  const say = useKitWords();
  const title = ownTitle ?? say("Renk");
  const noneLabel = ownNoneLabel ?? say("Otomatik");
  const labels = useInspectorCellLabels();
  const transparentLabel = ownTransparentLabel ?? labels.transparent;
  const opacityLabel = ownOpacityLabel ?? labels.opacity;
  const shown = mixed ? undefined : value;
  const clear = shown !== undefined && shown.opacity === 0;
  const percent = shown === undefined ? 100 : Math.round(shown.opacity * 100);
  const colour = shown?.color ?? null;
  return (
    <InspectorPanelField
      title={title}
      readOnly={readOnly}
      className={className}
      contentClassName="p-0"
      aria-label={aria["aria-label"]}
      leading={
        <span
          aria-hidden
          className={cn(
            "relative size-4.5 shrink-0 overflow-hidden rounded-sm border border-foreground/20 forced-color-adjust-none",
            (!shown || clear) && "border-(--border-strong) border-dashed",
          )}
        >
          {shown && !clear ? (
            <span className="absolute inset-0" style={{ background: shown.color, opacity: shown.opacity }} />
          ) : null}
        </span>
      }
      text={
        mixed
          ? empty(labels.mixed)
          : !shown
            ? empty(noneLabel)
            : clear
              ? transparentLabel
              : `${shown.color.toUpperCase()}${percent < 100 ? ` · %${percent}` : ""}`
      }
    >
      <ColorPalette
        value={clear ? null : colour}
        swatches={swatches}
        onValueChange={(color) => onValueChange({ color, opacity: shown && !clear ? shown.opacity : 1 })}
      />
      <div className="flex items-center gap-2 border-t px-3 py-2">
        <span className="flex-1 text-muted-foreground text-sm">{opacityLabel}</span>
        <InspectorNumber
          aria-label={opacityLabel}
          value={percent}
          unit="%"
          min={0}
          max={100}
          decimals={0}
          step={5}
          readOnly={!shown}
          onValueChange={(next) => shown && onValueChange({ ...shown, opacity: (next ?? 100) / 100 })}
          className="w-20 rounded-sm border border-(--input-border)"
        />
      </div>
      <div className="flex gap-1 border-t p-1.5">
        {nullable ? (
          <PanelButton pressed={!mixed && !shown} onPress={() => onValueChange(undefined)}>
            {noneLabel}
          </PanelButton>
        ) : null}
        <PanelButton
          pressed={clear}
          onPress={() => onValueChange({ color: colour ?? "#ffffff", opacity: 0 })} // kit-lint-ignore hex-colour: a value, not a look
        >
          {transparentLabel}
        </PanelButton>
      </div>
    </InspectorPanelField>
  );
}

function PanelButton({
  pressed,
  onPress,
  children,
}: {
  pressed?: boolean;
  onPress: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onPress}
      className={cn(
        "flex h-(--inspector-h,var(--control-h-sm)) flex-1 items-center justify-center rounded-sm px-2 text-sm outline-none hover:bg-(--surface-hover) focus-visible:shadow-(--focus-shadow) max-md:h-10",
        pressed && "bg-(--surface-brand-subtle) text-(--text-brand) hover:bg-(--surface-brand-subtle)",
      )}
    >
      {children}
    </button>
  );
}

/** A pressed-or-not button with an icon, in the small panels. */
function IconToggle({
  icon: Icon,
  label,
  pressed,
  onPress,
  className,
}: {
  icon: ComponentType<{ className?: string }>;
  label: string;
  pressed: boolean;
  onPress: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      onClick={onPress}
      className={cn(
        "grid size-8 place-items-center rounded-sm text-muted-foreground outline-none hover:bg-(--surface-hover) hover:text-foreground focus-visible:shadow-(--focus-shadow) max-md:size-11 pointer-coarse:size-10",
        pressed && "bg-(--surface-brand-subtle) text-(--text-brand) hover:bg-(--surface-brand-subtle)",
        className,
      )}
    >
      <Icon className="size-4" />
    </button>
  );
}

export type InspectorFontValue = {
  family: string;
  /** In points. */
  size: number;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strikeout?: boolean;
};

const fontMarks = [
  { key: "bold", icon: BoldIcon },
  { key: "italic", icon: ItalicIcon },
  { key: "underline", icon: UnderlineIcon },
  { key: "strikeout", icon: StrikethroughIcon },
] as const;

/** A typeface with its size and marks. A choice made while it is empty begins from `fallback`, what holds instead. */
export function InspectorFont({
  value,
  onValueChange,
  families,
  fallback,
  mixed,
  readOnly,
  title: ownTitle,
  noneLabel: ownNoneLabel,
  familyLabel: ownFamilyLabel,
  sizeLabel: ownSizeLabel,
  className,
  ...aria
}: FieldBase & {
  value: InspectorFontValue | undefined;
  onValueChange: (value: InspectorFontValue | undefined) => void;
  /** The typefaces that can be drawn with. */
  families: readonly string[];
  fallback: InspectorFontValue;
  title?: string;
  /** Names having none of its own. */
  noneLabel?: string;
  familyLabel?: string;
  sizeLabel?: string;
}) {
  const say = useKitWords();
  const title = ownTitle ?? say("Yazı tipi");
  const noneLabel = ownNoneLabel ?? say("Devralınan");
  const labels = useInspectorCellLabels();
  const familyLabel = ownFamilyLabel ?? labels.family;
  const sizeLabel = ownSizeLabel ?? labels.size;
  const font = (mixed ? undefined : value) ?? fallback;
  const change = (part: Partial<InspectorFontValue>) => {
    const next = { ...font, ...part };
    // A mark that is off is left out, so that two fonts that look the same are the same.
    for (const { key } of fontMarks) if (!next[key]) delete next[key];
    onValueChange(next);
  };
  const words = (one: InspectorFontValue) =>
    [
      one.family,
      `${writeCellNumber(one.size, 2, say(","))} pt`,
      ...fontMarks
        .filter(({ key }) => one[key])
        .map(({ key }) => labels[key].toLocaleLowerCase(labels.locale)),
    ].join(", ");
  return (
    <InspectorPanelField
      title={title}
      readOnly={readOnly}
      className={className}
      contentClassName="w-72"
      aria-label={aria["aria-label"]}
      text={mixed ? empty(labels.mixed) : value ? words(value) : empty(noneLabel)}
    >
      <div className="grid gap-3">
        <div className="grid grid-cols-[1fr_5rem] gap-2">
          <InspectorChoice
            aria-label={familyLabel}
            value={font.family}
            options={families.map((family) => ({ value: family, label: family }))}
            onValueChange={(family) => family.trim() && change({ family: family.trim() })}
            className="rounded-sm border border-(--input-border)"
          />
          <InspectorNumber
            aria-label={sizeLabel}
            value={font.size}
            unit="pt"
            min={1}
            max={999}
            decimals={2}
            onValueChange={(size) => size !== undefined && change({ size })}
            className="rounded-sm border border-(--input-border)"
          />
        </div>
        <div className="flex items-center gap-1">
          {fontMarks.map(({ key, icon }) => (
            <IconToggle
              key={key}
              icon={icon}
              label={labels[key]}
              pressed={!mixed && !!font[key]}
              onPress={() => change({ [key]: !font[key] })}
            />
          ))}
          <span className="flex-1" />
          <button
            type="button"
            onClick={() => onValueChange(undefined)}
            disabled={!value && !mixed}
            className="flex h-8 items-center gap-1.5 rounded-sm px-2 text-muted-foreground text-sm outline-none hover:bg-(--surface-hover) hover:text-foreground focus-visible:shadow-(--focus-shadow) disabled:opacity-50 max-md:h-11"
          >
            <XIcon aria-hidden className="size-4" />
            {noneLabel}
          </button>
        </div>
      </div>
    </InspectorPanelField>
  );
}

export type InspectorEdge = "left" | "top" | "right" | "bottom";

const edges: readonly InspectorEdge[] = ["left", "top", "right", "bottom"];

function BoxIcon({ on, className }: { on: readonly InspectorEdge[]; className?: string }) {
  const line = (edge: InspectorEdge, d: string) => (
    <path
      d={d}
      strokeWidth={on.includes(edge) ? 2 : 1}
      className={on.includes(edge) ? undefined : "opacity-30"}
    />
  );
  return (
    <svg
      aria-hidden
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeLinecap="square"
      className={className}
    >
      {line("left", "M2.5 2.5v11")}
      {line("top", "M2.5 2.5h11")}
      {line("right", "M13.5 2.5v11")}
      {line("bottom", "M2.5 13.5h11")}
    </svg>
  );
}

const edgeIcons = Object.fromEntries(
  edges.map((edge) => [
    edge,
    ({ className }: { className?: string }) => <BoxIcon on={[edge]} className={className} />,
  ]),
) as Record<InspectorEdge, ComponentType<{ className?: string }>>;
const AllEdgesIcon = ({ className }: { className?: string }) => <BoxIcon on={edges} className={className} />;

/** The lines around a box: each edge on or off, and all of them at once. */
export function InspectorBorders({
  value,
  onValueChange,
  mixed,
  readOnly,
  allLabel,
  className,
  ...aria
}: FieldBase & {
  value: readonly InspectorEdge[] | undefined;
  onValueChange: (value: InspectorEdge[]) => void;
  allLabel?: string;
}) {
  const labels = useInspectorCellLabels();
  const name = useName(aria["aria-label"]);
  const on = mixed ? [] : (value ?? []);
  const all = on.length === 4;
  return (
    // biome-ignore lint/a11y/useSemanticElements: a <fieldset> cannot be a flex row in every browser.
    <div
      role="group"
      data-slot="inspector-borders"
      className={cn(
        // In a narrow cell its buttons get narrower, so that all of them stay in it.
        "flex h-(--inspector-h,var(--control-h-sm)) min-w-0 items-center px-1 max-md:h-10",
        readOnly && "pointer-events-none opacity-60",
        className,
      )}
      {...name}
    >
      {edges.map((edge) => (
        <IconToggle
          key={edge}
          icon={edgeIcons[edge]}
          label={labels[edge]}
          pressed={on.includes(edge)}
          onPress={() =>
            onValueChange(edges.filter((one) => (one === edge ? !on.includes(edge) : on.includes(one))))
          }
          className="size-6 max-md:size-9 pointer-coarse:size-9"
        />
      ))}
      <span aria-hidden className="mx-1 h-4 w-px shrink-0 bg-border" />
      <IconToggle
        icon={AllEdgesIcon}
        label={allLabel ?? labels.allEdges}
        pressed={all}
        onPress={() => onValueChange(all ? [] : [...edges])}
        className="size-6 max-md:size-9 pointer-coarse:size-9"
      />
    </div>
  );
}

export type InspectorBox = Record<InspectorEdge, number>;

/** The space at each edge of a box: one number for all four, or each by itself. */
export function InspectorPadding({
  value,
  onValueChange,
  unit,
  units,
  mixed,
  readOnly,
  title: ownTitle,
  noneLabel: ownNoneLabel,
  linkLabel: ownLinkLabel,
  nullable = true,
  className,
  ...aria
}: FieldBase & {
  value: InspectorBox | undefined;
  onValueChange: (value: InspectorBox | undefined) => void;
  unit?: string;
  units?: Readonly<Record<string, number>>;
  title?: string;
  noneLabel?: string;
  /** The button that keeps the four alike. */
  linkLabel?: string;
  nullable?: boolean;
}) {
  const say = useKitWords();
  const title = ownTitle ?? say("Boşluk");
  const noneLabel = ownNoneLabel ?? say("Devralınan");
  const labels = useInspectorCellLabels();
  const linkLabel = ownLinkLabel ?? labels.sameEdges;
  const box = (mixed ? undefined : value) ?? { left: 0, top: 0, right: 0, bottom: 0 };
  const alike = box.left === box.top && box.top === box.right && box.right === box.bottom;
  const [linked, setLinked] = useState(alike);
  const together = linked && alike;
  const text = alike
    ? writeCellNumber(box.left, 2, say(","))
    : [box.left, box.top, box.right, box.bottom].map((one) => writeCellNumber(one, 2, say(","))).join(" · ");
  return (
    <InspectorPanelField
      title={title}
      readOnly={readOnly}
      className={className}
      contentClassName="w-60"
      aria-label={aria["aria-label"]}
      text={mixed ? empty(labels.mixed) : value ? `${text}${unit ? ` ${unit}` : ""}` : empty(noneLabel)}
    >
      <div className="grid grid-cols-2 gap-2">
        {edges.map((edge) => (
          <div key={edge} className="flex items-center gap-2">
            <span className="min-w-7 shrink-0 text-muted-foreground text-xs">{labels[edge]}</span>
            <InspectorNumber
              aria-label={labels[edge]}
              value={mixed ? undefined : box[edge]}
              unit={unit}
              units={units}
              min={0}
              step={0.5}
              onValueChange={(next) => {
                const size = next ?? 0;
                onValueChange(
                  together ? { left: size, top: size, right: size, bottom: size } : { ...box, [edge]: size },
                );
              }}
              className="rounded-sm border border-(--input-border)"
            />
          </div>
        ))}
      </div>
      <div className="mt-2 flex items-center gap-1">
        <IconToggle
          icon={together ? LinkIcon : UnlinkIcon}
          label={linkLabel}
          pressed={together}
          onPress={() => {
            setLinked(!together);
            if (!together)
              onValueChange({ left: box.left, top: box.left, right: box.left, bottom: box.left });
          }}
        />
        <span className="flex-1 text-muted-foreground text-xs">{linkLabel}</span>
        {nullable ? (
          <button
            type="button"
            disabled={!value && !mixed}
            onClick={() => onValueChange(undefined)}
            className="flex h-8 items-center gap-1.5 rounded-sm px-2 text-muted-foreground text-sm outline-none hover:bg-(--surface-hover) hover:text-foreground focus-visible:shadow-(--focus-shadow) disabled:opacity-50 max-md:h-11"
          >
            <XIcon aria-hidden className="size-4" />
            {noneLabel}
          </button>
        ) : null}
      </div>
    </InspectorPanelField>
  );
}

export type InspectorAlignment = {
  vertical: "top" | "middle" | "bottom";
  horizontal: "left" | "center" | "right" | "justify";
};

const alignIcons = {
  left: AlignLeftIcon,
  center: AlignCenterIcon,
  right: AlignRightIcon,
  justify: AlignJustifyIcon,
} as const;

/** The box itself, with a button for each place a text can stand in it: for a cell, or for the panel of a toolbar. */
export function AlignmentPad({
  value,
  onValueChange,
  labels: ownLabels,
  className,
}: {
  value: InspectorAlignment | undefined;
  onValueChange: (value: InspectorAlignment) => void;
  labels?: Partial<Record<InspectorAlignment["vertical"] | InspectorAlignment["horizontal"], string>>;
  className?: string;
}) {
  const common = useInspectorCellLabels();
  const labels: InspectorCellLabels = { ...common, ...ownLabels };
  return (
    <div data-slot="alignment-pad" className={cn("grid w-fit grid-cols-4 gap-1", className)}>
      {(["top", "middle", "bottom"] as const).flatMap((vertical) =>
        (["left", "center", "right", "justify"] as const).map((horizontal) => (
          <IconToggle
            key={`${vertical}-${horizontal}`}
            icon={({ className: size }) => {
              const Line = alignIcons[horizontal];
              return (
                <span
                  className={cn(
                    "flex size-6 justify-center",
                    vertical === "top" ? "items-start" : vertical === "middle" ? "items-center" : "items-end",
                  )}
                >
                  <Line className={cn(size, "size-3.5")} />
                </span>
              );
            }}
            label={alignmentWords({ vertical, horizontal }, labels)}
            pressed={value?.vertical === vertical && value.horizontal === horizontal}
            onPress={() => onValueChange({ vertical, horizontal })}
            className="border"
          />
        )),
      )}
    </div>
  );
}

/** "Alt sol"; the very middle is one word and not twice the same. */
const alignmentWords = (one: InspectorAlignment, labels: InspectorCellLabels) =>
  labels[one.vertical] === labels[one.horizontal]
    ? labels[one.vertical]
    : `${labels[one.vertical]} ${labels[one.horizontal].toLocaleLowerCase(labels.locale)}`;

/** Where a text stands in its box, picked from a picture of the box. */
export function InspectorAlign({
  value,
  onValueChange,
  mixed,
  readOnly,
  title: ownTitle,
  noneLabel: ownNoneLabel,
  nullable = true,
  labels: ownLabels,
  className,
  ...aria
}: FieldBase & {
  value: InspectorAlignment | undefined;
  onValueChange: (value: InspectorAlignment | undefined) => void;
  title?: string;
  noneLabel?: string;
  nullable?: boolean;
  labels?: Partial<Record<InspectorAlignment["vertical"] | InspectorAlignment["horizontal"], string>>;
}) {
  const say = useKitWords();
  const title = ownTitle ?? say("Hizalama");
  const noneLabel = ownNoneLabel ?? say("Devralınan");
  const common = useInspectorCellLabels();
  const labels: InspectorCellLabels = { ...common, ...ownLabels };
  const shown = mixed ? undefined : value;
  const Icon = alignIcons[shown?.horizontal ?? "left"];
  return (
    <InspectorPanelField
      title={title}
      readOnly={readOnly}
      className={className}
      aria-label={aria["aria-label"]}
      leading={shown ? <Icon aria-hidden className="size-4 shrink-0 text-muted-foreground" /> : null}
      text={mixed ? empty(labels.mixed) : shown ? alignmentWords(shown, labels) : empty(noneLabel)}
    >
      <AlignmentPad value={shown} onValueChange={onValueChange} labels={ownLabels} />
      {nullable ? (
        <div className="mt-2 flex">
          <PanelButton pressed={!mixed && !value} onPress={() => onValueChange(undefined)}>
            {noneLabel}
          </PanelButton>
        </div>
      ) : null}
    </InspectorPanelField>
  );
}

/** Several of a few, as check boxes in a panel. */
export function InspectorFlags({
  value,
  onValueChange,
  options,
  mixed,
  readOnly,
  title: ownTitle,
  noneLabel: ownNoneLabel,
  className,
  ...aria
}: FieldBase & {
  value: readonly string[] | undefined;
  onValueChange: (value: string[]) => void;
  options: readonly InspectorOption[];
  title?: string;
  noneLabel?: string;
}) {
  const say = useKitWords();
  const title = ownTitle ?? say("Seçenekler");
  const noneLabel = ownNoneLabel ?? say("Hiçbiri");
  const labels = useInspectorCellLabels();
  const on = mixed ? [] : (value ?? []);
  const words = options.filter((option) => on.includes(option.value)).map((option) => option.label);
  return (
    <InspectorPanelField
      title={title}
      readOnly={readOnly}
      className={className}
      contentClassName="p-1"
      aria-label={aria["aria-label"]}
      text={mixed ? empty(labels.mixed) : words.length > 0 ? words.join(", ") : empty(noneLabel)}
    >
      {options.map((option) => (
        // biome-ignore lint/a11y/noLabelWithoutControl: the check box is inside.
        <label
          key={option.value}
          className="flex min-h-8 cursor-pointer items-center gap-2 rounded-sm px-2 text-sm hover:bg-(--surface-hover) max-md:min-h-11 pointer-coarse:min-h-10"
        >
          <Checkbox
            checked={on.includes(option.value)}
            onCheckedChange={(checked) =>
              onValueChange(
                options
                  .map((one) => one.value)
                  .filter((one) => (one === option.value ? checked === true : on.includes(one))),
              )
            }
          />
          {option.label}
        </label>
      ))}
    </InspectorPanelField>
  );
}

/** A cell for what needs a window: it says what is there and opens it. */
export function InspectorWindow({
  text,
  onOpen,
  openLabel,
  mixed,
  readOnly,
  placeholder,
  mono,
  className,
  ...aria
}: FieldBase & {
  /** What is there, in a few words: "3 öge", the first line of a statement. */
  text: ReactNode;
  onOpen: () => void;
  openLabel?: string;
  mono?: boolean;
}) {
  const labels = useInspectorCellLabels();
  const words = useId();
  const { labelledBy, spoken } = useButtonName(aria["aria-label"], words);
  return (
    <button
      type="button"
      data-slot="inspector-window"
      title={openLabel ?? labels.edit}
      disabled={readOnly}
      aria-labelledby={labelledBy}
      aria-haspopup="dialog"
      onClick={onOpen}
      className={cn(cellButtonClass, className)}
    >
      {spoken}
      <span id={words} className={cn("min-w-0 flex-1 truncate", mono && "font-mono")}>
        {mixed ? empty(labels.mixed) : text || empty(placeholder ?? "—")}
      </span>
      <EllipsisIcon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
    </button>
  );
}
