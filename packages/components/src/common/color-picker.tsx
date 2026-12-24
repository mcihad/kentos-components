import { CheckIcon, ChevronLeftIcon, ChevronRightIcon, PipetteIcon } from "lucide-react";
import { Slider as SliderPrimitive } from "radix-ui";
import { type KeyboardEvent, type PointerEvent, useEffect, useId, useRef, useState } from "react";
import {
  type ColorSwatch,
  colorSwatches,
  type Hsv,
  hexToHsv,
  hsvToHex,
  parseColor,
  textOn,
} from "../lib/color";
import { clampNumber } from "../lib/range";
import { useIsMobile } from "../lib/use-mobile";
import { cn } from "../lib/utils";
import { useKitWords } from "../lib/words";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { PickerField } from "./picker-field";

/*
 * A colour: ready ones to press and, with `custom`, any other from an area, a
 * hue bar, its code or (where the browser can) the screen. The two take turns:
 * most days a ready one is taken, and the window over the page may be low. For what people
 * colour themselves: a map layer, a tag, a category. The value is "#rrggbb".
 *
 *   <ColorPicker value={color} onValueChange={setColor} clearable />
 */

/** The screen's colour picker, in Chromium browsers. */
type EyeDropperWindow = Window & { EyeDropper?: new () => { open: () => Promise<{ sRGBHex: string }> } };

/** A field that opens a palette: a dropdown on desktop, a sheet on phones. */
export function ColorPicker({
  value,
  onValueChange,
  swatches = colorSwatches,
  custom = true,
  placeholder: ownPlaceholder,
  clearable = false,
  clearLabel: ownClearLabel,
  doneLabel: ownDoneLabel,
  disabled,
  id,
  className,
  mobile,
  ...aria
}: {
  /** "#rrggbb", or null. */
  value: string | null;
  onValueChange: (value: string | null) => void;
  /** The ready colours; their names are read out and shown in the field. */
  swatches?: readonly ColorSwatch[];
  /** Whether other colours than the ready ones may be chosen. */
  custom?: boolean;
  placeholder?: string;
  clearable?: boolean;
  clearLabel?: string;
  /** The button that closes the sheet on phones. */
  doneLabel?: string;
  disabled?: boolean;
  id?: string;
  className?: string;
  "aria-label"?: string;
  "aria-invalid"?: boolean | "true" | "false";
  "aria-describedby"?: string;
  /** Forces the phone (true) or desktop (false) presentation. */
  mobile?: boolean;
}) {
  const say = useKitWords();
  const placeholder = ownPlaceholder ?? say("Renk seçin");
  const clearLabel = ownClearLabel ?? say("Rengi temizle");
  const doneLabel = ownDoneLabel ?? say("Tamam");
  const [open, setOpen] = useState(false);
  const sheet = useIsMobile(mobile);
  const color = value === null ? null : parseColor(value);
  const name = swatches.find((s) => s.value === color)?.name;
  return (
    <PickerField
      slot="color-field"
      leading={
        <span
          aria-hidden
          className={cn(
            "size-4.5 shrink-0 rounded-sm border border-foreground/20 forced-color-adjust-none",
            !color && "border-(--border-strong) border-dashed",
          )}
          style={color ? { background: color } : undefined}
        />
      }
      open={open}
      onOpenChange={setOpen}
      text={color ? (name ?? color.toUpperCase()) : null}
      placeholder={placeholder}
      sheetTitle={placeholder}
      onClear={clearable && color && !disabled ? () => onValueChange(null) : undefined}
      clearLabel={clearLabel}
      disabled={disabled}
      id={id}
      className={className}
      ariaLabel={aria["aria-label"]}
      ariaInvalid={aria["aria-invalid"]}
      ariaDescribedby={aria["aria-describedby"]}
      sheet={sheet}
      sheetProps={{ cancelLabel: doneLabel }}
      popoverProps={{ "aria-label": placeholder }}
    >
      <ColorPalette
        value={color}
        onValueChange={onValueChange}
        swatches={swatches}
        custom={custom}
        autoFocus={!sheet}
      />
    </PickerField>
  );
}

