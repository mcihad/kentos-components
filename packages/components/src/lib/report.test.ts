import { describe, expect, it } from "vitest";
import {
  applyChange,
  arrangeTree,
  branchOf,
  canPrintPdfInFrame,
  cycleSort,
  type FormDto,
  type FormFieldDto,
  filterTree,
  formSections,
  isDefaultInteraction,
  isoDateTime,
  isoDay,
  NO_INTERACTION,
  normalizePageRange,
  type OptionDto,
  optionKey,
  orderFormats,
  outputHref,
  parseReportLink,
  periodParts,
  periodValue,
  ReportViewerError,
  type RunResultDto,
  rangeOf,
  regionsOfPage,
  sortDirectionOf,
  thumbnailHref,
  toggleRegion,
  toRange,
  visibleTreeRows,
  wireDate,
  wireTime,
} from "./report";

const option = (value: string, parent?: string): OptionDto => ({
  value,
  display: value.toUpperCase(),
  isDisabled: false,
  parentValue: parent ?? null,
});

describe("form values", () => {
  it("applies a change the way the server will", () => {
    expect(applyChange({ a: 1 }, { kind: "value", field: "b", value: 2 })).toEqual({ a: 1, b: 2 });
    expect(applyChange({ a: 1 }, { kind: "value", field: "a", value: "" })).toEqual({});
    expect(applyChange({ a: [1] }, { kind: "value", field: "a", value: [] })).toEqual({});
    expect(applyChange({ a: 1 }, { kind: "reset" })).toEqual({});
    expect(applyChange({ a: 1 }, { kind: "preset", field: "a", preset: "today" })).toEqual({ a: 1 });
  });

  it("keys values and reads ranges", () => {
    expect(optionKey(3)).toBe("3");
    expect(optionKey(null)).toBe("");
    expect(optionKey({ from: 1 })).toBe('{"from":1}');
    expect(rangeOf({ from: "a" })).toEqual({ from: "a", to: null });
    expect(rangeOf("x")).toEqual({ from: null, to: null });
    expect(toRange("", null)).toBeNull();
    expect(toRange("1", "")).toEqual({ from: "1", to: null });
  });

  it("converts wire dates and times", () => {
    expect(isoDay(new Date(2026, 2, 5))).toBe("2026-03-05");
    expect(isoDateTime(new Date(2026, 2, 5, 9, 7))).toBe("2026-03-05T09:07");
    expect(wireDate("2026-03-05")?.getDate()).toBe(5);
    expect(wireDate("2026-03-05T09:30")?.getHours()).toBe(9);
    expect(wireDate("2026-02-31")).toBeNull();
    expect(wireDate(5)).toBeNull();
    expect(wireTime("09:30:00")).toBe("09:30");
    expect(wireTime("9")).toBeNull();
  });

  it("reads and writes periods", () => {
    expect(periodParts({ from: "2026-04-01", to: "2026-06-30" })).toEqual({ year: 2026, month: 4 });
    expect(periodParts(null)).toBeNull();
    // As a period is written, before the service has answered it.
    expect(periodParts("2026-04")).toEqual({ year: 2026, month: 4 });
    expect(periodParts("2026-Q3")).toEqual({ year: 2026, month: 7 });
    expect(periodParts("2026")).toEqual({ year: 2026, month: 1 });
    for (const none of ["2026-13", "2026-Q5", "2026-", "26-04", ""]) expect(periodParts(none)).toBeNull();
    expect(periodValue("month", 2026, 4)).toBe("2026-04");
    expect(periodValue("quarter", 2026, 2)).toBe("2026-Q2");
    expect(periodValue("year", 2026)).toBe("2026");
  });

  it("groups visible fields by section in order", () => {
    const field = (name: string, order: number, visible = true): FormFieldDto =>
      ({ name, order, visible, editor: "text" }) as FormFieldDto;
    const form = {
      sections: [
        { key: "b", caption: "B", order: 2, fields: ["y"] },
        { key: "a", caption: "A", order: 1, fields: ["x", "hidden"] },
      ],
      fields: [field("x", 1), field("y", 2), field("hidden", 3, false), field("z", 4)],
    } as FormDto;
    expect(formSections(form).map((s) => [s.caption, s.fields.map((f) => f.name)])).toEqual([
      ["A", ["x"]],
      ["B", ["y"]],
      ["", ["z"]],
    ]);
  });
});

describe("option trees", () => {
  const options = [
    option("tr"),
    option("ank", "tr"),
    option("cankaya", "ank"),
    option("ist", "tr"),
    option("de"),
  ];

  it("arranges roots and children with depth and path", () => {
    const arranged = arrangeTree(options);
    expect(arranged.map((n) => [n.option.value, n.depth])).toEqual([
      ["tr", 0],
      ["ank", 1],
      ["cankaya", 2],
      ["ist", 1],
      ["de", 0],
    ]);
    expect(arranged[2]?.path).toEqual(["TR", "ANK", "CANKAYA"]);
  });

  it("makes orphans and cycles roots instead of dropping them", () => {
    const arranged = arrangeTree([option("a", "b"), option("b", "a"), option("c", "missing")]);
    expect(arranged.map((n) => n.option.value).sort()).toEqual(["a", "b", "c"]);
  });

  it("takes a branch, filters with ancestors and hides collapsed rows", () => {
    const arranged = arrangeTree(options);
    expect(branchOf(arranged, "ank").map((o) => o.value)).toEqual(["ank", "cankaya"]);
    expect(filterTree(arranged, "çank").map((n) => n.option.value)).toEqual([]);
    expect(filterTree(arranged, "cank").map((n) => n.option.value)).toEqual(["tr", "ank", "cankaya"]);
    expect(visibleTreeRows(arranged, new Set(["ank"])).map((n) => n.option.value)).toEqual([
      "tr",
      "ank",
      "ist",
      "de",
    ]);
  });
});

