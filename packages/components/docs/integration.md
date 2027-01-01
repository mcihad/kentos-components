# Integrating the kit into an application

The kit is consumed as TypeScript and CSS **source**. The application's Vite
and TypeScript compile it like their own code, and Tailwind generates the
classes the kit uses.

## Requirements

- React 19, Vite 6+ (izci uses Vite 8), TypeScript with
  `"moduleResolution": "bundler"` (needed for the `exports` map). The kit's
  source type-checks under `strict` and `noUncheckedIndexedAccess`, so an
  application may turn both on.
- Tailwind CSS v4 through `@tailwindcss/vite`.
- Peer dependencies installed by the app: `react`, `react-dom`, `radix-ui`,
  `lucide-react`, `sonner`, `cmdk`, `tailwindcss`. The kit brings its own
  `class-variance-authority`, `clsx`, `tailwind-merge`, `tw-animate-css` and the
  Fontsource packages.
- Optional peer `echarts` (^6.1): `pnpm add echarts` in applications that use
  [`charts/echart`](components/charts.md) or `lib/echarts`.
- Optional peer `ol` (OpenLayers, ^10.11): `pnpm add ol` in applications that
  use [`common/map-view`](components/maps.md). It is imported only when a map is
  shown and ships as its own chunk.
- Optional peer `pdfjs-dist` (^6.5): `pnpm add pdfjs-dist` in applications that
  use [`common/pdf-viewer`](components/files.md). It is imported only when a PDF
  is opened and ships as its own chunk (about 444 kB, 134 kB gzip) plus the
  worker file (about 1.2 MB, which Vite hashes and serves as an asset), so
  applications that never open a PDF pay nothing on first load.

## 1. Dependency

The repository sits next to the application's repository
(`~/Projects/kentos-components` beside `~/Projects/kentos-izci`):

```jsonc
// web/package.json of izci (two levels below Projects/)
"dependencies": {
  "@kentos/components": "file:../../kentos-components/packages/components"
}
```

pnpm installs a `file:` directory as an **injected** package: its files are
hard-linked into `node_modules/.pnpm/…`, its dependencies are installed, and
its peers resolve to the application's own `react`, `radix-ui`, … (one React
instance, one set of types). Consequences:

- Editing an existing kit file is visible in the app immediately (same inode).
  Editors that save by replacing the file break the link; then, and after
  adding or deleting kit files, run `pnpm install --force` in the app.
- Docker builds need the kit in the build context. izci passes it as a named
  context: `docker build --build-context kentos-components=../kentos-components .`
  and its Dockerfile copies it to the path the `file:` reference expects.
- CI clones this repository next to the checkout before installing.

### From npm

The kit is published on npm as `@mcihad/kentos-components` (the `@kentos`
scope there belongs to someone else). Install it under the alias
`@kentos/components`, so every import stays `@kentos/components/<dir>/<file>`;
npm, pnpm and Yarn all understand the alias:

```bash
pnpm add @kentos/components@npm:@mcihad/kentos-components
```

```jsonc
"@kentos/components": "npm:@mcihad/kentos-components@^0.18.0"
```

- Update with `pnpm update @kentos/components` (or a new range), and read what
  to look at in [CHANGELOG.md](../CHANGELOG.md).
- The application installs the peers (see Requirements), as with `file:`.
- Kit edits reach the app only through a new release (no live link).

### From GitHub, without a registry

pnpm installs the package straight from the public repository's
`packages/components` folder; no sibling checkout, Docker build context or
CI clone is needed:

```bash
pnpm add "github:mcihad/kentos-components#<tag-or-commit>&path:/packages/components"
```

```jsonc
"@kentos/components": "github:mcihad/kentos-components#80cb876&path:/packages/components"
```

- Pin a tag or commit after `#`; change it and run `pnpm install` to update.
  `#master` also works: the lockfile pins the commit and
  `pnpm update @kentos/components` moves it.
- The application installs the peers (see Requirements), as with `file:`.
- Kit edits reach the app only through a new ref (no live link).
- npm and Yarn 1 cannot install a subfolder of a git repository; use pnpm.
- A private repository needs `git+ssh://git@github.com/mcihad/kentos-components.git#…&path:/packages/components`
  and SSH access on every machine that installs, CI included.

## 2. CSS

One import in the application's main CSS file, then the application's own
tokens:

```css
/* src/index.css */
@import "@kentos/components/styles/index.css";

/* Application tokens after the kit's, e.g. izci's severity colours: */
:root {
  --level-error: var(--red-600);
}
@theme inline {
  --color-level-error: var(--level-error);
}
```

`styles/index.css` imports Tailwind, `tw-animate-css`, the fonts and the
tokens, and declares `@source "../"` so Tailwind scans the kit's components.
Do **not** import `tailwindcss` again in the app. The app's own files are
found by Tailwind's automatic source detection as before.

## 3. Viewport and theme before first paint

Phone-first layouts need the safe-area insets (notch, home indicator), so
the app's `index.html` declares:

```html
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
```

### Theme

Copy `packages/components/src/theme-init.js` to the app's `public/` and load
it in `<head>` with the app's storage key:

