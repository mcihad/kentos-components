import { describe, expect, it } from "vitest";
import { columnsThatFit, columnWidths, entryMove, type FitColumn, pastedCells } from "./entry-grid";

const code = { id: "code", width: "6rem" };
const name: FitColumn & { id: string } = { id: "name" };
const before = { id: "before", width: "7rem", optional: true };
const now = { id: "now", width: "100px", optional: true };
const next = { id: "next", width: "8rem" };

describe("columnsThatFit", () => {
  const columns = [code, name, before, now, next];

  it("keeps every column while there is room, and while the width is not known yet", () => {
    // 6 + 12 + 7 + 8 rem and 100 pixels
    expect(columnsThatFit(columns, 628)).toEqual(columns);
    expect(columnsThatFit(columns, 0)).toEqual(columns);
  });

  it("lets the optional ones give way from the first to the last", () => {
    expect(columnsThatFit(columns, 627)).toEqual([code, name, now, next]);
    expect(columnsThatFit(columns, 515)).toEqual([code, name, next]);
  });

  it("says that the others do not fit either", () => {
    expect(columnsThatFit(columns, 415)).toBeNull();
  });

  it("needs more room with a larger text", () => {
    expect(columnsThatFit([code, name], 320, 20)).toBeNull();
    expect(columnsThatFit([code, name], 288)).toEqual([code, name]);
  });
});

describe("columnWidths", () => {
  const [first, second] = [
    { width: "8rem", align: "end" },
    { width: "100px", align: "end" },
  ] as const;

  it("gives the names what the numbers leave", () => {
    expect(columnWidths([code, name, first, second], 600)).toEqual([96, 276, 128, 100]);
  });

  it("shares the rest of a wide screen among the numbers, and leaves what is no number as it is", () => {
    // 96 + 480 + 128 + 100 = 804, so 200 are left for two numbers
    expect(columnWidths([code, name, first, second], 1004)).toEqual([96, 480, 228, 200]);
  });

  it("widens the numbers of a table without a column of names, and the names of one without numbers", () => {
    expect(columnWidths([code, first], 300)).toEqual([96, 204]);
    expect(columnWidths([code, name], 1000)).toEqual([96, 904]);
  });
});

describe("pastedCells", () => {
  it("reads the rows and the columns of a spreadsheet", () => {
    expect(pastedCells("1.200\t5\r\n3.400\t\r\n")).toEqual([
      ["1.200", "5"],
      ["3.400", ""],
    ]);
    expect(pastedCells("1\n2\n3")).toEqual([["1"], ["2"], ["3"]]);
    expect(pastedCells("1\t2")).toEqual([["1", "2"]]);
  });

  it("leaves a single cell to the field", () => {
    expect(pastedCells("1.200")).toBeNull();
    expect(pastedCells("1.200\n")).toBeNull();
  });
});

describe("entryMove", () => {
  const all = { start: 0, end: 5, length: 5 };

  it("leads to the next row and back", () => {
    expect(entryMove("Enter", all)).toEqual({ rows: 1, columns: 0 });
    expect(entryMove("Enter", { ...all, shift: true })).toEqual({ rows: -1, columns: 0 });
    expect(entryMove("ArrowDown", all)).toEqual({ rows: 1, columns: 0 });
    expect(entryMove("ArrowUp", { start: 2, end: 2, length: 5 })).toEqual({ rows: -1, columns: 0 });
  });

  it("leads to the side only from the edge of the text, or from the whole of it", () => {
    expect(entryMove("ArrowRight", all)).toEqual({ rows: 0, columns: 1 });
    expect(entryMove("ArrowRight", { start: 5, end: 5, length: 5 })).toEqual({ rows: 0, columns: 1 });
    expect(entryMove("ArrowRight", { start: 2, end: 2, length: 5 })).toBeNull();
    expect(entryMove("ArrowLeft", { start: 0, end: 0, length: 5 })).toEqual({ rows: 0, columns: -1 });
    expect(entryMove("ArrowLeft", { start: 5, end: 5, length: 5 })).toBeNull();
    expect(entryMove("ArrowLeft", { ...all, shift: true })).toBeNull();
  });

  it("leaves every other key to the field", () => {
    expect(entryMove("Tab", all)).toBeNull();
    expect(entryMove("7", all)).toBeNull();
  });
});
