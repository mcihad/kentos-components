import { describe, expect, it } from "vitest";
import { CARET_ROOM, normalizeTemplate, sameTemplate, templateText } from "./template";

describe("a text with places in it", () => {
  it("is one piece of text between two places, whatever it was put together from", () => {
    expect(normalizeTemplate(["Sayın", " ", { id: "ad" }, "", CARET_ROOM, ",", " iyi günler"])).toEqual([
      "Sayın ",
      { id: "ad" },
      ", iyi günler",
    ]);
  });

  it("is the same as another one that reads the same", () => {
    expect(sameTemplate(["a", "b", { id: "x" }], ["ab", { id: "x" }, CARET_ROOM])).toBe(true);
    expect(sameTemplate([{ id: "x" }], [{ id: "y" }])).toBe(false);
    expect(sameTemplate([{ id: "x" }], ["x"])).toBe(false);
    expect(sameTemplate(["x"], [])).toBe(false);
  });

  it("is read out with the names of its places", () => {
    expect(templateText(["Sayın ", { id: "ad" }, ","], (id) => `«${id}»`)).toBe("Sayın «ad»,");
  });
});
