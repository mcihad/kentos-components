import { describe, expect, it } from "vitest";
import {
  anchorScroll,
  canvasScale,
  clampZoom,
  currentPage,
  pageBox,
  pageCounter,
  pdfProblem,
  pdfProblemText,
  pinchZoom,
  stepZoom,
} from "./pdf";

const named = (name: string, extra: Record<string, unknown> = {}) =>
  Object.assign(new Error("x"), { name }, extra);

describe("pdfProblem", () => {
  it("reads pdf.js' exceptions by name", () => {
    expect(pdfProblem(named("PasswordException"))).toBe("password");
    expect(pdfProblem(named("InvalidPDFException"))).toBe("invalid");
    expect(pdfProblem(named("MissingPDFException"))).toBe("missing");
  });

  it("tells a missing file from a failing network by the HTTP status", () => {
    expect(pdfProblem(named("ResponseException", { status: 404 }))).toBe("missing");
    expect(pdfProblem(named("ResponseException", { status: 500 }))).toBe("network");
    expect(pdfProblem(named("ResponseException", { missing: true }))).toBe("missing");
    expect(pdfProblem(new TypeError("Failed to fetch"))).toBe("network");
  });

  it("falls back to unknown, and every problem has a sentence", () => {
    expect(pdfProblem(new Error("boom"))).toBe("unknown");
    expect(pdfProblem(null)).toBe("unknown");
    for (const problem of ["missing", "invalid", "password", "network", "unknown"] as const) {
      expect(pdfProblemText(problem).length).toBeGreaterThan(10);
    }
  });
});

describe("zoom", () => {
  it("clamps to the limits", () => {
    expect(clampZoom(9)).toBe(4);
    expect(clampZoom(0.1)).toBe(0.5);
    expect(clampZoom(2, 1, 1.5)).toBe(1.5);
  });

  it("steps through the ladder from any zoom, ending at the limits", () => {
    expect(stepZoom(1, 1)).toBe(1.25);
    expect(stepZoom(1, -1)).toBe(0.75);
    // A pinch left it between two steps: the next step in that direction.
    expect(stepZoom(1.37, 1)).toBe(1.5);
    expect(stepZoom(1.37, -1)).toBe(1.25);
    expect(stepZoom(4, 1)).toBe(4);
    expect(stepZoom(0.5, -1)).toBe(0.5);
    // Narrower limits win over the ladder.
    expect(stepZoom(1, -1, 1, 3)).toBe(1);
    expect(stepZoom(2, 1, 1, 2.5)).toBe(2.5);
  });

  it("follows two fingers: twice as far apart is twice the zoom, within limits", () => {
    expect(pinchZoom(1, 100, 200)).toBe(2);
    expect(pinchZoom(1, 100, 50)).toBe(0.5);
    expect(pinchZoom(2, 100, 400)).toBe(4);
    expect(pinchZoom(1, 100, 10, 1)).toBe(1);
    expect(pinchZoom(1.5, 0, 200)).toBe(1.5);
  });
});

describe("anchorScroll", () => {
  it("keeps the point under the finger where it is", () => {
    // The content doubles. The point under the finger was at 100 + 300 = 400 and is now at 800;
    // scrolling to 500 leaves it 300 px into the view, where the finger is.
    expect(anchorScroll(100, 300, 1000, 2000)).toBe(500);
    // Shrinking works the same way.
    expect(anchorScroll(500, 300, 2000, 1000)).toBe(100);
  });

  it("never scrolls before the start, and ignores an empty old size", () => {
    expect(anchorScroll(0, 10, 1000, 500)).toBe(0);
    expect(anchorScroll(40, 10, 0, 500)).toBe(40);
  });
});

describe("pageBox and canvasScale", () => {
  const a4 = { width: 595, height: 842 };

  it("fits the width and keeps the proportions", () => {
    expect(pageBox(a4, 344, 1)).toEqual({ width: 344, height: 487 });
    expect(pageBox(a4, 344, 2)).toEqual({ width: 688, height: 974 });
  });

  it("does not blow a page up on a wide screen", () => {
    // 595 points are 793 pixels on paper.
    expect(pageBox(a4, 1600, 1).width).toBe(992);
    expect(pageBox(a4, 1600, 2).width).toBe(1983);
    // A page across the paper may be wider.
    expect(pageBox({ width: 842, height: 595 }, 1600, 1).width).toBe(1403);
  });

  it("is empty until the viewer's width is known", () => {
    expect(pageBox(a4, 0, 1)).toEqual({ width: 0, height: 0 });
    expect(pageBox({ width: 0, height: 0 }, 300, 1)).toEqual({ width: 0, height: 0 });
  });

  it("draws at the screen's pixel ratio while the canvas is small", () => {
    expect(canvasScale({ width: 344, height: 487 }, 3)).toBe(3);
    expect(canvasScale({ width: 344, height: 487 }, 0.5)).toBe(1);
  });

  it("lowers the scale so a zoomed page stays under the pixel budget", () => {
    const box = { width: 1376, height: 1948 };
    const scale = canvasScale(box, 3, 16_000_000);
    expect(scale).toBeLessThan(3);
    expect(box.width * scale * (box.height * scale)).toBeLessThanOrEqual(16_000_000 + 1);
  });
});

describe("currentPage", () => {
  // Three pages of 500 px, 8 px apart, 8 px before the first.
  const tops = [8, 516, 1024] as const;

  it("is the first page at the top and the last at the bottom", () => {
    expect(currentPage(tops, 0, 600, 1540)).toBe(1);
    expect(currentPage(tops, 940, 600, 1540)).toBe(3);
  });

  it("changes when a page's top passes a third of the way down", () => {
    expect(currentPage(tops, 100, 600, 1540)).toBe(1);
    // Page 2 starts at 516; the line is at scroll + 200.
    expect(currentPage(tops, 300, 600, 1540)).toBe(1);
    expect(currentPage(tops, 330, 600, 1540)).toBe(2);
  });

  it("is the page a jump to its top lands on", () => {
    expect(currentPage(tops, tops[1] - 8, 600, 1540)).toBe(2);
  });

  it("is page 1 for a document that fits, and for no pages at all", () => {
    expect(currentPage([8, 300], 0, 800, 800)).toBe(1);
    expect(currentPage([], 50, 800, 800)).toBe(1);
  });
});

describe("pageCounter", () => {
  it("writes page and total", () => {
    expect(pageCounter(3, 12)).toBe("3 / 12");
  });
});
