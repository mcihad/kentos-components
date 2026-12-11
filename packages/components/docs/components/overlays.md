# Overlays

All overlays trap focus, close on Escape and portal to `<body>`, or into the
element shown full screen (a report, a map): the browser draws nothing
outside it ([`lib/fullscreen`](helpers.md)).

Exit animations hold their last frame until the element unmounts (a base
rule in `tokens.css` sets `--tw-animation-fill-mode: forwards` on closed
`animate-out` elements), so nothing flashes back on screen as it closes. A
dialog's overlay animates as long as its content: Radix releases the scroll
lock when the overlay unmounts, and releasing it earlier would shift the
centred content by the scrollbar width.

## `ui/dialog` — `Dialog`, `DialogTrigger`, `DialogContent`, `DialogHeader`, `DialogBody`, `DialogFooter`, `DialogTitle`, `DialogDescription`, `DialogClose`, `DialogOverlay`, `DialogPortal`

`DialogContent` takes `showCloseButton` (default `true`). `DialogTitle` is
required (Radix warns otherwise); use `className="sr-only"` to hide it. Width
via `className="sm:max-w-md"`.

A dialog is a centred modal on every screen, phones included (forms do not
turn into bottom sheets). It never grows past the screen
(`max-h: 100dvh - 2rem`): taller content scrolls inside it. Put the fields in
`DialogBody` so only they scroll while the header and footer stay in place;
without it the whole dialog scrolls. While the on-screen keyboard is open the
dialog shrinks to the visible area and stays centred in it
(`lib/sheet-viewport`). On touch screens it takes the focus itself instead of
the first field, so the keyboard opens when the user taps a field (an
`onOpenAutoFocus` that calls `preventDefault()` keeps its own choice).

```tsx
<DialogContent>
  <DialogHeader>
    <DialogTitle>Yeni kullanıcı</DialogTitle>
  </DialogHeader>
  <DialogBody className="grid gap-4">…fields…</DialogBody>
  <DialogFooter>
    <Button variant="ghost">Vazgeç</Button>
    <Button>Kullanıcıyı ekle</Button>
  </DialogFooter>
</DialogContent>;
```

## `ui/sheet` — `Sheet`, `SheetTrigger`, `SheetContent`, `SheetHeader`, `SheetFooter`, `SheetTitle`, `SheetDescription`, `SheetClose`

`SheetContent` takes `side="right" | "left" | "top" | "bottom"`,
`showCloseButton` and `swipeToClose` (default true). Mobile navigation:
`side="left"`.

Swipe to close (`lib/swipe-dismiss`, also used by left/right `Drawer`s and
so the phone sidebar): on touch screens a sideways swipe towards the edge
drags the panel and fades the overlay; past 30% of the width or a flick it
closes and the exit animation continues from there, otherwise it springs
back. Vertical movement still scrolls (the panel is `touch-action: pan-y`);
touches that start on inputs, sliders, sideways-scrolling areas or
`[data-swipe-ignore]` are left alone, and the tap at the end of a swipe is
swallowed so the link under the finger is not followed. Mouse drags are
ignored.

## `ui/popover` — `Popover`, `PopoverTrigger`, `PopoverContent`, `PopoverAnchor`, `PopoverHeader`, `PopoverTitle`, `PopoverDescription`

`PopoverContent` takes `align` and `sideOffset`.

## `ui/dropdown-menu` — `DropdownMenu`, `DropdownMenuTrigger`, `DropdownMenuContent`, `DropdownMenuItem`, `DropdownMenuCheckboxItem`, `DropdownMenuRadioGroup`, `DropdownMenuRadioItem`, `DropdownMenuLabel`, `DropdownMenuSeparator`, `DropdownMenuShortcut`, `DropdownMenuGroup`, `DropdownMenuSub`, `DropdownMenuSubTrigger`, `DropdownMenuSubContent`, `DropdownMenuPortal`

`DropdownMenuItem` takes `variant="default" | "destructive"` and `inset`; use
`onSelect` (not `onClick`) for actions.

