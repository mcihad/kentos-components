---
paths:
  - "packages/components/src/ui/**"
---

# shadcn primitives (`src/ui/`)

- Keep the shadcn shape so upstream updates stay easy: `"use client"`,
  `import * as React`, no semicolons, `cva` variants, `data-slot`, Radix
  props passed through. Biome does not format this folder; match the file's
  style by hand.
- Adding one: `cd packages/components && pnpm dlx shadcn@latest add <name>`,
  then: relative imports (`../lib/utils`, `./button`); tokens instead of
  values (heights `--control-h-*` with the phone minimum, `rounded-md`,
  focus `focus-visible:shadow-(--focus-shadow)`, or `--focus-shadow-bordered`
  where the border takes the ring's colour too, `--focus-shadow-inset` where the
  ring is drawn inside); Turkish default texts
  ("Close" → "Kapat"); new peer dependencies in `package.json` (and the
  showcase).
- Overlay primitives must work on phones: `Dialog` and `Sheet` already
  follow the keyboard (`../lib/sheet-viewport`) and swipe
  (`../lib/swipe-dismiss`); reuse those helpers in new overlays. Every
  `Portal` takes `container={usePortalContainer()}` (`../lib/fullscreen`).
