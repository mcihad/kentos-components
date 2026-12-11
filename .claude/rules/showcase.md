---
paths:
  - "apps/showcase/**"
---

# Showcase

- One page per component in the menu, registered in `src/pages.ts` under a
  section and a branch (`id`, Turkish label, description, `keywords` with
  every component name for the menu search). The demos live in area files,
  `src/pages/<area>.tsx`; a page is a `part()` of one that names the Demo
  titles it shows, or a `whole()` one. `pnpm docs:check` wants every demo on
  exactly one page. Anything else on an area goes in `<OnPage part>`.
- A page is `<Page title description>` with `<Demo title description code>`
  blocks from `../demo`. All visible text is Turkish; `code` is the exact
  JSX a reader would copy (same props as the live example, data elided
  with `…`).
- Import the kit like an application: `@kentos/components/<dir>/<file>`.
- Demos show the phone behaviour too (sheets, cards, FAB): note it in the
  description, and check the page at 360px wide.
- Showcase pages are long; edit with targeted searches instead of reading
  the whole file.
