import { describe, expect, it } from "vitest";
import {
  amountFormat,
  currencyInfo,
  formatAmount,
  formatMoney,
  maskAmount,
  parseAmount,
  roundAmount,
} from "./money";

const tr = { decimalSeparator: ",", groupSeparator: ".", fractionDigits: 2 };
const en = { decimalSeparator: ".", groupSeparator: ",", fractionDigits: 2 };

/** Types `text` one key at a time at the caret, as a browser would report it. */
function type(keys: string, start = "", at = start.length, format = tr) {
  let state = { text: start, caret: at, value: null as number | null };
  for (const key of keys) {
    const raw = state.text.slice(0, state.caret) + key + state.text.slice(state.caret);
    state = maskAmount(raw, state.caret + 1, format, {
      previous: state.text,
      inputType: "insertText",
      data: key,
    });
  }
  return state;
}

function erase(text: string, caret: number, forward = false) {
  const cut = forward ? caret : caret - 1;
  const raw = text.slice(0, cut) + text.slice(cut + 1);
  return maskAmount(raw, cut, tr, {
    previous: text,
    inputType: forward ? "deleteContentForward" : "deleteContentBackward",
  });
}

describe("currencyInfo", () => {
  it("follows the locale", () => {
    expect(currencyInfo()).toMatchObject({
      symbol: "₺",
      symbolPosition: "start",
      decimalSeparator: ",",
      groupSeparator: ".",
      fractionDigits: 2,
    });
    expect(currencyInfo("USD", "en-US")).toMatchObject({
      symbol: "$",
      decimalSeparator: ".",
      groupSeparator: ",",
    });
    expect(currencyInfo("EUR", "de-DE").symbolPosition).toBe("end");
    expect(currencyInfo("JPY").fractionDigits).toBe(0);
    expect(currencyInfo("JPY").decimalSeparator).toBe(",");
  });

  it("never gives two equal separators", () => {
    expect(amountFormat(tr, { decimalSeparator: "." })).toMatchObject({
      decimalSeparator: ".",
      groupSeparator: ",",
    });
    expect(amountFormat(tr, { groupSeparator: "," })).toMatchObject({
      decimalSeparator: ".",
      groupSeparator: ",",
    });
    expect(amountFormat(tr, { decimalSeparator: ".", groupSeparator: "." }).groupSeparator).toBe("");
    expect(amountFormat(tr, { groupSeparator: " ", fractionDigits: 3 })).toEqual({
      decimalSeparator: ",",
      groupSeparator: " ",
      fractionDigits: 3,
    });
  });
});

describe("formatting", () => {
  it("rounds without binary noise", () => {
    expect(roundAmount(1.005, 2)).toBe(1.01);
    expect(roundAmount(-2.675, 2)).toBe(-2.68);
    expect(roundAmount(0.000_000_1, 2)).toBe(0);
    expect(roundAmount(-0.001, 2)).toBe(0);
  });

  it("writes amounts", () => {
    expect(formatAmount(1_234_567.5, tr)).toBe("1.234.567,50");
    expect(formatAmount(1250.5, tr, { padFraction: false })).toBe("1.250,5");
    expect(formatAmount(-1000, en, { padFraction: false })).toBe("-1,000");
    expect(formatAmount(1000, { ...tr, groupSeparator: "", fractionDigits: 0 })).toBe("1000");
    expect(formatMoney(1250.5)).toBe("₺1.250,50");
  });
});

