import { describe, expect, it } from "vitest";
import { maskInput, maskPaste } from "./input-mask";
import {
  anyPhoneMask,
  formatPhone,
  isMobilePhone,
  isValidPhone,
  maskPhone,
  parsePhone,
  phoneE164,
  phoneMask,
  phoneProblem,
} from "./phone";

describe("parsePhone", () => {
  it("reads the common ways of writing one number", () => {
    for (const text of [
      "+90 532 123 45 67",
      "+90 (532) 123-45-67",
      "+905321234567",
      "0090 532 123 45 67",
      "905321234567",
      "0532 123 45 67",
      "(0532) 123-45-67",
      "0 532 123 45 67",
      "532.123.45.67",
      "5321234567",
      "  05321234567  ",
      "+90 0532 123 45 67",
    ]) {
      expect(parsePhone(text), text).toBe("5321234567");
    }
  });

  it("reads a number as far as it goes while it is typed", () => {
    expect(parsePhone("")).toBe("");
    expect(parsePhone("0")).toBe("");
    expect(parsePhone("05")).toBe("5");
    expect(parsePhone("0532 12")).toBe("53212");
    expect(parsePhone("+90")).toBe("");
    expect(parsePhone("+90 5")).toBe("5");
  });

  it("keeps at most 10 digits and ignores other countries", () => {
    expect(parsePhone("0532 123 45 67 89")).toBe("5321234567");
    expect(parsePhone("+44 20 7946 0958")).toBe("");
    expect(parsePhone("abc")).toBe("");
  });

  it("gives the same result for its own output", () => {
    for (const text of ["5", "532", "5321234567", "9053212345", "2121234567"]) {
      expect(parsePhone(parsePhone(text))).toBe(parsePhone(text));
    }
  });
});

describe("formatPhone", () => {
  it("writes 0532 123 45 67", () => {
    expect(formatPhone("5321234567")).toBe("0532 123 45 67");
    expect(formatPhone("+90 532 123 45 67")).toBe("0532 123 45 67");
  });

  it("writes a number being typed without a trailing separator", () => {
    expect(formatPhone("")).toBe("");
    expect(formatPhone("5")).toBe("05");
    expect(formatPhone("532")).toBe("0532");
    expect(formatPhone("5321")).toBe("0532 1");
    expect(formatPhone("532123")).toBe("0532 123");
    expect(formatPhone("5321234")).toBe("0532 123 4");
    expect(formatPhone("53212345")).toBe("0532 123 45");
    expect(formatPhone("532123456")).toBe("0532 123 45 6");
  });

  it("keeps every shorter text a prefix of the longer one, so a caret can be placed", () => {
    const digits = "5321234567";
    const full = formatPhone(digits);
    for (let n = 0; n <= 10; n += 1) expect(full.startsWith(formatPhone(digits.slice(0, n)))).toBe(true);
  });
});

describe("validity", () => {
  it("accepts 10 digits starting with 2 to 5", () => {
    expect(isValidPhone("0532 123 45 67")).toBe(true);
    expect(isValidPhone("0212 123 45 67")).toBe(true);
    expect(isValidPhone("+90 312 123 45 67")).toBe(true);
    expect(phoneProblem("5321234567")).toBeNull();
  });

  it("names what is wrong", () => {
    expect(phoneProblem("")).toBe("length");
    expect(phoneProblem("0532 123 45")).toBe("length");
    expect(phoneProblem("0532 123 45 67 8")).toBe("length");
    expect(phoneProblem("1321234567")).toBe("prefix");
    expect(phoneProblem("0832 123 45 67")).toBe("prefix");
    expect(isValidPhone("0532 123")).toBe(false);
  });

  it("tells mobile numbers from landlines", () => {
    expect(isMobilePhone("0532 123 45 67")).toBe(true);
    expect(isMobilePhone("0212 123 45 67")).toBe(false);
    expect(isMobilePhone("0532 123")).toBe(false);
  });
});

describe("phoneE164", () => {
  it("writes the international form of a valid number", () => {
    expect(phoneE164("0532 123 45 67")).toBe("+905321234567");
    expect(phoneE164("5321234567")).toBe("+905321234567");
  });

  it("gives null for a number that is not valid", () => {
    expect(phoneE164("0532 123")).toBeNull();
    expect(phoneE164("1321234567")).toBeNull();
  });
});

describe("maskPhone", () => {
  it("hides the middle of a whole number", () => {
    expect(maskPhone("5321234567")).toBe("0532 *** ** 67");
    expect(maskPhone("0532 123 45 67", "•")).toBe("0532 ••• •• 67");
  });

  it("keeps only the operator code of an unfinished number", () => {
    expect(maskPhone("53212345")).toBe("0532 *** **");
    expect(maskPhone("53")).toBe("053");
    expect(maskPhone("")).toBe("");
  });
});

