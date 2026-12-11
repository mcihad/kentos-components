import { describe, expect, it } from "vitest";
import { segmentLayout } from "./segment-layout";

describe("segmentLayout", () => {
  it("gives every segment the same width when that fits", () => {
    expect(segmentLayout([80, 100, 90], 304)).toEqual({ mode: "equal", columns: 3 });
  });

  it("goes by the texts when equal widths would cut one", () => {
    expect(segmentLayout([50, 140], 200)).toEqual({ mode: "auto", columns: 2 });
    // As wide as its contents: what a track that fits its contents measures.
    expect(segmentLayout([50.4, 140.3], 192.7)).toEqual({ mode: "auto", columns: 2 });
  });

  it("takes the room around the texts before it breaks the row", () => {
    expect(segmentLayout([90, 90, 90], 250, { slack: 12 })).toEqual({ mode: "tight", columns: 3 });
  });

  it("breaks into even rows", () => {
    expect(segmentLayout([90, 90, 90, 90], 300)).toEqual({ mode: "wrap", columns: 2 });
    expect(segmentLayout([90, 90, 90, 90, 90], 400)).toEqual({ mode: "wrap", columns: 3 });
    expect(segmentLayout([90, 90, 90, 90, 90, 90], 400)).toEqual({ mode: "wrap", columns: 3 });
    expect(segmentLayout([90, 90, 90], 200)).toEqual({ mode: "wrap", columns: 2 });
  });

  it("stacks what does not fit two by two", () => {
    expect(segmentLayout([220, 180, 200], 240)).toEqual({ mode: "wrap", columns: 1 });
    expect(segmentLayout([400], 240)).toEqual({ mode: "wrap", columns: 1 });
  });
});
