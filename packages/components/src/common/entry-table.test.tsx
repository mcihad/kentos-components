import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { type EntryColumn, EntryTable, type EntryTableProps } from "./entry-table";

// What stands on the screen before anybody types. The keys, the paste and the saves are in e2e/entry-table.spec.ts.

type Line = {
  id: string;
  name: string;
  work: string;
  before: number;
  amount: number | null;
  locked?: boolean;
};

const lines: Line[] = [
  { id: "a", name: "Su", work: "Parklar", before: 1_200_000, amount: 1_500_000 },
  { id: "b", name: "Elektrik", work: "Aydınlatma", before: 800_000, amount: null },
  { id: "c", name: "Yakıt", work: "Parklar", before: 300_000, amount: 400_000, locked: true },
];
const amount: EntryColumn<Line> = {
  id: "amount",
  header: "2028 teklifi",
  width: "7.5rem",
  value: (line) => line.amount,
  editable: (line) => !line.locked,
  total: true,
};
const columns: EntryColumn<Line>[] = [
  { id: "name", header: "Gider", cell: (line) => line.name, mobile: "title" },
  {
    id: "before",
    header: "2027 bütçe",
    short: "2027",
    width: "7rem",
    value: (line) => line.before,
    total: true,
    mobile: "subtitle",
  },
  amount,
  {
    id: "more",
    header: "",
    width: "4rem",
    cell: (_, shown) => ((shown("amount") ?? 0) > (shown("before") ?? 0) ? "artar" : null),
    total: (sum) => `+${sum("amount") - sum("before")}`,
    mobile: "trailing",
  },
];

const draw = (props: Partial<EntryTableProps<Line>> = {}) =>
  renderToStaticMarkup(
    <EntryTable
      caption="Giderler"
      columns={columns}
      rows={lines}
      getRowId={(line) => line.id}
      rowName={(line) => line.name}
      onSave={() => undefined}
      mobile={false}
      {...props}
    />,
  );
const fields = (html: string) =>
  Array.from(html.matchAll(/<input[^>]*>/g), ([tag]) => [
    /aria-label="([^"]*)"/.exec(tag)?.[1],
    /value="([^"]*)"/.exec(tag)?.[1],
  ]);
const words = (html: string) =>
  html
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

