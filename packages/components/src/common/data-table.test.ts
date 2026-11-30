import { describe, expect, it } from "vitest";
import { type DataColumn, mobileLayout } from "./data-table";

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
