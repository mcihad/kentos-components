import { describe, expect, it } from "vitest";
import {
  formatIban,
  hasValidIbanChecksum,
  ibanBankCode,
  ibanDigits,
  ibanProblem,
  isValidIban,
  maskIban,
  normalizeIban,
} from "./iban";

const valid = "TR330006100519786457841326";

describe("normalizeIban", () => {
  it("drops separators and capitalises", () => {
    expect(normalizeIban("tr33 0006 1005 1978 6457 8413 26")).toBe(valid);
    expect(normalizeIban(" TR33-0006.1005 ")).toBe("TR3300061005");
    expect(normalizeIban("")).toBe("");
  });
});

describe("formatIban", () => {
  it("writes groups of four", () => {
    expect(formatIban(valid)).toBe("TR33 0006 1005 1978 6457 8413 26");
    expect(formatIban("tr33 0006 1005 1978 6457 8413 26")).toBe("TR33 0006 1005 1978 6457 8413 26");
  });

  it("writes an IBAN being typed without a trailing space", () => {
    expect(formatIban("")).toBe("");
    expect(formatIban("TR33")).toBe("TR33");
    expect(formatIban("TR330")).toBe("TR33 0");
    expect(formatIban("TR33000610051978")).toBe("TR33 0006 1005 1978");
  });
});

describe("hasValidIbanChecksum", () => {
  it("accepts IBANs whose check digits match, of any country", () => {
    expect(hasValidIbanChecksum(valid)).toBe(true);
    expect(hasValidIbanChecksum("TR33 0006 1005 1978 6457 8413 26")).toBe(true);
    expect(hasValidIbanChecksum("DE89 3704 0044 0532 0130 00")).toBe(true);
    expect(hasValidIbanChecksum("GB82 WEST 1234 5698 7654 32")).toBe(true);
  });

  it("rejects a changed digit and anything that is not shaped like an IBAN", () => {
    expect(hasValidIbanChecksum("TR330006100519786457841327")).toBe(false);
    expect(hasValidIbanChecksum("TR340006100519786457841326")).toBe(false);
    expect(hasValidIbanChecksum("DE89 3704 0044 0532 0130 01")).toBe(false);
    expect(hasValidIbanChecksum("3300061005")).toBe(false);
    expect(hasValidIbanChecksum("")).toBe(false);
  });

  it("catches every single changed digit", () => {
    for (let i = 2; i < valid.length; i += 1) {
      const changed = `${valid.slice(0, i)}${(Number(valid[i]) + 1) % 10}${valid.slice(i + 1)}`;
      expect(hasValidIbanChecksum(changed), changed).toBe(false);
    }
  });
});

describe("ibanProblem", () => {
  it("accepts a Turkish IBAN with or without spaces and in any case", () => {
    expect(ibanProblem(valid)).toBeNull();
    expect(isValidIban("tr33 0006 1005 1978 6457 8413 26")).toBe(true);
  });

  it("names what is wrong", () => {
    expect(ibanProblem("TR330006100519786457841327")).toBe("checksum");
    expect(ibanProblem("TR33 0006 1005 1978 6457 8413")).toBe("length");
    expect(ibanProblem("TR33000610051978645784132600")).toBe("length");
    expect(ibanProblem("")).toBe("length");
    expect(ibanProblem("DE89 3704 0044 0532 0130 00")).toBe("country");
    expect(ibanProblem("TR33 0006 1005 1978 6457 841A 26")).toBe("format");
    expect(isValidIban("TR33")).toBe(false);
  });
});

describe("ibanBankCode", () => {
  it("reads the five digits after the check digits", () => {
    expect(ibanBankCode(valid)).toBe("00061");
    expect(ibanBankCode("TR33 0006 1")).toBe("00061");
  });

  it("is null until the code is typed and for other countries", () => {
    expect(ibanBankCode("TR33 0006")).toBeNull();
    expect(ibanBankCode("")).toBeNull();
    expect(ibanBankCode("DE89 3704 0044 0532 0130 00")).toBeNull();
  });
});

describe("ibanDigits", () => {
  it("keeps the digits after TR, however the IBAN is written", () => {
    expect(ibanDigits(valid)).toBe("330006100519786457841326");
    expect(ibanDigits("tr33 0006 1005 1978 6457 8413 26")).toBe("330006100519786457841326");
    expect(ibanDigits("33 0006 1005 1978 6457 8413 26")).toBe("330006100519786457841326");
  });

  it("keeps at most 24 digits and ignores stray letters", () => {
    expect(ibanDigits(`${valid}99`)).toBe("330006100519786457841326");
    expect(ibanDigits("T33 0006")).toBe("330006");
    expect(ibanDigits("TR")).toBe("");
    expect(ibanDigits("")).toBe("");
  });

  it("gives nothing for the IBAN of another country", () => {
    expect(ibanDigits("DE89 3704 0044 0532 0130 00")).toBe("");
  });
});

describe("maskIban", () => {
  it("keeps the first four and last four characters of a whole IBAN", () => {
    expect(maskIban(valid)).toBe("TR33 **** **** **** **** **13 26");
    expect(maskIban("TR33 0006 1005 1978 6457 8413 26", "•")).toBe("TR33 •••• •••• •••• •••• ••13 26");
  });

  it("keeps only the first four of an unfinished IBAN", () => {
    expect(maskIban("TR33 0006 10")).toBe("TR33 **** **");
    expect(maskIban("")).toBe("");
  });
});
