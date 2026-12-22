# Appearance and theming

Users personalise the interface with eight choices, kept in the browser
and, if the application wants, in the user's settings on its server
([keeping it elsewhere](#keeping-it-elsewhere)). Each choice is
a scope class on `<html>` that redefines tokens; components need no props.
The accent recolours the whole interface (brand, headings, shadows,
overlays, tooltips, sidebar and the dark-mode surfaces); see "Accent tint"
in [tokens.md](tokens.md).

| Choice      | Values (default first)                                |
| ----------- | ----------------------------------------------------- |
| `mode`      | `system`, `light`, `dark`                             |
| `font`      | `jakarta`, `inter`, `plex`                            |
| `mono`      | `jetbrains`, `fira`, `plex`, `system`                 |
| `textSize`  | `standard`, `small`, `large`, `larger`                |
| `density`   | `standard`, `compact`, `roomy`                        |
| `radius`    | `moderate`, `square`, `tight`, `soft`                 |
| `accent`    | `navy`, `teal`, `violet`, `green`, `amber`, `neutral` |
| `elevation` | `bordered`, `flat`, `raised`                          |

`textSize` sets the root font size (87.5%, 100%, 112.5%, 125%), so the type
scale and every rem-based measure grow together while controls keep their
density heights. `small` applies from 768px up only: on phones form fields
would drop below 16px, which iOS zooms into. It is optional in the
`Appearance` type so that appearances written before it still type-check;
the store always fills it.

`density` sets the control heights, table rows, the app bar, page gutters,
the insets of cards and panels, and the space in forms and pages
(`--field-gap`, `--form-gap`, `--section-gap`, `docs/tokens.md`).
`standard` is compact, for software used all day: 32px controls, 40px rows,
12px between fields. `compact` packs data entry tighter (28px controls),
`roomy` is the airy look (36px controls, 20px between fields). Controls never
go below the touch floor (`--touch-min`): on a coarse pointer (touch, at any
width) they are 36/40/44px at every density, and only the space shrinks.

`elevation` also sets the shadow under the app bar and over the phone tab
bar (`--topbar-shadow`, `--bottom-nav-shadow`): light with `bordered`,
stronger with `raised`, none with `flat`; dark mode uses black shadows.

## API (`@kentos/components/lib/theme`)

```ts
type Appearance = { mode; font; mono; textSize?; density; radius; accent; elevation };

configureAppearance({ storageKey, legacyKey? }) // once, before rendering
useAppearance()   // { appearance, resolved: "light" | "dark", setAppearance, resetAppearance }
setAppearance(patch)  // applies and persists
resetAppearance()     // back to defaults
onAppearanceChange(listener) // each change of the user; returns the function that stops it
restoreAppearance(value)     // applies a value kept elsewhere, quietly
setTheme(mode)        // shorthand for { mode }
classesOf(appearance) // the scope classes, e.g. ["font-inter", "accent-teal"]
defaultAppearance
```

The store lives outside React (`useSyncExternalStore`), so any component can
read or change it; changes are written to `localStorage[storageKey]` as JSON
and put on `<html>` in one step (see the next section). Invalid stored values
fall back to the defaults. `mode: "system"` follows `prefers-color-scheme`
live.

Under server rendering (Next.js), `useAppearance()` returns
`defaultAppearance` and `resolved: "light"`; hydration then switches to the
browser's values. `theme-init.js` has already set the classes on `<html>`,
so the page does not change; only components that print the appearance
re-render.

## How a change looks

A new look restyles every element, so the page changes in one step. In a
browser with view transitions a picture of the old page lies over the new one
and fades out in `--duration-base`: work for the GPU, and the new page takes
clicks meanwhile. Under `prefers-reduced-motion`, in other browsers and for
`restoreAppearance` the new look is there at once.

- The classes reach `<html>` with the browser's next frame, after
  `setAppearance` has returned. `useAppearance()` changes together with them,
  so a part that draws in colours of its own (a canvas, a chart) never shows
  the new ones on the old page. Read the appearance there, or in
  `onAppearanceChange`, which calls its listeners straight away; not from the
  classes right after the call.
- `data-appearance-change` stands on `<html>` meanwhile, and no element runs a
  transition of its own. A page of a thousand rows would otherwise draw
  thousands of them in every frame.

## Keeping it elsewhere

An application that keeps the choice in the user's settings on its server,
so that it follows the user to every computer, does two things once the user
has signed in:

```ts
const saved = await loadSetting("appearance"); // the app's own call
if (saved !== undefined) restoreAppearance(saved);
const stop = onAppearanceChange((appearance) => saveSoon("appearance", appearance));
```

`restoreAppearance` checks the value like the browser's copy (unknown values
fall back to the defaults), applies it, and stores the copy, so the next page
opens with it through `theme-init.js`. It does not call the listeners. Save
shortly after the last change, not on every click.

## No flash of the wrong theme

`theme-init.js` runs synchronously in `<head>` and applies the stored classes
before the first paint:

```html
<script src="/theme-init.js" data-storage-key="my-app-appearance"></script>
```

It mirrors `classesOf`; when a choice or value is added, change **both**
`lib/theme.ts` and `theme-init.js` (and the copies in applications'
`public/`), plus `tokens.css` for the new scope and the `AppearancePanel`
options. `lib/theme.test.ts` covers `classesOf`.

## UI

`AppearancePanel` (`common/appearance-panel`) renders every choice. izci puts
it in a right-hand sheet opened from the top bar; the showcase does the same
from its "Görünüm" button.

## Adding a scope

1. Add the type and allowed values in `lib/theme.ts` (`allowed`,
   `defaultAppearance`, `classesOf`).
2. Mirror them in `theme-init.js`.
3. Define the class in `tokens.css` (light and, if needed, `.dark.<class>`).
4. Add the control to `AppearancePanel` with Turkish labels.
5. Show it in the showcase's theming page; document it here and in
   `tokens.md`.
