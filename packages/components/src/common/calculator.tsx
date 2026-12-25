import { DeleteIcon, HistoryIcon, Trash2Icon } from "lucide-react";
import {
  type ClipboardEvent,
  type ComponentProps,
  type KeyboardEvent,
  type MouseEvent,
  useState,
} from "react";
import {
  type CalculationEntry,
  type CalculatorKey,
  type CalculatorState,
  calculatorState,
  completeExpression,
  evaluate,
  formatExpression,
  hasOperation,
  pressKey,
  resultDecimals,
} from "../lib/calculator";
import { formatAmount, parseAmount, roundAmount } from "../lib/money";
import { ariaShortcut, formatShortcut, matchesShortcut } from "../lib/shortcut";
import { useIsMobile } from "../lib/use-mobile";
import { cn } from "../lib/utils";
import { Button } from "../ui/button";
import { Kbd } from "./kbd";

/*
 * A calculator panel with a history, for a popover, a sheet or a card: it
 * types from the keyboard on desktop and from its keys on phones, and hands
 * its result back with onConfirm. It holds no text field, so a phone keyboard
 * never covers the keys.
 *
 *   <Calculator defaultValue={amount} onConfirm={setAmount} onCancel={close} />
 */

/** Texts of the calculator. */
export type CalculatorLabels = {
  title: string;
  display: string;
  history: string;
  historyEmpty: string;
  clearHistory: string;
  cancel: string;
  confirm: string;
  clear: string;
  backspace: string;
  parentheses: string;
  percent: string;
  divide: string;
  multiply: string;
  subtract: string;
  add: string;
  sign: string;
  decimal: string;
  equals: string;
  divisionByZero: string;
  tooLarge: string;
  /** Before the amount that will be handed back when rounding changes it. */
  rounded: string;
};

const defaultLabels: CalculatorLabels = {
  title: "Hesap makinesi",
  display: "Ekran",
  history: "Geçmiş",
  historyEmpty: "Henüz işlem yok.",
  clearHistory: "Geçmişi temizle",
  cancel: "Vazgeç",
  confirm: "Uygula",
  clear: "Temizle",
  backspace: "Son karakteri sil",
  parentheses: "Parantez",
  percent: "Yüzde",
  divide: "Bölü",
  multiply: "Çarpı",
  subtract: "Eksi",
  add: "Artı",
  sign: "İşareti değiştir",
  decimal: "Ondalık ayracı",
  equals: "Eşittir",
  divisionByZero: "Sıfıra bölünemez.",
  tooLarge: "Sonuç çok büyük. Sayıları küçültün.",
  rounded: "Uygulanacak",
};

const historyLimit = 20;

type Key = { key: CalculatorKey | "="; face: string; label?: keyof CalculatorLabels; operator?: boolean };

const digit = (face: string): Key => ({ key: face as CalculatorKey, face });

const keys: readonly Key[] = [
  { key: "clear", face: "C", label: "clear", operator: true },
  { key: "parens", face: "( )", label: "parentheses", operator: true },
  { key: "%", face: "%", label: "percent", operator: true },
  { key: "/", face: "÷", label: "divide", operator: true },
  digit("7"),
  digit("8"),
  digit("9"),
  { key: "*", face: "×", label: "multiply", operator: true },
  digit("4"),
  digit("5"),
  digit("6"),
  { key: "-", face: "−", label: "subtract", operator: true },
  digit("1"),
  digit("2"),
  digit("3"),
  { key: "+", face: "+", label: "add", operator: true },
  { key: "sign", face: "±", label: "sign" },
  digit("0"),
  { key: ".", face: ",", label: "decimal" },
  { key: "=", face: "=", label: "equals", operator: true },
];

const typedKeys: Record<string, CalculatorKey> = {
  ".": ".",
  ",": ".",
  "+": "+",
  "-": "-",
  "−": "-",
  "*": "*",
  x: "*",
  X: "*",
  "×": "*",
  "/": "/",
  "÷": "/",
  "%": "%",
  "(": "(",
  ")": ")",
  Backspace: "backspace",
  Delete: "clear",
  c: "clear",
  C: "clear",
  n: "sign",
  N: "sign",
  F9: "sign",
};

