import { describe, expect, it } from "vitest";
import { ariaOn, idRefs } from "./utils";

describe("idRefs", () => {
  it("joins the ids of the parts that are there", () => {
    const hint = "";
    const error: string | undefined = undefined;
    expect(idRefs("value", hint && "hint", error && "error", null, false, "message")).toBe("value message");
    expect(idRefs(undefined, "")).toBeUndefined();
    expect(idRefs()).toBeUndefined();
  });
});

describe("ariaOn", () => {
  it("reads the state as a value and as a word", () => {
    expect([true, "true"].map(ariaOn)).toEqual([true, true]);
    expect([false, "false", undefined, ""].map(ariaOn)).toEqual([false, false, false, false]);
  });
});
