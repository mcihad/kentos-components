import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import {
  type ComponentProps,
  type KeyboardEvent,
  type PointerEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { addDays, formatDayLong, isSameDay, startOfDay, weekdayNames } from "../lib/date";
import {
  clipToGrid,
  daySlots,
  eventLabel as defaultEventLabel,
  formatTimeSpan,
  type GridHours,
  gridHours,
  gridMinutes,
  layoutDay,
  moveSlotFocus,
  nowMinutes,
  overlapsAny,
  type PlacedItem,
  type Slot,
  type SlotPosition,
  scheduleTitle,
  shiftDate,
  swipeDirection,
  touchesDay,
  weekDays,
} from "../lib/schedule";
import { formatTime } from "../lib/time";
import { useIsMobile } from "../lib/use-mobile";
import { cn } from "../lib/utils";
import { Button } from "../ui/button";
import { useNow } from "./relative-time";
import { Segmented } from "./segmented";

/*
 * Day and week views of events on an hour grid, for appointments and room
 * bookings (the month view is `Calendar`). Overlapping events sit side by
 * side (lib/schedule: `layoutDay`), a red line marks the time now on today,
 * empty slots can be booked (`onSlotClick`), `unavailable` ranges are drawn
 * hatched and cannot be booked.
 *
 * Phones show one day: the week view becomes the day view with a strip of
 * the week's seven days to pick from, and a swipe sideways changes the day
 * (the strip's day buttons do the same, M9). The grid scrolls inside the component with
 * the hour labels (and, on desktop, the weekday names) pinned. Slots are at
 * least 40px tall on phones and coarse pointers (`--touch-min`).
 *
 * Keyboard: events are buttons in time order; the slots are one tab stop and
 * the arrow keys, Home, End and Page Up/Down move among them.
 *
 *   <ScheduleView events={events} onEventClick={open} onSlotClick={(start, end) => book(start, end)} />
 */

/** The two views. */
export type ScheduleViewMode = "day" | "week";

/** The colour of an event: brand by default, or a status. */
export type ScheduleTone = "default" | "neutral" | "info" | "success" | "warning" | "danger";

/** One appointment or booking. */
export type ScheduleEvent = {
  id: string | number;
  start: Date;
  end: Date;
  title: string;
  /** A second line (who, which room). */
  subtitle?: string;
  tone?: ScheduleTone;
};

/** A time that cannot be booked (lunch, a closed room): drawn hatched, its slots are not offered. */
export type ScheduleUnavailable = { start: Date; end: Date };

/** The texts of the schedule (Turkish by default); pass only what you change. */
export type ScheduleLabels = {
  today: string;
  previousDay: string;
  nextDay: string;
  previousWeek: string;
  nextWeek: string;
  /** Name of the Gün / Hafta switch. */
  view: string;
  day: string;
  week: string;
  /** Name of the strip of days on phones. */
  days: string;
  /** The name of an empty slot's button. */
  slot: (slot: Slot) => string;
  /** The name of a slot that cannot be booked. */
  unavailableSlot: (slot: Slot) => string;
  /** Added to a strip day's name: "3 randevu". */
  eventCount: (count: number) => string;
};

const defaultLabels: ScheduleLabels = {
  today: "Bugün",
  previousDay: "Önceki gün",
  nextDay: "Sonraki gün",
  previousWeek: "Önceki hafta",
  nextWeek: "Sonraki hafta",
  view: "Görünüm",
  day: "Gün",
  week: "Hafta",
  days: "Haftanın günleri",
  slot: (slot) => `${formatDayLong(slot.start)}, ${formatTimeSpan(slot)}, boş`,
  unavailableSlot: (slot) => `${formatDayLong(slot.start)}, ${formatTimeSpan(slot)}, müsait değil`,
  eventCount: (count) => `${count} randevu`,
};

const toneClass: Record<ScheduleTone, string> = {
  default: "border-l-primary bg-(--surface-brand-subtle) text-strong",
  neutral: "border-l-(--status-neutral-solid) bg-(--status-neutral-bg) text-(--status-neutral-fg)",
  info: "border-l-(--status-info-solid) bg-(--status-info-bg) text-(--status-info-fg)",
  success: "border-l-(--status-success-solid) bg-(--status-success-bg) text-(--status-success-fg)",
  warning: "border-l-(--status-warning-solid) bg-(--status-warning-bg) text-(--status-warning-fg)",
  danger: "border-l-(--status-danger-solid) bg-(--status-danger-bg) text-(--status-danger-fg)",
};

const weekdays = weekdayNames();

/** In slot heights: `calc(var(--slot-h) * n)`. */
const slots = (n: number) => `calc(var(--slot-h) * ${n})`;

function EventButton({
  placed,
  slotMinutes,
  label,
  onClick,
}: {
  placed: PlacedItem<ScheduleEvent>;
  slotMinutes: number;
  label: string;
  onClick?: (event: ScheduleEvent) => void;
}) {
  const { item: event, start, end, column, columns } = placed;
  // Shorter than a slot and a half: one line, or the text would not fit.
  const compact = end - start < slotMinutes * 1.5;
  // A title takes two lines only where they fit: a tall, full-width block.
  // Elsewhere it is one line, so the time and subtitle never overlap it.
  const roomy = end - start >= slotMinutes * 3 && columns === 1;
  const tone = toneClass[event.tone ?? "default"];
  return (
    <button
      type="button"
      data-slot="schedule-event"
      data-tone={event.tone ?? "default"}
      aria-label={label}
      onClick={() => onClick?.(event)}
      style={{
        top: `calc(${slots(start / slotMinutes)} + 1px)`,
        height: `calc(${slots((end - start) / slotMinutes)} - 2px)`,
        left: `calc(${(column / columns) * 100}% + 2px)`,
        width: `calc(${100 / columns}% - 4px)`,
      }}
      className={cn(
        "absolute z-10 flex min-w-0 flex-col overflow-hidden rounded-md border-l-4 px-2 py-1 text-left text-xs leading-snug outline-none transition-[filter] duration-(--duration-fast) hover:brightness-95 focus-visible:z-20 focus-visible:shadow-(--focus-shadow)",
        compact && "justify-center",
        tone,
      )}
    >
      {compact ? (
        <span className="truncate font-semibold">{event.title}</span>
      ) : (
        <>
          <span className="tabular shrink-0 truncate opacity-85">{formatTimeSpan(event)}</span>{" "}
          <span className={cn("shrink-0 font-semibold", roomy ? "line-clamp-2" : "truncate")}>
            {event.title}
          </span>
          {event.subtitle ? (
            <>
              {" "}
              <span className="shrink-0 truncate opacity-85">{event.subtitle}</span>
            </>
          ) : null}
        </>
      )}
    </button>
  );
}

/**
 * Day and week views of events on an hour grid: overlapping events side by
 * side, a now line, bookable empty slots and hatched unavailable times. On
 * phones the week is a strip of days over a one-day grid, and a swipe changes
 * the day.
 */
export function ScheduleView({
  events,
  view: viewProp,
  defaultView = "week",
  onViewChange,
  date: dateProp,
  defaultDate,
  onDateChange,
  startHour,
  endHour,
  slotMinutes = 30,
  onEventClick,
  onSlotClick,
  unavailable,
  now,
  eventLabel = defaultEventLabel,
  mobile,
  labels: labelsProp,
  className,
  ...props
}: Omit<ComponentProps<"div">, "children"> & {
  events: readonly ScheduleEvent[];
  /** Day or week; controlled. */
  view?: ScheduleViewMode;
  defaultView?: ScheduleViewMode;
  onViewChange?: (view: ScheduleViewMode) => void;
  /** Any moment of the day (or of the week, in the week view) shown; controlled. Today by default. */
  date?: Date;
  defaultDate?: Date;
  onDateChange?: (date: Date) => void;
  /** First hour of the grid (default 8). */
  startHour?: number;
  /** End of the grid (default 18). */
  endHour?: number;
  /** Length of a bookable slot in minutes (default 30); events shorter than one are drawn one slot tall. */
  slotMinutes?: number;
  onEventClick?: (event: ScheduleEvent) => void;
  /** Makes empty slots buttons; called with the slot's start and end. */
  onSlotClick?: (start: Date, end: Date) => void;
  unavailable?: readonly ScheduleUnavailable[];
  /** The time the now line shows; the clock by default. For previews and tests. */
  now?: Date;
  /** The accessible name of an event: "09:30–10:00, Nikah işlemi". */
  eventLabel?: (event: ScheduleEvent) => string;
  /** Forces the phone (true) or desktop (false) layout. */
  mobile?: boolean;
  labels?: Partial<ScheduleLabels>;
}) {
  const labels = { ...defaultLabels, ...labelsProp };
  const phone = useIsMobile(mobile);
  const [ownView, setOwnView] = useState<ScheduleViewMode>(defaultView);
  const [ownDate, setOwnDate] = useState(() => startOfDay(defaultDate ?? new Date()));
  const view = viewProp ?? ownView;
  const date = startOfDay(dateProp ?? ownDate);
  const [focusAt, setFocusAt] = useState<SlotPosition>({ day: 0, slot: 0 });
  const clock = useNow(now === undefined);
  const nowDate = now ?? new Date(clock);

  const scroller = useRef<HTMLDivElement>(null);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const swipedAt = useRef(Number.NEGATIVE_INFINITY);

  const hours: GridHours = useMemo(() => gridHours(startHour, endHour), [startHour, endHour]);
  const step = Math.max(5, Math.round(slotMinutes));
  const total = gridMinutes(hours);

  const changeView = (next: ScheduleViewMode) => {
    setOwnView(next);
    onViewChange?.(next);
  };
  const changeDate = (next: Date) => {
    const day = startOfDay(next);
    setOwnDate(day);
    onDateChange?.(day);
  };

  // The phone shows one day whatever the view; the strip is what the week view adds.
  const weekMode = view === "week";
  const dayKey = date.getTime();
  const days = useMemo(
    () => (weekMode && !phone ? weekDays(new Date(dayKey)) : [new Date(dayKey)]),
    [weekMode, phone, dayKey],
  );
  const columns = useMemo(
    () =>
      days.map((day) => ({
        day,
        slots: daySlots(day, hours, step),
        placed: layoutDay(events, day, hours, step),
        blocks: (unavailable ?? [])
          .map((range) => clipToGrid(range, day, hours))
          .filter((span) => span !== null),
      })),
    [days, events, unavailable, hours, step],
  );
  // Every column has the same slots, and there is always at least one column.
  const slotCount = columns[0]?.slots.length ?? 0;
  const rover: SlotPosition = {
    day: Math.min(focusAt.day, columns.length - 1),
    slot: Math.min(focusAt.slot, slotCount - 1),
  };

  // Open on what matters: the time now, else the first event, else the top.
  // biome-ignore lint/correctness/useExhaustiveDependencies: only when it first appears.
  useEffect(() => {
    const el = scroller.current;
    const column = el?.querySelector<HTMLElement>('[data-slot="schedule-day"]');
    if (!el || !column) return;
    const perMinute = column.getBoundingClientRect().height / total;
    const current = columns.map((c) => nowMinutes(nowDate, c.day, hours)).find((m) => m !== null);
    const first = Math.min(...columns.flatMap((c) => c.placed.map((p) => p.start)));
    const target = current ?? (Number.isFinite(first) ? first : 0);
    el.scrollTop = Math.max(0, target * perMinute - el.clientHeight / 3);
  }, []);

  const onSlotKeyDown = (e: KeyboardEvent<HTMLButtonElement>, at: SlotPosition) => {
    const next = moveSlotFocus(at, e.key, { days: columns.length, slots: slotCount });
    if (!next) return;
    e.preventDefault();
    setFocusAt(next);
    scroller.current?.querySelector<HTMLElement>(`[data-slot-key="${next.day}:${next.slot}"]`)?.focus();
  };

  // Phones: a sideways swipe changes the day. Vertical drags are the browser's (touch-action: pan-y).
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    swipe.current = phone && e.pointerType !== "mouse" ? { x: e.clientX, y: e.clientY } : null;
  };
  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    const start = swipe.current;
    swipe.current = null;
    if (!start) return;
    const direction = swipeDirection({ dx: e.clientX - start.x, dy: e.clientY - start.y });
    if (direction === 0) return;
    swipedAt.current = e.timeStamp;
    changeDate(addDays(date, direction));
  };

  const eventsOn = (day: Date) => events.filter((event) => touchesDay(event, day)).length;
  const previousLabel = weekMode ? labels.previousWeek : labels.previousDay;
  const nextLabel = weekMode ? labels.nextWeek : labels.nextDay;
  const showHeads = weekMode && !phone;
  const interactive = !!onSlotClick;

  return (
    <div
      data-slot="schedule"
      data-view={view}
      data-phone={phone || undefined}
      className={cn(
        "flex h-[min(44rem,80dvh)] min-h-0 flex-col overflow-hidden rounded-lg border bg-card",
        className,
      )}
      {...props}
    >
      <div
        data-slot="schedule-header"
        className="flex shrink-0 flex-wrap items-center gap-2 border-b p-2 md:p-3"
      >
        <p
          aria-live="polite"
          data-slot="schedule-title"
          className="min-w-0 truncate font-semibold text-md text-strong max-md:order-first max-md:basis-full md:flex-1"
        >
          {scheduleTitle(date, view)}
        </p>
        <div className="flex items-center gap-1">
          <Button variant="outline" onClick={() => changeDate(new Date())}>
            {labels.today}
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label={previousLabel}
            onClick={() => changeDate(shiftDate(date, view, -1))}
          >
            <ChevronLeftIcon />
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label={nextLabel}
            onClick={() => changeDate(shiftDate(date, view, 1))}
          >
            <ChevronRightIcon />
          </Button>
        </div>
        <Segmented<ScheduleViewMode>
          label={labels.view}
          value={view}
          onValueChange={changeView}
          options={[
            { value: "day", label: labels.day },
            { value: "week", label: labels.week },
          ]}
          className="max-md:flex-auto md:w-44"
        />
      </div>

      {phone && weekMode ? (
        // biome-ignore lint/a11y/useSemanticElements: a fieldset's intrinsic minimum width fights the 7-column grid.
        <div
          role="group"
          aria-label={labels.days}
          data-slot="schedule-strip"
          className="grid shrink-0 grid-cols-7 gap-0.5 border-b p-1"
        >
          {weekDays(date).map((day, i) => {
            const selected = isSameDay(day, date);
            const count = eventsOn(day);
            const isToday = isSameDay(day, nowDate);
            // The name starts with the visible "Pzt 7" (label in name), then says the whole day.
            const name = `${weekdays[i]} ${day.getDate()}, ${formatDayLong(day)}`;
            return (
              <button
                key={day.getTime()}
                type="button"
                aria-pressed={selected}
                aria-current={isToday ? "date" : undefined}
                aria-label={count ? `${name}, ${labels.eventCount(count)}` : name}
                onClick={() => changeDate(day)}
                className={cn(
                  "relative grid h-14 min-w-0 place-content-center justify-items-center gap-0.5 rounded-md outline-none transition-colors duration-(--duration-fast) focus-visible:shadow-(--focus-shadow)",
                  selected ? "bg-primary text-primary-foreground" : "hover:bg-(--surface-hover)",
                )}
              >
                <span className={cn("text-xs", !selected && "text-muted-foreground")}>{weekdays[i]}</span>{" "}
                <span
                  className={cn(
                    "tabular font-semibold text-sm",
                    isToday && !selected && "text-primary underline decoration-2 underline-offset-4",
                  )}
                >
                  {day.getDate()}
                </span>
                <span
                  aria-hidden
                  className={cn(
                    "size-1 rounded-full",
                    count ? (selected ? "bg-primary-foreground" : "bg-primary") : "bg-transparent",
                  )}
                />
              </button>
            );
          })}
        </div>
      ) : null}

      <div
        ref={scroller}
        data-slot="schedule-grid"
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={() => {
          swipe.current = null;
        }}
        // A swipe that ends on a slot is not a tap on it.
        onClickCapture={(e) => {
          if (e.timeStamp - swipedAt.current < 400) {
            e.stopPropagation();
            e.preventDefault();
          }
        }}
        className="relative min-h-0 flex-1 touch-pan-y overflow-auto overscroll-contain [--slot-h:max(var(--touch-min),2.5rem)] md:[--slot-h:max(var(--touch-min),2rem)]"
      >
        <div
          className="grid min-w-full"
          style={{
            gridTemplateColumns: `3.25rem repeat(${columns.length}, minmax(${phone ? "0px" : "7.5rem"}, 1fr))`,
          }}
        >
          {showHeads ? (
            <>
              <div aria-hidden className="sticky top-0 left-0 z-30 border-b bg-card" />
              {columns.map(({ day }, i) => {
                const isToday = isSameDay(day, nowDate);
                return (
                  <div
                    key={day.getTime()}
                    aria-hidden
                    data-slot="schedule-day-head"
                    className="sticky top-0 z-20 grid justify-items-center gap-0.5 border-b border-l border-(--border-subtle) bg-card py-2"
                  >
                    <span className="text-muted-foreground text-xs">{weekdays[i]}</span>
                    <span
                      className={cn(
                        "tabular grid size-8 place-items-center rounded-full font-semibold text-md",
                        isToday ? "bg-primary text-primary-foreground" : "text-strong",
                      )}
                    >
                      {day.getDate()}
                    </span>
                  </div>
                );
              })}
            </>
          ) : null}

          <div
            aria-hidden
            data-slot="schedule-hours"
            className="sticky left-0 z-10 bg-card"
            style={{ height: slots(total / step) }}
          >
            {Array.from({ length: hours.endHour - hours.startHour }, (_, i) => hours.startHour + i).map(
              (hour) => (
                <span
                  key={hour}
                  className="tabular absolute right-2 pt-0.5 text-muted-foreground text-xs"
                  style={{ top: slots(((hour - hours.startHour) * 60) / step) }}
                >
                  {formatTime(hour * 60)}
                </span>
              ),
            )}
          </div>

          {columns.map((column, di) => {
            const isToday = isSameDay(column.day, nowDate);
            const current = nowMinutes(nowDate, column.day, hours);
            return (
              // biome-ignore lint/a11y/useSemanticElements: a fieldset's intrinsic minimum width fights the grid columns.
              <div
                key={column.day.getTime()}
                role="group"
                aria-label={formatDayLong(column.day)}
                aria-current={isToday ? "date" : undefined}
                data-slot="schedule-day"
                data-today={isToday || undefined}
                className="relative border-l border-(--border-subtle) data-[today]:bg-(--surface-brand-subtle)/30"
              >
                {column.slots.map((slot, si) => {
                  const blocked = overlapsAny(slot, unavailable);
                  const fraction = (slot.end.getTime() - slot.start.getTime()) / 60000 / step;
                  const line =
                    (si * step) % 60 === 0 ? "border-(--border-default)" : "border-(--border-subtle)";
                  const style = fraction < 1 ? { height: slots(fraction) } : undefined;
                  if (!interactive) {
                    return (
                      <div
                        key={slot.start.getTime()}
                        style={style}
                        className={cn("h-(--slot-h) border-t", line)}
                      />
                    );
                  }
                  return (
                    <button
                      key={slot.start.getTime()}
                      type="button"
                      data-slot="schedule-slot"
                      data-slot-key={`${di}:${si}`}
                      tabIndex={rover.day === di && rover.slot === si ? 0 : -1}
                      aria-label={blocked ? labels.unavailableSlot(slot) : labels.slot(slot)}
                      aria-disabled={blocked || undefined}
                      onFocus={() => setFocusAt({ day: di, slot: si })}
                      onKeyDown={(e) => onSlotKeyDown(e, { day: di, slot: si })}
                      onClick={() => {
                        if (!blocked) onSlotClick?.(slot.start, slot.end);
                      }}
                      style={style}
                      className={cn(
                        "block h-(--slot-h) w-full border-t outline-none",
                        // The ring lies over the closed hours and the events of the slot, and takes no press from them.
                        "focus-visible:relative focus-visible:after:pointer-events-none focus-visible:after:absolute focus-visible:after:inset-0 focus-visible:after:z-15 focus-visible:after:shadow-(--focus-shadow-inset)",
                        line,
                        blocked ? "cursor-not-allowed" : "hover:bg-(--surface-hover)",
                      )}
                    />
                  );
                })}

                {column.blocks.map((block) => (
                  <div
                    key={`${block.start}-${block.end}`}
                    aria-hidden
                    data-slot="schedule-unavailable"
                    style={{
                      top: slots(block.start / step),
                      height: slots((block.end - block.start) / step),
                    }}
                    className="pointer-events-none absolute inset-x-0 bg-(--surface-muted) bg-[repeating-linear-gradient(135deg,transparent_0_5px,var(--border-default)_5px_6px)] opacity-80"
                  />
                ))}

                {column.placed.map((placed) => (
                  <EventButton
                    key={placed.item.id}
                    placed={placed}
                    slotMinutes={step}
                    label={eventLabel(placed.item)}
                    onClick={onEventClick}
                  />
                ))}

                {current === null ? null : (
                  <div
                    aria-hidden
                    data-slot="schedule-now"
                    style={{ top: slots(current / step) }}
                    className="pointer-events-none absolute inset-x-0 z-20 h-0.5 bg-(--status-danger-solid) forced-color-adjust-none"
                  >
                    <span className="-top-[3px] absolute left-0 size-2 rounded-full bg-(--status-danger-solid)" />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
