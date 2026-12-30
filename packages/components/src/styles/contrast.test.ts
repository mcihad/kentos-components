// kit-lint-ignore-file hex-colour: colours of institutions, to see what tokens.css makes of them.
// kit-lint-ignore-file palette-ramp: the test compares the tokens with the ramps they come from.
import { describe, expect, it } from "vitest";
import { tagColors } from "../lib/tag-color";

// Contrast belongs to two tokens and to the theme they meet in: six accents and the colour of any institution, light
// and dark, at rest, under the pointer and pressed. No page shows all of that, so this test works the colours out of
// tokens.css as a browser does: the rules of a theme in the order of the cascade, var(), color-mix() and the colours
// that are made from another one. (Read through a specifier that TypeScript does not resolve, as in tokens.test.ts.)
const nodeFs: string = "node:fs";
const { readFileSync } = (await import(/* @vite-ignore */ nodeFs)) as {
  readFileSync: (path: URL, encoding: "utf8") => string;
};
const css = readFileSync(new URL("./tokens.css", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

/** Red, green and blue as linear light, and the opacity. A tone outside of sRGB is cut off when it is drawn. */
type Colour = readonly [r: number, g: number, b: number, alpha: number];
type Theme = ReadonlyMap<string, string>;
type Rule = { selector: string; within: string[]; tokens: [name: string, value: string][] };

function rulesOf(text: string): Rule[] {
  const rules: Rule[] = [];
  const open: string[] = [];
  let from = 0;
  for (let at = 0; at < text.length; at++) {
    const char = text[at];
    if (char !== "{" && char !== "}") continue;
    const part = text.slice(from, at);
    const cut = char === "{" ? part.lastIndexOf(";") + 1 : part.length;
    const tokens = [...part.slice(0, cut).matchAll(/(--[\w-]+)\s*:\s*([^;]+)(?:;|$)/g)].map(
      (m): [string, string] => [m[1] ?? "", (m[2] ?? "").replace(/\s+/g, " ").trim()],
    );
    const selector = open.at(-1);
    if (selector && tokens.length) rules.push({ selector, within: open.slice(0, -1), tokens });
    if (char === "{") open.push(part.slice(cut).replace(/\s+/g, " ").trim());
    else open.pop();
    from = at + 1;
  }
  return rules;
}
const rules = rulesOf(css);

/** The tokens on <html> with these classes, for a user whose system asks for `media`. */
function themeOf(classes: readonly string[], media?: string): Theme {
  const matches = (selector: string): number | null => {
    if (selector === "@theme static") return 0;
    if (selector === ":root") return 1;
    const [, base = "", any] = selector.match(/^((?:\.[\w-]+)+)(?::is\((.+)\))?$/) ?? [];
    const names = base.split(".").filter(Boolean);
    if (!names.length || !names.every((name) => classes.includes(name))) return null;
    if (any && !any.split(",").some((one) => classes.includes(one.trim().slice(1)))) return null;
    return names.length + (any ? 1 : 0);
  };
  const found = rules.flatMap((rule, order) => {
    if (!rule.within.every((at) => at.startsWith("@supports") || (media && at.includes(media)))) return [];
    const weight = matches(rule.selector);
    return weight === null ? [] : [{ weight, order, tokens: rule.tokens }];
  });
  found.sort((a, b) => a.weight - b.weight || a.order - b.order);
  return new Map(found.flatMap((rule) => rule.tokens));
}

const toLight = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const toGamma = (v: number) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);

type Three = [number, number, number];
const times = (m: readonly Three[], [a, b, c]: Three) =>
  m.map(([x, y, z]) => x * a + y * b + z * c) as unknown as Three;
const labFrom: Three[] = [
  [0.4122214708, 0.5363325363, 0.0514459929],
  [0.2119034982, 0.6806995451, 0.1073969566],
  [0.0883024619, 0.2817188376, 0.6299787005],
];
const labOf = ([r, g, b]: Colour): Three => {
  const cone = times(labFrom, [r, g, b]).map(Math.cbrt) as Three;
  return times(
    [
      [0.2104542553, 0.793617785, -0.0040720468],
      [1.9779984951, -2.428592205, 0.4505937099],
      [0.0259040371, 0.7827717662, -0.808675766],
    ],
    cone,
  );
};
const fromLab = (lab: Three): Three => {
  const cone = times(
    [
      [1, 0.3963377774, 0.2158037573],
      [1, -0.1055613458, -0.0638541728],
      [1, -0.0894841775, -1.291485548],
    ],
    lab,
  ).map((v) => v ** 3) as Three;
  return times(
    [
      [4.0767416621, -3.3077115913, 0.2309699292],
      [-1.2684380046, 2.6097574011, -0.3413193965],
      [-0.0041960863, -0.7034186147, 1.707614701],
    ],
    cone,
  );
};
const xyzFrom: Three[] = [
  [0.4123907993, 0.3575843394, 0.1804807884],
  [0.2126390059, 0.7151686788, 0.0721923154],
  [0.0193308187, 0.1191947798, 0.9505321522],
];
const fromXyz = (xyz: Three): Three =>
  times(
    [
      [3.2409699419, -1.5373831776, -0.4986107603],
      [-0.9692436363, 1.8759675015, 0.0415550574],
      [0.0556300797, -0.2039769589, 1.0569715142],
    ],
    xyz,
  );

/** The parts of a list, without cutting inside brackets. */
function split(text: string, at: "," | " "): string[] {
  const out = [""];
  let depth = 0;
  for (const char of text) {
    if (char === "(") depth++;
    if (char === ")") depth--;
    if (char === at && depth === 0) out.push("");
    else out[out.length - 1] += char;
  }
  return out.map((part) => part.trim()).filter(Boolean);
}

/** A number of a relative colour: "calc(c / l * 0.44)" with the origin's channels. */
type Compute = (...values: number[]) => number;
const compiled = new Map<string, Compute>();
function amount(expression: string, channels: Record<string, number>): number {
  const names = Object.keys(channels);
  const key = `${names} ${expression}`;
  const compute = compiled.get(key) ?? compile(expression, names);
  compiled.set(key, compute);
  const value = compute(...Object.values(channels));
  return Number.isNaN(value) ? 0 : value;
}
function compile(expression: string, names: string[]): Compute {
  const js = expression
    .replace(/\bcalc\(/g, "(")
    .replace(/\b(min|max|cos)\(/g, "Math.$1(")
    .replace(/\b1deg\b/g, "Math.PI / 180");
  const clamp = "const clamp = (low, v, high) => Math.max(low, Math.min(v, high));";
  return Function(...names, `"use strict"; ${clamp} return (${js})`) as Compute;
}

/** The colours that a theme has been asked for: most tokens are read many times. */
const known = new WeakMap<Theme, Map<string, Colour>>();
function colour(value: string, theme: Theme): Colour {
  const colours = known.get(theme) ?? new Map<string, Colour>();
  known.set(theme, colours);
  const found = colours.get(value) ?? work(value, theme);
  colours.set(value, found);
  return found;
}

function work(value: string, theme: Theme): Colour {
  const text = value
    .trim()
    .replace(/\(\s+/g, "(")
    .replace(/\s+\)/g, ")")
    // A share or an amount that is a token itself: --tag-fill is 15%.
    .replace(/var\((--[\w-]+)\)/g, (read, token) => theme.get(token)?.match(/^[\d.]+%?$/)?.[0] ?? read);
  if (text === "white") return [1, 1, 1, 1];
  if (text === "transparent") return [0, 0, 0, 0];
  if (/^#[0-9a-f]{6}$/i.test(text)) {
    const [r = 0, g = 0, b = 0] = [1, 3, 5].map((at) =>
      toLight(Number.parseInt(text.slice(at, at + 2), 16) / 255),
    );
    return [r, g, b, 1];
  }
  const [, name, inner = ""] = text.match(/^([a-z-]+)\((.*)\)$/) ?? [];
  if (name === "var") {
    const token = theme.get(inner);
    if (token === undefined) throw new Error(`no token ${inner}`);
    return colour(token, theme);
  }
  if (name === "rgb") {
    const [r = 0, g = 0, b = 0, alpha = 1] = inner.split(/[\s/]+/).map(Number);
    return [toLight(r / 255), toLight(g / 255), toLight(b / 255), alpha];
  }
  if (name === "color-mix") {
    const [space, ...ends] = split(inner, ",");
    const [a, b] = ends.map((end) => {
      const [, of = "", share] = end.match(/^(.*?)(?:\s+([\d.]+)%)?$/) ?? [];
      return { of: colour(of, theme), share: share === undefined ? undefined : Number(share) / 100 };
    });
    if (!a || !b) throw new Error(`cannot read ${text}`);
    const first = a.share ?? 1 - (b.share ?? 0.5);
    const weights = [a.of[3] * first, b.of[3] * (1 - first)] as const;
    const alpha = weights[0] + weights[1];
    if (!alpha) return [0, 0, 0, 0];
    const lab = space === "in oklab";
    const mixed = [a.of, b.of].map((c) => (lab ? labOf(c) : (c.slice(0, 3).map(toGamma) as Three)));
    const sum = [0, 1, 2].map(
      (i) => ((mixed[0]?.[i] ?? 0) * weights[0] + (mixed[1]?.[i] ?? 0) * weights[1]) / alpha,
    ) as Three;
    return [...(lab ? fromLab(sum) : (sum.map(toLight) as Three)), alpha];
  }
  const [from, origin = "", ...rest] = split(inner, " ");
  if (from === "from" && name === "oklch") {
    const [l, a, b] = labOf(colour(origin, theme));
    const [lightness = 0, chroma = 0, hue = 0] = rest.map((part) =>
      amount(part, { l, c: Math.hypot(a, b), h: (Math.atan2(b, a) * 180) / Math.PI }),
    );
    const angle = (hue * Math.PI) / 180;
    return [...fromLab([lightness, chroma * Math.cos(angle), chroma * Math.sin(angle)]), 1];
  }
  if (from === "from" && name === "color" && rest[0] === "xyz-d65") {
    const [r, g, b] = colour(origin, theme);
    const [x, y, z] = times(xyzFrom, [r, g, b]);
    return [...fromXyz(rest.slice(1).map((part) => amount(part, { x, y, z })) as Three), 1];
  }
  throw new Error(`cannot read ${text}`);
}

/** What the screen shows: each layer over the one before it, with what sRGB holds. Opacity mixes as the browser does. */
function painted(theme: Theme, ...layers: string[]): Three {
  let ground: Three = [0, 0, 0];
  for (const layer of layers) {
    const [r, g, b, alpha] = colour(layer.startsWith("--") ? `var(${layer})` : layer, theme);
    const shown = [r, g, b].map((v) => toGamma(Math.min(1, Math.max(0, v))));
    ground = ground.map((v, i) => (shown[i] ?? 0) * alpha + v * (1 - alpha)) as Three;
  }
  return ground;
}

function ratio(a: Three, b: Three): number {
  const light = (c: Three) => {
    const [r, g, bl] = c.map(toLight) as Three;
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [x, y] = [light(a), light(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** A pair: what stands on the ground, the layers of the ground, and the least contrast. */
type Pair = readonly [on: string, ground: readonly string[], least: number];

const card = ["--surface-card"];
const page = ["--surface-page"];
const rail = ["--sidebar-bg"];
const [text, line] = [4.5, 3];
/** The name of a tag, as the utility `tag-tone` colours it. */
const tagInk = (color: string) =>
  `oklch(from var(--tag-${color}) var(--tag-ink) calc(c * var(--tag-ink-chroma)) h)`;
const codeInks = [
  "--text-body",
  "--code-comment",
  "--code-string",
  "--code-number",
  "--code-keyword",
  "--code-type",
];
const pairs: Pair[] = [
  ...["--text-strong", "--text-body", "--text-muted", "--text-subtle"].flatMap((token): Pair[] => [
    [token, card, text],
    [token, page, text],
    [token, ["--surface-sunken"], text],
    [token, ["--surface-muted"], text],
  ]),
  ...["--text-link", "--text-link-hover", "--text-brand", "--danger-ink"].flatMap((token): Pair[] => [
    [token, card, text],
    [token, page, text],
  ]),
  ["--text-strong", ["--surface-selected"], text],
  ["--text-brand", ["--surface-brand-subtle"], text],
  ["--tabs-fg-active", card, text],
  // A number that people type, and the head of its column (common/entry-table).
  ["--text-strong", ["--table-entry-bg"], text],
  ["--text-muted", ["--table-entry-bg"], text],
  ["--text-strong", ["--table-entry-head-bg"], text],
  // The text of a filled control, in each of its states.
  ...["--brand-bg", "--brand-bg-hover", "--brand-bg-active"].map(
    (fill): Pair => ["--brand-fg", [fill], text],
  ),
  ...["--brand-soft-bg", "--brand-soft-bg-hover", "--brand-soft-bg-active"].map(
    (fill): Pair => ["--text-brand", [fill], text],
  ),
  ...["--danger-bg", "--danger-bg-hover", "--danger-bg-active"].map(
    (fill): Pair => ["--danger-fg", [fill], text],
  ),
  ...["success", "warning", "danger", "info", "neutral"].map(
    (status): Pair => [`--status-${status}-fg`, [...card, `--status-${status}-bg`], text],
  ),
  ["--sidebar-fg", rail, text],
  ["--sidebar-fg-muted", rail, text],
  ["--sidebar-item-active-fg", [...rail, "--sidebar-item-active-bg"], text],
  ["--sidebar-item-active-fg", ["--sidebar-menu-bg"], text],
  ["--tooltip-fg", ["--tooltip-bg"], text],
  ["--selection-text", ["--selection-bg"], text],
  // Initials in the colour of a name (common/user-avatar).
  ...[1, 2, 3, 4, 5, 6, 7, 8].map(
    (tone): Pair => [
      `color-mix(in oklab, var(--cat-${tone}) 66%, var(--text-strong))`,
      [`color-mix(in oklab, var(--cat-${tone}) 18%, var(--surface-card))`],
      text,
    ],
  ),
  // The name of a tag, also under the pointer, and the dot that shows its colour (common/tag-badge, tag-color-picker).
  ...tagColors.flatMap((color): Pair[] => [
    ...["--tag-fill", "--tag-fill-hover"].map(
      (fill): Pair => [
        tagInk(color),
        [`color-mix(in oklab, var(--tag-${color}) var(${fill}), var(--surface-card))`],
        text,
      ],
    ),
    [`--tag-${color}`, card, line],
  ]),
  // Code in its colours, and in a marked line (common/code-mark) or a changed one (common/text-diff).
  ...["--code-bg", "--input-bg", "--input-bg-invalid"].flatMap((paper) =>
    ["", "info", "warning", "danger", "success"].flatMap((status) => {
      const ground = status ? [paper, `--status-${status}-bg`] : [paper];
      const inks = status ? [...codeInks, `--status-${status}-fg`] : codeInks;
      return inks.map((ink): Pair => [ink, ground, text]);
    }),
  ),
  // The numbers of its lines, and that of a marked one.
  ...["success", "danger"].map(
    (status): Pair => ["--code-gutter", ["--code-bg", `--status-${status}-bg`], text],
  ),
  ["--code-gutter", ["--code-bg"], text],
  ...["info", "warning", "danger"].map(
    (status): Pair => [`--status-${status}-fg`, ["--surface-muted", `--status-${status}-bg`], text],
  ),
  // Lines and signs: the ring of the keyboard, what is chosen, the edge of a check box.
  ["--focus-ring", card, line],
  ["--focus-ring", page, line],
  ["--danger-ink", card, line],
  ["--sidebar-accent-fg", rail, line],
  ["--sidebar-accent-fg", [...rail, "--sidebar-item-active-bg"], line],
  ["--border-brand", card, line],
  ["--tabs-indicator", card, line],
  ["--choice-off", card, line],
  // A state is seen: the fill changes under the pointer, and pressed it still stands on its ground.
  ["--brand-bg-hover", ["--brand-bg"], 1.1],
  ["--brand-bg-active", ["--brand-bg"], 1.1],
  ["--danger-bg-hover", ["--danger-bg"], 1.1],
  ["--danger-bg-active", ["--danger-bg"], 1.1],
  ["--brand-bg-active", card, 1.5],
];

function tooLow(theme: Theme, checked: readonly Pair[] = pairs): string[] {
  return checked.flatMap(([on, ground, least]) => {
    const under = painted(theme, ...ground);
    const found = ratio(painted(theme, ...ground, on), under);
    return found >= least ? [] : [`${on} on ${ground.join(" + ")}: ${found.toFixed(2)}, at least ${least}`];
  });
}

const accents = ["", "accent-teal", "accent-violet", "accent-green", "accent-amber", "accent-neutral"];
const modes = [
  { mode: "light", classes: [] },
  { mode: "dark", classes: ["dark"] },
];

describe.each(modes)("contrast in $mode", ({ classes }) => {
  it.each(accents)("%s", (accent) => {
    expect(tooLow(themeOf([...classes, accent]))).toEqual([]);
  });

  it("steps up for a user who asks for more", () => {
    const usual = themeOf(classes);
    const more = themeOf(classes, "prefers-contrast: more");
    const quiet: Pair[] = [
      ["--text-muted", card, 7],
      ["--text-subtle", card, 7],
      ["--border-subtle", card, line],
      ["--input-border", ["--input-bg"], line],
    ];
    expect(tooLow(more, quiet)).toEqual([]);
    expect(tooLow(usual, quiet).length).toBeGreaterThan(0);
    expect(tooLow(more)).toEqual([]);
  });
});

describe.each(modes)("the colours of tags in $mode", ({ classes }) => {
  it("are told apart: no two names have nearly the same", () => {
    const theme = themeOf(classes);
    const inks = tagColors.map((color) => ({ color, lab: labOf(colour(tagInk(color), theme)) }));
    for (const [at, one] of inks.entries())
      for (const other of inks.slice(at + 1))
        expect(
          Math.hypot(one.lab[1] - other.lab[1], one.lab[2] - other.lab[2]),
          `${one.color} and ${other.color}`,
        ).toBeGreaterThan(0.04);
  });
});

describe("the colour of an institution", () => {
  const hex = (channels: readonly number[]) =>
    `#${channels.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;
  const steps = [0, 51, 102, 153, 204, 255];
  const seeds = steps.flatMap((r) => steps.flatMap((g) => steps.map((b) => hex([r, g, b]))));
  const themed = (seed: string, classes: readonly string[]): Theme =>
    new Map([...themeOf([...classes, "accent-brand"]), ["--brand-seed", seed]]);

  it.each(modes)("keeps every contrast in $mode, whatever the colour is", ({ classes }) => {
    const failures = seeds.flatMap((seed) => tooLow(themed(seed, classes)).map((why) => `${seed} ${why}`));
    expect(failures).toEqual([]);
  });

  it("is the colour of the button itself where white text reads on it", () => {
    for (const seed of ["#7a1f3d", "#00573f", "#0033a0", "#17386b"]) {
      const theme = themed(seed, []);
      expect(hex(painted(theme, "--brand-bg").map((v) => v * 255))).toBe(seed);
    }
  });

  it("draws the kit's own accents again from their one colour", () => {
    const same = ["--brand-bg", "--surface-selected", "--sidebar-fg"];
    const dark = ["--surface-page", "--surface-card", "--surface-selected", "--text-brand"];
    for (const [accent, seed] of [
      ["", "--navy-800"],
      ["accent-teal", "--teal-600"],
      ["accent-violet", "--violet-700"],
    ] as const) {
      for (const [tokens, classes] of [
        [same, []],
        [dark, ["dark"]],
      ] as const) {
        const own = themeOf([...classes, accent]);
        const drawn = themed(own.get(seed) ?? "", classes);
        for (const token of tokens) {
          const step = ratio(painted(own, token), painted(drawn, token));
          expect(step, `${accent || "navy"} ${token}`).toBeLessThan(1.08);
        }
      }
    }
  });
});
