import { ClockIcon, XIcon } from "lucide-react";
import { Popover as PopoverPrimitive, Slot } from "radix-ui";
import {
  type ChangeEvent,
  type ComponentProps,
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
  type RefObject,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { formatTime, maskTimeInput, nearestTime, parseTime, timeOfDay, timeOptions } from "../lib/time";
import { useIsMobile } from "../lib/use-mobile";
import { cn } from "../lib/utils";
import { Button } from "../ui/button";
import { ActionSheet, ActionSheetContent } from "./action-sheet";

/*
 * Time field: a button that shows the chosen time ("09:30", 24-hour) and
 * opens a list of times by `step`, as a dropdown on desktop and a bottom
 * sheet with hour and minute columns and "Tamam" / "Vazgeç" on phones.
 *
 *   <TimePicker value={start} onValueChange={setStart} />
 *   <TimePicker value={start} onValueChange={setStart} min="08:00" max="17:30" step={30} />
 *   <TimePicker value={start} onValueChange={setStart} editable clearable />
 *
 * With `editable` the field is a text input ("SS:DD", the colon added while
 * typing) and the list opens from its clock icon. Any minute can be typed,
 * not only the listed ones.
 */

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

const pad = (n: number) => String(n).padStart(2, "0");

/** Scrolls `row` to the middle of `container` (which must be positioned). */
function centerInView(container: HTMLElement, row: HTMLElement, smooth: boolean) {
  const top = Math.max(0, row.offsetTop - (container.clientHeight - row.offsetHeight) / 2);
  if (smooth) container.scrollTo({ top, behavior: "smooth" });
  else container.scrollTop = top;
}

const reducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The listed time to start on: the chosen one, else the one nearest `fallback`. */
function startTime(options: readonly number[], selected: number | null, fallback: number): number | null {
  if (selected != null && options.includes(selected)) return selected;
  return nearestTime(options, selected ?? fallback);
}

/**
 * The field (a button, or an input with a clock button), an optional clear
 * button, and the dropdown or sheet.
 */
function TimeField({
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
  rootProps,
  ariaLabel,
  ariaInvalid,
  sheet,
  input,
  inputRef,
  invalid,
  clockLabel,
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
  rootProps?: ComponentProps<"div">;
  ariaLabel?: string;
  ariaInvalid?: boolean | "true" | "false";
  sheet: boolean;
  /** A text input instead of the field button; the list opens from the clock. */
  input?: ReactNode;
  inputRef?: RefObject<HTMLInputElement | null>;
  invalid?: boolean;
  clockLabel?: string;
  children: ReactNode;
}) {
  const button = useRef<HTMLButtonElement>(null);
  const field = input ? (
    <button
      ref={button}
      type="button"
      aria-label={clockLabel}
      aria-haspopup="dialog"
      aria-expanded={open}
      disabled={disabled}
      className="grid h-full w-10 shrink-0 place-items-center rounded-l-md text-muted-foreground outline-none transition-colors duration-(--duration-fast) hover:text-foreground focus-visible:bg-(--surface-hover) focus-visible:text-foreground disabled:pointer-events-none md:w-9 [&>svg]:size-4"
    >
      <ClockIcon aria-hidden />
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
      <ClockIcon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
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
      <XIcon aria-hidden />
    </button>
  ) : null;

  if (sheet) {
    return (
      <div data-slot="time-field" {...rootProps} className={wrapClass}>
        <Slot.Root onClick={() => onOpenChange(true)}>{field as ReactElement}</Slot.Root>
        {input}
        {clear}
        <ActionSheet open={open} onOpenChange={onOpenChange}>
          <ActionSheetContent title={sheetTitle} showCancel={false}>
            {children}
          </ActionSheetContent>
        </ActionSheet>
      </div>
    );
  }
  return (
    <PopoverPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <PopoverPrimitive.Anchor asChild>
        <div data-slot="time-field" {...rootProps} className={wrapClass}>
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
          aria-label={sheetTitle}
          // The list focuses its own time; an editable field gets the focus back.
          onOpenAutoFocus={(e) => e.preventDefault()}
          onCloseAutoFocus={(e) => {
            if (!inputRef?.current) return;
            e.preventDefault();
            inputRef.current.focus();
          }}
          className="z-50 w-(--radix-popover-trigger-width) min-w-28 origin-(--radix-popover-content-transform-origin) overflow-hidden rounded-lg border bg-popover text-popover-foreground shadow-(--shadow-lg) outline-none data-[state=closed]:animate-out data-[state=open]:animate-in data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95"
        >
          {children}
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}

/** The dropdown: one scrolling list of times, arrow keys move, Enter picks. */
function TimeList({
  options,
  selected,
  label,
  emptyLabel,
  onPick,
}: {
  options: readonly number[];
  selected: number | null;
  label: string;
  emptyLabel: string;
  onPick: (minutes: number) => void;
}) {
  const list = useRef<HTMLDivElement>(null);
  const [start] = useState(() =>
    Math.max(0, options.indexOf(startTime(options, selected, timeOfDay(new Date())) ?? -1)),
  );
  const [active, setActive] = useState(start);

  // Open on the chosen time (or the one nearest now), centred and focused.
  useLayoutEffect(() => {
    const row = list.current?.children[start];
    if (!list.current || !(row instanceof HTMLElement)) return;
    centerInView(list.current, row, false);
    row.focus({ preventScroll: true });
  }, [start]);

  if (!options.length) {
    return <p className="px-3 py-2.5 text-muted-foreground text-sm">{emptyLabel}</p>;
  }

  const move = (e: KeyboardEvent<HTMLDivElement>) => {
    const rows = Array.from(list.current?.children ?? []) as HTMLElement[];
    const steps: Record<string, number> = { ArrowDown: 1, ArrowUp: -1, PageDown: 8, PageUp: -8 };
    let next: number;
    if (e.key in steps) next = active + steps[e.key];
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = rows.length - 1;
    else return;
    e.preventDefault();
    const index = Math.min(rows.length - 1, Math.max(0, next));
    setActive(index);
    rows[index]?.focus();
  };

  return (
    <div
      ref={list}
      role="listbox"
      aria-label={label}
      data-slot="time-list"
      onKeyDown={move}
      className="relative max-h-60 overflow-y-auto overscroll-contain p-1.5"
    >
      {options.map((t, i) => {
        const on = t === selected;
        return (
          <button
            key={t}
            type="button"
            role="option"
            aria-selected={on}
            tabIndex={i === active ? 0 : -1}
            onFocus={() => setActive(i)}
            onClick={() => onPick(t)}
            className={cn(
              "block h-9 w-full rounded-md px-2.5 text-left text-sm tabular outline-none transition-colors duration-(--duration-fast) hover:bg-(--surface-hover) focus-visible:shadow-(--focus-shadow) md:h-8",
              on && "bg-(--surface-selected) font-medium text-(--text-brand) hover:bg-(--surface-selected)",
            )}
          >
            {formatTime(t)}
          </button>
        );
      })}
    </div>
  );
}

/** One scrolling column of the phone sheet (hours or minutes), two-digit rows. */
function TimeColumn({
  label,
  items,
  selected,
  onPick,
}: {
  label: string;
  items: readonly number[];
  selected: number | null;
  onPick: (n: number) => void;
}) {
  const list = useRef<HTMLDivElement>(null);
  const shown = useRef(false);

  // Keeps the chosen row in the middle: at once when the sheet opens, gliding afterwards.
  useLayoutEffect(() => {
    const el = list.current;
    const row = selected == null ? null : el?.children[items.indexOf(selected)];
    if (!el || !(row instanceof HTMLElement)) return;
    centerInView(el, row, shown.current && !reducedMotion());
    shown.current = true;
  }, [selected, items]);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!items.length) return;
    const at = selected == null ? -1 : items.indexOf(selected);
    let next: number;
    if (e.key === "ArrowDown") next = at + 1;
    else if (e.key === "ArrowUp") next = at - 1;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = items.length - 1;
    else return;
    e.preventDefault();
    const index = Math.min(items.length - 1, Math.max(0, next));
    onPick(items[index]);
    (list.current?.children[index] as HTMLElement | undefined)?.focus();
  };

  return (
    <div
      ref={list}
      role="listbox"
      aria-label={label}
      data-slot="time-column"
      onKeyDown={onKeyDown}
      // Half a column of padding above and below, so the first and last rows can sit in the middle too
      // and both columns line up their chosen rows.
      className="relative h-[min(13rem,34svh)] min-w-0 overflow-y-auto overscroll-contain rounded-xl bg-(--surface-muted) px-1 py-[calc(min(13rem,34svh)/2-1.5rem)]"
    >
      {items.map((n, i) => {
        const on = n === selected;
        return (
          <button
            key={n}
            type="button"
            role="option"
            aria-selected={on}
            tabIndex={on || (selected == null && i === 0) ? 0 : -1}
            onClick={() => onPick(n)}
            className={cn(
              "flex h-12 w-full items-center justify-center rounded-lg text-lg tabular outline-none transition-colors duration-(--duration-fast) hover:bg-(--surface-hover) focus-visible:shadow-(--focus-shadow) active:bg-(--surface-active)",
              on && "bg-(--surface-selected) font-semibold text-(--text-brand) hover:bg-(--surface-selected)",
            )}
          >
            {pad(n)}
          </button>
        );
      })}
    </div>
  );
}

