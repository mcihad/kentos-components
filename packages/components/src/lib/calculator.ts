/*
 * The calculator's arithmetic, without any interface. Expressions are plain
 * strings of decimal numbers ("." as the point), + - * / %, and parentheses;
 * × and ÷ come before + and −. Everything is computed in fixed point with 12
 * decimals, so 0.1 + 0.2 is 0.3.
 */

import { groupDigits } from "./money";

/** What is on the display. A settled expression is a result: a digit replaces it. */
export type CalculatorState = { expression: string; settled: boolean };

/** One key of the keypad; "parens" opens or closes, whichever fits. */
export type CalculatorKey =
  | "0"
  | "1"
  | "2"
  | "3"
  | "4"
  | "5"
  | "6"
  | "7"
  | "8"
  | "9"
  | "."
  | "+"
  | "-"
  | "*"
  | "/"
  | "%"
  | "("
  | ")"
  | "parens"
  | "sign"
  | "backspace"
  | "clear";

/** The result of an expression, or why it has none. */
export type Evaluation = { value: number; text: string } | { error: "division" | "range" };

/** A finished calculation kept in the history. */
export type CalculationEntry = { expression: string; result: number };

/** Decimals a result is shown with. */
export const resultDecimals = 8;

const scaleDigits = 12;
const scale = 10n ** 12n;
const limit = 10n ** 15n * scale;

const endsValue = /[\d)%]$/;
const trailingNumber = (expression: string) => /(\d+\.?\d*)?$/.exec(expression)?.[0] ?? "";

function toFixedPoint(number: string): bigint {
  const [integer = "", fraction = ""] = number.split(".");
  return BigInt(integer || "0") * scale + BigInt(fraction.padEnd(scaleDigits, "0").slice(0, scaleDigits));
}

function toText(amount: bigint): string {
  const size = amount < 0n ? -amount : amount;
  const fraction = (size % scale).toString().padStart(scaleDigits, "0").replace(/0+$/, "");
  return `${amount < 0n ? "-" : ""}${size / scale}${fraction ? `.${fraction}` : ""}`;
}

/** a / b rounded half away from zero. */
function divide(a: bigint, b: bigint): bigint {
  const negative = a < 0n !== b < 0n;
  const x = a < 0n ? -a : a;
  const y = b < 0n ? -b : b;
  const quotient = (x * 2n + y) / (y * 2n);
  return negative ? -quotient : quotient;
}

/** A plain number with its fraction cut to `digits` places, half away from zero. */
function shorten(number: string, digits: number): string {
  if ((number.split(".")[1]?.length ?? 0) <= digits) return number;
  const negative = number.startsWith("-");
  const step = 10n ** BigInt(scaleDigits - digits);
  const short = toText(divide(toFixedPoint(negative ? number.slice(1) : number), step) * step);
  return negative && short !== "0" ? `-${short}` : short;
}

/** The display holding a value: empty for null, otherwise a settled result. */
export function calculatorState(value: number | null): CalculatorState {
  if (value === null || !Number.isFinite(value)) return { expression: "", settled: false };
  const text = String(value);
  return {
    expression: text.includes("e") ? value.toFixed(scaleDigits).replace(/\.?0+$/, "") : text,
    settled: true,
  };
}

/** The display after a key, keeping the expression well formed. */
export function pressKey(state: CalculatorState, key: CalculatorKey): CalculatorState {
  const { expression, settled } = state;
  const typed = (next: string): CalculatorState => ({ expression: next, settled: false });
  const times = /[)%]$/.test(expression) ? "*" : "";

  if (key === "clear") return typed("");
  if (key === "backspace") {
    // From a result, the digit that is deleted is the last one on the display.
    const shown = settled ? shorten(expression, resultDecimals) : expression;
    return shown ? typed(shown.slice(0, -1)) : state;
  }
  if (/^\d$/.test(key)) {
    if (settled) return typed(key);
    const number = trailingNumber(expression);
    if (number === "0") return typed(expression.slice(0, -1) + key);
    if (number.replace(".", "").length >= 15) return state;
    return typed(expression + times + key);
  }
  if (key === ".") {
    if (settled) return typed("0.");
    const number = trailingNumber(expression);
    if (number.includes(".")) return state;
    return typed(number ? `${expression}.` : `${expression}${times}0.`);
  }

  const base = expression.replace(/\.$/, "");
  if (key === "+" || key === "-" || key === "*" || key === "/") {
    if (!base || base.endsWith("(")) return key === "-" ? typed(`${base}-`) : state;
    // "5 × −2": a minus after × or ÷ belongs to the next number.
    if (key === "-" && /[*/]$/.test(base)) return typed(`${base}-`);
    const head = base.replace(/[+\-*/]+$/, "");
    if (!head || head.endsWith("(")) return typed(key === "-" ? `${head}-` : head);
    return typed(head + key);
  }
  if (key === "%") return /[\d)]$/.test(base) ? typed(`${base}%`) : state;
  if (key === "(" || key === ")" || key === "parens") {
    const open = base.split("(").length - base.split(")").length;
    const closable = open > 0 && endsValue.test(base);
    if (key === ")" || (key === "parens" && closable)) return closable ? typed(`${base})`) : state;
    if (settled) return typed("(");
    return typed(`${base}${endsValue.test(base) ? "*" : ""}(`);
  }

  // The sign of the last number.
  const number = /\d+\.?\d*%?$/.exec(expression);
  if (!number) {
    if (expression === "") return typed("-");
    return expression === "-" ? typed("") : state;
  }
  const head = expression.slice(0, number.index);
  let signed: string;
  if (/(^|[+\-*/(])-$/.test(head)) signed = head.slice(0, -1);
  else if (head.endsWith("+")) signed = `${head.slice(0, -1)}-`;
  else if (head.endsWith("-")) signed = `${head.slice(0, -1)}+`;
  else signed = `${head}-`;
  return { expression: signed + number[0], settled };
}

