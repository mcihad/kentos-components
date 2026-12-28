# Buttons

## `ui/button` — `Button`, `buttonVariants`

| Prop          | Values                                                                                                                                                                                                                 |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `variant`     | `default` (primary, one per view), `soft` (the brand's colour without its weight: an action beside the primary one that should be seen), `secondary`, `outline`, `ghost`, `destructive` (irreversible actions), `link` |
| `size`        | `xs`, `sm`, `default`, `lg`, `icon`, `icon-xs`, `icon-sm`, `icon-lg`                                                                                                                                                   |
| `asChild`     | render the child (links)                                                                                                                                                                                               |
| `loading`     | disables the button, sets `aria-busy`, shows a spinner (replacing the button's own icons)                                                                                                                              |
| `loadingText` | label while `loading` ("Kaydediliyor…"); without it the label stays                                                                                                                                                    |

```tsx
<Button><PlusIcon />Proje oluştur</Button>
<Button variant="outline" size="sm">Vazgeç</Button>
<Button variant="ghost" size="icon" aria-label="Ayarlar"><SettingsIcon /></Button>
<Button loading={save.isPending} loadingText="Kaydediliyor…"><SaveIcon />Kaydet</Button>
```

Rules: label says the action ("Kaydet", "Hatayı çöz"); icon-only buttons need
`aria-label`; while pending use `loading` (not a hand-made spinner). Only
`type="submit"` sends the form around a button; one without a `type` never does.
`buttonVariants({ variant, size })` gives the classes for non-button elements.
With `asChild` a link is off with `disabled` too: it is pale, Tab passes it by, and
it leads nowhere. `loading` is ignored there. One that should say why it is off
stands in a `DisabledReason`.

## `common/disabled-reason` — `DisabledReason`

Says why a button cannot be used now. One that is only `disabled` gives no
answer: the keyboard passes it by, and the pointer finds nothing there.

| Prop        | Type                 | Notes                                                                                                                                                          |
| ----------- | -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `reason`    | `ReactNode`          | why, best with what to do about it; it switches the button off, and without one the button works                                                               |
| `label`     | `string`             | the name of a button that shows only its icon, for the tooltip: above the reason, or alone                                                                     |
| `children`  | one `Button` or link | without a tooltip of its own; or the `ActionMenu` that has the button in it; a link that is `disabled` is off without a reason too                             |
| `className` | `string`             | for the box around the button, which the button fills: its place in a row (`ml-auto`), its width (`w-full`), and its corners if the button is not `rounded-md` |

```tsx
<DisabledReason reason={approved ? undefined : "Önce bir sürümü onaylayın."}>
  <Button onClick={run}>Çalıştır</Button>
</DisabledReason>;
```

The button is pale and does nothing, but Tab and the arrow keys still reach it
(`aria-disabled`), and the focus stays on it when it goes off and comes back.
Its reason stands in a tooltip under the pointer, with the focus, and after a
press or a tap, and a screen reader says it after the name. A `ToolbarButton`
(`disabledReason`) and a `PageAction` (`description`) do this by themselves.
Not in a `ButtonGroup`, which joins its direct children.

The menu of a button that is off stays closed. The `DisabledReason` goes around
the `ActionMenu` or into it, whichever fits:

```tsx
<DisabledReason reason={obstacle}>
  <ActionMenu entries={downloads} title="İndir">
    <Button variant="outline">İndir</Button>
  </ActionMenu>
</DisabledReason>;
```

So it does with the trigger of a `DropdownMenu` or a `Popover` (`asChild`): what
the trigger gives to a `DisabledReason` in it goes on to the button.

## `common/button-group` — `ButtonGroup`, `SplitButton`

`ButtonGroup` draws adjacent buttons as one control: borders merge and only
the outer corners stay round. `orientation="horizontal" | "vertical"`.

```tsx
<ButtonGroup>
  <Button variant="outline" size="icon-sm" aria-label="Uzaklaş">
    <ZoomOutIcon />
  </Button>
  <Button variant="outline" size="sm">
    %100
  </Button>
  <Button variant="outline" size="icon-sm" aria-label="Yakınlaş">
    <ZoomInIcon />
  </Button>
</ButtonGroup>;
```

`SplitButton` is the main action plus a chevron that opens an `ActionMenu`
(dropdown on desktop, bottom sheet on phones).

| Prop                                 | Type                                                          | Notes                                              |
| ------------------------------------ | ------------------------------------------------------------- | -------------------------------------------------- |
| `label`, `icon`, `onClick`           | main action                                                   | required except `icon`                             |
| `entries`                            | `MenuEntry[]`                                                 | same entries as `ActionMenu`                       |
| `menuLabel`                          | `string`                                                      | chevron's name and sheet title; "Diğer seçenekler" |
| `variant`, `size`                    | `default\|outline\|secondary\|destructive`, `sm\|default\|lg` |                                                    |
| `loading`, `loadingText`, `disabled` |                                                               | loading also locks the chevron                     |
