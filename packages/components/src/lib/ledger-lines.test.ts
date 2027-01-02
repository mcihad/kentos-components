import { describe, expect, it } from "vitest";
import {
  afterEnter,
  findLines,
  gapFor,
  isBlankLine,
  isWholeCode,
  type LedgerLine,
  ledgerGap,
  ledgerSums,
  sideFor,
  withCode,
  withSubject,
} from "./ledger-lines";

const line = (id: string, given: Partial<LedgerLine> = {}): LedgerLine => ({
  id,
  code: "102.01",
  name: "",
  text: "",
  debit: null,
  credit: null,
  ...given,
});

describe("the sums of a ledger", () => {
  it("are exact to the kuruş", () => {
    const tenths = Array.from({ length: 10 }, (_, at) => line(`${at}`, { debit: 0.1 }));
    expect(ledgerSums(tenths)).toEqual({ debit: 1, credit: 0 });
    expect(ledgerSums([line("a", { debit: 9_999_999_999_999.99 }), line("b", { debit: 0.01 })]).debit).toBe(
      10_000_000_000_000,
    );
  });

  it("say which side lacks how much", () => {
    expect(ledgerGap({ debit: 100.3, credit: 100.1 })).toEqual({ side: "credit", amount: 0.2 });
    expect(ledgerGap({ debit: 0, credit: 5 })).toEqual({ side: "debit", amount: 5 });
    expect(ledgerGap({ debit: 5, credit: 5 })).toBeNull();
  });

  it("propose to a line what the others leave open, whatever stands in it", () => {
    const lines = [line("a", { debit: 11_840 }), line("b", { credit: 93.54 }), line("c", { credit: 1 })];
    expect(gapFor(lines, "c")).toEqual({ side: "credit", amount: 11_746.46 });
    expect(gapFor(lines, "a")).toEqual({ side: "debit", amount: 94.54 });
  });
});

describe("Enter", () => {
  const empty = { debit: null, credit: null };

  it("leads through a line and on to the next one", () => {
    expect(afterEnter("code", empty, "debit")).toBe("text");
    expect(afterEnter("text", empty, "debit")).toBe("debit");
    expect(afterEnter("text", empty, "credit")).toBe("credit");
    expect(afterEnter("debit", { debit: 5, credit: null }, "debit")).toBe("next-line");
    expect(afterEnter("credit", empty, "debit")).toBe("next-line");
  });

  it("goes back to the amount that a line has, and past an empty debit", () => {
    expect(afterEnter("text", { debit: null, credit: 5 }, "debit")).toBe("credit");
    expect(afterEnter("text", { debit: 5, credit: null }, "credit")).toBe("debit");
    expect(afterEnter("debit", empty, "debit")).toBe("credit");
  });
});

describe("the side of a line", () => {
  const debt = line("a", { code: "320.01", debit: 62_400 });

  it("is the one that lacks something", () => {
    expect(sideFor([], line("a"))).toBe("debit");
    expect(sideFor([debt], line("b"))).toBe("credit");
  });

  it("is that of the last line with the same code, as in a payment to several firms", () => {
    expect(sideFor([debt], line("b", { code: "320.01" }))).toBe("debit");
    expect(sideFor([debt, line("b", { code: "320.01", credit: 5 })], line("c", { code: "320.01" }))).toBe(
      "credit",
    );
    // A line without an amount says nothing, and none at all has no code to compare.
    expect(sideFor([debt, line("b", { code: "320.01" })], line("c", { code: "320.01" }))).toBe("debit");
    expect(sideFor([line("a", { code: "", debit: 5 })], line("b", { code: "" }))).toBe("credit");
  });
});

describe("a line", () => {
  it("is blank until somebody writes something into it", () => {
    expect(isBlankLine(line("a", { code: "" }))).toBe(true);
    expect(isBlankLine(line("a", { code: "", text: "  " }))).toBe(true);
    expect(isBlankLine(line("a", { code: "", credit: 1 }))).toBe(false);
  });

  it("knows its code with and without the points", () => {
    expect(isWholeCode("10201", "102.01")).toBe(true);
    expect(isWholeCode("102 01", "102.01")).toBe(true);
    expect(isWholeCode("1020", "102.01")).toBe(false);
    expect(isWholeCode("", "")).toBe(false);
  });
});

