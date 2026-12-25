import { ClockIcon } from "lucide-react";
import {
  type ComponentProps,
  type KeyboardEvent,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { formatTime, maskTimeInput, nearestTime, parseTime, timeOfDay, timeOptions } from "../lib/time";
import { type TypedProblem, useTypedValue } from "../lib/typed-value";
import { useIsMobile } from "../lib/use-mobile";
import { ariaOn, cn, idRefs } from "../lib/utils";
import { Button } from "../ui/button";
import { PickerField, pickerInputClass } from "./picker-field";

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

/** The dropdown: one scrolling list of times, arrow keys move, Enter picks, Tab leaves (`leaveOnTab`). */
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
    const step = steps[e.key];
    let next: number;
    if (step !== undefined) next = active + step;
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
    const item = items[index];
    if (item === undefined) return;
    onPick(item);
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
  onValidityChange,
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
  "aria-describedby": ariaDescribedby,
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
   * its clock icon (or Alt+↓). A complete, allowed time applies at once. A text
   * that says none marks the field invalid and keeps the value, and the form
   * around the field is not sent with it. Any minute may be typed, whatever
   * `step` is.
   */
  editable?: boolean;
  /** Told why the text of an editable field is no time, and null once it is one again: for what is not a form. */
  onValidityChange?: (problem: TypedProblem | null) => void;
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

  // Editable: what is typed, and why it is no time (if it is none).
  const messageId = useId();
  const typed = useTypedValue({
    value: minutes,
    // A half-typed minute ("09:3") is not read as 09:03.
    parse: (text) => (/[:.,\s]\d$/.test(text.trim()) ? null : parseTime(text)),
    format: formatTime,
    allowed,
    // The mask (colon, padding) works at the end; an edit in the middle is only
    // cleaned, so the caret stays and the time is read on Enter or blur.
    shape: (text, atEnd) => (atEnd ? maskTimeInput(text) : text.replace(/[^\d:]/g, "").slice(0, 5)),
    length: 5,
    locked: !editable || disabled,
    onValueChange: (m) => setValue(m === null ? null : formatTime(m)),
    onValidityChange,
  });

  const choose = (m: number | null) => {
    typed.show(m);
    if (m !== null || minutes !== null) setValue(m === null ? null : formatTime(m));
    setOpen(false);
  };
  // Also for a text that says no time: the × is the way out of it for a finger.
  const clears = clearable && !disabled && (minutes !== null || typed.problem !== null);

  const externalInvalid = ariaOn(ariaInvalid);
  const input = editable ? (
    <input
      {...typed.inputProps}
      id={id}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      enterKeyHint="done"
      maxLength={5}
      placeholder={placeholder}
      disabled={disabled}
      aria-label={ariaLabel}
      aria-invalid={!!typed.problem || externalInvalid || undefined}
      aria-describedby={idRefs(typed.problem && messageId, ariaDescribedby)}
      onKeyDown={(e) => {
        typed.inputProps.onKeyDown(e);
        if (e.key !== "ArrowDown" || !e.altKey) return;
        e.preventDefault();
        setOpen(true);
      }}
      className={cn(pickerInputClass, clears && "pr-11 md:pr-9")}
    />
  ) : undefined;

  const field = (
    <PickerField
      slot="time-field"
      icon={ClockIcon}
      open={open}
      onOpenChange={setOpen}
      text={minutes != null ? formatTime(minutes) : null}
      placeholder={placeholder}
      sheetTitle={sheetTitle}
      onClear={clears ? () => choose(null) : undefined}
      clearLabel={clearLabel}
      disabled={disabled}
      id={id}
      className={editable ? undefined : className}
      // Not while the focus moves to the list.
      rootProps={editable ? { onBlur: open ? undefined : typed.onBlur } : rootProps}
      onLeave={typed.leave}
      leaveOnTab
      ariaLabel={ariaLabel}
      ariaInvalid={ariaInvalid}
      ariaDescribedby={ariaDescribedby}
      sheet={sheet}
      input={input}
      inputRef={typed.inputRef}
      invalid={!!typed.problem || externalInvalid}
      iconLabel={clockLabel}
      sheetProps={{ showCancel: false }}
      popoverProps={{ className: "w-(--radix-popover-trigger-width) min-w-28", "aria-label": sheetTitle }}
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
    </PickerField>
  );
  if (!editable) return field;
  return (
    <div data-slot="time-picker" {...rootProps} className={cn("grid w-full min-w-0 gap-1.5", className)}>
      {field}
      {typed.problem ? (
        <p id={messageId} role="alert" className="text-destructive text-xs">
          {typed.problem === "format" ? invalidLabel : unavailable}
        </p>
      ) : null}
    </div>
  );
}
