import { type ComponentProps, type ReactNode, useEffect, useRef, useState } from "react";
import {
  clampNumber,
  type NumberRange,
  orderRange,
  readNumber,
  snapNumber,
  stopPosition,
  stopValue,
  writeNumber,
} from "../lib/range";
import { cn } from "../lib/utils";
import { Slider } from "../ui/slider";
import { InputGroup, InputGroupAddon, InputGroupInput } from "./input-group";

/*
 * Numbers chosen by sliding or by typing: one (SliderInput) or a range
 * (RangeInput). Sliding is quick and rough, typing exact; both show the
 * same value. An end of a range left open is null: "en az 100 m²".
 *
 *   <RangeInput value={area} onValueChange={setArea} min={0} max={5000} step={50} suffix="m²" />
 *   <SliderInput label="Vade" value={months} onValueChange={setMonths} min={1} max={36} suffix="ay" />
 */

/** A labelled point under the slider. */
export type RangeMark = { value: number; label?: ReactNode };

type Scale = {
  min?: number;
  max?: number;
  step?: number;
  /** Uneven steps the slider stops at (`[0, 1_000, 10_000, 100_000]`), in place of min, max and step: amounts that span magnitudes. */
  stops?: readonly number[];
  marks?: readonly RangeMark[];
  /** Before and after the number in its box: "₺", "m²". */
  prefix?: ReactNode;
  suffix?: ReactNode;
};

/** A slider's own numbers for a scale: with uneven stops it slides over their places in the row. */
function scaleOf({ min = 0, max = 100, step = 1, stops, marks }: Scale) {
  if (!stops || stops.length < 2) {
    return {
      min,
      max,
      step,
      low: min,
      high: max,
      place: (n: number) => clampNumber(n, min, max),
      valueAt: (p: number) => snapNumber(p, min, step),
      marks,
    };
  }
  return {
    min: 0,
    max: stops.length - 1,
    step: 1,
    low: stops[0] as number,
    high: stops[stops.length - 1] as number,
    place: (n: number) => stopPosition(n, stops),
    valueAt: (p: number) => stopValue(p, stops),
    marks: marks?.map((m) => ({
      value: stopPosition(m.value, stops),
      label: m.label ?? writeNumber(m.value),
    })),
  };
}

/** A number typed in; it counts when the box is left, or on Enter. */
function NumberBox({
  value,
  onCommit,
  step,
  prefix,
  suffix,
  className,
  ...props
}: Omit<ComponentProps<"input">, "value" | "onChange" | "prefix" | "step"> & {
  value: number | null;
  onCommit: (value: number | null) => void;
  step: number;
  prefix?: ReactNode;
  suffix?: ReactNode;
}) {
  const [text, setText] = useState(writeNumber(value));
  const typing = useRef(false);
  const [commits, setCommits] = useState(0);
  // Follow the slider, but not while someone types. After a commit too: what
  // was typed may have been refused, and the value is the same as before.
  // biome-ignore lint/correctness/useExhaustiveDependencies: a commit is a reason of its own.
  useEffect(() => {
    if (!typing.current) setText(writeNumber(value));
  }, [value, commits]);

  function commit() {
    if (!typing.current) return;
    typing.current = false;
    setCommits((n) => n + 1);
    const next = readNumber(text);
    if (next !== value) onCommit(next);
  }

  return (
    <InputGroup className={className}>
      {prefix ? <InputGroupAddon>{prefix}</InputGroupAddon> : null}
      <InputGroupInput
        type="text"
        inputMode="decimal"
        autoComplete="off"
        value={text}
        onFocus={(event) => event.currentTarget.select()}
        onChange={(event) => {
          typing.current = true;
          setText(event.target.value);
        }}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === "Enter") commit();
          if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
          event.preventDefault();
          typing.current = false;
          const by = step * (event.shiftKey ? 10 : 1) * (event.key === "ArrowUp" ? 1 : -1);
          onCommit(Number(((readNumber(text) ?? 0) + by).toFixed(6)));
        }}
        {...props}
        className="tabular"
      />
      {suffix ? <InputGroupAddon align="end">{suffix}</InputGroupAddon> : null}
    </InputGroup>
  );
}

