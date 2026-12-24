import { CalendarIcon, ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { type ReactNode, useState } from "react";
import { compareDays, formatMonth, formatMonthYear, isSameMonth, startOfMonth, today } from "../lib/date";
import { useIsMobile } from "../lib/use-mobile";
import { cn } from "../lib/utils";
import { PickerField } from "./picker-field";
import { PickerGrid } from "./picker-grid";

/*
 * Fields for a month or a year: the period of an accrual, a budget, a report.
 * A dropdown on desktop, a bottom sheet on phones, like the date pickers.
 *
 *   <MonthPicker value={month} onValueChange={setMonth} max={today()} />
 *   <YearPicker value={2026} onValueChange={setYear} min={2004} clearable />
 */

type FieldBase = {
  placeholder?: string;
  /** Shows an × that empties the field. */
  clearable?: boolean;
  clearLabel?: string;
  disabled?: boolean;
  id?: string;
  className?: string;
  "aria-label"?: string;
  "aria-invalid"?: boolean | "true" | "false";
  "aria-describedby"?: string;
  /** Forces the phone (true) or desktop (false) presentation. */
  mobile?: boolean;
};

/** Years on one page of the year grid. */
const page = 12;
const pageOf = (year: number) => Math.floor(year / page) * page;

const panelClass = "w-full p-2 md:w-64";
const gridClass = "grid-cols-3";

/** A month; the value is its first day. */
export function MonthPicker({
  value,
  onValueChange,
  placeholder = "Ay seçin",
  min,
  max,
  isDisabled,
  clearable = false,
  clearLabel = "Ayı temizle",
  thisMonthLabel = "Bu ay",
  disabled,
  id,
  className,
  mobile,
  ...aria
}: FieldBase & {
  /** Any day of the month. */
  value: Date | null;
  /** Called with the first day of the month. */
  onValueChange: (value: Date | null) => void;
  /** The earliest and the latest month, by any day in them. */
  min?: Date | null;
  max?: Date | null;
  /** Months that cannot be picked besides those outside min/max (closed periods). */
  isDisabled?: (month: Date) => boolean;
  thisMonthLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const sheet = useIsMobile(mobile);
  const choose = (month: Date | null) => {
    onValueChange(month);
    setOpen(false);
  };
  return (
    <PickerField
      slot="month-field"
      icon={CalendarIcon}
      open={open}
      onOpenChange={setOpen}
      text={value ? formatMonthYear(value) : null}
      placeholder={placeholder}
      sheetTitle={placeholder}
      onClear={clearable && value && !disabled ? () => choose(null) : undefined}
      clearLabel={clearLabel}
      disabled={disabled}
      id={id}
      className={className}
      ariaLabel={aria["aria-label"]}
      ariaInvalid={aria["aria-invalid"]}
      ariaDescribedby={aria["aria-describedby"]}
      sheet={sheet}
      popoverProps={{ "aria-label": placeholder }}
    >
      <MonthPanel
        value={value}
        onPick={choose}
        allowed={(m) =>
          (!min || compareDays(m, startOfMonth(min)) >= 0) &&
          (!max || compareDays(m, max) <= 0) &&
          !isDisabled?.(m)
        }
        minYear={min?.getFullYear()}
        maxYear={max?.getFullYear()}
        autoFocus={!sheet}
        thisMonthLabel={thisMonthLabel}
      />
    </PickerField>
  );
}

function MonthPanel({
  value,
  onPick,
  allowed,
  minYear,
  maxYear,
  autoFocus,
  thisMonthLabel,
}: {
  value: Date | null;
  onPick: (month: Date) => void;
  allowed: (month: Date) => boolean;
  minYear?: number;
  maxYear?: number;
  autoFocus: boolean;
  thisMonthLabel: string;
}) {
  const now = startOfMonth(today());
  const shown = value ?? now;
  const [year, setYear] = useState(
    Math.min(maxYear ?? Number.POSITIVE_INFINITY, Math.max(minYear ?? 0, shown.getFullYear())),
  );
  const [years, setYears] = useState(false);
  // Opened with the panel, the grid takes the focus; a year picked with the keyboard gives it on.
  const [focus, setFocus] = useState(autoFocus);

  const footer = <Footer label={thisMonthLabel} disabled={!allowed(now)} onClick={() => onPick(now)} />;
  if (years) {
    return (
      <YearPanel
        value={year}
        onPick={(y) => {
          setYear(y);
          setYears(false);
          setFocus(true);
        }}
        min={minYear}
        max={maxYear}
        autoFocus
      >
        {footer}
      </YearPanel>
    );
  }
  return (
    <div className={panelClass}>
      <Header
        previous="Önceki yıl"
        next="Sonraki yıl"
        onPrevious={minYear === undefined || year > minYear ? () => setYear(year - 1) : undefined}
        onNext={maxYear === undefined || year < maxYear ? () => setYear(year + 1) : undefined}
      >
        <button
          type="button"
          aria-label={`${year}, yıl seçin`}
          onClick={() => setYears(true)}
          className="flex h-10 items-center gap-1 rounded-md px-2.5 font-semibold text-sm text-strong tabular outline-none transition-colors duration-(--duration-fast) hover:bg-(--surface-hover) focus-visible:shadow-(--focus-shadow) md:h-8"
        >
          {year}
          <ChevronDownIcon aria-hidden className="size-3.5 text-muted-foreground" />
        </button>
      </Header>
      <PickerGrid
        key={year}
        slot="month-grid"
        label={`${year} ayları`}
        className={gridClass}
        autoFocus={focus}
        cells={Array.from({ length: 12 }, (_, i) => {
          const month = new Date(year, i, 1);
          return {
            id: String(i),
            label: formatMonth(month, true),
            name: formatMonthYear(month),
            selected: !!value && isSameMonth(month, value),
            current: isSameMonth(month, now),
            disabled: !allowed(month),
          };
        })}
        start={shown.getMonth()}
        onPick={(i) => onPick(new Date(year, i, 1))}
      />
      {footer}
    </div>
  );
}

/** A year. */
export function YearPicker({
  value,
  onValueChange,
  placeholder = "Yıl seçin",
  min,
  max,
  clearable = false,
  clearLabel = "Yılı temizle",
  thisYearLabel = "Bu yıl",
  disabled,
  id,
  className,
  mobile,
  ...aria
}: FieldBase & {
  value: number | null;
  onValueChange: (value: number | null) => void;
  min?: number;
  max?: number;
  thisYearLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const sheet = useIsMobile(mobile);
  const now = today().getFullYear();
  const choose = (year: number | null) => {
    onValueChange(year);
    setOpen(false);
  };
  return (
    <PickerField
      slot="year-field"
      icon={CalendarIcon}
      open={open}
      onOpenChange={setOpen}
      text={value === null ? null : String(value)}
      placeholder={placeholder}
      sheetTitle={placeholder}
      onClear={clearable && value !== null && !disabled ? () => choose(null) : undefined}
      clearLabel={clearLabel}
      disabled={disabled}
      id={id}
      className={className}
      ariaLabel={aria["aria-label"]}
      ariaInvalid={aria["aria-invalid"]}
      ariaDescribedby={aria["aria-describedby"]}
      sheet={sheet}
      popoverProps={{ "aria-label": placeholder }}
    >
      <YearPanel value={value} onPick={choose} min={min} max={max} autoFocus={!sheet}>
        <Footer
          label={thisYearLabel}
          disabled={(min !== undefined && now < min) || (max !== undefined && now > max)}
          onClick={() => choose(now)}
        />
      </YearPanel>
    </PickerField>
  );
}

function YearPanel({
  value,
  onPick,
  min,
  max,
  autoFocus,
  children,
}: {
  value: number | null;
  onPick: (year: number) => void;
  min?: number;
  max?: number;
  autoFocus: boolean;
  children?: ReactNode;
}) {
  const now = today().getFullYear();
  const start = Math.min(max ?? Number.POSITIVE_INFINITY, Math.max(min ?? 0, value ?? now));
  const [first, setFirst] = useState(pageOf(start));
  const [focus, setFocus] = useState(autoFocus);
  const turn = (by: number) => {
    setFocus(false);
    setFirst(first + by * page);
  };
  return (
    <div className={panelClass}>
      <Header
        previous="Önceki yıllar"
        next="Sonraki yıllar"
        onPrevious={min === undefined || first > min ? () => turn(-1) : undefined}
        onNext={max === undefined || first + page - 1 < max ? () => turn(1) : undefined}
      >
        <span aria-live="polite" className="font-semibold text-sm text-strong tabular">
          {first} – {first + page - 1}
        </span>
      </Header>
      <PickerGrid
        key={first}
        slot="year-grid"
        label="Yıl seçin"
        className={gridClass}
        autoFocus={focus}
        cells={Array.from({ length: page }, (_, i) => {
          const year = first + i;
          return {
            id: String(year),
            label: String(year),
            name: String(year),
            selected: year === value,
            current: year === now,
            disabled: (min !== undefined && year < min) || (max !== undefined && year > max),
          };
        })}
        start={start - first}
        onPick={(i) => onPick(first + i)}
      />
      {children}
    </div>
  );
}

function Header({
  previous,
  next,
  onPrevious,
  onNext,
  children,
}: {
  previous: string;
  next: string;
  onPrevious?: () => void;
  onNext?: () => void;
  children: ReactNode;
}) {
  return (
    <div className="mb-1 flex min-h-10 items-center justify-between md:min-h-[max(var(--control-h-sm),2rem)]">
      <TurnButton label={previous} onClick={onPrevious}>
        <ChevronLeftIcon aria-hidden />
      </TurnButton>
      {children}
      <TurnButton label={next} onClick={onNext}>
        <ChevronRightIcon aria-hidden />
      </TurnButton>
    </div>
  );
}

function TurnButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick?: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={!onClick}
      onClick={onClick}
      className="grid size-10 place-items-center rounded-md text-muted-foreground outline-none transition-colors duration-(--duration-fast) hover:bg-(--surface-hover) hover:text-foreground focus-visible:shadow-(--focus-shadow) disabled:pointer-events-none disabled:opacity-40 md:size-8 [&>svg]:size-4"
    >
      {children}
    </button>
  );
}

function Footer({ label, disabled, onClick }: { label: string; disabled: boolean; onClick: () => void }) {
  return (
    <div className="mt-1 border-t pt-2">
      <button
        type="button"
        disabled={disabled}
        onClick={onClick}
        className={cn(
          "h-10 rounded-md px-2.5 font-medium text-(--text-brand) text-sm outline-none transition-colors duration-(--duration-fast) hover:bg-(--surface-hover) focus-visible:shadow-(--focus-shadow) disabled:pointer-events-none disabled:opacity-40 md:h-[max(var(--control-h-sm),2rem)]",
        )}
      >
        {label}
      </button>
    </div>
  );
}