describe("the search in the lines", () => {
  const format = { decimalSeparator: ",", groupSeparator: ".", fractionDigits: 2 };
  const lines = [
    line("bank", {
      code: "102.01.02",
      name: "Kira gelirleri",
      subject: "Anadolu Bankası",
      mark: "…5002",
      debit: 11_840,
    }),
    line("tax", { code: "360.03", name: "Damga vergisi", text: "binde 9,48", credit: 93.54 }),
    line("firm", { code: "320.01", name: "Yurt içi satıcılar", text: "Yıldız Kırtasiye", credit: 11_746.46 }),
  ];
  const found = (text: string) => findLines(lines, text, format).map(({ id }) => id);

  it("finds the words of a line in any order, without their accents", () => {
    expect(found("kirtasiye yurt")).toEqual(["firm"]);
    expect(found("ANADOLU kira")).toEqual(["bank"]);
    expect(found("5002")).toEqual(["bank"]);
    expect(found("kırtasiye anadolu")).toEqual([]);
  });

  it("finds a code and an amount by their beginning, with or without the points", () => {
    expect(found("3")).toEqual(["tax", "firm"]);
    expect(found("320.0")).toEqual(["firm"]);
    expect(found("11.7")).toEqual(["firm"]);
    expect(found("11746,46")).toEqual(["firm"]);
    expect(found("840")).toEqual([]);
  });

  it("finds everything with nothing", () => {
    expect(found(" ")).toEqual(["bank", "tax", "firm"]);
  });
});

describe("another code in a line", () => {
  const debt = { code: "320.01", name: "Sellers", picksSubject: true };
  const firm = { subjectId: "f1", subject: "Yıldız" };

  it("keeps the record that somebody chose, when it asks for one too", () => {
    expect(withCode({ ...debt, ...firm }, { ...debt, code: "320.02" })).toEqual({
      ...debt,
      ...firm,
      code: "320.02",
    });
  });

  it("brings its own record, and lets go what it does not ask for", () => {
    const office = {
      code: "360.03",
      name: "Tax",
      picksSubject: true,
      subjectId: "f5",
      subject: "Office",
      mark: "501",
    };
    // Its number stays in the list of the codes.
    expect(withCode({ ...debt, ...firm }, office)).toEqual({
      ...office,
      mark: undefined,
      subjectOfCode: true,
    });
    const bank = { code: "102.01", name: "Main", subject: "Bank", mark: "…5001" };
    expect(withCode({ ...debt, ...firm }, bank)).toEqual({
      ...bank,
      picksSubject: undefined,
      subjectId: undefined,
    });
    // What came with a code goes with it, or the office of a tax would sell something.
    expect(withCode(withCode(debt, office), debt)).toEqual({ ...debt, subjectId: undefined });
    // What a bank says by itself is no record that somebody chose.
    expect(withCode(bank, debt)).toEqual({
      ...debt,
      subjectId: undefined,
      subject: undefined,
      mark: undefined,
    });
  });

  it("says what the empty cell of another kind of code asks for", () => {
    const expense = { code: "770.05", name: "Kırtasiye", picksSubject: true, subjectHint: "Bütçe" };
    expect(withCode(debt, expense).subjectHint).toBe("Bütçe");
    expect(withCode({ ...expense, subjectId: undefined }, debt).subjectHint).toBeUndefined();
  });
});

describe("another record in a line", () => {
  const other = { id: "f2", name: "Anadolu", mark: "188204" };

  it("takes the place of the words that looked for it", () => {
    expect(withSubject(line("a", { text: "anad" }), other)).toMatchObject({
      subjectId: "f2",
      subject: "Anadolu",
      mark: undefined,
      text: "",
    });
  });

  it("leaves what somebody wrote about the line", () => {
    const noted = line("a", { subjectId: "f1", subject: "Yıldız", text: "A-118 " });
    expect(withSubject(noted, other)).toMatchObject({ subjectId: "f2", text: "A-118" });
    expect(withSubject(noted, "Ali Veli")).toMatchObject({
      subjectId: undefined,
      subject: undefined,
      mark: undefined,
      text: "Ali Veli, A-118",
    });
    expect(withSubject(line("a", { text: "Ali" }), "Ali Veli").text).toBe("Ali Veli");
  });

  it("is a choice, which another code keeps", () => {
    const tax = line("a", { code: "360.03", picksSubject: true, subjectId: "f5", subjectOfCode: true });
    const chosen = { ...tax, ...withSubject(tax, other) };
    expect(withCode(chosen, { code: "320.01", name: "Sellers", picksSubject: true })).toMatchObject({
      subjectId: "f2",
      subject: "Anadolu",
    });
  });
});
