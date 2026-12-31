import { describe, expect, test } from "vitest";
import { pinnedOffsets, rowsInView, sheetHeadings, sheetPlaces } from "./sheet-layout";

const columns = [
  { group: "Kod", width: 40, pinned: true },
  { group: "Kod", width: 40, pinned: true },
  { width: 200, pinned: true },
  { group: "2026", width: 90 },
  { group: "2026", width: 90 },
  { group: "2027", width: 90 },
  { width: 90 },
];

describe("sheetHeadings", () => {
  test("joins the neighbours that have a heading in common", () => {
    expect(sheetHeadings(columns)).toEqual([
      { from: 0, span: 2, group: "Kod" },
      { from: 2, span: 1, group: undefined },
      { from: 3, span: 2, group: "2026" },
      { from: 5, span: 1, group: "2027" },
      { from: 6, span: 1, group: undefined },
    ]);
  });

  test("keeps columns without a heading apart, and a group that only half stays in place", () => {
    expect(sheetHeadings([{ width: 1 }, { width: 1 }])).toHaveLength(2);
    expect(
      sheetHeadings([
        { group: "Kod", width: 1, pinned: true },
        { group: "Kod", width: 1 },
      ]),
    ).toHaveLength(2);
  });
});

describe("pinnedOffsets", () => {
  test("adds up the widths before a column, up to the first that slides", () => {
    expect(pinnedOffsets(columns)).toEqual([0, 40, 80, undefined, undefined, undefined, undefined]);
    expect(pinnedOffsets([{ width: 10 }, { width: 10, pinned: true }])).toEqual([undefined, undefined]);
  });
});

describe("sheetPlaces", () => {
  const sheet = columns.map((column, at) => ({ ...column, grows: at === 2 }));

  test("keeps the codes and the name where they leave more than half of the view", () => {
    expect(sheetPlaces([...sheet, ...sheet.slice(3)], 990)).toEqual({
      widths: [40, 40, 200, 90, 90, 90, 90, 90, 90, 90, 90],
      lefts: [0, 40, 80, ...Array(8).fill(undefined)],
      slides: 0,
      start: 0,
      wraps: false,
    });
  });

  test("gives the room that is left to the name, and the rest to the numbers beside it", () => {
    // 640 pixels are needed, and a name of 200 grows by 150 at most.
    expect(sheetPlaces(sheet, 740).widths).toEqual([40, 40, 300, 90, 90, 90, 90]);
    expect(sheetPlaces(sheet, 1002).widths).toEqual([40, 40, 350, 143, 143, 143, 143]);
    expect(sheetPlaces(sheet, 1001).widths.reduce((sum, width) => sum + width, 0)).toBe(1001);
    // Nothing but names: they take everything.
    expect(sheetPlaces([{ width: 100, grows: true }], 900).widths).toEqual([900]);
  });

  test("keeps only the name in a smaller view, once the codes have slid away", () => {
    expect(sheetPlaces(sheet, 600)).toMatchObject({
      widths: [40, 40, 200, 90, 90, 90, 90],
      lefts: [undefined, undefined, 0, undefined, undefined, undefined, undefined],
      slides: 80,
      start: 0,
      wraps: false,
    });
    // A phone: the name leaves room for the numbers beside it.
    expect(sheetPlaces(sheet, 330)).toMatchObject({ widths: [40, 40, 148, 90, 90, 90, 90], wraps: true });
  });

  test("begins with the name where the codes alone would fill the view", () => {
    const codes = Array.from({ length: 8 }, () => ({ group: "Kod", width: 40, pinned: true }));

    expect(sheetPlaces([...codes, ...sheet.slice(2)], 330)).toMatchObject({ slides: 320, start: 320 });
    expect(sheetPlaces([...codes, ...sheet.slice(2)], 900).start).toBe(0);
  });

  test("keeps nothing where no column is pinned, and before the view is measured", () => {
    const loose = sheet.map((column) => ({ ...column, pinned: false }));

    expect(sheetPlaces(loose, 330).lefts.every((left) => left === undefined)).toBe(true);
    expect(sheetPlaces(sheet, 0).lefts[2]).toBe(80);
  });
});

describe("rowsInView", () => {
  test("gives the rows in the box and a few around them", () => {
    expect(rowsInView({ top: 0, height: 320, rowHeight: 32, count: 5000 })).toEqual({ from: 0, to: 22 });
    expect(rowsInView({ top: 3200, height: 320, rowHeight: 32, count: 5000, overscan: 5 })).toEqual({
      from: 95,
      to: 115,
    });
  });

  test("ends with the last row, also when the rows have become fewer", () => {
    expect(rowsInView({ top: 3200, height: 320, rowHeight: 32, count: 104, overscan: 5 })).toEqual({
      from: 95,
      to: 104,
    });
    expect(rowsInView({ top: 9000, height: 320, rowHeight: 32, count: 10, overscan: 2 })).toEqual({
      from: 8,
      to: 10,
    });
  });
});