```html
<script src="/theme-init.js" data-storage-key="my-app-appearance"></script>
```

Call `configureAppearance` with the same key before rendering:

```ts
// src/main.tsx
import "./index.css";
import { configureAppearance } from "@kentos/components/lib/theme";

configureAppearance({ storageKey: "my-app-appearance" });
```

izci keeps its historical keys: `configureAppearance({ storageKey:
"izci-appearance", legacyKey: "izci-theme" })` and its own
`public/theme-init.js` reading the same keys. Both files must stay in step
with `classesOf` in `lib/theme.ts`.

To let the choice follow a user to every computer, save what they chose (the
second argument that `onAppearanceChange` gives) in the user's settings on the
server, and after signing in apply the saved value with `restoreAppearance`
(see [theming.md](theming.md#keeping-it-elsewhere)).

An application built for an institution gives its colour as `brandColor`, and
may set `defaults` and limit the `choices`, in `configureAppearance` and on
the tag of `theme-init.js`: see
[theming.md](theming.md#the-institutions-colour-defaults-and-choices).

## 4. Providers

Mount once near the root:

```tsx
import { Toaster } from "@kentos/components/ui/sonner";
import { TooltipProvider } from "@kentos/components/ui/tooltip";

<TooltipProvider>
  <App />
  <Toaster position="bottom-right" />
</TooltipProvider>;
```

`Toaster` follows the resolved light/dark mode of the appearance store.
Show toasts with `toast()` from `sonner`.

### Another language

An application that can be read in English gives the components their English
words once, around everything: `<KitWords value={english}>`, see
[lib/words](components/helpers.md).

## 5. Imports

Every file is an entry point; there is no barrel file (keeps bundles small):
`@kentos/components/{ui,common,layout,charts,lib}/<file>` and
`@kentos/components/styles/<file>.css`. [catalog.md](catalog.md) lists every
module.

## 6. Adapting application types

Wrap kit components where the app has its own types instead of teaching the
kit about them. izci's examples:

- `components/common/states.tsx` renders the kit's `ErrorState` with
  `message={errorMessage(error)}` for API errors.
- `components/charts/sparkline.tsx` turns an API `Series` into the kit's
  `Point[]`.
- `lib/format.ts` re-exports the kit's formatters and adds versions taking
  protobuf `Timestamp`s.

## 7. Server rendering (Next.js App Router)

The kit was written for Vite SPAs; ihale-ecrimisil runs it under Next.js 16
with server rendering. What that takes:

- **Compile the source:** `transpilePackages: ["@kentos/components"]` in
  `next.config.ts` (Next does not compile TypeScript inside `node_modules`).
- **Theme before first paint:** put `theme-init.js` inline in the root
  layout's `<head>` (`<script data-storage-key="…"
  dangerouslySetInnerHTML={{ __html: source }} />`) with
  `<html suppressHydrationWarning>`. Escape `</script` in the source first
  (`.replace(/<\/script/gi, "<\\/script")`): its header comment contains one.
- **Providers:** `configureAppearance`, `TooltipProvider` and `Toaster` in a
  `"use client"` module mounted by the root layout.
- **Client boundaries:** most kit files carry no `"use client"`. Use the
  parts that hold state (shell, sidebar, page frame, dialogs, inputs with
  buttons) from the app's own client components. Icon props take
  components, which a server component cannot pass to a client one, so
  wrap such frames in thin client components that take icon names.
  Stateless parts (`EmptyState`, `StatStrip`, `Skeleton`, `Field`) render
  in server components.
- **What the server renders:** `useAppearance()` gives the defaults and
  `useIsMobile()` gives `false` (desktop markup); hydration switches to the
  browser's values. The sidebar rail is hidden below md by CSS until then.
  Shell regions register in layout effects, so `useAppShell().has()` is
  false during server rendering: prefer `SidebarTrigger` to
  `AppShellMenuButton`, and give `AppShellBrand` `className="md:hidden"`
  when the shell always has a sidebar. `sidebarStorageKey` reads
  localStorage in the first render; leave it unset under server rendering
  (a collapsed rail would not match the server's markup).

## 8. Coding agents in the application

The package ships its agent guide and docs, so an application's agents read
them from `node_modules/@kentos/components/` (after adding or removing kit
files, re-sync the app: `pnpm install --force`):

| File              | Read it                                               |
| ----------------- | ----------------------------------------------------- |
| `AGENTS.md`       | always: rules for using the kit (~1k tokens)          |
| `DESIGN.md`       | before designing a screen                             |
| `docs/catalog.md` | to find a component; then one `docs/components/` file |

Add to the application's `CLAUDE.md` (Claude Code expands `@` imports; other
agents follow the link):

```md
UI is built with the KentOS kit: @node_modules/@kentos/components/AGENTS.md
```

Claude Code users can also install the kit's plugin once per machine; it
adds the `kentos-ui:build-screen` skill and the `kentos-ui:kit-scout` agent
(cheap component lookups) to every project:

```bash
claude plugin marketplace add mcihad/kentos-components   # or a local checkout: /path/to/kentos-components
claude plugin install kentos-ui@kentos-components
```
