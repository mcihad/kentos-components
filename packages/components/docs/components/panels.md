# Panels and long lists

Showcase page: "Paneller ve listeler".

## `common/resizable` — `ResizablePanelGroup`, `ResizablePanel`, `ResizableHandle`

Split views without a dependency. `ResizablePanelGroup` takes `direction`
(`horizontal | vertical`), `storageKey` (sizes remembered in localStorage),
`startSizes` (sizes to start with that the application remembers itself),
`stackOnMobile` (default true: below md the panels stack and handles
disappear), `stackBelow` (rem: they stack on a wide screen too while the group
is narrower, as beside a menu on a tablet; it carries `data-stacked` then, so
write `h-96 data-stacked:h-auto`), `onSizesChange` (every step) and `onSizesSettle` (the end of a
change). `ResizablePanel`: `defaultSize` (percent;
panels without one share the rest), `minSize`, `maxSize`, `collapsible`
(a drag past half the minimum, or Enter on a neighbouring handle, collapses
it to `collapsedSize`, default 0; Enter again restores it). Panels grow from
a zero basis in proportion to their size, so handles keep their width.
`ResizableHandle` (`withGrip`, `label`): a 1px line with a wider hit area,
`role="separator"` with `aria-valuenow`; drag it, or focus it and use the
arrow keys (2%, Shift 10%), Home/End (limits) and Enter (collapse); a double
click restores the defaults. Panels and handles must be direct children of
the group, alternating.

## `common/side-panel` — `SidePanelArea`, `SidePanel`, `useInSidePanelArea`, `useSidePanelOpen`

A panel inside a part of the page: it opens at the right of its area and
narrows what stands beside it, with a splitter between them. For a panel over
the whole page use `Drawer`.

```tsx
<SidePanelArea className="flex-1">
  <DataTable toolbar={<Filters />} … />
</SidePanelArea>
// anywhere inside, such as beside its button in the toolbar:
<SidePanel open={open} onOpenChange={setOpen} title="Gelişmiş filtre" footer={…}>…</SidePanel>
```

`SidePanelArea`: `defaultSize` (40, the panel's share in percent),
`sizeStorageKey` (remembers the share the user gave it, in
[`lib/size-memory`](helpers.md); a double click on the splitter gives it its
own again), `panelClassName`, `handleLabel`. `SidePanel`: `open`,
`onOpenChange`, `title`, `description` (screen readers), `footer`,
`closeLabel`, `firstField` (what gets the focus on opening; its first field by
default). Escape inside the panel closes only it, and the focus goes back. A
field that needs the key itself, as a [`CodeEditor`](code.md) does and a day or
a time that is being typed, listens on the window while capturing, prevents the
default of the event, and says `data-own-escape` for as long as it will: either
of the two may hear of the key first. A person who types, such as in the search
of the table, keeps the focus when the panel opens by itself. A form in the
panel never submits the form around the area.
`const [open, setOpen] = useSidePanelOpen()`, in a component inside the area,
opens the panel as it was left the last time, without taking the focus; `open`
is undefined until its user opened or closed it, so the component decides:
`open ?? false`. On a phone, where a sheet covers the page instead, it neither
opens by itself nor is remembered.
`AdvancedFilterPanel` uses it by itself inside an area (`useInSidePanelArea`),
as in the window of `EntityPicker`. Rules: give the area a height; on phones
use a sheet instead, as `AdvancedFilterPanel` does.

## `common/virtual-list` — `VirtualList`, type `VirtualListHandle`

A windowed list on `useVirtualizer` (rows of any height, measured once
rendered). Props: `items`, `renderItem(item, index)`, `getKey`,
`estimateSize` (default 48), `overscan`, `height`, `divided`, `label`,
`empty` (shown when there are no items and nothing loads),
`onEndReached` + `endThreshold` (called once per item count when the last
rows render: load the next page), `loading` + `loadingText` (a spinner row
after the last item), `listRef` (`scrollToIndex(index, align)`). Renders a
`<ul>` with `aria-setsize` / `aria-posinset` on each row.