describe("interaction", () => {
  it("toggles drill-downs as a sorted set", () => {
    const one = toggleRegion(NO_INTERACTION, "b");
    const two = toggleRegion(one, "a");
    expect(two.toggled).toEqual(["a", "b"]);
    expect(toggleRegion(two, "b").toggled).toEqual(["a"]);
    expect(isDefaultInteraction(NO_INTERACTION)).toBe(true);
    expect(isDefaultInteraction(one)).toBe(false);
  });

  it("cycles a column's sort: ascending, descending, off", () => {
    const asc = cycleSort(NO_INTERACTION, "Detail|Tutar");
    expect(sortDirectionOf(asc, "detail|tutar")).toBe("asc");
    const desc = cycleSort(asc, "Detail|Tutar");
    expect(sortDirectionOf(desc, "Detail|Tutar")).toBe("desc");
    expect(cycleSort(desc, "Detail|Tutar").sort).toBeNull();
    expect(cycleSort(NO_INTERACTION, "bad")).toBe(NO_INTERACTION);
  });

  it("finds a page's regions by 1-based page", () => {
    const doc = { unit: "pt" as const, pageWidth: 1, pageHeight: 1, pages: [{ index: 1, regions: [] }] };
    expect(regionsOfPage(doc, 2)).toEqual([]);
    expect(regionsOfPage(null, 1)).toEqual([]);
  });
});

describe("links and outputs", () => {
  it("parses report links with p_ values", () => {
    expect(parseReportLink("report://GELIR-01?p_yil=2026&x=1&p_ilce=Nil%C3%BCfer")).toEqual({
      target: "GELIR-01",
      isFile: false,
      values: { yil: "2026", ilce: "Nilüfer" },
    });
    expect(parseReportLink("https://x")).toBeNull();
    expect(parseReportLink("report://")).toBeNull();
    expect(parseReportLink("report://rapor.krep")?.isFile).toBe(true);
  });

  it("orders formats and builds addresses", () => {
    const f = (id: string) => ({ id, glyph: id, label: id, fidelity: "page" as const });
    expect(orderFormats([f("csv"), f("zzz"), f("pdf"), f("xlsx")]).map((x) => x.id)).toEqual([
      "pdf",
      "xlsx",
      "csv",
      "zzz",
    ]);
    const result = { runId: "r1", exportUrlPattern: "/x/{format}" } as RunResultDto;
    expect(outputHref({ outputUrl: () => "api" }, result, "pdf")).toBe("/x/pdf");
    expect(
      outputHref(
        { outputUrl: (t, f2) => `${JSON.stringify(t)}.${f2}` },
        { runId: "r" } as RunResultDto,
        "csv",
      ),
    ).toBe('{"runId":"r","cacheEntryId":null}.csv');
    expect(thumbnailHref({}, { runId: "r", thumbnailUrlPattern: "/t/{page}.png" }, 3, 96)).toBe(
      "/t/3.png?dpi=96",
    );
    expect(thumbnailHref({ thumbnailUrl: (r, p) => `${r}/${p}` }, { runId: "r" }, 2)).toBe("r/2");
    expect(thumbnailHref({}, null, 1)).toBeNull();
  });

  it("checks page ranges", () => {
    expect(normalizePageRange(" ", 9)).toBe("");
    expect(normalizePageRange("1-5, 8", 9)).toBe("1-5,8");
    expect(normalizePageRange("3-3", 9)).toBe("3");
    expect(normalizePageRange("5-2", 9)).toBeNull();
    expect(normalizePageRange("10", 9)).toBeNull();
    expect(normalizePageRange("a", 9)).toBeNull();
  });

  it("prints PDFs in a frame only where it works", () => {
    const chrome = "Mozilla/5.0 (Macintosh) AppleWebKit/537.36 Chrome/130 Safari/537.36";
    const safari = "Mozilla/5.0 (Macintosh) AppleWebKit/605.1.15 Version/18 Safari/605.1.15";
    expect(canPrintPdfInFrame({ userAgent: chrome, pdfViewerEnabled: true })).toBe(true);
    expect(canPrintPdfInFrame({ userAgent: safari, pdfViewerEnabled: true })).toBe(false);
    expect(canPrintPdfInFrame({ userAgent: chrome, pdfViewerEnabled: false })).toBe(false);
  });

  it("builds errors from problem documents", () => {
    const error = new ReportViewerError(422, { title: "Bad", detail: "Eksik alan", errorCode: "KRW0100" });
    expect(error.message).toBe("Eksik alan");
    expect(error.errorCode).toBe("KRW0100");
    expect(new ReportViewerError(500, {}).message).toBe("HTTP 500");
  });
});
