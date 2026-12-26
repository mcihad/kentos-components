# Module launcher

Showcase page: "Modül ekranı".

## `common/module-launcher` — `ModuleLauncher`, `ModuleGroup`, `ModuleGrid`, `ModuleTile`, `searchModules`, types `LauncherModule`, `LauncherGroup`, `ModuleLinkProps`

The applications a user can open, as a searchable grid of tiles: the home
screen of an installation, or an app switcher in a popover. A
`LauncherModule` has `id`, `name`, `description`, `icon`, `picture`, `group` (a
`LauncherGroup` id), `keywords` (searched, not shown), `tone` (1–8, a
categorical colour, or any CSS colour; default the group's tone, else
derived from the name), `href` + `external` (new tab, arrow after the
name), `count` + `countLabel` (work waiting: a pill under the description
on cards, a number on the icon on rows), `badge` ("Yeni"), `disabled` and
`note` (a short line, two in a narrow tile, e.g. why it is disabled).

`picture` is the address of a square SVG or PNG (also `data:`), such as the
logo of the application. It stands whole in place of the icon, on a plate
without the tone that stays light in dark mode, because most pictures are drawn
for a white page. The icon shows when it cannot be loaded.

`ModuleLauncher` props: `modules`, `groups` (section order; ungrouped
modules last under `otherLabel`), `favorites` + `onFavoritesChange`
(stars on the tiles; favourites first, in the given order; an empty list
shows `favoritesHint`), `onOpen(module)` (every open, links included),
`renderLink(module, props)` for router links (spread `props`: they carry
the class, content, click handler and the `data-module-action` marker the
keyboard navigation needs), `query` + `onQueryChange` (optional control),
`layout` (`auto | card | row`), `variant` (`card`, or `ghost` for menus
and popovers), `showGroupFilter` (group chips with counts), `autoFocus`,
`shortcut` (default "/", `false` for none), and the Turkish labels.

Search runs through `searchModules(modules, query, groups)`: Turkish-aware
and diacritic-free (`lib/search`), every word must match the name, a
keyword, the group label or the description, ranked name first; matches
are highlighted, and a tile found only by a keyword says which. While
searching the sections collapse into one ranked list; Enter opens the
first result, ArrowDown enters the grid. Inside the grid the arrow keys
move across rows and sections (up from the first row returns to the box),
Home/End go to the ends, Escape returns to the box.

`ModuleGrid` (`label`) is a `<ul>` with as many 16rem columns as fit; its
tiles are cards from 36rem of grid width and rows below (a container
query, so a narrow panel gets rows on a wide screen too). `ModuleTile`
takes one `module` plus `query`, `tone`, `layout`, `variant`,
`favorite`/`onFavoriteChange`, `onOpen` and `renderLink`; outside a
`ModuleGrid` its `auto` layout is a row.

`ModuleGroup` is a `<section>` with a heading: `title`, `description` (one
sentence that says what belongs here), `count`, `marker` (a small mark before
the title) and `headingClassName`. Its children are a `ModuleGrid`, or a hint
while the group is empty. The launcher shows its groups with it; use it
directly for a page that gets its modules from a server page by page. Give
`count` only when all modules of the group are on the page.
