import { describe, expect, it } from "vitest";
import { inOptionOrder, optionRun, selectionState, selectMany } from "./selection";

const options = [
  { value: "a" },
  { value: "b" },
  { value: "c", disabled: true },
  { value: "d" },
  { value: "e" },
];

describe("selectionState", () => {
  it("is all when everything that can be ticked is", () => {
    expect(selectionState(options, [])).toBe(false);
    expect(selectionState(options, ["b"])).toBe("indeterminate");
    expect(selectionState(options, ["a", "b", "d", "e"])).toBe(true);
    expect(selectionState(options, ["a", "b", "c", "d", "e"])).toBe(true);
    expect(selectionState(options, ["c"])).toBe("indeterminate");
    expect(selectionState([], ["x"])).toBe(false);
  });
});

describe("selectMany", () => {
  it("ticks and unticks, in the list's order, and leaves disabled ones", () => {
    expect(selectMany(options, ["e"], ["a", "b", "c"], true)).toEqual(["a", "b", "e"]);
    expect(selectMany(options, ["a", "c", "e"], ["a", "c", "e"], false)).toEqual(["c"]);
  });

  it("keeps values that are not in the list", () => {
    expect(inOptionOrder(options, ["x", "d", "a"])).toEqual(["a", "d", "x"]);
  });
});

describe("optionRun", () => {
  it("runs either way", () => {
    expect(optionRun(options, "b", "d")).toEqual(["b", "c", "d"]);
    expect(optionRun(options, "d", "b")).toEqual(["b", "c", "d"]);
    expect(optionRun(options, "gone", "b")).toEqual(["b"]);
  });
});