describe("maskAmount", () => {
  it("groups while typing", () => {
    expect(type("1234567")).toEqual({ text: "1.234.567", caret: 9, value: 1_234_567 });
    expect(type("1250,5")).toEqual({ text: "1.250,5", caret: 7, value: 1250.5 });
  });

  it("keeps the caret beside a digit typed in the middle", () => {
    // 1|.000 → type 9 → 19|.000
    expect(type("9", "1.000", 1)).toMatchObject({ text: "19.000", caret: 2 });
  });

  it("takes any typed separator as the decimal one, only once", () => {
    expect(type("12.5")).toMatchObject({ text: "12,5", value: 12.5 });
    expect(type("12,5,")).toMatchObject({ text: "12,5", caret: 4 });
    expect(type(",", "12,5", 1)).toMatchObject({ text: "12,5", caret: 1 });
    expect(type("12,5", "", 0, en)).toMatchObject({ text: "12.5" });
    expect(type("1,5", "", 0, { ...tr, fractionDigits: 0 })).toMatchObject({ text: "15" });
  });

  it("starts a fraction with a zero and trims extra digits and zeros", () => {
    expect(type(",")).toEqual({ text: "0,", caret: 2, value: 0 });
    expect(type(",05")).toMatchObject({ text: "0,05", value: 0.05 });
    expect(type("1,2345")).toMatchObject({ text: "1,23" });
    expect(type("007")).toMatchObject({ text: "7", caret: 1 });
  });

  it("takes the digit beside a deleted group separator", () => {
    // 1.|250 ⌫ → |250
    expect(erase("1.250", 2)).toMatchObject({ text: "250", caret: 0 });
    // 12.|500 ⌫ → 1|.500
    expect(erase("12.500", 3)).toMatchObject({ text: "1.500", caret: 1 });
    // 1|.250 ⌦ → 1|50
    expect(erase("1.250", 1, true)).toMatchObject({ text: "150", caret: 1 });
    expect(erase("1.250", 5)).toMatchObject({ text: "125", caret: 3 });
  });

  it("never moves a digit to another power of ten", () => {
    // 1|,50 ⌫ 2 → 2,50
    const emptied = erase("1,50", 1);
    expect(emptied).toMatchObject({ text: "0,50", caret: 1 });
    expect(type("2", emptied.text, emptied.caret)).toMatchObject({ text: "2,50", value: 2.5 });
    // 1|.000 ⌫ 2 → 2.000
    const bare = erase("1.000", 1);
    expect(bare).toMatchObject({ text: "000", caret: 0, value: 0 });
    expect(type("2", bare.text, bare.caret)).toMatchObject({ text: "2.000", value: 2000 });
  });

  it("refuses a digit that does not fit instead of dropping another", () => {
    const full = "1.234.567.890.123";
    expect(type("9", full, 0)).toMatchObject({ text: full, caret: 0, value: 1_234_567_890_123 });
  });

  it("reads text that arrives in one piece with its own separators", () => {
    const arrive = (raw: string, inputType: string | undefined, previous = "", data: string | null = null) =>
      maskAmount(raw, raw.length, tr, { previous, inputType, data }).text;
    expect(arrive("1250.50", "insertText", "", "1250.50")).toBe("1.250,5");
    expect(arrive("1250.50", "insertFromDrop")).toBe("1.250,5");
    expect(arrive("1.5", "insertReplacementText", "1.250,00")).toBe("1,5");
    expect(arrive("1.5", undefined, "1.250,00")).toBe("1,5");
    expect(arrive("12.5", "insertText", "12", ".5")).toBe("12,5");
    expect(arrive("7100-20", "insertText", "7", "100-20")).toBe("7");
  });

  it("signs only when allowed, and toggles", () => {
    expect(type("-5")).toMatchObject({ text: "5", value: 5 });
    const signed = { ...tr, allowNegative: true };
    expect(maskAmount("-", 1, signed)).toEqual({ text: "-", caret: 1, value: null });
    expect(maskAmount("-1250", 5, signed)).toMatchObject({ text: "-1.250", value: -1250 });
    expect(maskAmount("-1250-", 6, signed)).toMatchObject({ text: "1.250", value: 1250 });
  });

  it("stays within exact numbers", () => {
    expect(type("1234567890123456789").text).toBe("1.234.567.890.123");
  });

  it("can leave grouping out", () => {
    expect(maskAmount("1250,5", 6, { ...tr, grouping: false })).toMatchObject({ text: "1250,5" });
  });
});

describe("parseAmount", () => {
  it.each([
    ["₺1.250,50", 1250.5],
    ["1,250.50 USD", 1250.5],
    ["1 250,5", 1250.5],
    ["1250.5", 1250.5],
    ["1.250", 1250],
    ["1,250", 1.25],
    ["1.234.567", 1_234_567],
    ["-45,90 TL", -45.9],
    ["12,", 12],
    [",5", 0.5],
    ["0.500", 0.5],
    ["1.250,-", 1250],
    ["₺ -1.250", -1250],
  ])("reads %s", (text, value) => {
    expect(parseAmount(text, tr)).toBe(value);
  });

  it.each(["100-20", "1.000 − 250", "2x3", "5 + 5", "12-05"])(
    "does not read the sum %s as one amount",
    (text) => {
      expect(parseAmount(text, tr)).toBeNull();
    },
  );

  it("reads the same text by the field's separators", () => {
    expect(parseAmount("1,250", en)).toBe(1250);
    expect(parseAmount("TL", tr)).toBeNull();
  });
});
