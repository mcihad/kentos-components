import { describe, expect, it } from "vitest";
import {
  documentUrlOfPage,
  flattenOutline,
  foldTurkishI,
  LONG_DOCUMENT_PAGES,
  pageOfAnchor,
  parseHtmlOutline,
  pointsToPixels,
  resolveReportScale,
  searchReportHtml,
  stepReportZoom,
} from "./report-document";

const html = `<!doctype html><body>
<nav class="kos-outline"><ul>
  <li><a href="#kos-page-1">Özet</a><ul><li><a href="#kos-page-2">Nilüfer</a></li></ul></li>
  <li><a href="#kos-page-3">İnegöl</a></li>
</ul></nav>
<section id="kos-page-1" data-page="1"><p>Toplam gelir</p><p>İNEGÖL ilçesi <b>ışık</b></p></section>
<section id="kos-page-2" data-page="2"><td>Inegöl ve inegöl</td></section>
</body>`;

describe("report document", () => {
  it("reads page anchors", () => {
    expect(pageOfAnchor("kos-page-12")).toBe(12);
    expect(pageOfAnchor("other")).toBe(0);
    expect(pageOfAnchor("kos-page-x")).toBe(0);
  });

  it("reads a long document in parts that do not move while pages are turned", () => {
    const pattern = "/c/1/html?sayfalar={from}-{to}";
    const of = (page: number, pages = 1350) => documentUrlOfPage("/c/1/html", pattern, page, pages);
    expect([1, 30, 31, 1350].map((page) => of(page))).toEqual([
      "/c/1/html?sayfalar=1-30",
      "/c/1/html?sayfalar=1-30",
      "/c/1/html?sayfalar=31-60",
      // As long as the others, although it has no more pages: its address is that of a link that leads there.
      "/c/1/html?sayfalar=1321-1350",
    ]);
    // One that is short, or a service that has no parts, gives all of it.
    expect(of(40, LONG_DOCUMENT_PAGES)).toBe("/c/1/html");
    expect(documentUrlOfPage("/c/1/html", null, 40, 1350)).toBe("/c/1/html");
  });

  it("flattens an outline and leaves HTML parsing to the browser", () => {
    const nodes = [
      {
        text: "Özet",
        page: 1,
        anchor: "kos-page-1",
        children: [{ text: "Nilüfer", page: 2, anchor: "", children: [] }],
      },
      { text: "İnegöl", page: 3, anchor: "kos-page-3", children: [] },
    ];
    expect(flattenOutline(nodes).map((e) => [e.title, e.level, e.anchor])).toEqual([
      ["Özet", 0, "kos-page-1"],
      ["Nilüfer", 1, null],
      ["İnegöl", 0, "kos-page-3"],
    ]);
    // Without DOMParser (server rendering, this test runner) the parsers return nothing.
    expect(parseHtmlOutline(html)).toEqual([]);
    expect(searchReportHtml(html, "inegöl")).toEqual({ hits: [], truncated: false });
    expect(foldTurkishI("Iıİ")).toBe("iii");
  });

  it("resolves zoom settings to a scale within 50–200 %, fits down to 25 %", () => {
    expect(pointsToPixels(72)).toBe(96);
    expect(resolveReportScale(3, { width: 100, height: 100 }, 100, 100)).toBe(2);
    expect(resolveReportScale("fitWidth", { width: 600, height: 200 }, 800, 1000)).toBe(0.75);
    expect(resolveReportScale("fitPage", { width: 800, height: 600 }, 800, 1000)).toBe(0.6);
    expect(resolveReportScale("fitPage", { width: 0, height: 0 }, 800, 1000)).toBe(1);
    expect(resolveReportScale("fitWidth", { width: 340, height: 600 }, 850, 1100)).toBe(0.4);
    expect(resolveReportScale(0.4, { width: 340, height: 600 }, 850, 1100)).toBe(0.5);
    // The width of a narrow window, and letters of an ordinary size in a wide one.
    expect(resolveReportScale("auto", { width: 600, height: 200 }, 800, 1000)).toBe(0.75);
    expect(resolveReportScale("auto", { width: 1600, height: 900 }, 800, 1000)).toBe(1.2);
    expect(stepReportZoom(1, 1)).toBe(1.2);
    expect(stepReportZoom(0.8, -1)).toBe(0.5);
    expect(stepReportZoom(2, 1)).toBe(2);
  });
});
