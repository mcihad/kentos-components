import { describe, expect, it } from "vitest";
import { contrastRatio } from "../lib/color";

// The touch floor lives in CSS, which no unit test renders. These tests read
// tokens.css and compute the control heights each density scope gives, with
// and without the floor, so an edit that lets a density go under it fails.
// (The package has no Node types, and Vitest hands a stylesheet import back
// empty, so the file is read through a specifier TypeScript does not resolve.)
const nodeFs: string = "node:fs";
const { readFileSync } = (await import(/* @vite-ignore */ nodeFs)) as {
  readFileSync: (path: URL, encoding: "utf8") => string;
};
const css = readFileSync(new URL("./tokens.css", import.meta.url), "utf8");

/** The declarations of every top-level rule whose selector is `selector`, joined. */
function rule(selector: string): string {
  const bodies: string[] = [];
  for (
    let start = css.indexOf(`\n${selector} {`);
    start >= 0;
    start = css.indexOf(`\n${selector} {`, start + 1)
  ) {
    bodies.push(css.slice(start, css.indexOf("\n}", start)));
  }
  if (!bodies.length) throw new Error(`no rule for ${selector}`);
  return bodies.join("\n");
}

/** Evaluates a declared length (px, rem, max(), calc(), var(--touch-min)) in px, with 1rem = 16px. */
function px(value: string, touchMin: number): number {
  const expression = value
    .replace(/var\(--touch-min\)/g, `${touchMin}`)
    .replace(/(-?[\d.]+)rem/g, (_, n) => `${Number(n) * 16}`)
    .replace(/(-?[\d.]+)px/g, "$1")
    .replace(/\bmax\(/g, "Math.max(")
    .replace(/\bcalc\(/g, "(");
  if (!/^[\d\s.+\-*/(),a-zA-Z]+$/.test(expression)) throw new Error(`cannot read ${value}`);
  return Function(`"use strict"; return (${expression})`)() as number;
}

function heights(selector: string, touchMin: number) {
  const body = rule(selector);
  return (["sm", "md", "lg"] as const).map((size) => {
    const declared = body.match(new RegExp(`--control-h-${size}:\\s*([^;]+);`))?.[1];
    if (!declared) throw new Error(`${selector} has no --control-h-${size}`);
    return px(declared, touchMin);
  });
}

const coarse = px("2.5rem", 0);

describe("the touch floor", () => {
  it("is 0 for a fine pointer and 2.5rem (40px) for a coarse one, at any width", () => {
    expect(rule(":root")).toContain("--touch-min: 0px;");
    const media = css.match(/@media \(pointer: coarse\) \{\s*:root \{\s*--touch-min: ([^;]+);/);
    expect(media?.[1]).toBe("2.5rem");
    expect(coarse).toBe(40);
    // Not tied to a width: a tablet is coarse and wider than md.
    expect(css.match(/@media \(pointer: coarse\)[^{]*\{/)?.[0]).not.toContain("width");
  });

  it("keeps each density's heights without a touch screen", () => {
    // Standard is the compact look of software used all day.
    expect(heights(":root", 0)).toEqual([28, 32, 38]);
    expect(heights(".density-compact", 0)).toEqual([24, 28, 34]);
    expect(heights(".density-roomy", 0)).toEqual([30, 36, 42]);
  });

  it("lifts every density to 36 / 40 / 44px on a touch screen, and no further than its own height", () => {
    expect(heights(":root", coarse)).toEqual([36, 40, 44]);
    expect(heights(".density-compact", coarse)).toEqual([36, 40, 44]);
    expect(heights(".density-roomy", coarse)).toEqual([36, 40, 44]);
  });
});

describe("the space of forms and pages", () => {
  const space = (selector: string, token: string) => {
    const declared = rule(selector).match(new RegExp(`--${token}:\\s*([^;]+);`))?.[1];
    if (!declared) throw new Error(`${selector} has no --${token}`);
    return px(declared, 0);
  };

  it("follows the density: inside a field, between fields, between sections", () => {
    const scale = (selector: string) =>
      ["field-gap", "form-gap", "section-gap"].map((t) => space(selector, t));
    expect(scale(":root")).toEqual([4, 12, 16]);
    expect(scale(".density-compact")).toEqual([2, 8, 12]);
    expect(scale(".density-roomy")).toEqual([6, 20, 24]);
  });
});

describe("the dark surfaces", () => {
  const steps = [900, 800, 700, 600, 500, 400] as const;
  /** The chrome ramp of a scope, darkest first. */
  function ramp(selector: string) {
    const body = rule(selector);
    return steps.map((step) => {
      const value = body.match(new RegExp(`--chrome-${step}:\\s*(#[0-9a-f]{6});`))?.[1];
      if (!value) throw new Error(`${selector} has no --chrome-${step}`);
      return value;
    });
  }
  const ramps = {
    navy: ramp(":root"),
    ...Object.fromEntries(
      ["teal", "violet", "green", "amber", "neutral"].map((accent) => [
        accent,
        ramp(`.dark.accent-${accent}`),
      ]),
    ),
  };
  const subtle = rule(".dark").match(/--text-subtle:\s*(#[0-9a-f]{6});/)?.[1] ?? "";

  it("give every accent its own ramp, each step clearly lighter than the one below", () => {
    for (const [accent, colours] of Object.entries(ramps)) {
      for (let i = 1; i < colours.length; i++) {
        const step = contrastRatio(colours[i] ?? "", colours[i - 1] ?? "");
        expect(step, `${accent} ${steps[i]}`).toBeGreaterThan(1.08);
      }
    }
  });

  it("keep subtle text readable (4.5:1) up to the hover step", () => {
    expect(subtle).not.toBe("");
    for (const [accent, colours] of Object.entries(ramps)) {
      for (const colour of colours.slice(0, 4)) {
        expect(contrastRatio(subtle, colour), `${accent} ${colour}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});
