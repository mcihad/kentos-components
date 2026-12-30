import { describe, expect, it } from "vitest";
import { type DataColumn, groupRows, mobileLayout } from "./data-table";

type Row = { name: string };
const column = (id: string, mobile?: DataColumn<Row>["mobile"]): DataColumn<Row> => ({
  id,
  header: id,
  mobile,
});

describe("mobileLayout", () => {
  it("places each column by its phone role", () => {
    const layout = mobileLayout([
      column("ad", "title"),
      column("eposta", "subtitle"),
      column("durum", "trailing"),
      column("eklenme"),
      column("islemler", "actions"),
      column("gizli", "hidden"),
    ]);
    expect(layout.title?.id).toBe("ad");
    expect(layout.subtitles.map((c) => c.id)).toEqual(["eposta"]);
    expect(layout.trailing.map((c) => c.id)).toEqual(["durum"]);
    expect(layout.details.map((c) => c.id)).toEqual(["eklenme"]);
    expect(layout.actions.map((c) => c.id)).toEqual(["islemler"]);
  });

  it("without roles the first column is the title and the rest are details, as before", () => {
    const layout = mobileLayout([column("ad"), column("kod"), column("gizli", "hidden")]);
    expect(layout.title?.id).toBe("ad");
    expect(layout.details.map((c) => c.id)).toEqual(["kod"]);
    expect(layout.subtitles).toEqual([]);
  });
});

describe("groupRows", () => {
  it("puts the rows of a group together, in the order of the first row of each", () => {
    const rows = ["su 1", "yol 1", "su 2", "park 1", "yol 2"];
    expect(groupRows(rows, (row) => row.split(" ")[0] ?? "")).toEqual([
      { group: "su", rows: ["su 1", "su 2"], from: 0 },
      { group: "yol", rows: ["yol 1", "yol 2"], from: 2 },
      { group: "park", rows: ["park 1"], from: 4 },
    ]);
    expect(groupRows([], String)).toEqual([]);
  });
});