describe("phoneMask.blank", () => {
  it("keeps a lone 0 and the start of a +90 country code on screen", () => {
    const blank = (text: string) => phoneMask.blank?.(text);
    expect(blank("0")).toBe("0");
    expect(blank(" 00 ")).toBe("0");
    expect(blank("+")).toBe("+");
    expect(blank("+9")).toBe("+9");
    expect(blank("+90")).toBe("+90");
    // Separators typed after the code are left out of what stays.
    expect(blank("+90 ")).toBe("+90");
    expect(blank("+ 90 (")).toBe("+90");
  });

  it("shows nothing for text that is no start of a number", () => {
    const blank = (text: string) => phoneMask.blank?.(text);
    expect(blank("")).toBe("");
    expect(blank("abc")).toBe("");
    expect(blank("+4")).toBe("");
    expect(blank("+91")).toBe("");
    expect(blank("+900")).toBe("");
    expect(blank("90")).toBe("");
  });
});

describe("every number that somebody can call", () => {
  it.each([
    ["0532 123 45 67", "5321234567", "0532 123 45 67", "+905321234567"],
    ["+90 (346) 123 45 67", "3461234567", "0346 123 45 67", "+903461234567"],
    ["0850 123 45 67", "8501234567", "0850 123 45 67", "+908501234567"],
    ["444 1 234", "4441234", "444 1 234", "+904441234"],
    ["+49 151 12345678", "+4915112345678", "+49 151 123 456 78", "+4915112345678"],
    ["0049 (151) 123-45678", "+4915112345678", "+49 151 123 456 78", "+4915112345678"],
    ["0031 6 12345678", "+31612345678", "+31 612 345 678", "+31612345678"],
    ["0045 12 34 56 78", "+4512345678", "+45 123 456 78", "+4512345678"],
    ["+1 202 555 0143", "+12025550143", "+1 202 555 0143", "+12025550143"],
    ["+994 50 123 45 67", "+994501234567", "+994 501 234 567", "+994501234567"],
  ])("reads and writes %s", (typed, value, shown, e164) => {
    expect(parsePhone(typed, "any")).toBe(value);
    expect(parsePhone(value, "any")).toBe(value);
    expect(formatPhone(value, "any")).toBe(shown);
    expect(phoneE164(typed, "any")).toBe(e164);
    // What a system stores reads the same as what somebody typed.
    expect(formatPhone(e164, "any")).toBe(shown);
    expect(phoneProblem(typed, "any")).toBeNull();
  });

  it("names what is wrong", () => {
    expect(phoneProblem("", "any")).toBe("length");
    expect(phoneProblem("0532 123 45", "any")).toBe("length");
    expect(phoneProblem("444 1 23", "any")).toBe("length");
    expect(phoneProblem("444 1 2345", "any")).toBe("length");
    expect(phoneProblem("+49 151", "any")).toBe("length");
    expect(phoneProblem("+49 151 1234567890123", "any")).toBe("length");
    expect(phoneProblem("0900 123 45 67", "any")).toBe("prefix");
    expect(phoneProblem("+0 151 1234567", "any")).toBe("prefix");
  });

  it("stays out of the field of a person's own number", () => {
    expect(isValidPhone("0850 123 45 67")).toBe(false);
    expect(isValidPhone("444 1 234")).toBe(false);
    expect(phoneE164("+49 151 12345678")).toBeNull();
  });

  it("hides the middle of each", () => {
    expect(maskPhone("+4915112345678", "*", "any")).toBe("+49 *** *** *** 78");
    expect(maskPhone("5321234567", "•", "any")).toBe("0532 ••• •• 67");
    expect(maskPhone("4441234", "*", "any")).toBe("444 * *34");
    expect(maskPhone("+4915", "*", "any")).toBe("+49 **");
  });

  it("is typed key by key, with a country, without one, and with the code of Turkey", () => {
    const type = (keys: string) =>
      [...keys].reduce((text, key) => maskInput(text + key, text.length + 1, anyPhoneMask).text, "");
    expect(type("+4915112345678")).toBe("+49 151 123 456 78");
    expect(type("004915112345678")).toBe("+49 151 123 456 78");
    expect(type("+905321234567")).toBe("0532 123 45 67");
    expect(type("00905321234567")).toBe("0532 123 45 67");
    expect(type("05321234567")).toBe("0532 123 45 67");
    expect(type("4441234")).toBe("444 1 234");
    expect(type("00")).toBe("00");
    expect(type("+90")).toBe("+90");
  });

  it("replaces everything with a whole number that is pasted, whichever country it has", () => {
    const paste = (pasted: string) => maskPaste("0532 1", 6, 6, pasted, anyPhoneMask)?.value;
    expect(paste("0346 123 45 67")).toBe("3461234567");
    expect(paste("+49 151 12345678")).toBe("+4915112345678");
    expect(paste("23")).toBe("532123");
  });
});
