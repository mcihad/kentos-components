import { describe, expect, it } from "vitest";
import { contrastRatio } from "../lib/color";
import { tagColors } from "../lib/tag-color";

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

describe("the colours of tags", () => {
  type Triple = [number, number, number];
  const lightOf = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const gammaOf = (v: number) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);

  /** "#rrggbb" in Oklab, as the browser mixes it. */
  function oklab(hex: string): Triple {
    const [r, g, b] = [1, 3, 5].map((at) =>
      lightOf(Number.parseInt(hex.slice(at, at + 2), 16) / 255),
    ) as Triple;
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [
      0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
      1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
      0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
    ];
  }

  /** Back to "#rrggbb", what a screen cannot show cut off. */
  function hex([L, a, b]: Triple): string {
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
    const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
    const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
    const channels = [
      4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
    ];
    return `#${channels
      .map((c) => Math.round(Math.min(1, Math.max(0, gammaOf(c))) * 255))
      .map((c) => c.toString(16).padStart(2, "0"))
      .join("")}`;
  }

  const token = (selector: string, name: string) => {
    const value = rule(selector).match(new RegExp(`--${name}:\\s*([^;]+);`))?.[1];
    if (!value) throw new Error(`${selector} has no --${name}`);
    return value;
  };
  const amount = (selector: string, name: string) => Number.parseFloat(token(selector, name));

  /** What the utility `tag-tone` makes of a tone. */
  function drawn(mode: ":root" | ".dark", tone: string, card: string, fill: string) {
    const part = amount(mode, fill) / 100;
    const [from, to] = [oklab(tone), oklab(card)];
    const [, a, b] = from;
    const chroma = amount(mode, "tag-ink-chroma");
    return {
      fill: hex(from.map((v, i) => v * part + (to[i] ?? 0) * (1 - part)) as Triple),
      ink: hex([amount(mode, "tag-ink"), a * chroma, b * chroma]),
    };
  }

  const paper = token(":root", "neutral-0");
  const darkCards = [
    token(":root", "chrome-800"),
    ...["teal", "violet", "green", "amber", "neutral"].map((accent) =>
      token(`.dark.accent-${accent}`, "chrome-800"),
    ),
  ];

  it.each(tagColors)(
    "keep the name of a %s tag readable (4.5:1) in light and dark, with every accent",
    (color) => {
      const tone = token(":root", `tag-${color}`);
      for (const fill of ["tag-fill", "tag-fill-hover"]) {
        const light = drawn(":root", tone, paper, fill);
        expect(contrastRatio(light.ink, light.fill), `light, ${fill}`).toBeGreaterThanOrEqual(4.5);
        for (const card of darkCards) {
          const dark = drawn(".dark", tone, card, fill);
          expect(contrastRatio(dark.ink, dark.fill), `dark on ${card}, ${fill}`).toBeGreaterThanOrEqual(4.5);
        }
      }
    },
  );

  it("show as a dot on a card in light and dark (3:1)", () => {
    for (const color of tagColors) {
      const tone = token(":root", `tag-${color}`);
      for (const card of [paper, ...darkCards])
        expect(contrastRatio(tone, card), `${color} on ${card}`).toBeGreaterThanOrEqual(3);
    }
  });

  it("are told apart: no two names have nearly the same colour", () => {
    for (const mode of [":root", ".dark"] as const) {
      const inks = tagColors.map((color) => {
        const [, a, b] = oklab(token(":root", `tag-${color}`));
        const chroma = amount(mode, "tag-ink-chroma");
        return { color, a: a * chroma, b: b * chroma };
      });
      for (const [at, one] of inks.entries())
        for (const other of inks.slice(at + 1))
          expect(
            Math.hypot(one.a - other.a, one.b - other.b),
            `${mode}: ${one.color} and ${other.color}`,
          ).toBeGreaterThan(0.04);
    }
  });
});
