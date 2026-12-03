---
paths:
  - "packages/components/docs/**"
  - "packages/components/*.md"
  - "*.md"
  - ".claude/**/*.md"
  - "plugins/**/*.md"
---

# Writing docs for agents

Docs are read by agents on a token budget: short, factual, English, no
marketing, no repetition across files (link instead).

- Component entries live in `docs/components/<area>.md` under
  `` ## `dir/file` — `Export`, `Export` ``, then: one sentence on what it is
  and when to use it, a props table (only non-obvious props), one minimal
  example, `Rules:` for misuse to avoid, phone behaviour if it differs.
- Every module has one line in `docs/catalog.md`; every export (types too)
  is named in backticks in its section. `pnpm docs:check` verifies both and
  relative links.
- Design rules belong in `DESIGN.md`, token tables in `docs/tokens.md`;
  agent instructions in `AGENTS.md` files and `.claude/`. One fact, one
  place.
