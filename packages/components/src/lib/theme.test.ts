import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { classesOf, defaultAppearance, useAppearance } from "./theme";

function AppearanceProbe() {
  const { appearance, resolved } = useAppearance();
  return createElement("span", null, `${appearance.mode}/${appearance.accent}/${resolved}`);
}

describe("useAppearance", () => {
  it("renders the defaults during server rendering instead of throwing", () => {
    expect(renderToString(createElement(AppearanceProbe))).toBe("<span>system/navy/light</span>");
  });
});

describe("classesOf", () => {
  it("needs no scope classes for the defaults", () => {
    expect(classesOf(defaultAppearance)).toEqual([]);
  });

  it("adds one class per non-default choice", () => {
    expect(
      classesOf({
        mode: "dark",
        font: "inter",
        mono: "fira",
        density: "compact",
        radius: "soft",
        accent: "teal",
        elevation: "raised",
      }),
    ).toEqual([
      "font-inter",
      "mono-fira",
      "density-compact",
      "radius-soft",
      "accent-teal",
      "elevation-raised",
    ]);
  });

  it("leaves the light/dark mode to the dark class", () => {
    expect(classesOf({ ...defaultAppearance, mode: "dark" })).toEqual([]);
  });
});