/** The phone sheet: hour and minute columns on a draft time, applied by "Tamam". */
function TimeSheetBody({
  options,
  value,
  hoursLabel,
  minutesLabel,
  confirmLabel,
  cancelLabel,
  emptyLabel,
  onApply,
  onCancel,
}: {
  options: readonly number[];
  value: number | null;
  hoursLabel: string;
  minutesLabel: string;
  confirmLabel: string;
  cancelLabel: string;
  emptyLabel: string;
  onApply: (minutes: number) => void;
  onCancel: () => void;
}) {
  // Starts on the chosen time (or the one nearest now) so "Tamam" always has a time.
  const [draft, setDraft] = useState<number | null>(() => startTime(options, value, timeOfDay(new Date())));
  const hour = draft == null ? null : Math.floor(draft / 60);
  const hours = useMemo(() => [...new Set(options.map((t) => Math.floor(t / 60)))], [options]);
  const minutes = useMemo(
    () => options.filter((t) => Math.floor(t / 60) === hour).map((t) => t % 60),
    [options, hour],
  );

  // A new hour keeps the minute when that hour has it, else the nearest one it has.
  const pickHour = (h: number) =>
    setDraft(
      nearestTime(
        options.filter((t) => Math.floor(t / 60) === h),
        h * 60 + (draft == null ? 0 : draft % 60),
      ),
    );

  return (
    <>
      {options.length ? (
        <div data-slot="time-columns" className="grid grid-cols-[1fr_auto_1fr] items-center gap-1 pt-1">
          <TimeColumn label={hoursLabel} items={hours} selected={hour} onPick={pickHour} />
          <span aria-hidden className="px-1 font-semibold text-muted-foreground text-xl">
            :
          </span>
          <TimeColumn
            label={minutesLabel}
            items={minutes}
            selected={draft == null ? null : draft % 60}
            onPick={(m) => setDraft((hour ?? 0) * 60 + m)}
          />
        </div>
      ) : (
        <p className="px-3 py-6 text-center text-muted-foreground text-sm">{emptyLabel}</p>
      )}
      <div
        data-slot="time-actions"
        className="sticky bottom-0 -mx-2 mt-3 grid grid-cols-2 gap-2 bg-(--surface-card) px-2 pt-2 pb-2"
      >
        <Button type="button" variant="outline" size="lg" onClick={onCancel}>
          {cancelLabel}
        </Button>
        <Button
          type="button"
          size="lg"
          disabled={draft == null}
          onClick={() => draft != null && onApply(draft)}
        >
          {confirmLabel}
        </Button>
      </div>
    </>
  );
}

