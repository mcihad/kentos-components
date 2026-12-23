import { describe, expect, it } from "vitest";
import { endsOpeningPress } from "./opening-press";

describe("endsOpeningPress", () => {
  it("tells the release of the press that opened a menu from one that chooses", () => {
    const opened = { current: 1000 };
    expect(endsOpeningPress(opened, { timeStamp: 1001 })).toBe(true);
    expect(endsOpeningPress(opened, { timeStamp: 1400 })).toBe(false);
  });

  it("lets every release choose where no press opened the menu, as from the keyboard", () => {
    expect(endsOpeningPress({ current: Number.NEGATIVE_INFINITY }, { timeStamp: 5 })).toBe(false);
  });
});
