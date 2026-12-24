import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Pagination, pageSizeChoices, pageWindow } from "./pagination";

describe("pageWindow", () => {
  it("lists every page when there are few", () => {
    expect(pageWindow(3, 5)).toEqual([1, 2, 3, 4, 5]);
  });

  it("keeps the ends and the current page's neighbours", () => {
    expect(pageWindow(1, 20)).toEqual([1, 2, "gap", 20]);
    expect(pageWindow(10, 20)).toEqual([1, "gap", 9, 10, 11, "gap", 20]);
    expect(pageWindow(20, 20)).toEqual([1, "gap", 19, 20]);
  });

  it("does not leave a gap of one page", () => {
    expect(pageWindow(3, 20)).toEqual([1, 2, 3, 4, "gap", 20]);
  });
});

describe("pageSizeChoices", () => {
  it("adds the current size in its order when it is no choice", () => {
    expect(pageSizeChoices([25, 50, 100], 50)).toEqual([25, 50, 100]);
    expect(pageSizeChoices([25, 50, 100], 10)).toEqual([10, 25, 50, 100]);
    expect(pageSizeChoices([25, 50, 100], 75)).toEqual([25, 50, 75, 100]);
  });

  it("is empty when every size shows all the records", () => {
    expect(pageSizeChoices([25, 50, 100], 25, 25)).toEqual([]);
    expect(pageSizeChoices([25, 50, 100], 100, 3)).toEqual([]);
    expect(pageSizeChoices([25, 50, 100], 25, 26)).toEqual([25, 50, 100]);
    expect(pageSizeChoices([25, 50, 100], 10, 20)).toEqual([10, 25, 50, 100]);
  });
});

describe("Pagination", () => {
  const drawn = (pageSize: number, total: number) =>
    renderToStaticMarkup(
      createElement(Pagination, {
        page: 1,
        pageSize,
        total,
        pageSizes: [25, 50, 100],
        itemLabel: "kurulum",
        onPageChange: () => {},
        onPageSizeChange: () => {},
      }),
    );

  it("is only its summary when there is nothing to turn or to choose", () => {
    expect(drawn(25, 3)).toContain("kurulum");
    expect(drawn(25, 3)).not.toContain("<button");
  });

  it("lets somebody who chose a large page go back to a smaller one", () => {
    expect(drawn(100, 80)).toContain('aria-label="Sayfa başına kayıt"');
    expect(drawn(100, 80)).not.toContain('aria-label="Sonraki sayfa"');
  });
});