/** What a colour is chosen from, without the field: for a picker with a frame of its own. */
export function ColorPalette({
  value,
  onValueChange,
  swatches = colorSwatches,
  custom = true,
  autoFocus = false,
  className,
}: {
  /** "#rrggbb", or null. */
  value: string | null;
  onValueChange: (value: string) => void;
  swatches?: readonly ColorSwatch[];
  /** Whether other colours than the ready ones may be chosen. */
  custom?: boolean;
  /** Moves the focus to the chosen swatch when it opens. */
  autoFocus?: boolean;
  className?: string;
}) {
  const say = useKitWords();
  const [own, setOwn] = useState(false);
  const page = useRef<HTMLDivElement>(null);
  const turned = useRef(false);
  // The button that was pressed is gone with its page, and the focus goes on into the other one.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `own` is the page that has just come.
  useEffect(() => {
    if (turned.current)
      page.current?.querySelector<HTMLElement>("[role=slider], input:checked, input")?.focus();
  }, [own]);
  const turn = () => {
    turned.current = true;
    setOwn(!own);
  };
  const isOwn = value !== null && !swatches.some((one) => one.value.toLowerCase() === value.toLowerCase());
  return (
    <div ref={page} className={cn("grid w-full gap-3 p-3 md:w-64", className)}>
      {own ? (
        <>
          <button type="button" onClick={turn} className={turnClass}>
            <ChevronLeftIcon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
            {say("Hazır renkler")}
          </button>
          <CustomColor value={value} onValueChange={onValueChange} />
        </>
      ) : (
        <>
          <Swatches
            label={say("Hazır renkler")}
            value={value}
            onValueChange={onValueChange}
            swatches={swatches}
            autoFocus={autoFocus}
          />
          {custom ? (
            <div className="border-t pt-2">
              <button type="button" onClick={turn} className={turnClass}>
                <span
                  aria-hidden
                  className="size-4 shrink-0 rounded-sm border border-foreground/15 forced-color-adjust-none"
                  style={{ background: isOwn ? value : anyColor }}
                />
                <span className="min-w-0 flex-1 truncate">{say("Başka renk…")}</span>
                <ChevronRightIcon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
              </button>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}

const turnClass =
  "flex h-11 w-full items-center gap-2 rounded-sm px-1.5 text-left text-sm outline-none transition-colors duration-(--duration-fast) hover:bg-(--surface-hover) focus-visible:shadow-(--focus-shadow) md:h-8";

function Swatches({
  label,
  value,
  onValueChange,
  swatches,
  autoFocus,
}: {
  label: string;
  value: string | null;
  onValueChange: (value: string) => void;
  swatches: readonly ColorSwatch[];
  autoFocus: boolean;
}) {
  const name = useId();
  const stop = swatches.some((s) => s.value === value) ? value : swatches[0]?.value;
  return (
    <fieldset data-slot="color-swatches" className="grid min-w-0 grid-cols-6 gap-1.5">
      <legend className="sr-only">{label}</legend>
      {swatches.map((s) => (
        <label
          key={s.value}
          title={s.name}
          // kit-lint-ignore focus-ring: a gap keeps the line off a square of the same colour
          className="relative grid h-11 cursor-pointer place-items-center rounded-md border border-foreground/15 forced-color-adjust-none outline-2 outline-transparent outline-offset-2 transition-[outline-color] duration-(--duration-fast) has-[:focus-visible]:outline-(--input-border-focus) md:h-8"
          style={{ background: s.value, color: textOn(s.value) }}
        >
          <input
            type="radio"
            name={name}
            value={s.value}
            aria-label={s.name}
            checked={s.value === value}
            // biome-ignore lint/a11y/noAutofocus: the dropdown leaves the focus to what it holds.
            autoFocus={autoFocus && s.value === stop}
            onChange={() => onValueChange(s.value)}
            className="sr-only"
          />
          {s.value === value ? <CheckIcon aria-hidden className="size-4" strokeWidth={3} /> : null}
        </label>
      ))}
    </fieldset>
  );
}

const start: Hsv = { h: 215, s: 0.7, v: 0.7 };
/** Every hue there is, beside the way to any of them. */
const anyColor = "conic-gradient(red, yellow, lime, cyan, blue, magenta, red)";

function CustomColor({
  value,
  onValueChange,
}: {
  value: string | null;
  onValueChange: (value: string) => void;
}) {
  const say = useKitWords();
  // The hue and saturation are kept here: black and the greys have none of their own.
  const [own, setOwn] = useState(() => (value ? hexToHsv(value) : start));
  const hsv = value === null || hsvToHex(own) === value ? own : hexToHsv(value);
  if (hsv !== own) setOwn(value && hsv.s === 0 ? { ...hsv, h: own.h } : hsv);
  const [typed, setTyped] = useState<string | null>(null);
  const hex = hsvToHex(hsv);
  const change = (next: Hsv) => {
    setOwn(next);
    setTyped(null);
    onValueChange(hsvToHex(next));
  };
  const move = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    change({
      ...hsv,
      s: clampNumber((event.clientX - box.left) / box.width, 0, 1),
      v: clampNumber(1 - (event.clientY - box.top) / box.height, 0, 1),
    });
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const step = event.shiftKey ? 0.1 : 0.02;
    const [ds, dv] =
      event.key === "ArrowLeft"
        ? [-step, 0]
        : event.key === "ArrowRight"
          ? [step, 0]
          : event.key === "ArrowUp"
            ? [0, step]
            : event.key === "ArrowDown"
              ? [0, -step]
              : [0, 0];
    if (!ds && !dv) return;
    event.preventDefault();
    change({ ...hsv, s: clampNumber(hsv.s + ds, 0, 1), v: clampNumber(hsv.v + dv, 0, 1) });
  };
  const percent = (n: number) => Math.round(n * 100);
  const EyeDropper = typeof window === "undefined" ? undefined : (window as EyeDropperWindow).EyeDropper;
  return (
    <div data-slot="color-custom" className="grid gap-3">
      <div
        role="slider"
        tabIndex={0}
        aria-label={say("Doygunluk ve parlaklık")}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent(hsv.s)}
        aria-valuetext={say("Doygunluk %{0}, parlaklık %{1}", percent(hsv.s), percent(hsv.v))}
        data-slot="color-area"
        data-swipe-ignore
        onKeyDown={onKeyDown}
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          move(event);
        }}
        onPointerMove={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) move(event);
        }}
        className="relative h-32 cursor-crosshair touch-none md:h-24 rounded-md outline-none forced-color-adjust-none focus-visible:shadow-(--focus-shadow)"
        style={{
          background: `linear-gradient(to top, black, transparent), linear-gradient(to right, white, hsl(${hsv.h} 100% 50%))`,
        }}
      >
        <span
          aria-hidden
          className="-translate-1/2 absolute size-5 rounded-full border-2 border-white shadow-(--shadow-md) outline-1 outline-black/40"
          style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%`, background: hex }}
        />
      </div>
      <SliderPrimitive.Root
        value={[hsv.h]}
        max={359}
        onValueChange={([h]) => change({ ...hsv, h: h ?? 0 })}
        data-swipe-ignore
        className="relative flex h-6 touch-none select-none items-center forced-color-adjust-none md:h-5"
      >
        <SliderPrimitive.Track
          className="h-3 grow rounded-full"
          style={{
            background:
              "linear-gradient(to right, hsl(0 100% 50%), hsl(60 100% 50%), hsl(120 100% 50%), hsl(180 100% 50%), hsl(240 100% 50%), hsl(300 100% 50%), hsl(359 100% 50%))",
          }}
        />
        <SliderPrimitive.Thumb
          aria-label={say("Renk tonu")}
          className="relative block size-6 cursor-grab rounded-full border-2 border-white shadow-(--shadow-md) outline-1 outline-black/40 after:absolute after:-inset-2.5 after:content-[''] focus-visible:shadow-(--focus-shadow) active:cursor-grabbing md:size-5"
          style={{ background: `hsl(${hsv.h} 100% 50%)` }}
        />
      </SliderPrimitive.Root>
      <div className="flex gap-2">
        <Input
          aria-label={say("Renk kodu")}
          className="min-w-0 flex-1 font-mono"
          spellCheck={false}
          autoComplete="off"
          maxLength={9}
          placeholder="#RRGGBB"
          value={typed ?? value?.toUpperCase() ?? ""}
          aria-invalid={(typed !== null && typed !== "" && parseColor(typed) === null) || undefined}
          onChange={(event) => {
            const text = event.target.value;
            setTyped(text);
            // Three digits may be the start of six.
            const color = text.replace("#", "").trim().length === 6 ? parseColor(text) : null;
            if (color) onValueChange(color);
          }}
          onBlur={() => {
            const color = typed === null ? null : parseColor(typed);
            if (color && color !== value) onValueChange(color);
            setTyped(null);
          }}
          onKeyDown={(event) => {
            const color = event.key === "Enter" && typed !== null ? parseColor(typed) : null;
            if (event.key === "Enter") event.preventDefault();
            if (!color) return;
            onValueChange(color);
            setTyped(null);
          }}
        />
        {EyeDropper ? (
          <Button
            variant="outline"
            size="icon"
            aria-label={say("Ekrandan renk al")}
            title={say("Ekrandan renk al")}
            onClick={() =>
              new EyeDropper().open().then(
                ({ sRGBHex }) => {
                  const color = parseColor(sRGBHex);
                  if (color) onValueChange(color);
                },
                // Escape: no colour was taken.
                () => undefined,
              )
            }
          >
            <PipetteIcon />
          </Button>
        ) : null}
      </div>
    </div>
  );
}
