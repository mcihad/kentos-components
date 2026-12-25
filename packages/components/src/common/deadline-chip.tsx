import { AlarmClockIcon, CalendarClockIcon, CircleAlertIcon, CircleCheckIcon } from "lucide-react";
import type { ComponentProps } from "react";
import {
  type DeadlineStatus,
  deadlineStatus,
  turkeyWorkCalendar,
  type WorkCalendar,
} from "../lib/business-days";
import { compareDays, formatDayLong } from "../lib/date";
import { formatShortDate } from "../lib/format";
import { cn } from "../lib/utils";
import { Badge, type BadgeVariant } from "../ui/badge";

/*
 * How long is left to answer a dilekçe, a CİMER application or a bilgi
 * edinme request: "3 iş günü kaldı", "Bugün son gün", "2 gün gecikti". The
 * colour follows the state; the last day is written out for screen readers
 * and on hover.
 *
 *   const due = legalDeadline(received, 15, "businessDays");
 *   <DeadlineChip due={due} />
 *   <DeadlineChip due={due} completedAt={answeredAt} />
 */

/** The texts of `DeadlineChip`; each count is a positive whole number. */
export type DeadlineLabels = {
  businessDaysLeft: (n: number) => string;
  daysLeft: (n: number) => string;
  today: string;
  overdue: (days: number) => string;
  onTime: string;
  late: (days: number) => string;
  /** Read after the chip's text: "Son gün: 10 Aralık 2026 Perşembe". */
  dueOn: (date: string) => string;
};

const defaultLabels: DeadlineLabels = {
  businessDaysLeft: (n) => `${n} iş günü kaldı`,
  daysLeft: (n) => `${n} gün kaldı`,
  today: "Bugün son gün",
  overdue: (n) => `${n} gün gecikti`,
  onTime: "Süresinde tamamlandı",
  late: (n) => `${n} gün geç tamamlandı`,
  dueOn: (date) => `Son gün: ${date}`,
};

/** What a chip shows: its tone, icon and text. */
export function deadlineChipContent(
  status: DeadlineStatus,
  {
    count = "businessDays",
    completedLate,
    labels = defaultLabels,
  }: { count?: "businessDays" | "days"; completedLate?: number | null; labels?: DeadlineLabels } = {},
): { variant: BadgeVariant; icon: typeof CalendarClockIcon; text: string } {
  if (completedLate !== undefined && completedLate !== null) {
    return completedLate > 0
      ? { variant: "danger", icon: CircleAlertIcon, text: labels.late(completedLate) }
      : { variant: "success", icon: CircleCheckIcon, text: labels.onTime };
  }
  if (status.state === "overdue")
    return { variant: "danger", icon: CircleAlertIcon, text: labels.overdue(-status.days) };
  if (status.state === "today") return { variant: "warning", icon: AlarmClockIcon, text: labels.today };
  // A last day on a day off leaves no working day before it: count calendar days then.
  const left =
    count === "businessDays" && status.businessDays > 0
      ? labels.businessDaysLeft(status.businessDays)
      : labels.daysLeft(status.days);
  return status.state === "soon"
    ? { variant: "warning", icon: AlarmClockIcon, text: left }
    : { variant: "neutral", icon: CalendarClockIcon, text: left };
}

/**
 * A deadline as a chip: neutral while there is time, warning when at most
 * `soonWithin` working days are left and on the last day, danger once past.
 * With `completedAt` it says whether the work was done in time.
 */
export function DeadlineChip({
  due,
  now,
  completedAt,
  count = "businessDays",
  soonWithin = 3,
  calendar = turkeyWorkCalendar,
  showDate = false,
  size = "md",
  labels,
  className,
  ...props
}: Omit<ComponentProps<"span">, "children"> & {
  /** The last day (`legalDeadline` works it out). */
  due: Date;
  /** Today; the current time by default. The chip does not tick on its own. */
  now?: Date;
  /** When the work was done: the chip then says on time or how many days late. */
  completedAt?: Date | null;
  /** What is left is counted in working days (default) or calendar days. */
  count?: "businessDays" | "days";
  /** At most this many working days left turns the chip to a warning. */
  soonWithin?: number;
  /** Working days and holidays; Turkish public holidays by default. */
  calendar?: WorkCalendar;
  /** Shows the last day after the text: "3 iş günü kaldı · 10 Ara". */
  showDate?: boolean;
  size?: "sm" | "md" | "lg";
  /** Texts to change; the Turkish defaults for the rest. */
  labels?: Partial<DeadlineLabels>;
}) {
  const texts = { ...defaultLabels, ...labels };
  const status = deadlineStatus(due, { now, soonWithin, calendar });
  const completedLate = completedAt
    ? Math.max(0, Math.round(compareDays(completedAt, due) / 86_400_000))
    : undefined;
  const { variant, icon, text } = deadlineChipContent(status, { count, completedLate, labels: texts });
  const dueText = texts.dueOn(formatDayLong(due));
  return (
    <Badge
      data-slot="deadline-chip"
      data-state={completedAt ? "done" : status.state}
      variant={variant}
      size={size}
      icon={icon}
      title={dueText}
      className={cn("max-w-full", className)}
      {...props}
    >
      <span className="relative min-w-0 truncate leading-normal">
        {text}
        {showDate ? <span aria-hidden> · {formatShortDate(due)}</span> : null}
        <span className="sr-only">. {dueText}</span>
      </span>
    </Badge>
  );
}
