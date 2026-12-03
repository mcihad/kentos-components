import { CalendarIcon, XIcon } from "lucide-react";
import { Popover as PopoverPrimitive, Slot } from "radix-ui";
import {
  type ChangeEvent,
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
  type RefObject,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  compareDays,
  type DateRange,
  type DateRangePreset,
  defaultRangePresets,
  formatDay,
  formatDayNumeric,
  formatRange,
  isSameDay,
  maskDayInput,
  parseDay,
  today,
} from "../lib/date";
import { useIsMobile } from "../lib/use-mobile";
import { cn } from "../lib/utils";
import { ActionSheet, ActionSheetContent } from "./action-sheet";
import { Calendar } from "./calendar";

/*
 * Date fields: a button that shows the chosen day (or range) and opens a
 * calendar, as a dropdown on desktop and a bottom sheet on phones.
 *
 *   <DatePicker value={due} onValueChange={setDue} clearable />
 *   <DatePicker value={birth} onValueChange={setBirth} editable max={today()} />
 *   <DateRangePicker value={period} onValueChange={setPeriod} />
 *
 * With `editable` the field is a text input ("GG.AA.YYYY", dots added while
 * typing) and the calendar opens from its icon.
 *
 * DateRangePicker lists presets ("Son 7 gün", "Bu ay", …) beside two months;
 * a range is applied when its end is picked or a preset is chosen.
 */

type FieldBase = {
  placeholder?: string;
  min?: Date | null;
  max?: Date | null;
  /** Days that cannot be picked besides those outside min/max. */
  isDisabled?: (day: Date) => boolean;
  /** Shows an × that empties the field. */
  clearable?: boolean;
  clearLabel?: string;
  disabled?: boolean;
  id?: string;
  className?: string;
  "aria-label"?: string;
  "aria-invalid"?: boolean | "true" | "false";
  /** Forces the phone (true) or desktop (false) presentation. */
  mobile?: boolean;
};

const triggerClass = cn(
  "flex h-[max(var(--control-h-md),2.5rem)] w-full min-w-0 items-center gap-2 rounded-md border border-(--input-border) bg-(--input-bg) px-2.5 text-left text-foreground text-sm outline-none transition-[color,box-shadow,border-color] duration-(--duration-fast) md:h-(--control-h-md)",
  "hover:border-(--input-border-hover) focus-visible:border-(--input-border-focus) focus-visible:shadow-(--focus-shadow) data-[state=open]:border-(--input-border-focus)",
  "disabled:cursor-not-allowed disabled:bg-(--surface-muted) disabled:opacity-70",
  "aria-invalid:border-destructive aria-invalid:focus-visible:shadow-(--shadow-focus-danger)",
);

const inputWrapClass = cn(
  "flex h-[max(var(--control-h-md),2.5rem)] w-full min-w-0 items-center rounded-md border border-(--input-border) bg-(--input-bg) text-foreground transition-[color,box-shadow,border-color] duration-(--duration-fast) md:h-(--control-h-md)",
  "hover:border-(--input-border-hover) focus-within:border-(--input-border-focus) focus-within:shadow-(--focus-shadow)",
);

/**
 * The field (a button, or an input with a calendar button), an optional
 * clear button, and the dropdown or sheet.
 */
