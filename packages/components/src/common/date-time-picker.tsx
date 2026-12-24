import { type ComponentProps, useRef, useState } from "react";
import { clampDay, startOfDay, today } from "../lib/date";
import { applyDay, applyTime, formatTime, parseTime, timeBounds, timeOfDay } from "../lib/time";
import type { TypedProblem } from "../lib/typed-value";
import { cn } from "../lib/utils";
import { DatePicker } from "./date-picker";
import { TimePicker } from "./time-picker";

/*
 * A moment (a Date) edited as a date field and a time field on one row that
 * fits a 360px phone; each opens its own dropdown or sheet.
 *
 *   <DateTimePicker value={appointment} onValueChange={setAppointment} />
 *   <DateTimePicker value={due} onValueChange={setDue} min={new Date()} step={30} editable />
 */

/** A date and a time of day edited together as one `Date` (seconds are zero). */
export function DateTimePicker({
  value: valueProp,
  defaultValue = null,
  onValueChange,
  onValidityChange,
  min,
  max,
  isDisabled,
  step = 15,
  defaultTime = "09:00",
  editable = false,
  clearable = false,
  datePlaceholder,
  timePlaceholder,
  dateLabel = "Tarih",
  timeLabel = "Saat",
  disabled,
  id,
  className,
  mobile,
  "aria-invalid": ariaInvalid,
  ...rootProps
}: Omit<
  ComponentProps<"div">,
  "defaultValue" | "onChange" | "children" | "id" | "placeholder" | "aria-invalid"
> & {
  "aria-invalid"?: boolean | "true" | "false";
  /** The moment, or null for none. Leave out for an uncontrolled field. */
  value?: Date | null;
  defaultValue?: Date | null;
  onValueChange?: (value: Date | null) => void;
  /** Earliest and latest moment; their time of day limits the times on their own day only. */
  min?: Date | null;
  max?: Date | null;
  /** Days that cannot be picked besides those outside min/max. */
  isDisabled?: (day: Date) => boolean;
  /** Minutes between the listed times (default 15). */
  step?: number;
  /** The time a day gets when it is picked while the field is empty, "HH:mm". */
  defaultTime?: string;
  /**
   * Both fields become text inputs ("GG.AA.YYYY" and "SS:DD"). A text that says
   * no day or no time keeps the value, and the form around it is not sent with it.
   */
  editable?: boolean;
  /** Told why the text of one of the two is no value, and null once both are right again: for what is not a form. */
  onValidityChange?: (problem: TypedProblem | null) => void;
  /** Shows an × on the date field that empties the whole value. */
  clearable?: boolean;
  datePlaceholder?: string;
  timePlaceholder?: string;
  /** Accessible names of the two fields. */
  dateLabel?: string;
  timeLabel?: string;
  disabled?: boolean;
  /** Goes on the date field (for a label's htmlFor); the time field gets `${id}-time`. */
  id?: string;
  /** Forces the phone (true) or desktop (false) presentation. */
  mobile?: boolean;
}) {
  const [own, setOwn] = useState<Date | null>(defaultValue);
  const value = valueProp === undefined ? own : valueProp;
  const emit = (next: Date | null) => {
    if (valueProp === undefined) setOwn(next);
    onValueChange?.(next);
  };

  // With no day yet, a time picked first lands on today (or the nearest allowed day).
  const day = value ? startOfDay(value) : null;
  const bounds = timeBounds(day ?? clampDay(today(), min, max), min, max);
  const time = value ? timeOfDay(value) : null;

  const onDate = (picked: Date | null) =>
    emit(
      picked ? applyDay(value, picked, { min, max, fallback: parseTime(defaultTime) ?? undefined }) : null,
    );

  // A cleared time keeps the day and goes back to defaultTime: a Date cannot hold a day alone,
  // and wiping the time should not lose the day.
  const onTime = (picked: string | null) => {
    const minutes = picked ? parseTime(picked) : null;
    if (minutes != null) emit(applyTime(value, minutes, { min, max }));
    else if (value) emit(applyTime(value, parseTime(defaultTime) ?? 9 * 60, { min, max }));
  };

  const problems = useRef<Record<"day" | "time", TypedProblem | null>>({ day: null, time: null });
  const report = (part: "day" | "time") => (problem: TypedProblem | null) => {
    const before = problems.current.day ?? problems.current.time;
    problems.current[part] = problem;
    const now = problems.current.day ?? problems.current.time;
    if (now !== before) onValidityChange?.(now);
  };

  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset would add form semantics to a pair of fields.
    <div
      role="group"
      data-slot="date-time-picker"
      {...rootProps}
      // Phone first: the date takes what the time field leaves, both stay on one row.
      className={cn("grid w-full min-w-0 grid-cols-[minmax(0,1fr)_auto] items-start gap-2", className)}
    >
      <DatePicker
        id={id}
        value={day}
        onValueChange={onDate}
        onValidityChange={report("day")}
        min={min}
        max={max}
        isDisabled={isDisabled}
        editable={editable}
        clearable={clearable}
        placeholder={datePlaceholder}
        disabled={disabled}
        mobile={mobile}
        aria-label={dateLabel}
        aria-invalid={ariaInvalid}
      />
      <TimePicker
        id={id ? `${id}-time` : undefined}
        value={time == null ? null : formatTime(time)}
        onValueChange={onTime}
        onValidityChange={report("time")}
        min={bounds.min != null ? formatTime(bounds.min) : undefined}
        max={bounds.max != null ? formatTime(bounds.max) : undefined}
        step={step}
        editable={editable}
        placeholder={timePlaceholder}
        disabled={disabled}
        mobile={mobile}
        aria-label={timeLabel}
        aria-invalid={ariaInvalid}
        className="w-28 md:w-32"
      />
    </div>
  );
}
