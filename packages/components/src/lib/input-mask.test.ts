import { describe, expect, it } from "vitest";
import { ibanMask } from "./iban";
import { type InputMask, type MaskedText, maskInput, maskPaste } from "./input-mask";
import { phoneMask } from "./phone";
import { tcknMask } from "./tckn";

const empty: MaskedText = { text: "", caret: 0, value: "" };

/** Types `keys` one at a time at the caret, as a browser would report each. */
function type(keys: string, mask: InputMask, start: MaskedText = empty) {
  let state = start;
  for (const key of keys) {
    const raw = state.text.slice(0, state.caret) + key + state.text.slice(state.caret);
    state = maskInput(raw, state.caret + 1, mask, { previous: state.text, inputType: "insertText" });
  }
  return state;
}

/** Deletes one character backwards (or forwards) at the caret. */
function erase(state: MaskedText, mask: InputMask, forward = false) {
  const cut = forward ? state.caret : state.caret - 1;
  if (cut < 0) return state;
  const raw = state.text.slice(0, cut) + state.text.slice(cut + 1);
  return maskInput(raw, cut, mask, {
    previous: state.text,
    inputType: forward ? "deleteContentForward" : "deleteContentBackward",
  });
}

const at = (text: string, caret: number, mask: InputMask): MaskedText => ({
  text,
  caret,
  value: mask.parse(text),
});

describe("typing a phone number", () => {
  it("writes the separators as the digits come and keeps the caret at the end", () => {
    expect(type("0", phoneMask)).toEqual({ text: "0", caret: 1, value: "" });
    expect(type("05", phoneMask)).toEqual({ text: "05", caret: 2, value: "5" });
    expect(type("0532", phoneMask)).toEqual({ text: "0532", caret: 4, value: "532" });
    expect(type("05321", phoneMask)).toEqual({ text: "0532 1", caret: 6, value: "5321" });
    expect(type("05321234567", phoneMask)).toEqual({
      text: "0532 123 45 67",
      caret: 14,
      value: "5321234567",
    });
  });

  it("works without the leading 0", () => {
    expect(type("5321234", phoneMask).text).toBe("0532 123 4");
  });

  it("refuses an eleventh digit and letters", () => {
    const full = type("5321234567", phoneMask);
    expect(type("9", phoneMask, full)).toEqual(full);
    expect(type("a", phoneMask, full)).toEqual(full);
    expect(type("5a3", phoneMask).text).toBe("053");
  });

  it("keeps the caret behind the digit typed in the middle", () => {
    // "0532 12|3 45 67" and a 9: "0532 129|3 45 6", the last digit falls off.
    const state = type("9", phoneMask, at("0532 123 45 67", 7, phoneMask));
    expect(state.text).toBe("0532 129 34 56");
    expect(state.caret).toBe(8);
  });

  it("keeps the caret after a digit typed at the end of a group", () => {
    const state = type("9", phoneMask, at("0532 123 45 67", 4, phoneMask));
    expect(state.text).toBe("0532 912 34 56");
    expect(state.caret).toBe(6);
  });

  it("moves the caret over the space that appears when a group fills up", () => {
    const state = type("3", phoneMask, at("0532 12", 7, phoneMask));
    expect(state).toEqual({ text: "0532 123", caret: 8, value: "532123" });
  });
});

describe("typing a phone number with its country code", () => {
  it("keeps the code on screen while it is typed, key by key", () => {
    expect(type("+", phoneMask)).toEqual({ text: "+", caret: 1, value: "" });
    expect(type("+9", phoneMask)).toEqual({ text: "+9", caret: 2, value: "" });
    expect(type("+90", phoneMask)).toEqual({ text: "+90", caret: 3, value: "" });
    // The space typed after the code is not kept: the next digit starts the number.
    expect(type("+90 ", phoneMask)).toEqual({ text: "+90", caret: 3, value: "" });
  });

  it("writes the number as 0532 123 45 67 from its first digit on", () => {
    expect(type("+90 5", phoneMask)).toEqual({ text: "05", caret: 2, value: "5" });
    expect(type("+90 532", phoneMask)).toEqual({ text: "0532", caret: 4, value: "532" });
    expect(type("+90 532 123 45 67", phoneMask)).toEqual({
      text: "0532 123 45 67",
      caret: 14,
      value: "5321234567",
    });
    // Punctuation people put after the code ("+90 (532) 123-45-67") changes nothing.
    expect(type("+90 (532) 123-45-67", phoneMask).value).toBe("5321234567");
    expect(type("+905321234567", phoneMask).text).toBe("0532 123 45 67");
  });

  it("refuses another country's code and anything that is not a code start", () => {
    expect(type("+4", phoneMask)).toEqual(empty);
    expect(type("+91", phoneMask)).toEqual(empty);
    expect(type("+900", phoneMask).value).toBe("");
    expect(type("9", phoneMask)).toEqual({ text: "09", caret: 2, value: "9" });
  });

  it("erases the code digit by digit", () => {
    let state = type("+90", phoneMask);
    state = erase(state, phoneMask);
    expect(state).toEqual({ text: "+9", caret: 2, value: "" });
    state = erase(state, phoneMask);
    expect(state).toEqual({ text: "+", caret: 1, value: "" });
    expect(erase(state, phoneMask)).toEqual(empty);
  });
});