## `ui/context-menu` — `ContextMenu`, `ContextMenuTrigger`, `ContextMenuContent`, `ContextMenuItem`, `ContextMenuCheckboxItem`, `ContextMenuRadioGroup`, `ContextMenuRadioItem`, `ContextMenuLabel`, `ContextMenuSeparator`, `ContextMenuShortcut`, `ContextMenuGroup`, `ContextMenuSub`, `ContextMenuSubTrigger`, `ContextMenuSubContent`, `ContextMenuPortal`

Radix context menu (right-click, the menu key, long-press on touch) with
the same look and API as the dropdown menu. Both menus have 40px rows below
md (32px from md up), the hover surface for focus and a large shadow.

## `common/action-menu` — `ActionMenu`, `ActionContextMenu`, type `MenuEntry`

Menus described once as data and shown the right way for the device:
`ActionMenu` wraps a trigger (a dropdown on desktop, a bottom sheet on
phones); `ActionContextMenu` wraps an area (right-click on desktop; on
phones a long press opens the sheet, vibrates briefly and swallows the tap
that ends the press).

```tsx
const entries: MenuEntry[] = [
  { label: "Yeniden adlandır", icon: PencilIcon, shortcut: "E", onSelect: rename },
  { type: "submenu", label: "Taşı", icon: FolderInputIcon, items: [{ label: "Kent kart", onSelect: move }] },
  { type: "checkbox", label: "Sabitle", icon: PinIcon, checked: pinned, onCheckedChange: setPinned },
  { type: "radio", label: "Öncelik", value: priority, onValueChange: setPriority,
    options: [{ value: "high", label: "Yüksek" }, { value: "low", label: "Düşük" }] },
  { type: "separator" },
  { label: "Sil", icon: Trash2Icon, variant: "destructive", description: "Geri alınamaz", onSelect: remove },
];
<ActionMenu entries={entries} title="e-Belediye"><Button variant="ghost" size="icon" aria-label="İşlemler"><EllipsisIcon /></Button></ActionMenu>
<ActionContextMenu entries={entries} title="KALEM-1B"><IssueRow … /></ActionContextMenu>
```

Entries: items (`label`, `icon`, `description` for the sheet, `shortcut` for
desktop, `variant: "destructive"`, `disabled`, `onSelect`), `separator`,
`label`, `checkbox`, `radio` (with `options`) and `submenu` (`items`). On
phones shortcuts are left out, submenus become titled groups, checkboxes
and radio options show a check and keep the sheet open, and a heading equal
to the sheet title is dropped. Props: `title` (sheet heading),
`description`, `align` (dropdown), `mobile` (force), `disabled`
(`ActionContextMenu`). `ActionSheetItem` gained `checked` for this.

## `ui/tooltip` — `Tooltip`, `TooltipTrigger`, `TooltipContent`, `TooltipProvider`

Needs one `TooltipProvider` at the root. Tooltips are for short hints, never
the only place of essential information. They open on hover and keyboard
focus, so touch screens never see them; `<Tooltip openOnTap>` also opens on
a tap (and closes on a tap elsewhere). Use it for text that labels
something that is not a control (an avatar's name, a time's exact date);
never on buttons, whose tap is their action.

```tsx
<Tooltip openOnTap>
  <TooltipTrigger asChild>
    <span>{initials}</span>
  </TooltipTrigger>
  <TooltipContent>Ayşe Yılmaz</TooltipContent>
</Tooltip>;
```

## `ui/hover-card` — `HoverCard`, `HoverCardTrigger`, `HoverCardContent`

Preview of a link's target on hover. Hover only: on touch screens the tap
follows the link, so the trigger must be a link to the full content and the
card must hold nothing that is not also there.

## `ui/command` — `Command`, `CommandDialog`, `CommandInput`, `CommandList`, `CommandEmpty`, `CommandGroup`, `CommandItem`, `CommandShortcut`, `CommandSeparator`

cmdk based. `CommandDialog` takes `open`, `onOpenChange`, `title`
(default "Komut paleti"), `description`, `showCloseButton`.
