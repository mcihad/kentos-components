@AGENTS.md

## Claude Code harness

- **Rules** in `.claude/rules/` load by themselves when you open matching
  files; do not read them up front.
- **Hook:** every Edit/Write of a `.ts`/`.tsx` file runs
  `scripts/kit-lint.mjs` on it. Fix what it reports; silence a finding only
  with `// kit-lint-ignore <rule>: <reason>`.
- **Skills:** `/kit-component` (add or change a component, end to end),
  `/mobile-audit <component|page>` (phone-first check and fixes).
- **Agents:** `kit-scout` (haiku; "which component/prop/token for X?") keeps
  lookups out of your context; `kit-reviewer` reviews the diff against
  AGENTS.md and DESIGN.md before you report done.
- **Save tokens:** catalog first, one area doc, `rg` instead of reading
  folders; never read `pnpm-lock.yaml`, `tokens.css` whole (search it) or
  showcase pages you are not changing.
