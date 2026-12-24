import { describe, expect, it } from "vitest";
import { tagColorNames, tagColors } from "./tag-color";

describe("tagColors", () => {
  it("are the ten an application may store, in this order", () => {
    // Stored by applications: a colour may be added at the end, none may go or change its name.
    expect(tagColors).toEqual([
      "gray",
      "red",
      "orange",
      "amber",
      "green",
      "teal",
      "blue",
      "indigo",
      "purple",
      "pink",
    ]);
  });

  it("have a name each, all different", () => {
    expect(Object.keys(tagColorNames)).toEqual([...tagColors]);
    expect(new Set(Object.values(tagColorNames)).size).toBe(tagColors.length);
  });
});