describe("deleting in a phone number", () => {
  it("deletes the digit before the caret and keeps the caret there", () => {
    // "0532 123 4|5 67": the 4 goes and the caret stays behind the 3.
    const state = erase(at("0532 123 45 67", 10, phoneMask), phoneMask);
    expect(state.text).toBe("0532 123 56 7");
    expect(state.caret).toBe(8);
  });

  it("takes the digit beside a separator instead of writing the separator back", () => {
    // "0532 |123": Backspace removes the space, so the 2 before it goes.
    const back = erase(at("0532 123 45 67", 5, phoneMask), phoneMask);
    expect(back.text).toBe("0531 234 56 7");
    expect(back.caret).toBe(3);
    // "0532| 123": Delete removes the space, so the 1 after it goes.
    const forward = erase(at("0532 123 45 67", 4, phoneMask), phoneMask, true);
    expect(forward.text).toBe("0532 234 56 7");
    expect(forward.caret).toBe(4);
  });

  it("does nothing when the leading 0 is deleted", () => {
    const state = erase(at("0532 123", 1, phoneMask), phoneMask);
    expect(state).toEqual({ text: "0532 123", caret: 0, value: "532123" });
  });

  it("empties the field digit by digit, the lone 0 last", () => {
    let state = type("5321", phoneMask);
    for (let i = 0; i < 4; i += 1) state = erase(state, phoneMask);
    expect(state).toEqual({ text: "0", caret: 1, value: "" });
    expect(erase(state, phoneMask)).toEqual(empty);
  });

  it("deletes a selection of digits and separators", () => {
    // "0532 [123 4]5 67" selected and removed.
    const state = maskInput("0532 5 67", 5, phoneMask, {
      previous: "0532 123 45 67",
      inputType: "deleteContentBackward",
    });
    expect(state.text).toBe("0532 567");
    expect(state.caret).toBe(4);
  });
});

describe("arrivals of a whole number", () => {
  it("reads autofill and drops in any form, wherever they land", () => {
    for (const raw of ["+90 532 123 45 67", "05321234567", "(0532) 123-45-67", "5321234567"]) {
      const state = maskInput(raw, raw.length, phoneMask, {
        previous: "",
        inputType: "insertReplacementText",
      });
      expect(state, raw).toEqual({ text: "0532 123 45 67", caret: 14, value: "5321234567" });
    }
  });
});

describe("pasting into a phone number", () => {
  it("replaces a half-typed number with a whole one, in any form", () => {
    for (const pasted of ["+90 532 123 45 67", "0532 123 45 67", "(0532) 123-45-67", "5321234567"]) {
      const state = maskPaste("0212 1", 6, 6, pasted, phoneMask);
      expect(state, pasted).toEqual({ text: "0532 123 45 67", caret: 14, value: "5321234567" });
    }
  });

  it("inserts a part of a number at the caret and over a selection", () => {
    expect(maskPaste("0532", 4, 4, "123 45", phoneMask)).toEqual({
      text: "0532 123 45",
      caret: 11,
      value: "53212345",
    });
    // "0532 [123] 45 67": the selected group is replaced.
    expect(maskPaste("0532 123 45 67", 5, 8, "999", phoneMask)?.text).toBe("0532 999 45 67");
  });

  it("ignores text with nothing of a number in it", () => {
    expect(maskPaste("0532", 4, 4, "merhaba", phoneMask)).toBeNull();
    expect(maskPaste("0532", 4, 4, "+44 20 7946 0958", phoneMask)).toBeNull();
  });
});

describe("typing a TC kimlik no", () => {
  it("keeps the digits only, at most 11", () => {
    expect(type("10000000146", tcknMask)).toEqual({ text: "10000000146", caret: 11, value: "10000000146" });
    expect(type("100a0b", tcknMask).text).toBe("1000");
    const full = type("10000000146", tcknMask);
    expect(type("7", tcknMask, full)).toEqual(full);
  });

  it("keeps the caret where a letter was refused", () => {
    expect(maskInput("12a34", 3, tcknMask, { previous: "1234", inputType: "insertText" })).toEqual({
      text: "1234",
      caret: 2,
      value: "1234",
    });
  });

  it("reads a pasted number written in groups", () => {
    expect(maskPaste("", 0, 0, "100 000 001 46", tcknMask)).toEqual({
      text: "10000000146",
      caret: 11,
      value: "10000000146",
    });
  });
});

describe("typing an IBAN", () => {
  it("writes the groups of the whole IBAN after the fixed TR", () => {
    expect(type("33", ibanMask)).toEqual({ text: "33", caret: 2, value: "33" });
    expect(type("330", ibanMask)).toEqual({ text: "33 0", caret: 4, value: "330" });
    expect(type("3300061005", ibanMask).text).toBe("33 0006 1005");
    expect(type("330006100519786457841326", ibanMask).text).toBe("33 0006 1005 1978 6457 8413 26");
  });

  it("ignores a TR typed by habit", () => {
    expect(type("TR33", ibanMask).text).toBe("33");
  });

  it("refuses a 25th digit", () => {
    const full = type("330006100519786457841326", ibanMask);
    expect(type("1", ibanMask, full)).toEqual(full);
  });

  it("takes the digit beside a deleted space", () => {
    const state = erase(at("33 0006 1005", 3, ibanMask), ibanMask);
    expect(state.text).toBe("30 0061 005");
    expect(state.caret).toBe(1);
  });

  it("reads a pasted IBAN with or without TR and spaces, and refuses another country's", () => {
    for (const pasted of [
      "TR33 0006 1005 1978 6457 8413 26",
      "tr330006100519786457841326",
      "33 0006 1005 1978 6457 8413 26",
    ]) {
      expect(maskPaste("33 00", 5, 5, pasted, ibanMask), pasted).toEqual({
        text: "33 0006 1005 1978 6457 8413 26",
        caret: 30,
        value: "330006100519786457841326",
      });
    }
    expect(maskPaste("", 0, 0, "DE89 3704 0044 0532 0130 00", ibanMask)).toBeNull();
  });
});