/** A time of day ("09:30"): a field with a list of times (a sheet with hour and minute columns on phones). */
export function TimePicker({
  value: valueProp,
  defaultValue = null,
  onValueChange,
  editable = false,
  placeholder = editable ? "SS:DD" : "Saat seçin",
  sheetTitle = "Saat seçin",
  clockLabel = "Saat listesini aç",
  invalidLabel = "Geçerli bir saat yazın (SS:DD).",
  unavailableLabel,
  emptyLabel = "Seçilebilir saat yok.",
  hoursLabel = "Saat",
  minutesLabel = "Dakika",
  confirmLabel = "Tamam",
  cancelLabel = "Vazgeç",
  min,
  max,
  step = 15,
  clearable = false,
  clearLabel = "Saati temizle",
  disabled,
  id,
  className,
  mobile,
  "aria-label": ariaLabel,
  "aria-invalid": ariaInvalid,
  ...rootProps
}: Omit<
  ComponentProps<"div">,
  "defaultValue" | "onChange" | "children" | "id" | "placeholder" | "aria-invalid"
> & {
  "aria-invalid"?: boolean | "true" | "false";
  /** The time as "HH:mm" (24-hour), or null for none. Leave out for an uncontrolled field. */
  value?: string | null;
  defaultValue?: string | null;
  onValueChange?: (value: string | null) => void;
  /**
   * A text input ("SS:DD") instead of the field button; the list opens from
   * its clock icon (or Alt+↓). A complete, allowed time applies at once;
   * anything else marks the field invalid and keeps the value. Any minute
   * may be typed, whatever `step` is.
   */
  editable?: boolean;
  placeholder?: string;
  /** Title of the phone sheet and name of the dropdown. */
  sheetTitle?: string;
  /** Name of the clock button of an editable field. */
  clockLabel?: string;
  /** Shown under an editable field holding text that is not a time. */
  invalidLabel?: string;
  /** Shown under an editable field holding a time outside min/max; derived from them by default. */
  unavailableLabel?: string;
  /** Shown when min/max leave no time to list. */
  emptyLabel?: string;
  /** Names of the hour and minute columns on phones. */
  hoursLabel?: string;
  minutesLabel?: string;
  /** Phone sheet buttons. */
  confirmLabel?: string;
  cancelLabel?: string;
  /** Earliest and latest time, "HH:mm". */
  min?: string | null;
  max?: string | null;
  /** Minutes between the listed times, from the hour (default 15). */
  step?: number;
  /** Shows an × that empties the field. */
  clearable?: boolean;
  clearLabel?: string;
  disabled?: boolean;
  id?: string;
  /** Forces the phone (true) or desktop (false) presentation. */
  mobile?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const sheet = useIsMobile(mobile);

  const [own, setOwn] = useState<string | null>(defaultValue);
  const value = valueProp === undefined ? own : valueProp;
  const minutes = value ? parseTime(value) : null;
  const setValue = (next: string | null) => {
    if (valueProp === undefined) setOwn(next);
    onValueChange?.(next);
  };

  const lo = min ? parseTime(min) : null;
  const hi = max ? parseTime(max) : null;
  const allowed = (t: number) => (lo == null || t >= lo) && (hi == null || t <= hi);
  const options = useMemo(
    () => timeOptions({ min: lo ?? undefined, max: hi ?? undefined, step, include: minutes }),
    [lo, hi, step, minutes],
  );
  const unavailable =
    unavailableLabel ??
    (lo != null && hi != null
      ? `${formatTime(lo)} – ${formatTime(hi)} arasında bir saat yazın.`
      : lo != null
        ? `${formatTime(lo)} veya daha geç bir saat yazın.`
        : hi != null
          ? `${formatTime(hi)} veya daha erken bir saat yazın.`
          : "Bu saat seçilemez.");

  // Editable: the typed text, and why it cannot be applied (if it cannot).
  const [text, setText] = useState(() => (minutes != null ? formatTime(minutes) : ""));
  const [problem, setProblem] = useState<"format" | "unavailable" | null>(null);
  const typing = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const caret = useRef<number | null>(null);
  const messageId = useId();
  // Bumped when an empty field is committed, so the text follows a parent that keeps its value.
  const [revision, setRevision] = useState(0);
  // biome-ignore lint/correctness/useExhaustiveDependencies: revision re-runs the sync on purpose.
  useEffect(() => {
    if (typing.current) return;
    setText(minutes != null ? formatTime(minutes) : "");
    setProblem(null);
  }, [minutes, revision]);
  // Keeps the caret where it was when a character is removed mid-text.
  useLayoutEffect(() => {
    if (caret.current === null) return;
    inputRef.current?.setSelectionRange(caret.current, caret.current);
    caret.current = null;
  });
  const committed = minutes != null ? formatTime(minutes) : "";
  const commit = (t: string) => {
    if (!t) {
      setProblem(null);
      if (minutes != null) setValue(null);
      setRevision((r) => r + 1);
      return;
    }
    // A half-typed minute ("09:3") is not read as 09:03.
    const m = /[:.,\s]\d$/.test(t.trim()) ? null : parseTime(t);
    if (m == null || !allowed(m)) {
      setProblem(m == null ? "format" : "unavailable");
      return;
    }
    setProblem(null);
    setText(formatTime(m));
    if (m !== minutes) setValue(formatTime(m));
  };

  const onType = (e: ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    const at = e.target.selectionStart ?? raw.length;
    // The mask (colon, padding) works at the end; mid-text edits are only
    // cleaned, so the caret stays and the time is read on Enter or blur.
    const next = at >= raw.length ? maskTimeInput(raw) : raw.replace(/[^\d:]/g, "").slice(0, 5);
    if (at < raw.length && next !== raw) caret.current = Math.max(0, at - (raw.length - next.length));
    setText(next);
    if (next.length === 5) commit(next);
    else setProblem(null);
  };

  const choose = (m: number | null) => {
    setValue(m == null ? null : formatTime(m));
    setText(m == null ? "" : formatTime(m));
    setProblem(null);
    setOpen(false);
  };

  const externalInvalid = ariaInvalid === true || ariaInvalid === "true";
  const input = editable ? (
    <input
      ref={inputRef}
      id={id}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      enterKeyHint="done"
      maxLength={5}
      placeholder={placeholder}
      value={text}
      disabled={disabled}
      aria-label={ariaLabel}
      aria-invalid={!!problem || externalInvalid || undefined}
      aria-describedby={problem ? messageId : undefined}
      onFocus={() => {
        typing.current = true;
      }}
      onBlur={(e) => {
        typing.current = false;
        // Not while the focus moves to the list (its button or Alt+↓).
        const to = e.relatedTarget as HTMLElement | null;
        if (open || to?.closest("[data-slot=time-field]")) return;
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
        clearable && minutes != null && "pr-11 md:pr-9",
      )}
    />
  ) : undefined;

  const field = (
    <TimeField
      open={open}
      onOpenChange={setOpen}
      text={minutes != null ? formatTime(minutes) : null}
      placeholder={placeholder}
      sheetTitle={sheetTitle}
      onClear={clearable && minutes != null && !disabled ? () => choose(null) : undefined}
      clearLabel={clearLabel}
      disabled={disabled}
      id={id}
      className={editable ? undefined : className}
      rootProps={editable ? undefined : rootProps}
      ariaLabel={ariaLabel}
      ariaInvalid={ariaInvalid}
      sheet={sheet}
      input={input}
      inputRef={inputRef}
      invalid={!!problem || externalInvalid}
      clockLabel={clockLabel}
    >
      {sheet ? (
        <TimeSheetBody
          options={options}
          value={minutes}
          hoursLabel={hoursLabel}
          minutesLabel={minutesLabel}
          confirmLabel={confirmLabel}
          cancelLabel={cancelLabel}
          emptyLabel={emptyLabel}
          onApply={choose}
          onCancel={() => setOpen(false)}
        />
      ) : (
        <TimeList
          options={options}
          selected={minutes}
          label={sheetTitle}
          emptyLabel={emptyLabel}
          onPick={choose}
        />
      )}
    </TimeField>
  );
  if (!editable) return field;
  return (
    <div data-slot="time-picker" {...rootProps} className={cn("grid w-full min-w-0 gap-1.5", className)}>
      {field}
      {problem ? (
        <p id={messageId} role="alert" className="text-destructive text-xs">
          {problem === "format" ? invalidLabel : unavailable}
        </p>
      ) : null}
    </div>
  );
}