/** A range of numbers: a slider with two thumbs over two boxes to type in. */
export function RangeInput({
  value,
  onValueChange,
  onValueCommit,
  min,
  max,
  step = 1,
  stops,
  marks,
  prefix,
  suffix,
  fromLabel = "En az",
  toLabel = "En çok",
  disabled = false,
  children,
  id,
  className,
  "aria-invalid": invalid,
  "aria-describedby": describedBy,
  ...props
}: Omit<ComponentProps<"div">, "onChange" | "prefix"> &
  Scale & {
    value: NumberRange;
    /** Null for an end that is open: the thumb at the end of the scale, or an empty box. */
    onValueChange: (value: NumberRange) => void;
    /** When a thumb is let go or a box is left: the time to ask the server. */
    onValueCommit?: (value: NumberRange) => void;
    fromLabel?: string;
    toLabel?: string;
    disabled?: boolean;
    /** Above the slider, as wide as its scale: the distribution. */
    children?: ReactNode;
  }) {
  const scale = scaleOf({ min, max, step, stops, marks });
  const start = value.from === null ? scale.min : scale.place(value.from);
  const end = value.to === null ? scale.max : scale.place(value.to);

  const share = (place: number) => ((place - scale.min) / (scale.max - scale.min || 1)) * 100;

  const slide = ([a = scale.min, b = scale.max]: number[]): NumberRange => ({
    // The other end keeps what was typed, however exact or far out.
    from: a <= scale.min ? null : a === start ? value.from : scale.valueAt(a),
    to: b >= scale.max ? null : b === end ? value.to : scale.valueAt(b),
  });
  const type = (next: NumberRange) => {
    const range = orderRange(next);
    onValueChange(range);
    onValueCommit?.(range);
  };
  const box = { disabled, step, prefix, suffix, "aria-invalid": invalid, "aria-describedby": describedBy };

  return (
    // biome-ignore lint/a11y/useSemanticElements: two boxes and a slider of one value, not a form section.
    <div
      role="group"
      data-slot="range-input"
      className={cn("@container/range grid w-full min-w-0 gap-2", className)}
      {...props}
    >
      <div className="grid">
        {children ? (
          // As wide as the thumbs' middles reach, with what is left out faded.
          <div data-slot="range-input-picture" className="px-3 md:pointer-fine:px-[0.5625rem]">
            <div className="relative">
              {children}
              <div
                aria-hidden
                className="pointer-events-none absolute inset-y-0 left-0 bg-(--surface-card)/72"
                style={{ width: `${share(start)}%` }}
              />
              <div
                aria-hidden
                className="pointer-events-none absolute inset-y-0 right-0 bg-(--surface-card)/72"
                style={{ width: `${100 - share(end)}%` }}
              />
            </div>
          </div>
        ) : null}
        <Slider
          value={[start, end]}
          min={scale.min}
          max={scale.max}
          step={scale.step}
          marks={scale.marks}
          disabled={disabled}
          thumbLabels={[fromLabel, toLabel]}
          onValueChange={(v) => onValueChange(slide(v))}
          onValueCommit={(v) => onValueCommit?.(slide(v))}
        />
      </div>
      <div className="grid items-center gap-2 @[17rem]/range:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
        <NumberBox
          {...box}
          id={id}
          aria-label={id ? undefined : fromLabel}
          placeholder={fromLabel}
          value={value.from}
          onCommit={(from) => type({ ...value, from })}
        />
        <span aria-hidden className="hidden text-muted-foreground @[17rem]/range:block">
          –
        </span>
        <NumberBox
          {...box}
          aria-label={toLabel}
          placeholder={toLabel}
          value={value.to}
          onCommit={(to) => type({ ...value, to })}
        />
      </div>
    </div>
  );
}

/** One number: a slider with a box to type it in beside it. */
export function SliderInput({
  value,
  onValueChange,
  onValueCommit,
  label,
  min,
  max,
  step = 1,
  stops,
  marks,
  prefix,
  suffix,
  disabled = false,
  className,
  id,
  "aria-invalid": invalid,
  "aria-describedby": describedBy,
  ...props
}: Omit<ComponentProps<"div">, "onChange" | "prefix"> &
  Scale & {
    value: number;
    onValueChange: (value: number) => void;
    /** When the thumb is let go or the box is left. */
    onValueCommit?: (value: number) => void;
    /** Accessible name of the slider ("Vade"). */
    label: string;
    disabled?: boolean;
  }) {
  const scale = scaleOf({ min, max, step, stops, marks });
  return (
    <div
      data-slot="slider-input"
      className={cn("@container/range flex w-full min-w-0 flex-wrap items-start gap-x-4 gap-y-2", className)}
      {...props}
    >
      <Slider
        className="min-w-0 basis-full @[17rem]/range:flex-1 @[17rem]/range:basis-0 pt-[calc((max(var(--control-h-md),2.5rem)-var(--thumb))/2)] md:pt-[calc((var(--control-h-md)-var(--thumb))/2)]"
        value={[scale.place(value)]}
        min={scale.min}
        max={scale.max}
        step={scale.step}
        marks={scale.marks}
        disabled={disabled}
        thumbLabels={[label]}
        onValueChange={([p = scale.min]) => onValueChange(scale.valueAt(p))}
        onValueCommit={([p = scale.min]) => onValueCommit?.(scale.valueAt(p))}
      />
      <NumberBox
        id={id}
        aria-label={id ? undefined : label}
        aria-invalid={invalid}
        aria-describedby={describedBy}
        className="w-full shrink-0 @[17rem]/range:w-32"
        value={value}
        step={step}
        prefix={prefix}
        suffix={suffix}
        disabled={disabled}
        onCommit={(next) => {
          const n = clampNumber(next ?? scale.low, scale.low, scale.high);
          onValueChange(n);
          onValueCommit?.(n);
        }}
      />
    </div>
  );
}