/** The expression with a dangling operator dropped and parentheses closed. */
export function completeExpression(expression: string): string {
  const trimmed = expression.replace(/[+\-*/(.]+$/, "");
  const open = trimmed.split("(").length - trimmed.split(")").length;
  return trimmed + ")".repeat(Math.max(0, open));
}

/** True when there is something to work out, not just a number. */
export function hasOperation(expression: string): boolean {
  return /[\d)%.][+\-*/]|%|\(/.test(completeExpression(expression));
}

/**
 * Works an expression out; null while it holds nothing complete. A percentage
 * added or subtracted is a share of what stands before it (1000 + 20% =
 * 1200); elsewhere it is a hundredth (1000 × 20% = 200).
 */
export function evaluate(expression: string): Evaluation | null {
  const source = completeExpression(expression);
  if (!source) return null;
  let at = 0;
  const fail = (reason: "division" | "range" | "syntax"): never => {
    throw reason;
  };
  const bounded = (amount: bigint) => (amount > limit || amount < -limit ? fail("range") : amount);

  type Term = { value: bigint; percent: boolean };
  const factor = (): Term => {
    if (source[at] === "-") {
      at += 1;
      const inner = factor();
      return { value: -inner.value, percent: inner.percent };
    }
    let value: bigint;
    if (source[at] === "(") {
      at += 1;
      value = sum();
      if (source[at] !== ")") fail("syntax");
      at += 1;
    } else {
      const number = /^\d*\.?\d*/.exec(source.slice(at))?.[0] ?? "";
      if (!/\d/.test(number)) fail("syntax");
      at += number.length;
      value = bounded(toFixedPoint(number));
    }
    let percent = false;
    while (source[at] === "%") {
      at += 1;
      value = divide(value, 100n);
      percent = true;
    }
    return { value, percent };
  };
  const product = (): Term => {
    let term = factor();
    while (source[at] === "*" || source[at] === "/") {
      const operator = source[at];
      at += 1;
      const next = factor();
      if (operator === "/" && next.value === 0n) fail("division");
      const value =
        operator === "*" ? divide(term.value * next.value, scale) : divide(term.value * scale, next.value);
      term = { value: bounded(value), percent: false };
    }
    return term;
  };
  function sum(): bigint {
    let total = product().value;
    while (source[at] === "+" || source[at] === "-") {
      const operator = source[at];
      at += 1;
      const term = product();
      const amount = term.percent ? divide(total * term.value, scale) : term.value;
      total = bounded(operator === "+" ? total + amount : total - amount);
    }
    return total;
  }

  try {
    const total = sum();
    if (at < source.length) return null;
    const text = toText(total);
    return { value: Number(text), text };
  } catch (reason) {
    return reason === "division" || reason === "range" ? { error: reason } : null;
  }
}

/** An expression as it reads: "1.250,5 × 1,2 − 10%". Longer fractions are rounded to `maxDecimals`. */
export function formatExpression(
  expression: string,
  {
    decimalSeparator = ",",
    groupSeparator = ".",
  }: { decimalSeparator?: string; groupSeparator?: string } = {},
  maxDecimals = scaleDigits,
): string {
  const tokens = expression.match(/\d+\.?\d*|\.\d*|[+\-*/%()]/g) ?? [];
  const signs: Record<string, string> = { "+": "+", "-": "−", "*": "×", "/": "÷" };
  return tokens
    .map((token, i) => {
      if (/[\d.]/.test(token)) {
        const [integer = "", fraction] = shorten(token, maxDecimals).split(".");
        const tail = fraction === undefined ? "" : decimalSeparator + fraction;
        return groupDigits(integer, groupSeparator) + tail;
      }
      const sign = signs[token];
      if (!sign) return token;
      const previous = tokens[i - 1];
      const unary = previous === undefined || "+-*/(".includes(previous);
      return unary ? sign : ` ${sign} `;
    })
    .join("");
}