// A pointer on a key must not move the focus off the panel, which hears the keyboard.
const keepFocus = (e: MouseEvent) => e.preventDefault();

/** Brings a value onto the display: after a dangling operator it completes it, otherwise it replaces. */
function bring(state: CalculatorState, value: number): CalculatorState {
  const { expression } = calculatorState(value);
  return !state.settled && /[+\-*/(]$/.test(state.expression)
    ? { expression: state.expression + expression, settled: false }
    : { expression, settled: true };
}

/**
 * Calculator with parentheses, percentages and a history of results. Enter
 * works out the line and, on a result, confirms; confirmShortcut does both at
 * once.
 */
export function Calculator({
  defaultValue = null,
  onConfirm,
  onCancel,
  fractionDigits = 2,
  decimalSeparator = ",",
  groupSeparator = ".",
  formatValue,
  validate,
  confirmShortcut = "mod+enter",
  history: historyProp,
  onHistoryChange,
  historyPlacement = "top",
  mobile,
  labels: labelsProp,
  className,
  onKeyDown,
  onPaste,
  ...props
}: Omit<ComponentProps<"div">, "defaultValue"> & {
  /** The number on the display at the start; an operator continues from it. */
  defaultValue?: number | null;
  /** The result, rounded to fractionDigits. */
  onConfirm: (value: number) => void;
  /** Shows a cancel button; Escape calls it too. */
  onCancel?: () => void;
  fractionDigits?: number;
  decimalSeparator?: string;
  groupSeparator?: string;
  /** How the amount to be confirmed reads, e.g. with its currency. */
  formatValue?: (value: number) => string;
  /** Why a result cannot be confirmed, if it cannot. */
  validate?: (value: number) => string | undefined;
  /** Works out and confirms in one press (lib/shortcut). */
  confirmShortcut?: string;
  /** Finished calculations, newest first; kept inside when left out. */
  history?: readonly CalculationEntry[];
  onHistoryChange?: (history: CalculationEntry[]) => void;
  /** Desktop: the history above the display, or in a column beside the keys (give it 30rem). */
  historyPlacement?: "top" | "side";
  /** Forces the phone (true) or desktop (false) presentation; phones show the history on demand. */
  mobile?: boolean;
  labels?: Partial<CalculatorLabels>;
}) {
  const labels = { ...defaultLabels, ...labelsProp };
  const phone = useIsMobile(mobile);
  const beside = !phone && historyPlacement === "side";
  const [state, setState] = useState(() => calculatorState(defaultValue));
  const [worked, setWorked] = useState<string | null>(null);
  const [ownHistory, setOwnHistory] = useState<readonly CalculationEntry[]>([]);
  const [listed, setListed] = useState(false);
  const history = historyProp ?? ownHistory;

  const separators = { decimalSeparator, groupSeparator };
  const format = { ...separators, fractionDigits };
  const write = (expression: string, decimals = resultDecimals) =>
    formatExpression(expression, separators, decimals);

  const outcome = evaluate(state.expression);
  const total = outcome && "value" in outcome ? outcome : null;
  const amount = total ? roundAmount(total.value, fractionDigits) : null;
  const problem =
    outcome && "error" in outcome
      ? outcome.error === "division"
        ? labels.divisionByZero
        : labels.tooLarge
      : amount === null
        ? undefined
        : validate?.(amount);
  const pending = !state.settled && hasOperation(state.expression);
  const ready = amount !== null && !problem;
  const note =
    problem ??
    [
      pending && total ? `= ${write(total.text)}` : "",
      total && amount !== null && amount !== total.value
        ? `${labels.rounded}: ${formatValue ? formatValue(amount) : formatAmount(amount, format)}`
        : "",
    ]
      .filter(Boolean)
      .join(" · ");
  // A loaded or finished value is shown rounded; what is being typed as typed.
  const shown = state.expression ? write(state.expression, state.settled ? resultDecimals : 12) : "0";

  const setHistory = (next: CalculationEntry[]) => {
    setOwnHistory(next);
    onHistoryChange?.(next);
  };
  const record = () => {
    if (!pending || !total) return;
    const entry = { expression: completeExpression(state.expression), result: total.value };
    setHistory([entry, ...history].slice(0, historyLimit));
  };
  const press = (key: CalculatorKey) => {
    setState((current) => pressKey(current, key));
    setWorked(null);
  };
  const equals = () => {
    if (!pending || !total) return;
    record();
    setWorked(completeExpression(state.expression));
    setState({ expression: total.text, settled: true });
  };
  const confirm = () => {
    if (!ready) return;
    record();
    onConfirm(amount);
  };
  const reuse = (value: number) => {
    setState((current) => bring(current, value));
    setWorked(null);
    setListed(false);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(e);
    if (e.defaultPrevented || e.nativeEvent.isComposing) return;
    if (matchesShortcut(e.nativeEvent, confirmShortcut)) {
      e.preventDefault();
      confirm();
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    // A focused button (history, cancel, confirm) keeps its own Enter and Space.
    if ((e.key === "Enter" || e.key === " ") && (e.target as Element).closest("button")) return;
    if (e.key === "Escape" && onCancel) onCancel();
    else if (e.key === "Enter") {
      if (pending) equals();
      else confirm();
    } else if (e.key === "=") equals();
    else {
      const key = /^\d$/.test(e.key)
        ? (e.key as CalculatorKey)
        : e.key === decimalSeparator || e.code === "NumpadDecimal"
          ? "."
          : typedKeys[e.key];
      if (!key) return;
      press(key);
    }
    e.preventDefault();
  };

  const handlePaste = (e: ClipboardEvent<HTMLDivElement>) => {
    onPaste?.(e);
    if (e.defaultPrevented) return;
    const value = parseAmount(e.clipboardData.getData("text"), format);
    if (value === null) return;
    e.preventDefault();
    reuse(value);
  };

  const historyHeader = (
    <div className="flex min-h-7 items-center justify-between gap-2">
      <span className="flex items-center gap-1.5 font-medium text-muted-foreground text-xs">
        <HistoryIcon aria-hidden className="size-3.5" />
        {labels.history}
      </span>
      {history.length ? (
        <Button
          type="button"
          variant="ghost"
          size={phone ? "icon-sm" : "icon-xs"}
          aria-label={labels.clearHistory}
          onClick={(e) => {
            // The button goes away with the history: keep the focus on the panel.
            e.currentTarget.closest<HTMLElement>("[data-slot=calculator]")?.focus();
            setHistory([]);
          }}
        >
          <Trash2Icon />
        </Button>
      ) : null}
    </div>
  );
  const historyList = history.length ? (
    <ul className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain p-0.5">
      {history.map((entry, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: newest first, so counting from the end is stable.
        <li key={`${history.length - i} ${entry.expression}`}>
          <button
            type="button"
            onClick={(e) => {
              // The list may unmount: put the focus back on the panel first.
              e.currentTarget.closest<HTMLElement>("[data-slot=calculator]")?.focus();
              reuse(entry.result);
            }}
            className="tabular grid min-h-11 w-full content-center justify-items-end rounded-md px-2 py-1 outline-none hover:bg-(--surface-hover) focus-visible:shadow-(--focus-shadow)"
          >
            <span className="max-w-full truncate text-muted-foreground text-xs">
              {write(entry.expression)} =
            </span>
            <span className="max-w-full truncate font-semibold text-sm text-strong">
              {write(calculatorState(entry.result).expression)}
            </span>
          </button>
        </li>
      ))}
    </ul>
  ) : (
    <p className="grid flex-1 place-items-center text-center text-muted-foreground text-xs">
      {labels.historyEmpty}
    </p>
  );
  const historyPanel = (className: string) => (
    <div data-slot="calculator-history" className={cn("flex min-h-0 flex-col gap-1", className)}>
      {historyHeader}
      {historyList}
    </div>
  );

  const footerHeight = phone ? "h-12 md:h-12" : "";

  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset would add form semantics to a keypad.
    <div
      role="group"
      aria-label={labels.title}
      // A tab stop: standing alone with nothing to confirm, nothing else is one.
      // biome-ignore lint/a11y/noNoninteractiveTabindex: the panel is where the keyboard types.
      tabIndex={0}
      data-slot="calculator"
      className={cn(
        "grid gap-2 rounded-md outline-none focus-visible:shadow-(--focus-shadow)",
        beside && "grid-cols-[11rem_minmax(0,1fr)] gap-3",
        className,
      )}
      onKeyDown={handleKeyDown}
      onPaste={handlePaste}
      {...props}
    >
      {beside ? (
        // Takes the height of the keys beside it, however long the history grows.
        <div className="relative border-r pr-2">{historyPanel("absolute inset-0 right-2")}</div>
      ) : phone ? null : (
        historyPanel("h-32")
      )}
      <div className="grid min-w-0 content-start gap-2">
        <div
          data-slot="calculator-display"
          className="tabular grid min-w-0 gap-0.5 rounded-lg border bg-(--surface-muted) py-2 pr-1.5 pl-3 text-right"
        >
          <div className="h-4 truncate pr-1.5 text-muted-foreground text-xs">
            {worked ? `${write(worked, 12)} =` : ""}
          </div>
          <div className="flex items-center gap-1">
            <output
              aria-label={labels.display}
              className={cn(
                "flex h-10 min-w-0 flex-1 items-center justify-end overflow-hidden whitespace-nowrap font-semibold text-strong",
                shown.length > 18 ? "text-lg" : shown.length > 12 ? "text-2xl" : "text-3xl",
              )}
            >
              <span>{shown}</span>
            </output>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              tabIndex={-1}
              aria-label={labels.backspace}
              onMouseDown={keepFocus}
              onClick={() => press("backspace")}
              className="touch-manipulation select-none"
            >
              <DeleteIcon />
            </Button>
          </div>
          <div
            aria-live="polite"
            className={cn(
              "h-5 truncate pr-1.5 text-sm",
              problem ? "text-destructive" : "text-muted-foreground",
            )}
          >
            {note}
          </div>
        </div>
        {phone && listed ? (
          // As tall as the keys it replaces, so nothing jumps.
          historyPanel("h-[17rem]")
        ) : (
          <div data-slot="calculator-keys" className={cn("grid grid-cols-4", phone ? "gap-2" : "gap-1.5")}>
            {keys.map(({ key, face, label, operator }) => (
              <Button
                key={key}
                type="button"
                variant={operator ? "secondary" : "outline"}
                tabIndex={-1}
                data-key={key}
                aria-label={label ? labels[label] : undefined}
                onMouseDown={keepFocus}
                onClick={() => (key === "=" ? equals() : press(key))}
                className={cn(
                  "touch-manipulation select-none text-lg",
                  phone ? "h-12 md:h-12" : "h-[max(var(--control-h-lg),2.75rem)] md:h-(--control-h-lg)",
                  operator && "text-brand-ink",
                )}
              >
                {key === "." ? decimalSeparator : face}
              </Button>
            ))}
          </div>
        )}
        <div data-slot="calculator-footer" className="flex gap-2">
          {phone ? (
            <Button
              type="button"
              variant={listed ? "secondary" : "outline"}
              size="icon"
              aria-label={labels.history}
              aria-pressed={listed}
              onClick={() => setListed(!listed)}
              className="size-12 md:size-12"
            >
              <HistoryIcon />
            </Button>
          ) : null}
          {onCancel ? (
            <Button type="button" variant="outline" onClick={onCancel} className={cn("flex-1", footerHeight)}>
              {labels.cancel}
            </Button>
          ) : null}
          <Button
            type="button"
            onClick={confirm}
            disabled={!ready}
            aria-keyshortcuts={ariaShortcut(confirmShortcut)}
            className={cn("flex-[2]", footerHeight)}
          >
            {labels.confirm}
            {phone ? null : (
              <span aria-hidden className="max-md:hidden">
                <Kbd className="border-current/30 bg-transparent text-current">
                  {formatShortcut(confirmShortcut)}
                </Kbd>
              </span>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
