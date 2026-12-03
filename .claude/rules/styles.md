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
- New appearance choice or value: change `lib/theme.ts` (`allowed`,
  `defaultAppearance`, `classesOf`), `theme-init.js`, then copy it to
  `apps/showcase/public/theme-init.js` (`pnpm docs:check` compares them),
  the scope in `tokens.css`, `AppearancePanel` (Turkish labels),
  `lib/theme.test.ts`, `docs/theming.md` and `docs/tokens.md`.
