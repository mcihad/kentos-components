---
paths:
  - "packages/components/src/styles/**"
  - "packages/components/src/lib/theme.ts"
  - "packages/components/src/theme-init.js"
  - "packages/components/src/common/appearance-panel.tsx"
---

# Tokens and appearance scopes

`tokens.css` is large: search it (`rg -n "<token>"`), do not read it whole.

Layers: palette ramps (`--navy-700`, only here) → semantic tokens
(`--surface-*`, `--text-*`, `--border-*`, `--status-*-{bg,fg,border}`,
sizes) → theme scopes on `<html>` (`.dark`, `.density-*`, `.accent-*`, …) →
shadcn bridge exposed with `@theme inline`.

- New semantic token: a role name, a light value and a `.dark` value, an
  `@theme inline` entry if Tailwind needs a utility, a row in
  `docs/tokens.md`. Text colours must reach 4.5:1 on their surfaces.
- Anything navy-tinted mixes `--tint-900` (`color-mix(in oklab,
  var(--tint-900) N%, transparent)`) so every accent recolours it.
- Durations must drop under `prefers-reduced-motion`.
- A pair of tokens that can meet (text on a fill, in each of its states) goes
  into the list of `styles/contrast.test.ts`; it also tries the colours of
  institutions (`.accent-brand`, derived from `--brand-seed`).
- New appearance choice or value: change `lib/theme.ts` (`every`,
  `defaultAppearance`, `classesOf`), `theme-init.js`, then copy it to
  `apps/showcase/public/theme-init.js` (`pnpm docs:check` compares them),
  the scope in `tokens.css`, `AppearancePanel` (Turkish labels),
  `lib/theme.test.ts`, `docs/theming.md` and `docs/tokens.md`.

## What the whole page pays for

Measured in Chrome on a page with a table (10,000 elements), at a quarter of a
laptop's speed: opening a menu took 160 ms of styling before these rules were
kept, and 70 ms after.

- A custom property that changes on `<html>`, `<body>` or the shell's frame
  restyles everything below it. Show a state with an attribute, and let only
  the parts that follow it select on that (`data-sidebar`). A property that
  nothing below reads is registered with `inherits: false`.
- No `::selection` rule may fit `<html>`, `<body>` or every element: see the
  comment beside `--selection-bg`.
- A selector is tried on every element that fits its last part. End it in the
  part's own attribute, not in a list (`:is(a, b)`), and write selectors with
  `:has()` as one rule each: the build wraps a list of them in `:is()`.
- `will-change` at rest keeps a layer in memory, and its text loses its sharp
  edges on Windows at 100 %.
