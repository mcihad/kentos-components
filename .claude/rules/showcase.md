---
paths:
  - "apps/showcase/**"
---

# Showcase

- One page per area in `apps/showcase/src/pages/<area>.tsx`, registered in
  `src/app.tsx` `pages[]` (`id`, Turkish `label`, `group`, `icon`,
  `keywords` with every component name on the page for the menu search).
  A component page also takes a `branch` (a key of `branches`) that places
  it in the menu tree; keep a branch's pages together, in menu order.
- A page is `<Page title description>` with `<Demo title description code>`
  blocks from `../demo`. All visible text is Turkish; `code` is the exact
  JSX a reader would copy (same props as the live example, data elided
  with `…`).
- Import the kit like an application: `@kentos/components/<dir>/<file>`.
- Demos show the phone behaviour too (sheets, cards, FAB): note it in the
  description, and check the page at 360px wide.
- Showcase pages are long; edit with targeted searches instead of reading
  the whole file.
