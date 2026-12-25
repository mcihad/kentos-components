import { CalculatorIcon, DiffIcon } from "lucide-react";
import { Popover as PopoverPrimitive } from "radix-ui";
import {
  type ChangeEvent,
  type ClipboardEvent,
  type ComponentProps,
  type FocusEvent,
  type KeyboardEvent,
  type ReactNode,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type { CalculationEntry } from "../lib/calculator";
import { usePortalContainer } from "../lib/fullscreen";
import { amountFormat, currencyInfo, formatAmount, maskAmount, parseAmount } from "../lib/money";
import { matchesShortcut } from "../lib/shortcut";
import { useIsMobile } from "../lib/use-mobile";
import { cn, idRefs } from "../lib/utils";
import { ActionSheet, ActionSheetContent } from "./action-sheet";
import { Calculator, type CalculatorLabels } from "./calculator";
import { InputGroup, InputGroupAction, InputGroupAddon, InputGroupInput } from "./input-group";

/*
 * A field for an amount of money: grouped while typed, written in the
 * locale's way with its currency beside it, optionally with a calculator that
 * opens as a dropdown on desktop and a bottom sheet on phones.
 *
 *   <CurrencyInput value={price} onValueChange={setPrice} calculator />
 *   <CurrencyInput value={fee} onValueChange={setFee} currency="USD" locale="en-US" />
 */

/** Texts of a currency field and its calculator. */
export type CurrencyInputLabels = Partial<CalculatorLabels> & {
  /** The ± button phones get with allowNegative. */
  negate?: string;
  negativeAmount?: string;
  belowMin?: (amount: string) => string;
  aboveMax?: (amount: string) => string;
};

// The calculator in a dropdown or sheet. The padding is its own, so a press
// beside the keys keeps the focus on it; in a window too short for all of it,
// it scrolls with confirm and cancel pinned. The dropdown cuts off a ring
// around it, so the display shows that what is typed goes there.
const overlayPanel =
  "rounded-none p-3 focus-visible:shadow-none focus-visible:**:data-[slot=calculator-display]:shadow-(--focus-shadow) **:data-[slot=calculator-footer]:sticky **:data-[slot=calculator-footer]:bottom-0 **:data-[slot=calculator-footer]:-mb-3 **:data-[slot=calculator-footer]:bg-card **:data-[slot=calculator-footer]:pt-1 **:data-[slot=calculator-footer]:pb-3";

const defaultLabels = {
  title: "Hesap makinesi",
  tooLarge: "Sonuç çok büyük. Sayıları küçültün.",
  negate: "İşareti değiştir",
  negativeAmount: "Eksi tutar girilemez.",
  belowMin: (amount: string) => `En az ${amount} girilebilir.`,
  aboveMax: (amount: string) => `En çok ${amount} girilebilir.`,
};

/**
 * An amount of money as `number | null`. Separators, symbol and fraction
 * digits follow `currency` in `locale` and can each be overridden. With
 * `calculator`, its button, Alt+↓ or "=" open a calculator on the amount.
 */
export function CurrencyInput({
  value,
  onValueChange,
  currency = "TRY",
  locale = "tr-TR",
  currencyDisplay = "symbol",
  symbol,
  symbolPosition,
  decimalSeparator,
  groupSeparator,
  fractionDigits,
  padFraction = true,
  liveFormat = true,
  allowNegative = false,
  min,
  max,
  align = "end",
  calculator = false,
  history: historyProp,
  onHistoryChange,
  mobile,
  labels: labelsProp,
  name,
  disabled,
  readOnly,
  className,
  inputClassName,
  onFocus,
  onBlur,
  onKeyDown,
  onPaste,
  "aria-describedby": describedBy,
  ...props
}: Omit<ComponentProps<"input">, "value" | "defaultValue" | "onChange" | "type" | "min" | "max"> & {
  value: number | null;
  onValueChange: (value: number | null) => void;
  /** ISO 4217 code: "TRY", "USD", "EUR". */
  currency?: string;
  /** Where the symbol, separators and fraction digits come from. */
  locale?: string;
  /** What stands for the currency beside the amount. */
  currencyDisplay?: "symbol" | "code" | "none";
  /** Instead of the locale's symbol, e.g. "TL". */
  symbol?: ReactNode;
  symbolPosition?: "start" | "end";
  decimalSeparator?: string;
  /** "" writes no grouping. */
  groupSeparator?: string;
  fractionDigits?: number;
  /** Fills the fraction with zeros when the field is left ("5" → "5,00"). */
  padFraction?: boolean;
  /** Groups the thousands while typing; otherwise when the field is left. */
  liveFormat?: boolean;
  allowNegative?: boolean;
  min?: number;
  max?: number;
  /** Which side the amount is written against. */
  align?: "start" | "end";
  /** A calculator button at the end of the field. */
  calculator?: boolean;
  /** The calculator's finished calculations; kept by the field when left out. */
  history?: readonly CalculationEntry[];
  onHistoryChange?: (history: CalculationEntry[]) => void;
  /** Forces the phone (true) or desktop (false) presentation of the calculator. */
  mobile?: boolean;
  labels?: CurrencyInputLabels;
  /** Classes of the inner input; `className` styles the whole control. */
  inputClassName?: string;
}) {
  const container = usePortalContainer();
  const info = currencyInfo(currency, locale);
  const format = amountFormat(info, { decimalSeparator, groupSeparator, fractionDigits });
  const mark =
    symbol !== undefined
      ? symbol
      : currencyDisplay === "none"
        ? null
        : currencyDisplay === "code"
          ? info.code
          : info.symbol;
  const markSide = symbolPosition ?? info.symbolPosition;
  const labels = { ...defaultLabels, ...labelsProp };
  const locked = disabled || readOnly;
  const sheet = useIsMobile(mobile);

  const options = { ...format, allowNegative, grouping: liveFormat };
  const read = (text: string) => maskAmount(text, 0, { ...format, allowNegative: true }).value;
  const write = (amount: number | null, typing: boolean) =>
    amount === null
      ? ""
      : formatAmount(amount, typing && !liveFormat ? { ...format, groupSeparator: "" } : format, {
          padFraction: padFraction && !typing,
        });
  const clamp = (n: number) =>
    Math.min(max ?? Number.POSITIVE_INFINITY, Math.max(min ?? Number.NEGATIVE_INFINITY, n));
  /** The amount with its currency, for the calculator's messages. */
  const money = (n: number) => {
    const size = formatAmount(Math.abs(n), format);
    const sign = n < 0 ? "-" : "";
    if (typeof mark !== "string" || !mark) return sign + size;
    if (markSide === "end") return `${sign}${size} ${mark}`;
    return `${sign}${mark}${/\p{L}$/u.test(mark) ? " " : ""}${size}`;
  };
  const validate = (n: number) => {
    // More digits than the field can hold.
    if (Math.abs(n) >= 10 ** (15 - format.fractionDigits)) return labels.tooLarge;
    if (!allowNegative && n < 0) return labels.negativeAmount;
    if (min !== undefined && n < min) return labels.belowMin(money(min));
    if (max !== undefined && n > max) return labels.aboveMax(money(max));
    return undefined;
  };

  const [text, setText] = useState(() => write(value, false));
  const typing = useRef(false);
  const edited = useRef(false);
  const shape = [
    format.decimalSeparator,
    format.groupSeparator,
    format.fractionDigits,
    padFraction,
    liveFormat,
  ].join(" ");
  const shownShape = useRef(shape);
  // Counts the moments the text must agree with the value even if neither the
  // value nor the format changed: the application may have refused an edit.
  const [settled, setSettled] = useState(0);
  // Follow outside changes; text that already says the value stays as typed.
  // biome-ignore lint/correctness/useExhaustiveDependencies: read and write change with the shape.
  useLayoutEffect(() => {
    const reshaped = shownShape.current !== shape;
    shownShape.current = shape;
    setText((current) => (!reshaped && read(current) === value ? current : write(value, typing.current)));
  }, [value, shape, settled]);
  const settle = (amount: number | null) => {
    edited.current = false;
    if (amount !== value) onValueChange(amount);
    setText(write(amount, false));
    setSettled((count) => count + 1);
  };

  const group = useRef<HTMLDivElement>(null);
  const find = (selector: string) => group.current?.querySelector<HTMLElement>(selector);

  const [open, setOpen] = useState(false);
  // The presentation chosen at opening is kept until closing, so turning the
  // phone does not throw the calculation away.
  const [openedAsSheet, setOpenedAsSheet] = useState(sheet);
  const asSheet = open ? openedAsSheet : sheet;
  // What the calculator starts from, and a fresh one for every opening.
  const [session, setSession] = useState<{ id: number; amount: number | null }>({ id: 0, amount: null });
  const panel = useRef<HTMLDivElement>(null);
  const pressedOutside = useRef(false);
  const [ownHistory, setOwnHistory] = useState<readonly CalculationEntry[]>([]);
  const openCalculator = () => {
    pressedOutside.current = false;
    setOpenedAsSheet(sheet);
    setSession((last) => ({ id: last.id + 1, amount: read(text) }));
    setOpen(true);
  };

  /** Puts a masked edit into the input, keeping the caret where it belongs. */
  const apply = (input: HTMLInputElement, next: ReturnType<typeof maskAmount>) => {
    input.value = next.text;
    if (document.activeElement === input) input.setSelectionRange(next.caret, next.caret);
    setText(next.text);
    edited.current = true;
    if (next.value !== value) onValueChange(next.value);
  };

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const native = e.nativeEvent as InputEvent;
    apply(
      input,
      maskAmount(input.value, input.selectionStart ?? input.value.length, options, {
        previous: text,
        inputType: native.inputType,
        data: native.data,
      }),
    );
  };
  const handlePaste = (e: ClipboardEvent<HTMLInputElement>) => {
    onPaste?.(e);
    if (e.defaultPrevented || locked) return;
    e.preventDefault();
    const pasted = parseAmount(e.clipboardData.getData("text"), format);
    if (pasted === null) return;
    const input = e.currentTarget;
    const insert = formatAmount(pasted, { ...format, groupSeparator: "" }, { padFraction: false });
    const head = text.slice(0, input.selectionStart ?? text.length);
    const tail = text.slice(input.selectionEnd ?? text.length);
    // A signed amount, or one with a fraction onto another fraction, replaces the field.
    const whole =
      insert.startsWith("-") ||
      (insert.includes(format.decimalSeparator) && (head + tail).includes(format.decimalSeparator));
    const raw = whole ? insert : head + insert + tail;
    const caret = whole ? insert.length : head.length + insert.length;
    apply(input, maskAmount(raw, caret, options, { previous: text, inputType: "insertFromPaste" }));
  };
  const handleFocus = (e: FocusEvent<HTMLInputElement>) => {
    onFocus?.(e);
    typing.current = true;
    edited.current = false;
    if (liveFormat) return;
    const input = e.currentTarget;
    const all = input.selectionStart === 0 && input.selectionEnd === input.value.length && input.value !== "";
    input.value = write(value, true);
    setText(input.value);
    // Tabbing in selects everything; rewriting the text must not lose that.
    if (all) input.select();
  };
  const handleBlur = (e: FocusEvent<HTMLInputElement>) => {
    onBlur?.(e);
    typing.current = false;
    if (!edited.current) {
      setText(write(value, false));
      return;
    }
    const typed = read(text);
    settle(typed === null ? null : clamp(typed));
  };
  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    onKeyDown?.(e);
    if (e.defaultPrevented || !calculator || locked) return;
    const equals = e.key === "=" && !e.ctrlKey && !e.metaKey && !e.altKey;
    if (!equals && !matchesShortcut(e.nativeEvent, "alt+down")) return;
    e.preventDefault();
    openCalculator();
  };
  const negate = () => {
    const input = find("[data-slot=input-group-input]") as HTMLInputElement | null | undefined;
    if (!input) return;
    const flipped = text.startsWith("-") ? text.slice(1) : `-${text}`;
    const next = maskAmount(flipped, flipped.length, options);
    // Outside the field no blur will follow: the limits apply now.
    if (document.activeElement !== input) settle(next.value === null ? null : clamp(next.value));
    else apply(input, next);
  };
  const confirm = (amount: number) => {
    setOpen(false);
    settle(amount);
  };

  const markId = useId();
  const trigger = (
    <InputGroupAction
      data-calculator
      aria-label={labels.title}
      aria-haspopup="dialog"
      aria-expanded={open}
      disabled={locked}
      className="px-0"
      // The dropdown the trigger would point at does not exist in a sheet.
      {...(asSheet ? { "aria-controls": undefined } : null)}
    >
      <CalculatorIcon />
    </InputGroupAction>
  );
  const field = (
    <InputGroup ref={group} className={className}>
      {allowNegative && !locked ? (
        // Phone number pads have no minus key.
        <InputGroupAction
          align="start"
          aria-label={labels.negate}
          onMouseDown={(e) => e.preventDefault()}
          onClick={negate}
          className="px-0 md:hidden"
        >
          <DiffIcon />
        </InputGroupAction>
      ) : null}
      {mark && markSide === "start" ? <InputGroupAddon id={markId}>{mark}</InputGroupAddon> : null}
      <InputGroupInput
        type="text"
        inputMode={format.fractionDigits > 0 ? "decimal" : "numeric"}
        autoComplete="off"
        value={text}
        disabled={disabled}
        readOnly={readOnly}
        aria-describedby={idRefs(describedBy, mark && markId)}
        onChange={handleChange}
        onPaste={handlePaste}
        onFocus={handleFocus}
        onBlur={handleBlur}
        onKeyDown={handleKeyDown}
        className={cn("tabular", align === "end" ? "text-end" : "text-start", inputClassName)}
        {...props}
      />
      {mark && markSide === "end" ? (
        <InputGroupAddon align="end" id={markId} className="pr-2.5">
          {mark}
        </InputGroupAddon>
      ) : null}
      {calculator ? <PopoverPrimitive.Trigger asChild>{trigger}</PopoverPrimitive.Trigger> : null}
    </InputGroup>
  );
  // A form posts the plain number ("1250.5"), not the formatted text.
  const posted = name ? (
    <input type="hidden" name={name} form={props.form} value={value ?? ""} disabled={disabled} />
  ) : null;

  if (!calculator) {
    return (
      <>
        {field}
        {posted}
      </>
    );
  }

  const keypad = (
    <Calculator
      key={session.id}
      ref={panel}
      mobile={asSheet}
      historyPlacement="side"
      defaultValue={session.amount}
      fractionDigits={format.fractionDigits}
      decimalSeparator={format.decimalSeparator}
      groupSeparator={format.groupSeparator}
      formatValue={money}
      validate={validate}
      history={historyProp ?? ownHistory}
      onHistoryChange={(next) => {
        setOwnHistory(next);
        onHistoryChange?.(next);
      }}
      onConfirm={confirm}
      onCancel={() => setOpen(false)}
      labels={labelsProp}
      className={overlayPanel}
    />
  );
  const focusPanel = (e: Event) => {
    e.preventDefault();
    panel.current?.focus({ preventScroll: true });
  };

  // One tree for both presentations, so the input is never remounted.
  return (
    <>
      <PopoverPrimitive.Root
        open={open && !asSheet}
        onOpenChange={(next) => (next ? openCalculator() : setOpen(false))}
      >
        <PopoverPrimitive.Anchor asChild>{field}</PopoverPrimitive.Anchor>
        {asSheet ? null : (
          <PopoverPrimitive.Portal container={container}>
            <PopoverPrimitive.Content
              align="end"
              sideOffset={4}
              collisionPadding={8}
              aria-label={labels.title}
              onOpenAutoFocus={focusPanel}
              onInteractOutside={() => {
                pressedOutside.current = true;
              }}
              onCloseAutoFocus={(e) => {
                // A press elsewhere keeps its own focus.
                if (pressedOutside.current) return;
                e.preventDefault();
                find("[data-slot=input-group-input]")?.focus();
              }}
              className="relative z-50 max-h-(--radix-popover-content-available-height) w-124 max-w-[calc(100vw-1rem)] origin-(--radix-popover-content-transform-origin) overflow-y-auto rounded-lg border bg-popover text-popover-foreground shadow-(--shadow-lg) outline-none data-[state=closed]:animate-out data-[state=open]:animate-in data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95"
            >
              {keypad}
            </PopoverPrimitive.Content>
          </PopoverPrimitive.Portal>
        )}
      </PopoverPrimitive.Root>
      {asSheet ? (
        <ActionSheet open={open} onOpenChange={setOpen}>
          <ActionSheetContent
            title={labels.title}
            showCancel={false}
            bodyClassName="p-0"
            onOpenAutoFocus={focusPanel}
            // Back to the button, not the input: that would raise the keyboard.
            onCloseAutoFocus={(e) => {
              e.preventDefault();
              find("[data-calculator]")?.focus({ preventScroll: true });
            }}
          >
            {keypad}
          </ActionSheetContent>
        </ActionSheet>
      ) : null}
      {posted}
    </>
  );
}
