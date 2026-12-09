import { describe, expect, it } from "vitest";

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
    expect(heights(":root", 0)).toEqual([30, 36, 42]);
    expect(heights(".density-compact", 0)).toEqual([26, 32, 38]);
    expect(heights(".density-roomy", 0)).toEqual([34, 40, 48]);
  });

  it("lifts every density to 36 / 40 / 44px on a touch screen, and no further than its own height", () => {
    expect(heights(":root", coarse)).toEqual([36, 40, 44]);
    expect(heights(".density-compact", coarse)).toEqual([36, 40, 44]);
    expect(heights(".density-roomy", coarse)).toEqual([36, 40, 48]);
  });
});