describe("EntryTable", () => {
  it("names each field after its row and its column", () => {
    expect(fields(draw())).toEqual([
      ["Su, 2028 teklifi", "1.500.000"],
      ["Elektrik, 2028 teklifi", ""],
    ]);
  });

  it("writes the number of a row that nobody may type into", () => {
    expect(words(draw())).toContain("Yakıt 300.000 400.000 artar");
  });

  it("has the number in force pale in an empty cell, and counts it in the sums", () => {
    const [name, before, next, more] = columns as [EntryColumn<Line>, ...EntryColumn<Line>[]];
    const html = draw({
      columns: [
        name,
        before,
        { ...next, fallback: (line: Line) => line.before },
        more,
      ] as EntryColumn<Line>[],
    });
    expect(fields(html)[1]).toEqual(["Elektrik, 2028 teklifi", ""]);
    expect(html.match(/placeholder="[^"]*"/g)).toEqual(['placeholder="1.200.000"', 'placeholder="800.000"']);
    expect(words(html)).toContain("Toplam 2.300.000 2.700.000");
  });

  it("puts the rows of a group together, with their sums, and all sums at the end", () => {
    const text = words(draw({ groupOf: (line) => line.work }));
    expect(text.indexOf("Yakıt")).toBeLessThan(text.indexOf("Elektrik"));
    expect(text).toContain("Parklar 1.500.000 1.900.000 +400000");
    // Nobody typed a number there yet, which is not the same as nothing at all.
    expect(text).toContain("Aydınlatma 800.000 +-800000");
    expect(text).toContain("Toplam 2.300.000 1.900.000 +-400000");
    expect(words(draw({ totalLabel: "Genel toplam" }))).toContain("Genel toplam 2.300.000");
  });

  it("puts headings below each other, each with the sums of all its rows", () => {
    const groupOf = (line: Line) => [line.work, line.locked ? "Kapalı" : "Açık"];
    for (const mobile of [false, true]) {
      const html = draw({ groupOf, mobile });
      const text = words(html);
      expect(text.indexOf("Parklar")).toBeLessThan(text.indexOf("Açık"));
      expect(html.match(/data-level="\d"/g)).toEqual(
        ["0", "1", "1", "0", "1"].map((level) => `data-level="${level}"`),
      );
    }
    const text = words(draw({ groupOf }));
    expect(text).toContain("Parklar 1.500.000 1.900.000 +400000 Açık 1.200.000 1.500.000 +300000 Su");
    expect(text).toContain("Kapalı 300.000 400.000 +100000 Yakıt");
  });

  it("tells a comparison of sums whether every row has its number", () => {
    const [name, before, next, more] = columns as [EntryColumn<Line>, ...EntryColumn<Line>[]];
    const compared: EntryColumn<Line> = {
      ...(more as EntryColumn<Line>),
      total: (_, isFilled) => (isFilled("amount") ? "tam" : "eksik"),
    };
    const drawWith = (amounts: EntryColumn<Line>) =>
      words(
        draw({ groupOf: (line) => line.work, columns: [name, before, amounts, compared] as typeof columns }),
      );
    expect(drawWith(next as EntryColumn<Line>)).toMatch(
      /Parklar [\d. ]+tam .*Aydınlatma [\d. ]+eksik .*Toplam [\d. ]+eksik/,
    );
    // A number in force counts as well as a typed one.
    expect(drawWith({ ...(next as EntryColumn<Line>), fallback: () => 1 })).not.toContain("eksik");
  });

  it("says beside a number what it amounts to, and adds that up instead", () => {
    const share: EntryColumn<Line> = {
      id: "share",
      header: "İlk yarı",
      width: "9rem",
      value: (line) => (line.id === "a" ? 40 : null),
      fallback: () => 50,
      editable: (line) => !line.locked,
      note: (line, shown) => String((line.before * (shown("share") ?? 0)) / 100),
      total: (sum) => sum((line) => (line.before * (line.id === "a" ? 40 : 50)) / 100),
    };
    const html = draw({ columns: [columns[0] as EntryColumn<Line>, share] });
    expect(words(html)).toContain("Su 480000 Elektrik 400000 Yakıt 150000 50 Toplam 1030000");
    // A screen reader reads it after the number.
    const [, about] = /<input[^>]*aria-describedby="([^"]*)"/.exec(html) ?? [];
    expect(html).toMatch(new RegExp(`<span id="${about}"[^>]*>480000</span>`));
  });

  it("reads out the menu of a row under a name of its own", () => {
    expect(draw()).toMatch(/<th[^>]*><span class="sr-only">İşlemler<\/span><\/th>/);
  });

  it("has one field beside each name on a phone, and the numbers to look at below it", () => {
    const html = draw({ mobile: true });
    expect(html).not.toContain("<table");
    expect(fields(html)).toHaveLength(2);
    expect(words(html)).toContain("Yakıt 2027: 300.000 400.000 artar");
    // The header of the one column stands above the fields; a screen reader has it in their names.
    expect(html).toMatch(/aria-hidden="true"[^>]*>.*2028 teklifi/);
  });

  it("writes the header above each field on a phone when a row has several", () => {
    const two = [...columns.slice(0, 3), { ...amount, id: "next", header: "2029 tahmini" }];
    const html = draw({ mobile: true, columns: two });
    expect(words(html)).toContain("Su 2027: 1.200.000 2028 teklifi 2029 tahmini");
    expect(words(html)).toMatch(/Toplam 2028 teklifi 1.900.000 2029 tahmini 1.900.000$/);
  });

  it("keeps the numbers on a phone once nobody may type them, with their sums", () => {
    const [name, before] = columns as [EntryColumn<Line>, EntryColumn<Line>];
    const read = { ...amount, editable: false };
    const html = draw({ mobile: true, columns: [name, before, read], groupOf: (line) => line.work });
    expect(fields(html)).toEqual([]);
    expect(words(html)).toContain("Parklar 1.900.000 Su 2027: 1.200.000 1.500.000 Yakıt");
    expect(words(html)).toMatch(/Toplam 1.900.000$/);
    const two = draw({
      mobile: true,
      columns: [name, before, read, { ...read, id: "next", header: "2029" }],
    });
    expect(words(two)).toContain("Su 2027: 1.200.000 2028 teklifi 1.500.000 2029 1.500.000");
  });

  it("shows what stands for the rows when there are none, and what went wrong", () => {
    expect(words(draw({ rows: [], empty: "Henüz gider yok" }))).toBe("Henüz gider yok");
    expect(words(draw({ error: "Yüklenemedi" }))).toBe("Yüklenemedi");
    const loading = draw({ rows: [], empty: "Henüz gider yok", loading: true });
    expect(loading).toContain('aria-busy="true"');
    expect(loading).not.toContain("Henüz gider yok");
    expect(loading).not.toContain("Toplam");
  });

  it("takes digits after the comma, and a minus where the lowest number is below zero", () => {
    const html = draw({ columns: [...columns.slice(0, 2), { ...amount, decimals: 2, min: -10 }] });
    expect(fields(html)[0]).toEqual(["Su, 2028 teklifi", "1.500.000,00"]);
    // The keyboards of phones have no minus beside their digits.
    expect(html).not.toContain("inputMode");
    expect(draw()).toContain('inputMode="numeric"');
  });

  it("asks the row for its limits, and leaves out the minus of a phone where the cell writes it", () => {
    const signed: EntryColumn<Line> = {
      ...amount,
      editable: true,
      min: (line) => (line.name === "Su" ? 0 : -1_000),
      max: (line) => (line.name === "Yakıt" ? 0 : 1_000),
    };
    const html = draw({ columns: [...columns.slice(0, 2), signed] });
    const keyboards = Array.from(
      html.matchAll(/<input[^>]*>/g),
      ([tag]) => /inputMode="(\w+)"/.exec(tag)?.[1],
    );
    expect(keyboards).toEqual(["numeric", undefined, "numeric"]);
  });
});
