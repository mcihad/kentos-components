import { ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import {
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  addDays,
  addMonths,
  compareDays,
  type DateRange,
  formatDayLong,
  formatMonth,
  formatMonthYear,
  isBetween,
  isSameDay,
  isSameMonth,
  monthGrid,
  startOfDay,
  startOfMonth,
  startOfWeek,
  today,
  weekdayNames,
} from "../lib/date";
import { cn } from "../lib/utils";

/*
 * A month calendar in Turkish, weeks starting on Monday. Picks one day
 * (mode="single") or a range (mode="range": the first click sets the start,
 * the second the end, with a preview while pointing). Fully keyboard driven
 * with a roving focus: arrows move by day and week, Home/End to the week's ends,
 * Page Up/Down by month (with Shift by year), Enter or Space picks.
 *
 * The caption is two buttons: the month opens a month grid, the year a
 * scrolling year grid (year → month → day in three taps, for birth dates).
 * On touch screens a sideways swipe over the days changes the month.
 *
 *   <Calendar value={day} onValueChange={setDay} />
 *   <Calendar mode="range" value={range} onValueChange={setRange} numberOfMonths={2} />
 */

type CalendarBase = {
  /** First month shown; controlled. Defaults to the selection's month or today. */
  month?: Date;
  onMonthChange?: (month: Date) => void;
  /** Months side by side (2 for ranges on wide screens). */
  numberOfMonths?: 1 | 2;
  /** Also bound the year list (otherwise 100 years back, 30 ahead). */
  min?: Date | null;
  max?: Date | null;
  /** Days that cannot be picked besides those outside min/max. */
  isDisabled?: (day: Date) => boolean;
  /** Focuses the selected (or today's) day on mount. */
  autoFocus?: boolean;
  className?: string;
};

export type CalendarProps = CalendarBase &
  (
    | { mode?: "single"; value: Date | null; onValueChange: (day: Date) => void }
    | {
        mode: "range";
        value: DateRange;
        onValueChange: (range: DateRange) => void;
        /** Longest range in days; further days are disabled while the end is chosen. */
        maxDays?: number;
      }
  );

type View = "days" | "months" | "years";

const weekdays = weekdayNames();
const weekdaysLong = weekdayNames(true);

// A horizontal swipe longer than this (px), and mostly sideways, turns the month.
const swipeDistance = 48;

/** A Turkish month calendar for one day or a range, with month and year pickers. */
export function Calendar(props: CalendarProps) {
  const { numberOfMonths = 1, min, max, isDisabled, autoFocus, className } = props;
  const range = props.mode === "range" ? props.value : null;
  const single = props.mode === "range" ? null : props.value;
  const anchor = single ?? range?.from ?? range?.to ?? null;

  const [ownMonth, setOwnMonth] = useState(() => startOfMonth(anchor ?? clampToBounds(today(), min, max)));
  const month = props.month ? startOfMonth(props.month) : ownMonth;
  const [slide, setSlide] = useState<-1 | 0 | 1>(0);
  const setMonth = (m: Date) => {
    const first = clampMonth(startOfMonth(m), min, max, numberOfMonths);
    setSlide(compareDays(first, month) > 0 ? 1 : compareDays(first, month) < 0 ? -1 : 0);
    setOwnMonth(first);
    props.onMonthChange?.(first);
  };

  const [focused, setFocused] = useState(() => anchor ?? clampToBounds(today(), min, max));
  const [hover, setHover] = useState<Date | null>(null);
  const [view, setView] = useState<View>("days");
  const root = useRef<HTMLDivElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const moveFocus = useRef(false);
  const focusView = useRef(false);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  // When the last swipe ended; the click that may follow it picks nothing.
  const swipedAt = useRef(Number.NEGATIVE_INFINITY);

  const changeView = (next: View) => {
    // Keep the focus in the calendar when the focused cell disappears.
    focusView.current = !!root.current?.contains(document.activeElement);
    setSlide(0);
    setView(next);
  };

  // After keyboard navigation, focus follows the roving day.
  useEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    grid.current?.querySelector<HTMLButtonElement>(`[data-day="${key(focused)}"]`)?.focus();
  });

  // A new view: centre the current year, then move the focus into the view.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const list = el.querySelector<HTMLElement>("[data-slot=calendar-years]");
    const current = list?.querySelector<HTMLElement>('[tabindex="0"]');
    if (list && current) list.scrollTop = current.offsetTop - (list.clientHeight - current.offsetHeight) / 2;
    if (!focusView.current) return;
    focusView.current = false;
    const cell = view === "days" ? grid.current?.querySelector('[tabindex="0"]') : current;
    (cell ?? el.querySelector<HTMLElement>('[data-slot=calendar-months] [tabindex="0"]'))
      ?.closest<HTMLElement>("button")
      ?.focus({ preventScroll: true });
  }, [view]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: only on mount.
  useEffect(() => {
    if (autoFocus) grid.current?.querySelector<HTMLButtonElement>('button[tabindex="0"]')?.focus();
  }, []);

  const lastMonth = addMonths(month, numberOfMonths - 1);
  const maxDays = props.mode === "range" ? props.maxDays : undefined;
  const picking = range?.from && !range.to ? range.from : null;

  const disabled = (d: Date) => {
    if (min && compareDays(d, min) < 0) return true;
    if (max && compareDays(d, max) > 0) return true;
    if (picking && maxDays && Math.abs(compareDays(d, picking)) / 86_400_000 >= maxDays) return true;
    return isDisabled?.(d) ?? false;
  };

  const pick = (d: Date) => {
    if (performance.now() - swipedAt.current < 400 || disabled(d)) return;
    setFocused(d);
    if (props.mode === "range") {
      const { from, to } = props.value;
      if (!from || to) props.onValueChange({ from: d, to: null });
      else if (compareDays(d, from) < 0) props.onValueChange({ from: d, to: from });
      else props.onValueChange({ from, to: d });
    } else {
      props.onValueChange(d);
    }
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    // Alt/Ctrl/Cmd + arrows belong to the browser (back, forward, …).
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    let target = stepFor(e.key, e.shiftKey, focused);
    if (!target) return;
    e.preventDefault();
    // Arrows walk over unpickable days (weekends, beyond maxDays) to the next pickable one.
    for (let i = 0; e.key.startsWith("Arrow") && disabled(target) && i < 62; i++) {
      const further = stepFor(e.key, false, target);
      if (!further || (min && compareDays(further, min) < 0) || (max && compareDays(further, max) > 0)) break;
      target = further;
    }
    if (e.key.startsWith("Arrow") && disabled(target)) return;
    const next = clampToBounds(target, min, max);
    setFocused(next);
    if (props.mode === "range" && picking) setHover(next);
    if (compareDays(next, month) < 0) setMonth(next);
    else if (compareDays(next, addMonths(lastMonth, 1)) >= 0)
      setMonth(addMonths(next, -(numberOfMonths - 1)));
    moveFocus.current = true;
  };

  const canPrev = !min || compareDays(month, startOfMonth(min)) > 0;
  const canNext = !max || compareDays(lastMonth, startOfMonth(max)) < 0;

  // Touch: a sideways swipe over the days turns the month (the buttons do too).
  const onSwipeStart = (e: PointerEvent<HTMLDivElement>) => {
    swipe.current = e.pointerType === "mouse" ? null : { x: e.clientX, y: e.clientY };
  };
  const onSwipeEnd = (e: PointerEvent<HTMLDivElement>) => {
    const start = swipe.current;
    swipe.current = null;
    if (!start) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (Math.abs(dx) < swipeDistance || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    // The lifted finger must not also pick the day under it.
    swipedAt.current = performance.now();
    if (dx < 0 && canNext) setMonth(addMonths(month, 1));
    if (dx > 0 && canPrev) setMonth(addMonths(month, -1));
  };

  // The range drawn: the chosen one, or the start and the pointed day while picking.
  const drawn = useMemo(() => {
    if (!range?.from) return null;
    const end = range.to ?? hover;
    if (!end) return { from: range.from, to: range.from };
    return compareDays(end, range.from) < 0 ? { from: end, to: range.from } : { from: range.from, to: end };
  }, [range?.from, range?.to, hover]);

  // The roving tab stop must be a visible day.
  const tabDay =
    compareDays(focused, month) >= 0 && compareDays(focused, addMonths(lastMonth, 1)) < 0 ? focused : month;

  const year = month.getFullYear();
  const thisYear = today().getFullYear();
  const firstYear = Math.min(min?.getFullYear() ?? thisYear - 100, year);
  const lastYear = Math.max(max?.getFullYear() ?? thisYear + 30, year);
  const monthLabel =
    numberOfMonths === 2 ? `${formatMonth(month)} – ${formatMonth(lastMonth)}` : formatMonth(month);
  const yearLabel =
    lastMonth.getFullYear() !== year && view === "days"
      ? `${year} – ${lastMonth.getFullYear()}`
      : String(year);

  const header = (
    <div className="flex items-center justify-between gap-1 px-0.5 pb-2">
      <NavButton
        label={view === "months" ? "Önceki yıl" : "Önceki ay"}
        hidden={view === "years"}
        disabled={view === "months" ? !!min && year <= min.getFullYear() : !canPrev}
        onClick={() => setMonth(addMonths(month, view === "months" ? -12 : -1))}
      >
        <ChevronLeftIcon />
      </NavButton>
      <div className="flex min-w-0 items-center">
        <CaptionButton
          label={`${monthLabel}, ay seç`}
          open={view === "months"}
          onClick={() => changeView(view === "months" ? "days" : "months")}
        >
          {monthLabel}
        </CaptionButton>
        <CaptionButton
          label={`${yearLabel}, yıl seç`}
          open={view === "years"}
          onClick={() => changeView(view === "years" ? "days" : "years")}
        >
          {yearLabel}
        </CaptionButton>
        <span aria-live="polite" className="sr-only">
          {numberOfMonths === 2
            ? `${formatMonthYear(month)} – ${formatMonthYear(lastMonth)}`
            : formatMonthYear(month)}
        </span>
      </div>
      <NavButton
        label={view === "months" ? "Sonraki yıl" : "Sonraki ay"}
        hidden={view === "years"}
        disabled={view === "months" ? !!max && year >= max.getFullYear() : !canNext}
        onClick={() => setMonth(addMonths(month, view === "months" ? 12 : 1))}
      >
        <ChevronRightIcon />
      </NavButton>
    </div>
  );

  const days = (
    // biome-ignore lint/a11y/noStaticElementInteractions: keydown is delegated from the day buttons; the swipe has buttons.
    <div
      ref={grid}
      onKeyDown={onKeyDown}
      onPointerDown={onSwipeStart}
      onPointerUp={onSwipeEnd}
      onPointerCancel={() => {
        swipe.current = null;
      }}
      // Hidden, not removed, under the month and year views: the size stays.
      className={cn("flex touch-pan-y flex-col gap-4 sm:flex-row sm:gap-6", view !== "days" && "invisible")}
    >
      {Array.from({ length: numberOfMonths }, (_, i) => {
        const shown = addMonths(month, i);
        return (
          <table
            key={key(shown)}
            aria-label={formatMonthYear(shown)}
            className={cn(
              "border-separate border-spacing-y-0.5",
              slide !== 0 && "animate-in fade-in-0 duration-(--duration-base) motion-reduce:animate-none",
              slide === 1 && "slide-in-from-right-3",
              slide === -1 && "slide-in-from-left-3",
            )}
            onPointerLeave={() => setHover(null)}
          >
            {numberOfMonths === 2 ? (
              <caption className="pb-1.5 font-medium text-muted-foreground text-xs capitalize">
                {formatMonthYear(shown)}
              </caption>
            ) : null}
            <thead>
              <tr>
                {weekdays.map((w, wi) => (
                  <th
                    key={w}
                    scope="col"
                    abbr={weekdaysLong[wi]}
                    className="size-10 p-0 text-center font-medium text-subtle text-xs md:size-9"
                  >
                    {w}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {chunk(monthGrid(shown), 7).map((week) => (
                <tr key={key(week[0] ?? shown)}>
                  {week.map((d) => {
                    const outside = !isSameMonth(d, shown);
                    if (outside && numberOfMonths === 2) return <td key={key(d)} className="p-0" />;
                    const off = disabled(d);
                    const isToday = isSameDay(d, today());
                    const selected = single
                      ? isSameDay(d, single)
                      : !!drawn && (isSameDay(d, drawn.from) || isSameDay(d, drawn.to));
                    const inside = !!drawn && !selected && isBetween(d, drawn.from, drawn.to);
                    const isStart = !!drawn && isSameDay(d, drawn.from) && !isSameDay(drawn.from, drawn.to);
                    const isEnd = !!drawn && isSameDay(d, drawn.to) && !isSameDay(drawn.from, drawn.to);
                    return (
                      <td
                        key={key(d)}
                        className={cn(
                          "p-0",
                          (inside || isStart || isEnd) && "bg-(--surface-brand-subtle)",
                          isStart && "rounded-l-md",
                          isEnd && "rounded-r-md",
                          inside && "first:rounded-l-md last:rounded-r-md",
                        )}
                      >
                        <button
                          type="button"
                          data-day={key(d)}
                          tabIndex={isSameDay(d, tabDay) ? 0 : -1}
                          disabled={off}
                          aria-label={`${formatDayLong(d)}${isToday ? ", bugün" : ""}${inside ? ", aralıkta" : ""}`}
                          aria-pressed={selected}
                          aria-current={isToday ? "date" : undefined}
                          onClick={() => pick(d)}
                          onFocus={() => setFocused(d)}
                          onPointerEnter={() => picking && setHover(d)}
                          className={cn(
                            "relative grid size-10 place-items-center rounded-md text-sm tabular outline-none transition-colors duration-(--duration-fast) md:size-9",
                            "hover:bg-(--surface-hover) focus-visible:shadow-(--focus-shadow) disabled:pointer-events-none disabled:text-subtle disabled:line-through disabled:decoration-(--border-strong)",
                            outside && "text-subtle",
                            inside && "hover:bg-(--surface-selected)",
                            isToday && !selected && "font-semibold text-(--text-brand)",
                            selected &&
                              "bg-(--brand-bg) font-semibold text-(--brand-fg) hover:bg-(--brand-bg-hover)",
                          )}
                        >
                          {d.getDate()}
                          {isToday ? (
                            <span
                              aria-hidden
                              className={cn(
                                "absolute bottom-1 size-1 rounded-full",
                                selected ? "bg-(--brand-fg)" : "bg-(--text-brand)",
                              )}
                            />
                          ) : null}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        );
      })}
    </div>
  );

  const now = today();
  return (
    <div ref={root} data-slot="calendar" className={cn("w-fit p-3", className)}>
      {header}
      <div className="relative">
        {days}
        {view === "months" ? (
          <PickerGrid
            key={year}
            slot="calendar-months"
            label="Ay seçin"
            className="grid-cols-[repeat(auto-fill,minmax(4.5rem,1fr))] content-center"
            cells={Array.from({ length: 12 }, (_, i) => {
              const m = new Date(year, i, 1);
              return {
                id: String(i),
                label: formatMonth(m, true),
                name: formatMonthYear(m),
                selected: !!anchor && isSameMonth(m, anchor),
                current: isSameMonth(m, now),
                disabled:
                  (!!min && compareDays(addMonths(m, 1), startOfMonth(min)) <= 0) ||
                  (!!max && compareDays(m, max) > 0),
              };
            })}
            start={month.getMonth()}
            onPick={(i) => {
              const m = new Date(year, i, 1);
              setMonth(m);
              setFocused(clampToBounds(new Date(year, i, Math.min(focused.getDate(), 28)), min, max));
              changeView("days");
            }}
          />
        ) : null}
        {view === "years" ? (
          <PickerGrid
            slot="calendar-years"
            label="Yıl seçin"
            className="grid-cols-[repeat(auto-fill,minmax(3.5rem,1fr))] content-start overflow-y-auto overscroll-contain"
            cells={Array.from({ length: lastYear - firstYear + 1 }, (_, i) => {
              const y = firstYear + i;
              return {
                id: String(y),
                label: String(y),
                name: String(y),
                selected: anchor?.getFullYear() === y,
                current: y === thisYear,
                disabled: false,
              };
            })}
            start={year - firstYear}
            onPick={(i) => {
              setMonth(new Date(firstYear + i, month.getMonth(), 1));
              changeView("months");
            }}
          />
        ) : null}
      </div>
    </div>
  );
}

type Cell = {
  id: string;
  label: string;
  name: string;
  selected: boolean;
  current: boolean;
  disabled: boolean;
};

/** Months or years as a grid of buttons over the days, with arrow keys. */
function PickerGrid({
  slot,
  label,
  cells,
  start,
  onPick,
  className,
}: {
  slot: string;
  label: string;
  cells: Cell[];
  start: number;
  onPick: (index: number) => void;
  className?: string;
}) {
  const [cursor, setCursor] = useState(start);
  const ref = useRef<HTMLDivElement>(null);
  // The tab stop: the cursor, else the start, else the first pickable cell.
  const pickable = (i: number) => !!cells[i] && !cells[i].disabled;
  const stop = pickable(cursor) ? cursor : pickable(start) ? start : cells.findIndex((c) => !c.disabled);
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el) return;
    const cols = getComputedStyle(el).gridTemplateColumns.split(" ").length || 1;
    let next = gridStep(e.key, stop, cells.length, cols);
    if (next === null) return;
    e.preventDefault();
    // Skip unpickable cells in the direction of travel.
    const dir = next < stop ? -1 : 1;
    while (cells[next]?.disabled && next + dir >= 0 && next + dir < cells.length) next += dir;
    if (cells[next]?.disabled) return;
    setCursor(next);
    el.querySelectorAll<HTMLButtonElement>("button")[next]?.focus();
  };
  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset would add form semantics to a grid of buttons.
    <div
      ref={ref}
      role="group"
      aria-label={label}
      data-slot={slot}
      onKeyDown={onKeyDown}
      className={cn("absolute inset-0 grid gap-1.5 p-1", className)}
    >
      {cells.map((c, i) => (
        <button
          key={c.id}
          type="button"
          tabIndex={i === stop ? 0 : -1}
          disabled={c.disabled}
          aria-label={c.name}
          aria-pressed={c.selected}
          onClick={() => onPick(i)}
          className={cn(
            "h-10 rounded-md text-sm capitalize tabular outline-none transition-colors duration-(--duration-fast) hover:bg-(--surface-hover) focus-visible:shadow-(--focus-shadow) disabled:pointer-events-none disabled:opacity-40",
            c.current && "font-semibold text-(--text-brand)",
            c.selected && "bg-(--brand-bg) font-semibold text-(--brand-fg) hover:bg-(--brand-bg-hover)",
          )}
        >
          {c.label}
        </button>
      ))}
    </div>
  );
}

function CaptionButton({
  label,
  open,
  onClick,
  children,
}: {
  label: string;
  open: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={open}
      onClick={onClick}
      className={cn(
        "flex h-10 min-w-0 items-center gap-1 rounded-md px-2 font-semibold text-sm text-strong capitalize outline-none transition-colors duration-(--duration-fast) hover:bg-(--surface-hover) focus-visible:shadow-(--focus-shadow) md:h-8",
        open && "bg-(--surface-selected) text-(--text-brand) hover:bg-(--surface-selected)",
      )}
    >
      <span className="truncate">{children}</span>
      <ChevronDownIcon
        aria-hidden
        className={cn(
          "size-3.5 shrink-0 text-muted-foreground transition-transform duration-(--duration-fast)",
          open && "rotate-180 text-current",
        )}
      />
    </button>
  );
}

function NavButton({
  label,
  disabled,
  hidden,
  onClick,
  children,
}: {
  label: string;
  disabled?: boolean;
  hidden?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled || hidden}
      aria-hidden={hidden || undefined}
      onClick={onClick}
      className={cn(
        "grid size-10 shrink-0 place-items-center rounded-md text-muted-foreground outline-none transition-colors duration-(--duration-fast) hover:bg-(--surface-hover) hover:text-foreground focus-visible:shadow-(--focus-shadow) disabled:pointer-events-none disabled:opacity-40 md:size-8 [&>svg]:size-4",
        hidden && "invisible",
      )}
    >
      {children}
    </button>
  );
}

/** Where a key moves the cursor in a grid of `count` cells, `cols` wide; null for other keys. */
function gridStep(key: string, i: number, count: number, cols: number): number | null {
  const to = (n: number) => Math.min(count - 1, Math.max(0, n));
  switch (key) {
    case "ArrowLeft":
      return to(i - 1);
    case "ArrowRight":
      return to(i + 1);
    case "ArrowUp":
      return to(i - cols);
    case "ArrowDown":
      return to(i + cols);
    case "Home":
      return 0;
    case "End":
      return count - 1;
    case "PageUp":
      return to(i - cols * 3);
    case "PageDown":
      return to(i + cols * 3);
    default:
      return null;
  }
}

/** Where a navigation key moves the focused day, or null for other keys. */
function stepFor(key: string, shift: boolean, from: Date): Date | null {
  switch (key) {
    case "ArrowLeft":
      return addDays(from, -1);
    case "ArrowRight":
      return addDays(from, 1);
    case "ArrowUp":
      return addDays(from, -7);
    case "ArrowDown":
      return addDays(from, 7);
    case "Home":
      return startOfWeek(from);
    case "End":
      return addDays(startOfWeek(from), 6);
    case "PageUp":
      return addMonths(from, shift ? -12 : -1);
    case "PageDown":
      return addMonths(from, shift ? 12 : 1);
    default:
      return null;
  }
}

function clampToBounds(d: Date, min?: Date | null, max?: Date | null): Date {
  if (min && compareDays(d, min) < 0) return startOfDay(min);
  if (max && compareDays(d, max) > 0) return startOfDay(max);
  return startOfDay(d);
}

/** The first shown month, kept so that the shown months stay within min and max. */
function clampMonth(m: Date, min?: Date | null, max?: Date | null, shown = 1): Date {
  const last = max ? addMonths(startOfMonth(max), -(shown - 1)) : null;
  if (last && compareDays(m, last) > 0)
    return min && compareDays(last, startOfMonth(min)) < 0 ? startOfMonth(min) : last;
  if (min && compareDays(m, startOfMonth(min)) < 0) return startOfMonth(min);
  return m;
}

function key(d: Date): string {
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}