function DateField({
  open,
  onOpenChange,
  text,
  placeholder,
  sheetTitle,
  onClear,
  clearLabel,
  disabled,
  id,
  className,
  ariaLabel,
  ariaInvalid,
  sheet,
  input,
  inputRef,
  invalid,
  calendarLabel,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  text: string | null;
  placeholder: string;
  sheetTitle: string;
  onClear?: () => void;
  clearLabel: string;
  disabled?: boolean;
  id?: string;
  className?: string;
  ariaLabel?: string;
  ariaInvalid?: FieldBase["aria-invalid"];
  sheet: boolean;
  /** A text input instead of the field button; the calendar opens from an icon. */
  input?: ReactNode;
  inputRef?: RefObject<HTMLInputElement | null>;
  invalid?: boolean;
  calendarLabel?: string;
  children: ReactNode;
}) {
  const button = useRef<HTMLButtonElement>(null);
  const field = input ? (
    <button
      ref={button}
      type="button"
      aria-label={calendarLabel}
      aria-haspopup="dialog"
      aria-expanded={open}
      disabled={disabled}
      className="grid h-full w-10 shrink-0 place-items-center rounded-l-md text-muted-foreground outline-none transition-colors duration-(--duration-fast) hover:text-foreground focus-visible:bg-(--surface-hover) focus-visible:text-foreground disabled:pointer-events-none md:w-9 [&>svg]:size-4"
    >
      <CalendarIcon aria-hidden />
    </button>
  ) : (
    <button
      ref={button}
      id={id}
      type="button"
      aria-haspopup="dialog"
      aria-expanded={open}
      aria-label={ariaLabel ? `${ariaLabel}: ${text ?? placeholder}` : undefined}
      aria-invalid={ariaInvalid}
      disabled={disabled}
      className={cn(triggerClass, onClear && "pr-11 md:pr-9")}
    >
      <CalendarIcon className="size-4 shrink-0 text-muted-foreground" />
      <span className={cn("min-w-0 flex-1 truncate tabular", !text && "text-subtle")}>
        {text ?? placeholder}
      </span>
    </button>
  );
  const wrapClass = cn(
    "relative w-full min-w-0",
    input && inputWrapClass,
    input && open && "border-(--input-border-focus)",
    input &&
      invalid &&
      "border-destructive focus-within:border-destructive focus-within:shadow-(--shadow-focus-danger)",
    input && disabled && "cursor-not-allowed bg-(--surface-muted) opacity-70",
    className,
  );
  const clear = onClear ? (
    <button
      type="button"
      aria-label={clearLabel}
      onClick={() => {
        onClear();
        (inputRef?.current ?? button.current)?.focus();
      }}
      className="absolute top-1/2 right-1.5 grid size-9 -translate-y-1/2 place-items-center rounded-sm text-muted-foreground outline-none hover:bg-(--surface-hover) hover:text-foreground focus-visible:shadow-(--focus-shadow) md:size-7 [&>svg]:size-3.5"
    >
      <XIcon />
    </button>
  ) : null;

  if (sheet) {
    return (
      <div data-slot="date-field" className={wrapClass}>
        <Slot.Root onClick={() => onOpenChange(true)}>{field as ReactElement}</Slot.Root>
        {input}
        {clear}
        <ActionSheet open={open} onOpenChange={onOpenChange}>
          <ActionSheetContent title={sheetTitle} bodyClassName="items-center">
            {children}
          </ActionSheetContent>
        </ActionSheet>
      </div>
    );
  }
  return (
    <PopoverPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <PopoverPrimitive.Anchor asChild>
        <div data-slot="date-field" className={wrapClass}>
          <PopoverPrimitive.Trigger asChild>{field}</PopoverPrimitive.Trigger>
          {input}
          {clear}
        </div>
      </PopoverPrimitive.Anchor>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          align="start"
          sideOffset={4}
          collisionPadding={8}
          // The calendar focuses its own day; an editable field gets the focus back.
          onOpenAutoFocus={(e) => e.preventDefault()}
          onCloseAutoFocus={(e) => {
            if (!inputRef?.current) return;
            e.preventDefault();
            inputRef.current.focus();
          }}
          className="z-50 w-auto origin-(--radix-popover-content-transform-origin) overflow-hidden rounded-lg border bg-popover text-popover-foreground shadow-(--shadow-lg) outline-none data-[state=closed]:animate-out data-[state=open]:animate-in data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95"
        >
          {children}
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}

const footerButton =
  "h-10 rounded-md px-2.5 font-medium text-sm outline-none transition-colors duration-(--duration-fast) hover:bg-(--surface-hover) focus-visible:shadow-(--focus-shadow) disabled:pointer-events-none disabled:opacity-40 md:h-8";

/** One day; with `editable` it can also be typed. */
export function DatePicker({
  value,
  onValueChange,
  editable = false,
  placeholder = editable ? "GG.AA.YYYY" : "Tarih seçin",
  calendarLabel = "Takvimden seç",
  invalidLabel = "Geçerli bir tarih yazın (GG.AA.YYYY).",
  unavailableLabel = "Bu tarih seçilemez.",
  min,
  max,
  isDisabled,
  clearable = false,
  clearLabel = "Tarihi temizle",
  showToday = true,
  format = formatDay,
  disabled,
  id,
  className,
  mobile,
  ...aria
}: FieldBase & {
  value: Date | null;
  onValueChange: (value: Date | null) => void;
  /**
   * A text input ("GG.AA.YYYY") instead of the field button; the calendar
   * opens from its icon (or Alt+↓). A complete, allowed date applies at once;
   * anything else marks the field invalid and keeps the value.
   */
  editable?: boolean;
  /** Name of the calendar button of an editable field. */
  calendarLabel?: string;
  /** Shown under an editable field holding text that is not a date. */
  invalidLabel?: string;
  /** Shown under an editable field holding a day outside min/max or isDisabled. */
  unavailableLabel?: string;
  /** A "Bugün" button under the calendar. */
  showToday?: boolean;
  /** How the field button writes the day; "26 Kas 2026" by default (not used when editable). */
  format?: (day: Date) => string;
}) {
  const [open, setOpen] = useState(false);
  const sheet = useIsMobile(mobile);
  const now = today();
  const allowed = (d: Date) =>
    (!min || compareDays(d, min) >= 0) && (!max || compareDays(d, max) <= 0) && !(isDisabled?.(d) ?? false);
  const todayAllowed = allowed(now);

  // Editable: the typed text, and why it cannot be applied (if it cannot).
  const [text, setText] = useState(() => (value ? formatDayNumeric(value) : ""));
  const [problem, setProblem] = useState<"format" | "unavailable" | null>(null);
  const typing = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const caret = useRef<number | null>(null);
  const messageId = useId();
  useEffect(() => {
    if (typing.current) return;
    setText(value ? formatDayNumeric(value) : "");
    setProblem(null);
  }, [value]);
  // Keeps the caret where it was when a character is removed mid-text.
  useLayoutEffect(() => {
    if (caret.current === null) return;
    inputRef.current?.setSelectionRange(caret.current, caret.current);
    caret.current = null;
  });
  const commit = (t: string) => {
    if (!t) {
      setProblem(null);
      if (value) onValueChange(null);
      return;
    }
    const d = parseDay(t);
    if (!d || !allowed(d)) {
      setProblem(d ? "unavailable" : "format");
      return;
    }
    setProblem(null);
    setText(formatDayNumeric(d));
    if (!isSameDay(d, value)) onValueChange(d);
  };
  const committed = value ? formatDayNumeric(value) : "";

  const onType = (e: ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    // A pasted ISO day ("2026-11-26") is read as it is.
    if (/^\s*\d{4}-\d{1,2}-\d{1,2}\s*$/.test(raw)) {
      const d = parseDay(raw);
      if (d) {
        commit(formatDayNumeric(d));
        return;
      }
    }
    const at = e.target.selectionStart ?? raw.length;
    // The mask (dots, padding) works at the end; mid-text edits are only
    // cleaned, so the caret stays and the day is read on Enter or blur.
    const next = at >= raw.length ? maskDayInput(raw) : raw.replace(/[^\d.]/g, "").slice(0, 10);
    if (at < raw.length && next !== raw) caret.current = Math.max(0, at - (raw.length - next.length));
    setText(next);
    if (next.length === 10) commit(next);
    else setProblem(null);
  };

  const choose = (d: Date | null) => {
    onValueChange(d);
    setText(d ? formatDayNumeric(d) : "");
    setProblem(null);
    setOpen(false);
  };

  const externalInvalid = aria["aria-invalid"] === true || aria["aria-invalid"] === "true";
  const input = editable ? (
    <input
      ref={inputRef}
      id={id}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      enterKeyHint="done"
      maxLength={10}
      placeholder={placeholder}
      value={text}
      disabled={disabled}
      aria-label={aria["aria-label"]}
      aria-invalid={!!problem || externalInvalid || undefined}
      aria-describedby={problem ? messageId : undefined}
      onFocus={() => {
        typing.current = true;
      }}
      onBlur={(e) => {
        typing.current = false;
        // Not while the focus moves to the calendar (its button or Alt+↓).
        const to = e.relatedTarget as HTMLElement | null;
        if (open || to?.closest("[data-slot=date-field]")) return;
        commit(text);
      }}
      onChange={onType}
      onKeyDown={(e: KeyboardEvent<HTMLInputElement>) => {
        if (e.key === "Enter" && text !== committed) {
          e.preventDefault();
          commit(text);
        } else if (e.key === "Escape" && text !== committed) {
          setText(committed);
          setProblem(null);
        } else if (e.key === "ArrowDown" && e.altKey) {
          e.preventDefault();
          setOpen(true);
        }
      }}
      className={cn(
        "h-full min-w-0 flex-1 bg-transparent pr-2.5 text-base tabular outline-none placeholder:text-(--input-placeholder) disabled:cursor-not-allowed md:text-sm",
        clearable && value && "pr-11 md:pr-9",
      )}
    />
  ) : undefined;
  const field = (
    <DateField
      open={open}
      onOpenChange={setOpen}
      text={value ? format(value) : null}
      placeholder={placeholder}
      sheetTitle={editable ? "Tarih seçin" : placeholder}
      onClear={clearable && value && !disabled ? () => choose(null) : undefined}
      clearLabel={clearLabel}
      disabled={disabled}
      id={id}
      className={editable ? undefined : className}
      ariaLabel={aria["aria-label"]}
      ariaInvalid={aria["aria-invalid"]}
      sheet={sheet}
      input={input}
      inputRef={inputRef}
      invalid={!!problem || externalInvalid}
      calendarLabel={calendarLabel}
    >
      <Calendar
        value={value}
        onValueChange={choose}
        min={min}
        max={max}
        isDisabled={isDisabled}
        autoFocus={!sheet}
      />
      {showToday ? (
        <div className="flex justify-between gap-2 border-t px-3 py-2 max-md:w-full max-md:border-t-0">
          <button
            type="button"
            className={cn(footerButton, "text-(--text-brand)")}
            disabled={!todayAllowed || isSameDay(value, now)}
            onClick={() => choose(now)}
          >
            Bugün
          </button>
          {value && clearable ? (
            <button
              type="button"
              className={cn(footerButton, "text-muted-foreground")}
              onClick={() => choose(null)}
            >
              Temizle
            </button>
          ) : null}
        </div>
      ) : null}
    </DateField>
  );
  if (!editable) return field;
  return (
    <div data-slot="date-picker" className={cn("grid w-full min-w-0 gap-1.5", className)}>
      {field}
      {problem ? (
        <p id={messageId} role="alert" className="text-destructive text-xs">
          {problem === "format" ? invalidLabel : unavailableLabel}
        </p>
      ) : null}
    </div>
  );
}

/** A range of days, with presets. */
export function DateRangePicker({
  value,
  onValueChange,
  placeholder = "Tarih aralığı seçin",
  presets = defaultRangePresets,
  maxDays,
  min,
  max,
  isDisabled,
  clearable = false,
  clearLabel = "Aralığı temizle",
  disabled,
  id,
  className,
  mobile,
  ...aria
}: FieldBase & {
  value: DateRange;
  onValueChange: (value: DateRange) => void;
  /** Named ranges beside the calendar; [] hides them. */
  presets?: readonly DateRangePreset[];
  /** Longest range in days. */
  maxDays?: number;
}) {
  const [open, setOpen] = useState(false);
  const sheet = useIsMobile(mobile);
  // The range being picked; applied when it is complete.
  const [draft, setDraft] = useState<DateRange>(value);
  const openChange = (next: boolean) => {
    if (next) setDraft(value);
    setOpen(next);
  };
  const apply = (r: DateRange) => {
    onValueChange(r);
    setOpen(false);
  };
  const complete = value.from && value.to ? value : null;
  const active = complete
    ? presets.find((p) => {
        const r = p.range();
        return isSameDay(r.from, complete.from) && isSameDay(r.to, complete.to);
      })
    : undefined;

  return (
    <DateField
      open={open}
      onOpenChange={openChange}
      text={complete?.from && complete.to ? formatRange(complete.from, complete.to) : null}
      placeholder={placeholder}
      sheetTitle={placeholder}
      onClear={clearable && complete && !disabled ? () => onValueChange({ from: null, to: null }) : undefined}
      clearLabel={clearLabel}
      disabled={disabled}
      id={id}
      className={className}
      ariaLabel={aria["aria-label"]}
      ariaInvalid={aria["aria-invalid"]}
      sheet={sheet}
    >
      <div className={cn("flex", sheet ? "w-full flex-col items-center" : "items-stretch")}>
        {presets.length ? (
          // biome-ignore lint/a11y/useSemanticElements: a fieldset would add form semantics to a row of shortcuts.
          <div
            role="group"
            aria-label="Hazır aralıklar"
            className={cn(
              sheet
                ? "flex w-full gap-1.5 overflow-x-auto px-3 pt-1 pb-2 [scrollbar-width:none]"
                : "flex w-36 shrink-0 flex-col gap-0.5 border-r p-2",
            )}
          >
            {presets.map((p) => {
              const on = p === active;
              return (
                <button
                  key={p.label}
                  type="button"
                  aria-pressed={on}
                  onClick={() => apply(p.range())}
                  className={cn(
                    "shrink-0 whitespace-nowrap rounded-md text-left text-sm outline-none transition-colors duration-(--duration-fast) focus-visible:shadow-(--focus-shadow)",
                    sheet ? "h-10 rounded-full border px-3.5" : "h-8 px-2.5 hover:bg-(--surface-hover)",
                    on &&
                      (sheet
                        ? "border-(--border-brand) bg-(--surface-brand-subtle) font-medium text-(--text-brand)"
                        : "bg-(--surface-selected) font-medium text-(--text-brand) hover:bg-(--surface-selected)"),
                  )}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
        ) : null}
        <div className="grid">
          <Calendar
            mode="range"
            value={draft}
            numberOfMonths={sheet ? 1 : 2}
            month={undefined}
            min={min}
            max={max}
            maxDays={maxDays}
            isDisabled={isDisabled}
            autoFocus={!sheet}
            onValueChange={(r) => {
              setDraft(r);
              if (r.from && r.to) apply(r);
            }}
          />
          <p aria-live="polite" className="px-4 pb-3 text-muted-foreground text-xs">
            {draft.from && !draft.to
              ? `Başlangıç: ${formatDay(draft.from)}. Bitiş gününü seçin.`
              : "Başlangıç ve bitiş gününü seçin."}
            {maxDays ? ` En çok ${maxDays} gün.` : null}
          </p>
        </div>
      </div>
    </DateField>
  );
}
