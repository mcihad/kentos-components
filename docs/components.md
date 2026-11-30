# Component reference

Every public module of `@kentos/components`, grouped as in the showcase.
Primitives are shadcn/ui (new-york) on Radix (`radix-ui` package); their
props are Radix's plus `className`. All components accept `className`, merged
with `cn()` so callers can override classes.

Conventions shared by all components:

- `data-slot="<name>"` marks each part (style hooks, tests).
- Interactive primitives support `asChild` (Radix `Slot`) to render as the
  child element, e.g. a router link: `<Button asChild><Link …/></Button>`.
- Default texts are Turkish ("Kapat", "Kopyala", "Yeniden dene").
- Sizes follow density tokens (`--control-h-sm|md|lg`); do not set fixed
  heights.

## Buttons

### `ui/button` — `Button`, `buttonVariants`

| Prop          | Values                                                                                                           |
| ------------- | ---------------------------------------------------------------------------------------------------------------- |
| `variant`     | `default` (primary, one per view), `secondary`, `outline`, `ghost`, `destructive` (irreversible actions), `link` |
| `size`        | `xs`, `sm`, `default`, `lg`, `icon`, `icon-xs`, `icon-sm`, `icon-lg`                                             |
| `asChild`     | render the child (links)                                                                                         |
| `loading`     | disables the button, sets `aria-busy`, shows a spinner (replacing the button's own icons)                        |
| `loadingText` | label while `loading` ("Kaydediliyor…"); without it the label stays                                              |

```tsx
<Button><PlusIcon />Proje oluştur</Button>
<Button variant="outline" size="sm">Vazgeç</Button>
<Button variant="ghost" size="icon" aria-label="Ayarlar"><SettingsIcon /></Button>
<Button loading={save.isPending} loadingText="Kaydediliyor…"><SaveIcon />Kaydet</Button>
```

Rules: label says the action ("Kaydet", "Hatayı çöz"); icon-only buttons need
`aria-label`; while pending use `loading` (not a hand-made spinner).
`buttonVariants({ variant, size })` gives the classes for non-button elements.
`loading` is ignored with `asChild`.

### `common/button-group` — `ButtonGroup`, `SplitButton`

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

## Form controls

### `ui/input` — `Input`

Native input with kit styling. Mark invalid fields with `aria-invalid`.
Inputs use 16px text below `md` so iOS does not zoom.

### `ui/textarea` — `Textarea`

Grows with its text (CSS `field-sizing: content`, with a scrollHeight
fallback). Extra props: `minRows` (default 3), `maxRows` (then it scrolls),
`showCount` (a "12/140" counter under the field, using `maxLength`; it turns
the warning colour at 90%).

```tsx
<Textarea minRows={2} maxRows={6} />
<Textarea value={v} onChange={(e) => setV(e.target.value)} maxLength={140} showCount />
```

### `common/input-group` — `InputGroup`, `InputGroupInput`, `InputGroupAddon`, `InputGroupButton`, `SearchInput`, `PasswordInput`, `NumberInput`

An input with icons, text or small buttons attached. The group draws the
border, hover, focus ring, disabled and invalid state (`aria-invalid` on the
inner input); the inner input is bare. Use it instead of absolutely
positioned icons.

```tsx
<InputGroup>
  <InputGroupAddon><GlobeIcon /></InputGroupAddon>
  <InputGroupInput id="host" placeholder="alt-alan" />
  <InputGroupAddon align="end">.kentos.dev</InputGroupAddon>
</InputGroup>

<InputGroup>
  <InputGroupInput readOnly value={url} />
  <InputGroupAddon align="end">
    <InputGroupButton aria-label="Kopyala" onClick={copy}><CopyIcon /></InputGroupButton>
  </InputGroupAddon>
</InputGroup>
```

Ready-made fields (other input props pass through to the inner input, so
`id`, `placeholder`, `aria-label`, `autoComplete` work as usual):

| Component       | Props                                                                                   | Behaviour                                                                                                                                                                           |
| --------------- | --------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `SearchInput`   | `value`, `onValueChange`, `shortcut?`, `focusOnShortcut?`, `clearLabel?`                | glass icon; clear button while there is text; Escape clears; `shortcut` hint while empty; with `focusOnShortcut` the key (outside a field, no modifier) focuses it (`lib/shortcut`) |
| `PasswordInput` | `showLabel?`, `hideLabel?`                                                              | eye button toggles visibility (`aria-pressed`)                                                                                                                                      |
| `NumberInput`   | `value: number \| null`, `onValueChange`, `min?`, `max?`, `step?`, `prefix?`, `suffix?` | −/+ buttons, ↑/↓ (Shift ×10), Turkish decimal comma, clamps on blur, `role="spinbutton"`                                                                                            |

Browser autofill (saved user names and passwords) keeps the field's own
surface and text colour in every input, so the group shows no tinted box
around the bare inner input (base rule in `styles/tokens.css`).

### `common/otp-input` — `OtpInput`

One-time code boxes (two-factor, e-mail verification). Underneath it is one
real input with `autocomplete="one-time-code"`, so typing, pasting the whole
code, SMS autofill, backspace and screen readers behave normally. The boxes
shrink to fit narrow screens.

```tsx
<OtpInput
  id="code"
  value={code}
  onValueChange={setCode}
  onComplete={verify}
  groupSize={3}
  aria-invalid={bad}
/>;
```

| Prop                     | Type                          | Notes                            |
| ------------------------ | ----------------------------- | -------------------------------- |
| `length`                 | `number`                      | default 6                        |
| `value`, `onValueChange` | `string`                      | controlled                       |
| `onComplete`             | `(value) => void`             | when the last character arrives  |
| `mode`                   | `"numeric" \| "alphanumeric"` | alphanumeric upper-cases letters |
| `groupSize`              | `number`                      | a dash after every n boxes       |

### `ui/label` — `Label`

Radix label; pair with `htmlFor`.

### `common/field` — `Field`, `FormError`

```tsx
<Field label="Proje adı" htmlFor="name" hint="Kısa kimlikler bu adla başlar." error={error}>
  <Input id="name" aria-invalid={!!error} />
</Field>
<FormError message={submitError} />
```

| Prop      | Type        | Notes                             |
| --------- | ----------- | --------------------------------- |
| `label`   | `ReactNode` | required                          |
| `htmlFor` | `string`    | id of the control                 |
| `hint`    | `ReactNode` | shown when there is no error      |
| `error`   | `string`    | replaces the hint, `role="alert"` |

### `ui/select` — `Select`, `SelectTrigger`, `SelectValue`, `SelectContent`, `SelectItem`, `SelectGroup`, `SelectLabel`, `SelectSeparator`, `SelectScrollUpButton`, `SelectScrollDownButton`

```tsx
<Select value={env} onValueChange={setEnv}>
  <SelectTrigger className="w-full">
    <SelectValue placeholder="Ortam seçin" />
  </SelectTrigger>
  <SelectContent>
    <SelectItem value="production">production</SelectItem>
  </SelectContent>
</Select>;
```

`SelectTrigger` takes `size="sm" | "default"`. Item values must be non-empty strings.

### `ui/checkbox` — `Checkbox`; `ui/switch` — `Switch`

`checked` / `onCheckedChange`. Checkbox values can be `"indeterminate"`:
use `onCheckedChange={(v) => set(v === true)}`. Use `Switch` for settings that
apply at once, `Checkbox` inside forms that are submitted.

### `ui/radio-group` — `RadioGroup`, `RadioGroupItem`

```tsx
<RadioGroup value={v} onValueChange={setV}>
  <div className="flex items-center gap-2.5">
    <RadioGroupItem value="full" id="ip-full" />
    <Label htmlFor="ip-full">Tam adres</Label>
  </div>
</RadioGroup>;
```

### `common/segmented` — `Segmented`, `SegmentedOption`

A row of native radio buttons for 2–4 exclusive options (keyboard: arrows).

```tsx
<Segmented
  label="Tema" // accessible group name (legend)
  value={mode}
  onChange={setMode} // typed by the options' values
  options={[
    { value: "light", label: "Açık", icon: SunIcon },
    { value: "dark", label: "Koyu" },
  ]}
/>;
```

### `ui/toggle` — `Toggle`, `toggleVariants`; `ui/toggle-group` — `ToggleGroup`, `ToggleGroupItem`

`variant`: `default | outline`; `size`: `sm | default | lg`. `ToggleGroup`
takes `type="single" | "multiple"` and passes `variant`/`size` to items.

## Choices

### `common/choice-card` — `CheckboxCard`, `SwitchCard`, `RadioCardGroup`, `RadioCard`

Options that need a sentence of explanation, as cards. The whole card is the
label; the real Radix control sits inside (keyboard, forms, screen readers
as usual) and the description is linked with `aria-describedby`. The checked
card takes the brand border and `--surface-brand-subtle`.

Shared props: `title` (required), `description`, `icon` (a tile before the
text), `aside` (price, badge at the end of the title line), plus the control's
own props (`checked`/`onCheckedChange`, `value`, `disabled`, `id`,
`aria-invalid`).

```tsx
<RadioCardGroup value={plan} onValueChange={setPlan} columns={3} aria-label="Plan">
  <RadioCard value="free" title="Ücretsiz" description="3 proje, 7 gün saklama" aside="₺0" />
  <RadioCard value="team" title="Ekip" description="Sınırsız proje" aside={<Badge>Önerilen</Badge>} />
</RadioCardGroup>

<div className="grid gap-2.5 sm:grid-cols-3">
  <CheckboxCard icon={MailIcon} title="E-posta" description="Her yeni hata için" checked={mail} onCheckedChange={(v) => setMail(v === true)} />
</div>

<SwitchCard title="Haftalık özet" description="Pazartesi sabahı" checked={weekly} onCheckedChange={setWeekly} />
```

`RadioCardGroup` `columns` (1–4) applies from `sm` up; phones stack. Use
`SwitchCard` for settings that apply at once, `CheckboxCard` inside forms.

### `common/combobox` — `Combobox`, `MultiSelect`, type `ComboboxOption`

Searchable pickers: a dropdown under the field on desktop, a bottom sheet
with a fixed search box on phones (`mobile` forces either). Matching is
Turkish-aware (`lib/search`): "cankaya" finds "Çankaya", and `keywords`
are searched too.

```ts
type ComboboxOption = {
  value: string;
  label: string;
  description?: ReactNode;
  icon?: ComponentType;
  group?: string; // heading; groups keep first-appearance order
  keywords?: string[]; // extra search words (codes, old names)
  disabled?: boolean;
};
```

```tsx
<Combobox id="district" options={districts} value={district} onValueChange={setDistrict}
  placeholder="İlçe seçin" searchPlaceholder="İlçe ya da plaka ara" clearable />

<MultiSelect id="tags" options={tags} value={picked} onValueChange={setPicked}
  placeholder="Etiket ekleyin" maxBadges={3} />

// Server-side search: options are shown as given.
<Combobox options={data ?? []} onSearchChange={setQuery} loading={isFetching} value={v} onValueChange={setV} />
```

| Prop                                                        | Notes                                                           |
| ----------------------------------------------------------- | --------------------------------------------------------------- |
| `value` / `onValueChange`                                   | `string \| null` (Combobox), `string[]` (MultiSelect)           |
| `placeholder`, `searchPlaceholder`, `emptyText`, `title`    | field text, search box, no-match text, phone sheet title        |
| `clearable`, `clearLabel`                                   | Combobox: × that sets `null`                                    |
| `maxBadges`, `removeLabel`, `clearLabel`                    | MultiSelect: badges before "+n"; per-badge and clear-all labels |
| `onSearchChange`, `loading`                                 | server-side search                                              |
| `id`, `disabled`, `aria-label`, `aria-invalid`, `className` | on the field                                                    |

Pick with Enter or a click; Combobox closes, MultiSelect stays open (its
phone sheet's button reads "Bitti (n)"). Use `Select` for short fixed lists
(under ~7 options) and these for long or searchable ones.

### `ui/slider` — `Slider`

Radix slider with kit styling. One thumb per value (`[v]` or `[from, to]`);
arrows step, Page Up/Down ×10, Home/End to the ends.

| Prop                                                                     | Notes                                                                 |
| ------------------------------------------------------------------------ | --------------------------------------------------------------------- |
| `value`/`defaultValue`, `onValueChange`, `onValueCommit`                 | Radix                                                                 |
| `min`, `max`, `step`, `minStepsBetweenThumbs`, `orientation`, `disabled` | Radix                                                                 |
| `thumbLabels`                                                            | accessible name per thumb (required: a `Label` does not reach thumbs) |
| `formatValue`                                                            | value bubble above the thumb while dragged or focused                 |
| `marks`                                                                  | `{ value, label? }[]` labels under the track                          |

```tsx
<Slider
  value={range}
  onValueChange={setRange}
  min={0}
  max={500}
  step={10}
  formatValue={(v) => `₺${v}`}
  thumbLabels={["En düşük", "En yüksek"]}
  marks={[
    { value: 0, label: "₺0" },
    { value: 500, label: "₺500" },
  ]}
/>;
```

## Dates

### `common/calendar` — `Calendar`, type `CalendarProps`

A Turkish month calendar, weeks from Monday. `mode="single"` (default,
`value: Date | null`, `onValueChange(day)`) or `mode="range"`
(`value: DateRange`, `onValueChange(range)`; the first pick sets `from`
with `to: null`, the second sets `to`, ordered; a preview follows the
pointer; `maxDays` limits the length).

| Prop                       | Notes                                                              |
| -------------------------- | ------------------------------------------------------------------ |
| `month`, `onMonthChange`   | first shown month (controlled); defaults to the selection or today |
| `numberOfMonths`           | 1 or 2 (side by side from `sm`)                                    |
| `min`, `max`, `isDisabled` | unpickable days (struck through)                                   |
| `autoFocus`                | focus the selected or current day on mount                         |

Keyboard: arrows (day/week), Home/End (week ends), Page Up/Down (month,
Shift: year), Enter/Space to pick; one tab stop for the days. The caption
opens a month grid with year arrows. Day buttons are named
"26 Kasım 2026 Perşembe, bugün" and use `aria-pressed`.

### `common/date-picker` — `DatePicker`, `DateRangePicker`

Field buttons that open a `Calendar` (dropdown on desktop, bottom sheet on
phones; `mobile` forces either).

```tsx
<DatePicker id="due" value={due} onValueChange={setDue} clearable min={today()} />
<DateRangePicker id="period" value={period} onValueChange={setPeriod} maxDays={31} max={today()} />
```

- Shared: `placeholder`, `min`, `max`, `isDisabled`, `clearable`,
  `clearLabel`, `disabled`, `id`, `aria-label`, `aria-invalid`, `className`.
- `DatePicker`: `value: Date | null`; `showToday` ("Bugün" button, default
  on); `format` (default `formatDay`: "26 Kas 2026"). Picking closes it.
- `DateRangePicker`: `value: DateRange` (`{ from, to }`, nulls when empty);
  `presets` (default `defaultRangePresets`: Bugün, Dün, Son 7/30/90 gün, Bu
  ay, Geçen ay, Bu yıl; `[]` hides them; a column on desktop, chips on
  phones); `maxDays`. Two months on desktop, one on phones. The range is
  applied when its end is picked or a preset is chosen; closing earlier
  discards the half-picked range. The field writes "3 – 9 Kas 2026".

### `lib/date`

Day helpers (a day is a local-midnight `Date`; weeks start Monday):
`startOfDay`, `today`, `addDays`, `addMonths` (clamps the day),
`startOfMonth`, `endOfMonth`, `startOfWeek`, `isSameDay`, `isSameMonth`,
`compareDays`, `isBetween`, `clampDay`, `daysInRange`, `monthGrid` (6×7).
Formatting (tr-TR): `formatDay` ("26 Kas 2026"), `formatDayLong`,
`formatMonthYear`, `formatMonth`, `weekdayNames`, `formatRange` ("28 Eki –
3 Kas 2026"). `parseDay` reads "26.11.2026", "26/11/26", "2026-11-26" (null
for impossible dates). Types `DateRange`, `DateRangePreset`;
`defaultRangePresets`.

## Feedback

### `ui/alert` — `Alert`, `AlertTitle`, `AlertDescription`, `AlertActions`, `AlertDismiss`, `alertVariants`

Inline messages that stay on the page. `variant`: `default | info | success |
warning | destructive`; status variants tint the box with the
`--status-*` tokens. An icon as the first child gets its own column.
`AlertActions` holds buttons under the description; `AlertDismiss`
(`onClick`, `label` "Kapat") puts a close button in the corner. Warning and
destructive alerts use `role="alert"`, the others `role="status"`.

```tsx
<Alert variant="warning">
  <TriangleAlertIcon />
  <AlertTitle>Aylık kotanın %80'i doldu</AlertTitle>
  <AlertDescription>Kota dolunca yeni olaylar reddedilir.</AlertDescription>
  <AlertActions>
    <Button size="sm" variant="outline">
      Kotayı artır
    </Button>
  </AlertActions>
  <AlertDismiss onClick={hide} />
</Alert>;
```

Use an alert for a state the user should see while working on the page;
use a toast for the result of an action, a dialog when an answer is needed.

### `ui/badge` — `Badge`, `BadgeAnchor`, `badgeVariants`, `formatCount`

Statuses, counts and tags. `variant`: solid `default` (brand) and
`destructive`; soft tones `secondary`, `neutral`, `brand`, `info`, `success`,
`warning`, `danger` (status tokens, readable in every theme); quiet
`outline`, `ghost`, `link`. `size`: `sm | md | lg`; `shape`: `pill | square`
(versions, identifiers). `dot` leads with a dot (`pulse` for live states),
`icon` with an icon, `onRemove` adds a remove button (filter chips, tags).

```tsx
<Badge variant="success" dot>Çözüldü</Badge>
<Badge variant="danger" dot pulse>Canlı</Badge>
<Badge variant="secondary" onRemove={() => remove(tag)}>{tag}</Badge>
<BadgeAnchor count={unread} label={`${unread} okunmamış bildirim`}>
  <Button variant="ghost" size="icon" aria-label="Bildirimler"><BellIcon /></Button>
</BadgeAnchor>
```

`BadgeAnchor` puts a count (`max` 99 → "99+", hidden at zero unless
`showZero`) or a `dot` on its child's corner; give it a `label`.

### `ui/skeleton` — `Skeleton`

Placeholder block; give it the shape of the content (`h-5 w-1/2`). Prefer
skeletons to spinners for loading lists and pages.

### `ui/sonner` — `Toaster`, `tintedToastClassNames`, type `ToastTone`

Sonner with the kit's styling: a close button and kit buttons for `action`
and `cancel`. `tone` picks the look for the whole application:

- `"plain"` (default): every toast on the card surface, the type shown by a
  coloured icon.
- `"tinted"`: success, error, warning and info toasts filled with their
  status colours (`--status-*-bg/-border/-fg`, laid over the card colour so
  they stay opaque on dark mode's translucent fills); plain and loading
  toasts stay on the card.

To tint a single toast under the plain tone:
`toast.error("Ödeme alınamadı", { classNames: tintedToastClassNames })`.

Mount once (see integration), then call from anywhere:

```ts
import { toast } from "sonner";
toast.success("Proje ayarları kaydedildi");
toast.error("Bağlantı kurulamadı", { description: "Ağ bağlantınızı denetleyip yeniden deneyin." });
toast.warning("Kotanın %80'i doldu");
toast.info("Yeni sürüm yayımlandı");
toast("KALEM-1B ayrıldı", { action: { label: "Geri al", onClick: undo } });
const id = toast.loading("Rapor hazırlanıyor…");
toast.success("Rapor hazır", { id });
toast.promise(save(), { loading: "Kaydediliyor…", success: "Kaydedildi", error: (e) => message(e) });
```

Repeat the action's verb: "Kaydet" → "Kaydedildi".

### `common/spinner` — `Spinner`

Rotating indicator (`label` for screen readers, default "Yükleniyor"); size
with `className="size-5"`. Inside buttons while their action runs.

### `ui/progress` — `Progress`

Radix progress bar: `value` and `max`; `value={null}` sweeps
indeterminately. The indicator moves with `transform`; colour with
`indicatorClassName`.

### `common/states` — `EmptyState`, `ErrorState`

```tsx
<EmptyState icon={SearchXIcon} title="Eşleşen hata yok" action={<Button size="sm">Filtreleri temizle</Button>}>
  Aramayı genişletin.
</EmptyState>
<ErrorState message="Sunucuya ulaşılamadı." onRetry={refetch} retryLabel="Yeniden dene" />
```

`ErrorState` takes a ready `message`; applications map their errors to text.

## Overlays

All overlays trap focus, close on Escape and portal to `<body>`.

Exit animations hold their last frame until the element unmounts (a base
rule in `tokens.css` sets `--tw-animation-fill-mode: forwards` on closed
`animate-out` elements), so nothing flashes back on screen as it closes. A
dialog's overlay animates as long as its content: Radix releases the scroll
lock when the overlay unmounts, and releasing it earlier would shift the
centred content by the scrollbar width.

### `ui/dialog` — `Dialog`, `DialogTrigger`, `DialogContent`, `DialogHeader`, `DialogBody`, `DialogFooter`, `DialogTitle`, `DialogDescription`, `DialogClose`, `DialogOverlay`, `DialogPortal`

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

### `ui/sheet` — `Sheet`, `SheetTrigger`, `SheetContent`, `SheetHeader`, `SheetFooter`, `SheetTitle`, `SheetDescription`, `SheetClose`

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

### `ui/popover` — `Popover`, `PopoverTrigger`, `PopoverContent`, `PopoverAnchor`, `PopoverHeader`, `PopoverTitle`, `PopoverDescription`

`PopoverContent` takes `align` and `sideOffset`.

### `ui/dropdown-menu` — `DropdownMenu`, `DropdownMenuTrigger`, `DropdownMenuContent`, `DropdownMenuItem`, `DropdownMenuCheckboxItem`, `DropdownMenuRadioGroup`, `DropdownMenuRadioItem`, `DropdownMenuLabel`, `DropdownMenuSeparator`, `DropdownMenuShortcut`, `DropdownMenuGroup`, `DropdownMenuSub`, `DropdownMenuSubTrigger`, `DropdownMenuSubContent`, `DropdownMenuPortal`

`DropdownMenuItem` takes `variant="default" | "destructive"` and `inset`; use
`onSelect` (not `onClick`) for actions.

### `ui/context-menu` — `ContextMenu`, `ContextMenuTrigger`, `ContextMenuContent`, `ContextMenuItem`, `ContextMenuCheckboxItem`, `ContextMenuRadioGroup`, `ContextMenuRadioItem`, `ContextMenuLabel`, `ContextMenuSeparator`, `ContextMenuShortcut`, `ContextMenuGroup`, `ContextMenuSub`, `ContextMenuSubTrigger`, `ContextMenuSubContent`, `ContextMenuPortal`

Radix context menu (right-click, the menu key, long-press on touch) with
the same look and API as the dropdown menu. Both menus have 40px rows below
md (32px from md up), the hover surface for focus and a large shadow.

### `common/action-menu` — `ActionMenu`, `ActionContextMenu`, type `MenuEntry`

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

### `ui/tooltip` — `Tooltip`, `TooltipTrigger`, `TooltipContent`, `TooltipProvider`

Needs one `TooltipProvider` at the root. Tooltips are for short hints, never
the only place of essential information.

### `ui/hover-card` — `HoverCard`, `HoverCardTrigger`, `HoverCardContent`

Preview of a link's target on hover.

### `ui/command` — `Command`, `CommandDialog`, `CommandInput`, `CommandList`, `CommandEmpty`, `CommandGroup`, `CommandItem`, `CommandShortcut`, `CommandSeparator`

cmdk based. `CommandDialog` takes `open`, `onOpenChange`, `title`
(default "Komut paleti"), `description`, `showCloseButton`.

## Dialogs

### `ui/alert-dialog` — `AlertDialog`, `AlertDialogTrigger`, `AlertDialogContent`, `AlertDialogHeader`, `AlertDialogFooter`, `AlertDialogTitle`, `AlertDialogDescription`, `AlertDialogAction`, `AlertDialogCancel`

Radix alert dialog: focus trapped, closes only through its buttons or
Escape (never a click outside). `AlertDialogAction` takes
`variant="default" | "destructive"`. The ready-made dialogs below build on it.

### `common/dialogs`

Controlled (`open`, `onOpenChange`) dialogs for the common moments. `tone`
(`neutral | info | success | warning | danger`) sets the round icon tile
(`DialogToneIcon`) and, for `danger`, a destructive main button. Buttons
stack full width on phones.

While closing, each dialog keeps showing what it showed when last open, so
clearing the data behind it in `onOpenChange` (`setItem(null)`) does not
change the title, tone or buttons mid-fade. After an async `onConfirm` or
`onSubmit` succeeds the dialog stays pending as it fades out.

| Component         | Use                                                                                                                                                       | Main props                                                                                                                                                                                               |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `MessageDialog`   | A message acknowledged with one button (the standard alert dialog).                                                                                       | `tone`, `icon` (or `false`), `title`, `description`, `children`, `okLabel` ("Tamam"), `onOk`                                                                                                             |
| `ConfirmDialog`   | Ask before acting. A promise from `onConfirm` keeps the dialog open with a spinner and shows its error. `confirmText` makes the user type it first.       | `tone`, `title`, `description`, `confirmLabel` ("Onayla"), `pendingLabel`, `cancelLabel` ("Vazgeç"), `confirmText`, `confirmTextLabel`, `onConfirm`, `onCancel`, `errorFallback`                         |
| `InputDialog`     | Ask for one value. Required by default; `validate` returns an error sentence.                                                                             | `title`, `description`, `label`, `placeholder`, `defaultValue`, `hint`, `multiline`, `type`, `required`, `maxLength` (shows a counter), `submitLabel` ("Kaydet"), `pendingLabel`, `validate`, `onSubmit` |
| `BusyDialog`      | Block the screen during work of unknown length. Not dismissible unless `onCancel`.                                                                        | `open`, `title` ("İşleniyor…"), `description`, `onCancel`, `cancelLabel`                                                                                                                                 |
| `ProgressDialog`  | Measurable work: bar, percentage, status line, optional step list; `done` turns it green with a close button.                                             | `value` (`null` = indeterminate), `max`, `status`, `steps` (`{ label, state: pending \| active \| done \| error }`), `done`, `doneTitle`, `doneLabel`, `onCancel`                                        |
| `LoadingDialog`   | A dialog whose content is still loading: skeleton lines, then children.                                                                                   | `loading`, `lines`, `title`, `description`, `footer`                                                                                                                                                     |
| `CountdownDialog` | Something happens when time runs out (sign-out, redirect). The ring empties in one CSS animation; the number ticks each second; Escape counts as confirm. | `seconds`, `tone` ("warning"), `title`, `description` (node or `(remaining) => node`), `confirmLabel`, `cancelLabel`, `onConfirm`, `onCancel`, `onElapsed`                                               |

Errors thrown by `onConfirm`/`onSubmit` are shown with their `message`;
throw an `Error` with a Turkish sentence (map API errors first).

### `common/drawer` — `Drawer`, `DrawerTrigger`, `DrawerContent`, `DrawerHeader`, `DrawerTitle`, `DrawerDescription`, `DrawerBody`, `DrawerFooter`, `DrawerClose`

A panel sliding in from an edge (details beside a list, filters, forms,
logs), on Radix Dialog. Not Vaul: it is unmaintained since 2024, brings its
own Radix copy and has no resizable side drawers.

```tsx
<Drawer>
  <DrawerTrigger asChild>
    <Button variant="outline">Hata ayrıntısı</Button>
  </DrawerTrigger>
  <DrawerContent side="right" size="md" resizable sizeStorageKey="issue-drawer">
    <DrawerHeader>
      <DrawerTitle>KALEM-1B</DrawerTitle>
      <DrawerDescription>NullPointerException · Kent kart</DrawerDescription>
    </DrawerHeader>
    <DrawerBody>…</DrawerBody>
    <DrawerFooter>
      <Button>Çözüldü işaretle</Button>
    </DrawerFooter>
  </DrawerContent>
</Drawer>;
```

| Part                                         | Props and behaviour                                                                                                                                                                                                                                                                                                                                                                                                                    |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Drawer`                                     | Radix root; `modal` (default true). `modal={false}` leaves the page usable (an inspector); add `onInteractOutside={(e) => e.preventDefault()}` on the content so outside clicks do not close it.                                                                                                                                                                                                                                       |
| `DrawerContent`                              | `side`: `right` (default), `left`, `top`, `bottom`. `size`: `sm \| md \| lg \| xl \| full \| auto` or a CSS length (width for left/right: 360–800px; height for top/bottom: 30–88svh). `mobileSide` (default `bottom`, or `same`) and `mobileSize` (default `auto`): what a side drawer becomes on phones. `resizable`, `minSize`, `maxSize` (px), `sizeStorageKey` (remembers the size), `showClose`, `closeLabel`, `mobile` (force). |
| Resizing                                     | Left/right/top: a grip on the inner edge; drag it, or focus it and use the arrow keys (Shift ×4), Home and End; double-click restores the default. It is a `separator` with `aria-valuenow`. Bottom: pull the grab handle up to grow (up to 92% of the screen); pulling down shrinks back to the opening height, then closes.                                                                                                          |
| Bottom sheets                                | Drag the grab handle down to close (over 28% of the height or a flick); a short drag springs back. Same motion as `ActionSheet`.                                                                                                                                                                                                                                                                                                       |
| Swipe to close                               | Left/right drawers close with a sideways swipe on touch screens (see `ui/sheet`); top drawers do not.                                                                                                                                                                                                                                                                                                                                  |
| `DrawerHeader`, `DrawerBody`, `DrawerFooter` | Header with room for the close button; scrolling body; footer that stays visible (buttons stack on phones).                                                                                                                                                                                                                                                                                                                            |

Use a drawer for work that keeps the page in context; a `Dialog` for a
short decision; a page for long flows.

### `common/dialog-host` — `DialogHost`, `dialogs`

The same dialogs as function calls, for handlers that only need an answer.
Mount `<DialogHost />` once next to the `Toaster`.

```ts
import { dialogs } from "@kentos/components/common/dialog-host";

if (
  await dialogs.confirm({
    tone: "danger",
    title: "Pano silinsin mi?",
    confirmLabel: "Sil",
    onConfirm: () => remove.mutateAsync({ id }),
  })
)
  navigate("/dashboards");
const tag = await dialogs.prompt({ title: "Yeni etiket", label: "Etiket" }); // string | null
await dialogs.alert({ tone: "success", title: "Dışa aktarma tamamlandı" });
const job = dialogs.busy("Önbellek temizleniyor…");
job.update({ title: "…" });
job.close();
const p = dialogs.progress({ title: "Yükleniyor", value: 0 });
p.update({ value: 50 });
p.done();
const how = await dialogs.countdown({ seconds: 10, title: "Yönlendiriliyorsunuz" }); // confirm | cancel | elapsed
```

`confirm` resolves `true` only after `onConfirm` succeeded; `prompt`
resolves the value after `onSubmit` succeeded. Never use `window.confirm`,
`window.prompt` or `window.alert`.

## Application shell

### `layout/app-shell`

`AppShell`, `AppShellSidebar`, `AppShellBanner`, `AppShellHeader`,
`AppShellMenuButton`, `AppShellBrand`, `AppShellBreadcrumb`, `AppShellNav`,
`AppShellNavItem`, `AppShellSearch`, `AppShellActions`, `AppShellSpacer`,
`AppShellMain`, `AppShellFooter`, `AppShellBottomNav`,
`AppShellBottomNavItem`, `useAppShell`.

The skeleton of every KentOS application. Each region is a component that
appears only when used and takes `hidden` to disappear; each places itself
in a named grid area (`sidebar`, `banner`, `header`, `main`, `footer`,
`bottom`), so their order and wrapper components do not matter. Regions
register with the shell and adapt to each other.

```tsx
<AppShell sidebarStorageKey="app-sidebar">
  <AppShellSidebar label="Menü">
    …SidebarHeader, SidebarSearch, SidebarContent, SidebarFooter…
  </AppShellSidebar>
  <AppShellBanner tone="warning">Bakım duyurusu</AppShellBanner>
  <AppShellHeader>
    <AppShellMenuButton />
    <AppShellBrand logo={<Logo />} title="İzci" asChild>
      <Link to="/" />
    </AppShellBrand>
    <AppShellSearch placeholder="Ara" onClick={openPalette} />
    <AppShellActions>
      <NotificationsMenu />
    </AppShellActions>
  </AppShellHeader>
  <AppShellMain>
    <Outlet />
  </AppShellMain>
  <AppShellFooter>İzci 1.4.0</AppShellFooter>
</AppShell>;
```

**Page in the app bar.** With `pageHeader="bar"` pages draw no big header:
the app bar shows where the page is (`AppShellBreadcrumb`) and the page
opens with a slim row on a thin rule, its icon, title and `meta` on the left
(an accent line under the title sits on the rule like the current tab), its
`filters` and `actions` (a toolbar) on the right (see `layout/page`). The
description is read by screen readers only. On phones the breadcrumb shows
only the current page, as the screen's title, the meta and filters open the
page and the actions stay in the floating button. A page can still draw the
big header with `showHeader`.

```tsx
<AppShell pageHeader="bar">
  <AppShellSidebar label="Menü">…</AppShellSidebar>
  <AppShellHeader>
    <AppShellMenuButton />
    <AppShellBreadcrumb>
      <BreadcrumbItem>
        <BreadcrumbLink asChild>
          <Link to="/kimlik">Kimlik ve erişim</Link>
        </BreadcrumbLink>
      </BreadcrumbItem>
      <BreadcrumbSeparator />
      <BreadcrumbItem>
        <BreadcrumbPage>Kullanıcılar</BreadcrumbPage>
      </BreadcrumbItem>
    </AppShellBreadcrumb>
    <AppShellSpacer />
    <AppShellActions>
      <ThemeToggle />
    </AppShellActions>
  </AppShellHeader>
  <AppShellMain>
    <Outlet />
  </AppShellMain>
</AppShell>;
```

| Part                                         | Props and behaviour                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `AppShell`                                   | `sidebarStorageKey`, `defaultSidebarCollapsed`, `sidebarShortcut` (⌘/Ctrl letter, default "b", `null` off), `mobile` (force), `pageHeader` (`"page"` default: `PageWrapper` draws its header; `"bar"`: the app bar shows where the page is, the page opens with a slim title row and its actions as a toolbar; see above), `height` (a fixed-height box that scrolls inside, for previews), `skipLinkLabel` ("İçeriğe geç"). Fills the window by default; renders the skip link and the sidebar state (`useSidebar`). |
| `AppShellSidebar`                            | The kit `Sidebar` in the `sidebar` area (sticky rail, drawer on phones).                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `AppShellBanner`                             | `tone`: `info`, `warning`, `danger`, `brand`. Above the app bar in the content column.                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `AppShellHeader`                             | Sticky app bar, `--topbar-h` tall.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `AppShellMenuButton`                         | Sidebar present: opens/collapses it. Otherwise, with `AppShellNav`: opens the nav drawer on phones. Neither: renders nothing.                                                                                                                                                                                                                                                                                                                                                                                         |
| `AppShellBrand`                              | `logo`, `title`, `asChild` (home link). Hidden from md up when a sidebar shows the brand. Followed by an `AppShellBreadcrumb`, it shrinks to the logo on phones (the title stays its accessible name).                                                                                                                                                                                                                                                                                                                |
| `AppShellBreadcrumb`                         | `label` ("Konum"), `children`: `ui/breadcrumb` items, the current page last. One line: when it is narrow the pages above shorten first, the current page last. On phones only the last item shows, as the screen's title. After an `AppShellBrand`, start with a `BreadcrumbSeparator` (hidden on phones).                                                                                                                                                                                                            |
| `AppShellNav`, `AppShellNavItem`             | Horizontal navigation in the app bar (underlined current item) for apps without a sidebar; on phones a left drawer with the same items (`drawerHeader`). Items: `icon`, `label`, `active` or `asChild` link with `aria-current`.                                                                                                                                                                                                                                                                                      |
| `AppShellSearch`                             | `placeholder`, `shortcut` ("⌘K", display only), `onClick`. Field-like button on desktop, icon on phones.                                                                                                                                                                                                                                                                                                                                                                                                              |
| `AppShellActions`, `AppShellSpacer`          | Trailing button group; a flexible gap.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `AppShellMain`                               | `#app-main`, the skip link's target; `contained` (default) keeps pages within `--content-max-wide`. A `PageWrapper` inside fills it.                                                                                                                                                                                                                                                                                                                                                                                  |
| `AppShellFooter`                             | Quiet status line under the content.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `AppShellBottomNav`, `AppShellBottomNavItem` | Phone tab bar (up to five destinations; items `icon`, `label`, `badge` with `badgeLabel` for screen readers and `badgeTone` (`danger` for counts needing attention, `neutral` for plain totals), `active`/`asChild`), sticky at the bottom; hidden from md up unless `always`. While shown it sets `--shell-bottom`, which `PageFooter` and the page FAB add to their offsets.                                                                                                                                        |
| `useAppShell()`                              | `has(part)`, `navOpen`, `setNavOpen`, `mobile` (forced layout), `pageHeader`; null outside a shell.                                                                                                                                                                                                                                                                                                                                                                                                                   |

## Application sidebar

### `layout/sidebar`

`SidebarProvider`, `Sidebar`, `SidebarInset`, `SidebarHeader`, `SidebarBrand`,
`SidebarSearch`, `SidebarContent`, `SidebarGroup`, `SidebarItem`,
`SidebarCollapsible`, `SidebarSeparator`, `SidebarFooter`, `SidebarUser`,
`SidebarTrigger`, `useSidebar`, type `SidebarIcon`.

The application's left navigation: a dark rail (colours from `--sidebar-*`,
widths `--sidebar-w` / `--sidebar-w-collapsed`). On desktop it collapses to
an icon rail (labels in tooltips, badges as dots, collapsibles as flyout
menus); below `md` it is a drawer that closes when an item is chosen. The
search filters items Turkish-aware and without diacritics ("musteri" finds
"Müşteriler", keywords included), highlights the match, hides empty groups
and shows an empty state.

```tsx
<SidebarProvider storageKey="app-sidebar">
  <Sidebar label="Menü">
    <SidebarHeader>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <SidebarBrand logo={<Logo />} title="Bursa Belediyesi" subtitle="Yönetici" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">…</DropdownMenuContent>
      </DropdownMenu>
    </SidebarHeader>
    <SidebarSearch />
    <SidebarContent>
      <SidebarGroup label="İzleme">
        <SidebarItem icon={BugIcon} label="Hatalar" badge={12} keywords={["issue"]} asChild>
          <Link to="/issues" />
        </SidebarItem>
      </SidebarGroup>
      <SidebarCollapsible icon={SettingsIcon} label="Ayarlar">
        <SidebarItem label="Üyeler" asChild>
          <Link to="/settings/members" />
        </SidebarItem>
      </SidebarCollapsible>
    </SidebarContent>
    <SidebarFooter>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <SidebarUser name="Ayşe Yılmaz" description="ayse@kentos.dev" />
        </DropdownMenuTrigger>
        <DropdownMenuContent side="top" align="start">
          …
        </DropdownMenuContent>
      </DropdownMenu>
    </SidebarFooter>
  </Sidebar>
  <SidebarInset>
    <header>
      <SidebarTrigger />…
    </header>
    <main>…</main>
  </SidebarInset>
</SidebarProvider>;
```

| Part                           | Props and behaviour                                                                                                                                                                                                                                                       |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `SidebarProvider`              | `storageKey` (remembers the collapsed rail), `defaultCollapsed`, `collapsed` + `onCollapsedChange` (controlled), `toggleShortcut` (letter with ⌘/Ctrl, default `"b"`, `null` disables), `mobile` (forces drawer or rail). Renders the flex frame and a `TooltipProvider`. |
| `Sidebar`                      | `label` (accessible name, drawer title). Sticky `h-svh` rail; pass `className="h-full"` inside a fixed-height container.                                                                                                                                                  |
| `SidebarHeader`                | Top section; adds the drawer's close button on phones.                                                                                                                                                                                                                    |
| `SidebarBrand`                 | `logo`, `title` (string), `subtitle`, `chevron`. A button; use as `DropdownMenuTrigger asChild` child for switches. Icon only on the rail.                                                                                                                                |
| `SidebarSearch`                | `placeholder` (default "Menüde ara"). Enter opens the first match, ↓ moves into the list, Esc clears. On the rail: a button that expands and focuses.                                                                                                                     |
| `SidebarContent`               | `label` (nav name, default "Ana menü"), `emptyText`. Scrolls; ↑ ↓ Home End move between items.                                                                                                                                                                            |
| `SidebarGroup`                 | `label`, `action` (control beside the label), `collapsible`, `defaultOpen`. Divider on the rail; hidden when a search finds nothing in it.                                                                                                                                |
| `SidebarItem`                  | `icon`, `label` (searched), `keywords`, `badge`, `active`, `asChild`. Active when `active` or the element has `aria-current="page"` (TanStack/React Router links set it). Choosing it clears the search and closes the drawer.                                            |
| `SidebarCollapsible`           | `icon`, `label`, `keywords`, `badge`, `defaultOpen`; children are `SidebarItem`s. Opens itself when a child becomes the current page or matches a search.                                                                                                                 |
| `SidebarFooter`, `SidebarUser` | Footer section; user button with `name`, `description`, `src`.                                                                                                                                                                                                            |
| `SidebarTrigger`               | Button for the top bar: collapses on desktop (tooltip with ⌘B), opens the drawer on phones.                                                                                                                                                                               |
| `useSidebar()`                 | `collapsed`, `setCollapsed`, `toggle`, `isMobile`, `responsive` (`mobile` not forced; the rail is then also hidden below md by CSS, so server-rendered pages do not show it on phones before hydration), `openMobile`, `setOpenMobile`, `query`, `setQuery`, `iconOnly`.  |

Rules: every item has an icon at the top level (the rail shows only icons);
labels are short nouns ("Hatalar", not "Hataları görüntüle"); add
`keywords` for synonyms and English terms users may type; at most one level
of nesting.

## Page frame and actions

### `layout/page`

`PageWrapper`, `PageHeader`, `PageBreadcrumb`, `PageActions`, `PageBody`, `PageFooter`,
`PageAction`, `PageActionMenu`, `PageActionToolbar`, `PageActionSeparator`,
`PageActionDesktop`.

The frame of every content page: header (icon tile, title, tagline, meta,
actions), a body that fills the width with density-aware gutters, and an
optional footer of height `--footer-h` (the sidebar footer's height) that can
stay fixed. On phones the actions move into an extended floating button that
opens an `ActionSheet`; it hides while the page scrolls down. When the page
has exactly one `PageAction` (directly or inside fragments), the floating
button is that action: its icon and label, run with one tap, or its link with
`asChild` (`soleAction(actions)` tells which).

In an `AppShell` with `pageHeader="bar"` there is no header by default: the
app bar shows where the page is (see `layout/app-shell`), the title and
description remain for screen readers (`h1` and paragraph, visually hidden;
keep the description plain text and put chips or links in `meta`).
`showHeader` draws the header for one page; `showHeader={false}` hides it in
any shell. Without a header the page opens with a slim row on a thin rule:
on the left the icon (in a small tile) and the title, a 2px accent line under
them sitting on the rule like the current tab, and the meta beside them; on
the right the filters and the actions as a `Toolbar` (`common/toolbar`): the secondary actions in one
frame (`PageAction` a labelled button unless `hideLabel`, `PageActionMenu` a
dropdown, `PageActionToolbar` a group of icon buttons, `PageActionSeparator`
a divider), the primary action (`variant="default"`, passed directly) beside
it as a filled button. On phones the meta and filters open the page and the
actions are the floating button. In bar mode a header drawn with
`showHeader` shows its actions as the same toolbar.

Every action takes `hidden` (left out everywhere, e.g. `hidden={!can("…")}`)
and `disabled` (shown inactive); a disabled `PageActionMenu` disables its
actions in the phone sheet. Hidden actions do not count for the floating
button: none left, no button; one left, the button is that action.

```tsx
<PageWrapper
  icon={BoxesIcon}
  title="Projeler"
  description="Hata ve olay toplayan uygulamalarınız"
  meta={<Badge variant="outline">9</Badge>}
  actions={
    <>
      <PageActionToolbar label="Liste">
        <PageAction icon={RefreshCwIcon} label="Yenile" onClick={refetch} />
        <PageActionSeparator />
        <PageAction
          icon={DownloadIcon}
          label="Dışa aktar"
          description="CSV dosyası olarak indir"
          onClick={exportCsv}
        />
      </PageActionToolbar>
      <PageActionMenu icon={EllipsisIcon} label="Diğer işlemler" hideLabel>
        <PageAction icon={Trash2Icon} label="Seçilenleri sil" variant="destructive" onClick={remove} />
      </PageActionMenu>
      <PageAction icon={PlusIcon} label="Proje oluştur" variant="default" onClick={create} />
    </>
  }
  footer={<Pagination />}
  showFooter
  footerFixed
>
  …
</PageWrapper>;
```

| Part                     | Props and behaviour                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `PageWrapper`            | `icon`, `title`, `description`, `meta`, `breadcrumb` (a `PageBreadcrumb`), `filters` (selects that stay visible on phones: beside the actions on desktop, a scrolling row under the heading on phones), `actions`, `actionsLabel` (FAB and sheet title, default "İşlemler"), `fabIcon`, `showHeader` (default: shown, hidden in bar mode), `footer`, `showFooter` (default `false`: the footer is hidden until enabled), `footerFixed`, `padded` (false for edge-to-edge content), `mobile` (force layout; follows the shell's `mobile` otherwise), `bodyClassName`. Minimum height: viewport minus `--topbar-h`; pass `className="min-h-full"` inside a fixed-height preview. Without `title` no header is drawn. |
| `PageHeader`             | `icon`, `title`, `description`, `meta`, `actions` (desktop only), `children` (tabs or filters under the heading).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `PageBreadcrumb`         | Children are links and the current page; chevrons between them.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `PageBody`, `PageFooter` | Body with `padded`; footer with `fixed` (sticky to the bottom of the scroll container, so it also works in framed previews). Footer lays out its children `justify-between`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `PageAction`             | `icon`, `label`, `description` (sheet only), `variant` (`outline` default; `default` for the page's one primary action, which also goes first in the sheet; `destructive`), `hideLabel` (icon button with tooltip), `asChild` (links), `disabled`, `onClick`, `hidden` (left out everywhere). In the page toolbar a labelled button (icon only with `hideLabel`); the primary one stands beside the frame.                                                                                                                                                                                                                                                                                                         |
| `PageActionMenu`         | `icon`, `label`, `variant`, `hideLabel`, `align`, `disabled` (also disables its actions in the sheet), `hidden`; children are `PageAction`s. Dropdown in the header and the page toolbar, titled group in the sheet.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `PageActionToolbar`      | `label`, `hidden`; children are `PageAction`s (icon buttons) or toolbar controls. Joined toolbar in the header, a group in the page toolbar, titled group in the sheet.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `PageActionSeparator`    | Divider for the surface it is on; in the page toolbar it shows only between two visible actions.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `PageActionDesktop`      | Children appear in the header only (e.g. a search field).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |

Rules: one `variant="default"` action per page; give actions that end up in
the sheet a `description` when the label alone is ambiguous; keep the
footer to one row (pagination, totals, save/cancel).

### `common/action-sheet` — `ActionSheet`, `ActionSheetTrigger`, `ActionSheetContent`, `ActionSheetItem`, `ActionSheetGroup`, `ActionSheetSeparator`, `ActionSheetClose`

Bottom sheet on Radix Dialog. `ActionSheetContent` takes `title` (required),
`description`, `hideTitle`, `cancelLabel` ("Vazgeç"), `showCancel`,
`bodyClassName` (the scrolling area around the children).
`ActionSheetItem` takes `icon`, `label`, `description`, `variant`
(`default | primary | destructive`), `keepOpen`, `asChild`; choosing an item
closes the sheet. Drag the handle down to dismiss (over 28% of the height or
a flick); a short drag springs back. Only `transform` and `opacity` animate
(keyframes `kentos-sheet-*` in `tokens.css`, timing `--duration-sheet`,
`--ease-sheet`); items rise in one after another.

On-screen keyboard (`lib/sheet-viewport`, also used by bottom `Drawer`s):
on touch screens the sheet focuses itself on opening instead of its first
field, so the keyboard does not pop up mid-slide (Android opens it even for
programmatic focus); the user taps the field to type. While the keyboard is
up, `followVisualViewport` sets `data-keyboard`, `--kb-inset` and `--vv-h`
on the sheet: it sits on top of the keyboard, is capped to the visible
height and keeps the focused field in view. Mouse and keyboard users keep
the default focus on the first focusable element.

### `common/fab` — `Fab`, `useHideOnScroll`

`Fab` props: `icon` (default plus), `label`, `extended`, `hidden`, `asChild`
(renders its child, e.g. a router link, as the button). It has no
position; place it with `className`. `useHideOnScroll(ref)` returns true
while the nearest scrolling ancestor (or the window) scrolls down.

### `common/toolbar` — `Toolbar`, `ToolbarButton`, `ToolbarMenu`, `ToolbarGroup`, `ToolbarToggleGroup`, `ToolbarToggleItem`, `ToolbarSeparator`, type `ToolbarTone`

Radix Toolbar: one tab stop, arrow keys move between the controls. By
default the controls share one bordered frame; with `framed={false}` framed
groups and standalone buttons sit side by side (a page's secondary actions
in a frame, the primary one beside it).

```tsx
<Toolbar aria-label="Proje işlemleri" size="md" framed={false}>
  <ToolbarGroup framed>
    <ToolbarButton icon={RefreshCwIcon} label="Yenile" onClick={refetch} />
    <ToolbarSeparator />
    <ToolbarMenu icon={DownloadIcon} label="Dışa aktar" showLabel>
      <DropdownMenuItem onSelect={exportCsv}>CSV dosyası</DropdownMenuItem>
    </ToolbarMenu>
    <ToolbarSeparator />
    <ToolbarButton
      icon={Trash2Icon}
      label="Sil"
      showLabel
      tone="danger"
      hidden={!canDelete}
      disabled={!selection}
      onClick={remove}
    />
  </ToolbarGroup>
  <ToolbarButton icon={PlusIcon} label="Proje oluştur" showLabel tone="primary" onClick={create} />
</Toolbar>;
```

| Part                                       | Props and behaviour                                                                                                                                                                                  |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Toolbar`                                  | `aria-label` (required), `size` (`sm` default: compact controls in content, the height of small buttons; `md`: a page's actions, the height of default buttons), `framed` (default `true`).          |
| `ToolbarButton`                            | `icon`, `label`, `showLabel` (with an icon and no `showLabel` the label is a tooltip), `tone` (`neutral`, `primary`: filled, `danger`: red), `disabled`, `hidden` (not rendered), `asChild` (links). |
| `ToolbarMenu`                              | A button opening a dropdown: `icon`, `label`, `showLabel` (label with a chevron), `tone`, `align`, `disabled`, `hidden`; children are `DropdownMenu` items.                                          |
| `ToolbarGroup`                             | Related controls (`role="group"`, give it an `aria-label`); `framed` draws its own frame in a `framed={false}` toolbar.                                                                              |
| `ToolbarSeparator`                         | A vertical divider. It shows only between two visible controls: leave a control out and no separator is stranded at an edge or doubled.                                                              |
| `ToolbarToggleGroup` / `ToolbarToggleItem` | Exclusive or independent toggles (`icon`, `label`, `showLabel`).                                                                                                                                     |

A toolbar or group with no visible control left draws nothing, so a user
without any of the permissions sees no empty frame. Leave controls out with
`hidden` or by not rendering them; only `hidden` ones count as absent for
the separators when they would otherwise render.

## Content layout

### `ui/card` — `Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardAction`, `CardContent`, `CardFooter`

The basic surface (`card` utility) with `--card-p` padding, which follows
density. Prefer it to hand-written `className="card"` blocks with their own
padding.

```tsx
<Card>
  <CardHeader>
    <CardTitle>Son 24 saat</CardTitle>
    <CardDescription>Projedeki yeni hatalar</CardDescription>
    <CardAction>
      <Button variant="ghost" size="sm">
        Tümü
      </Button>
    </CardAction>
  </CardHeader>
  <CardContent>…</CardContent>
  <CardFooter divider>
    <Button variant="outline" size="sm">
      Tümünü gör
    </Button>
  </CardFooter>
</Card>;
```

| Part          | Props                                                                                  |
| ------------- | -------------------------------------------------------------------------------------- |
| `Card`        | `tone` (`default`, `muted`, `brand`), `interactive` (hover/focus for links), `asChild` |
| `CardHeader`  | `divider` (rule below; use before lists and tables); grid with `CardAction` top right  |
| `CardTitle`   | `h3`; `asChild` for another heading level                                              |
| `CardContent` | `flush` (no side padding: tables, row lists that pad themselves with `px-(--card-p)`)  |
| `CardFooter`  | `divider` (rule above)                                                                 |

A whole-card link: `<Card asChild interactive><Link …>…</Link></Card>`.

### `ui/accordion` — `Accordion`, `AccordionItem`, `AccordionTrigger`, `AccordionContent`

Radix Accordion. `type="single"` (with `collapsible` to allow closing all) or
`type="multiple"`; `variant`: `plain` (rules between items), `contained`
(one card), `separated` (a card per item). `AccordionTrigger` takes `icon`,
`description` (a line under the title) and `aside` (badge, count). The
content's height animates (`kentos-accordion-*` keyframes; off with reduced
motion).

```tsx
<Accordion type="single" collapsible variant="contained" defaultValue="keys">
  <AccordionItem value="keys">
    <AccordionTrigger icon={KeyRoundIcon} description="DSN ve ingest anahtarları">
      Anahtarlar
    </AccordionTrigger>
    <AccordionContent>…</AccordionContent>
  </AccordionItem>
</Accordion>;
```

### `common/description-list` — `DescriptionList`, `DescriptionItem`

Label–value pairs in a `<dl>`. Empty values render a dash (read as "Yok").

| Prop (`DescriptionList`) | Notes                                                                                                                    |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------ |
| `layout`                 | `rows` (label column + value; stacks on phones), `inline` (value right-aligned: side panels), `grid` (label above value) |
| `divided`                | rules between rows (`rows`, `inline`)                                                                                    |
| `columns`                | `grid`: 2, 3 or 4 from `sm` (phones: 1 or 2)                                                                             |
| `labelWidth`             | `rows`: label column width, default `10rem`                                                                              |

`DescriptionItem`: `label` (required), children (the value), `hint` (muted
line under the value), `mono` (keys, hashes, URLs).

```tsx
<DescriptionList layout="rows" divided>
  <DescriptionItem label="Proje">e-Belediye</DescriptionItem>
  <DescriptionItem label="DSN" mono>
    {dsn}
  </DescriptionItem>
</DescriptionList>;
```

### `common/timeline` — `Timeline`, `TimelineItem`

Events along a vertical line (`<ol>`). `Timeline compact` uses small dots.
`TimelineItem`: `title` (required), `time` + `dateTime` (a `<time>`),
`icon` (in a circle; compact shows a dot), `tone` (`default`, `brand`,
`success`, `warning`, `danger`, `muted`), `pending` (hollow marker, dashed
line), children (details under the title).

```tsx
<Timeline>
  <TimelineItem icon={BugIcon} tone="danger" title="Hata ilk kez görüldü" time="3 gün önce" dateTime={iso}>
    TimeoutException, OdemeServisi.Tahsil
  </TimelineItem>
  <TimelineItem tone="muted" pending title="Sürümde doğrulanacak" />
</Timeline>;
```

## Basics

Small parts reused across lists, filter bars and wizards. Showcase page:
"Temel parçalar".

### `common/relative-time` — `RelativeTime`, `useNow`

`RelativeTime` renders `formatRelative` ("az önce", "5 dk önce", then a
date) in a `<time dateTime>` and keeps it current: every instance shares
one ticker (15 s, only while the tab is visible). Props: `date` (Date,
ISO string or ms), `live` (default true; false freezes it), `tooltip`
(default true: the exact date and time on hover; false puts it in `title`).
The first render shows the absolute date so server and client agree.
`useNow(live)` exposes the shared clock.

### `common/filter-chip` — `FilterChip`, `FilterChipGroup`, `FilterChipItem`

Rounded toggles above a list. `FilterChipGroup` is a Radix ToggleGroup
(`type="multiple" | "single"`, one tab stop, arrow keys); `FilterChipItem`
takes `value`, `icon`, `count`. A standalone `FilterChip` is a toggle
button (`selected`, `aria-pressed`); with `menu` it shows a caret and is a
dropdown trigger (`selected` tints it). Selected chips use the accent and
swap the icon for a check.

### `common/tag-input` — `TagInput`

Free-text tags in one field (`value`, `onValueChange`). Enter or a comma
adds (also when the comma arrives as text from a phone keyboard); a pasted
list split on commas, semicolons or new lines adds each item; Backspace in
an empty field selects the last tag, a second one removes it. Duplicates
(Turkish case-insensitive) are skipped. `validate` returns an error sentence
to reject a tag (shown under the field, the text stays to be fixed);
`normalize` cleans tags (default trim); `max` hides the field when reached.
Tags are `Badge`s with a remove button (`removeLabel`). For a known list of
options use `MultiSelect`; a single removable label is
`<Badge onRemove>`.

### `common/stepper` — `Stepper`, `Step`

`Stepper` takes `current` (earlier steps are complete), `orientation`
(`horizontal | vertical`) and `label`. `Step` takes `title`,
`description`, `state` (`complete | current | upcoming | error`, overriding
the derived one), `href` or `onClick` (a link or button, e.g. back to a
finished step) and, in vertical steppers, children shown under the current
step. The current step has `aria-current="step"`; each step announces its
state. On phones a horizontal stepper keeps only the numbered circles and
writes "Adım 2/4: …" underneath.

### `common/tree-view` — `TreeView`, `TreeNode`

WAI-ARIA tree from `nodes` (`id`, `label`, `text` for type-ahead, `icon`,
`aside`, `children`, `hasChildren` for branches loaded on demand,
`disabled`). Expanded and selected are controlled (`expanded` +
`onExpandedChange`, `selected` + `onSelect`) or not (`defaultExpanded`,
`defaultSelected`). One tab stop; Up/Down, Right (open, then enter), Left
(close, then parent), Home/End, `*` (open all siblings), type-ahead,
Enter/Space to select. Clicking a branch row selects it and toggles it.

## Code and data

Things looked at while debugging. Showcase page: "Kod ve veri". Colours
come from the `--code-*` tokens (light and dark): `--code-bg`,
`--code-gutter`, `--code-line-hl` / `--code-line-hl-border`,
`--code-comment`, `--code-string`, `--code-number`, `--code-keyword`,
`--code-type`.

### `lib/highlight` — `highlightLines`, `languageOf`, `tokenClass`

A small line-based highlighter, not a parser: comments, strings, numbers,
keywords, literals (`true`, `null`, `None`…) and capitalised type names for
`js`, `ts`, `json` (keys apart from values), `csharp`, `python`, `bash`,
`go`, `sql`; `plain` turns it off. Block comments carry across lines.
`languageOf(fileName)` picks the language from an extension. No grammar
library is shipped.

### `common/code-block` — `CodeBlock`

Read-only code. Props: `code`, `language` (default from `filename`),
`filename` or `title` (header), `startLine` (for a slice of a file),
`highlight` (line numbers as shown), `lineNumbers` (default true), `wrap`
(controlled; without it a wrap toggle sits in the header), `copy` (default
true), `maxHeight`, `actions` (extra header buttons). The line-number
gutter stays put while long lines scroll sideways. Without a header the
copy button appears on hover (always on phones).

### `common/json-viewer` — `JsonViewer`

Collapsible JSON-like data. Props: `value`, `defaultExpandDepth` (default
1; 0 all closed, `Infinity` all open), `sortKeys`, `toolbar` (default true:
"Tümünü aç", "Tümünü kapat", copy as JSON), `label`. Collapsed containers
show their key or item count; strings over 160 characters are cut with a
"Tamamını göster" button; bigints are copied as strings.

### `common/stack-trace` — `StackTrace`, `stackTraceText`, types `StackException`, `StackFrame`

Exceptions shaped like Sentry's `exception.values` (cause first, frames
oldest first). `StackFrame`: `function`, `module`, `filename`, `absPath`,
`lineNo`, `colNo`, `inApp`, `context` (`pre`, `line`, `post`), `vars`,
`package`. Application frames are emphasised and badged; runs of library
frames fold into one row until "Tüm kareler" is on (when no frame is in-app
nothing folds). A frame opens to a `CodeBlock` of its context (failing line
highlighted) and a `JsonViewer` of its variables; the first application
frame starts open. Toggles: "En yeni üstte" (`defaultNewestFirst`, default
true), "Tüm kareler", "Ham" (plain text, also what the copy button copies,
built by `stackTraceText`). The raised exception comes first, its causes
after a "Neden olan" divider. `mechanism.handled` shows "İşlenmedi" /
"İşlendi".

### `common/log-viewer` — `LogViewer`, types `LogLine`, `LogLevel`

Virtualised log (`lines`: `id`, `time`, `level` `debug | info | warn |
error | fatal`, `source`, `message`). Props: `height` (default "24rem"),
`follow` (default true), `showSource`, `toolbar`, `emptyText`. Toolbar:
Turkish-aware search that highlights matches and steps through them
(Enter / Shift+Enter, counter announced politely), level chips with counts
(hide or show a level), wrap toggle, copy of the visible lines. Following
the tail: while scrolled to the bottom new lines keep it there (decided
from the scroll position before the lines arrived, so a pending scroll is
not overridden); scrolled up, a button counts new lines and jumps back.
Warnings and errors tint their rows. The scroll area is focusable
(`role="log"`).

### `lib/use-virtual` — `useVirtualizer`

Windowing hook: `count`, `estimate` (row height before measuring),
`overscan`, `scrollRef`. Returns `items` (`index`, `start`, `size`),
`totalSize`, `measure(index)` (callback ref; a ResizeObserver keeps
heights current, so rows may wrap or grow), `scrollToIndex(index, align)`
and `reset()` (forget measurements after the row content changes, e.g. a
filter or wrapping).

## Panels and long lists

Showcase page: "Paneller ve listeler".

### `common/resizable` — `ResizablePanelGroup`, `ResizablePanel`, `ResizableHandle`

Split views without a dependency. `ResizablePanelGroup` takes `direction`
(`horizontal | vertical`), `storageKey` (sizes remembered in localStorage),
`stackOnMobile` (default true: below md the panels stack and handles
disappear) and `onSizesChange`. `ResizablePanel`: `defaultSize` (percent;
panels without one share the rest), `minSize`, `maxSize`, `collapsible`
(a drag past half the minimum, or Enter on a neighbouring handle, collapses
it to `collapsedSize`, default 0; Enter again restores it). Panels grow from
a zero basis in proportion to their size, so handles keep their width.
`ResizableHandle` (`withGrip`, `label`): a 1px line with a wider hit area,
`role="separator"` with `aria-valuenow`; drag it, or focus it and use the
arrow keys (2%, Shift 10%), Home/End (limits) and Enter (collapse); a double
click restores the defaults. Panels and handles must be direct children of
the group, alternating.

### `common/virtual-list` — `VirtualList`, type `VirtualListHandle`

A windowed list on `useVirtualizer` (rows of any height, measured once
rendered). Props: `items`, `renderItem(item, index)`, `getKey`,
`estimateSize` (default 48), `overscan`, `height`, `divided`, `label`,
`empty` (shown when there are no items and nothing loads),
`onEndReached` + `endThreshold` (called once per item count when the last
rows render: load the next page), `loading` + `loadingText` (a spinner row
after the last item), `listRef` (`scrollToIndex(index, align)`). Renders a
`<ul>` with `aria-setsize` / `aria-posinset` on each row.

## Module launcher

Showcase page: "Modül ekranı".

### `common/module-launcher` — `ModuleLauncher`, `ModuleGrid`, `ModuleTile`, `searchModules`, types `LauncherModule`, `LauncherGroup`, `ModuleLinkProps`

The applications a user can open, as a searchable grid of tiles: the home
screen of an installation, or an app switcher in a popover. A
`LauncherModule` has `id`, `name`, `description`, `icon`, `group` (a
`LauncherGroup` id), `keywords` (searched, not shown), `tone` (1–8, a
categorical colour, or any CSS colour; default the group's tone, else
derived from the name), `href` + `external` (new tab, arrow after the
name), `count` + `countLabel` (work waiting: a pill under the description
on cards, a number on the icon on rows), `badge` ("Yeni"), `disabled` and
`note` (one line, e.g. why it is disabled).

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

## Navigation and layout

### `ui/tabs` — `Tabs`, `TabsList`, `TabsTrigger`, `TabsContent`, `TabsBadge`, `TabsNav`, `TabsNavItem`, `tabsListVariants`

Sections of a page. `TabsList` `variant`: `default` (segmented track, short
equal options), `line` (underline with an indicator that slides to the
active tab, page sections) or `pill` (rounded chips, filter-like choices).

```tsx
<Tabs defaultValue="issues">
  <TabsList
    variant="line"
    aria-label="Bölümler"
    action={
      <Button size="icon-sm" variant="ghost" aria-label="Ekle">
        <PlusIcon />
      </Button>
    }
  >
    <TabsTrigger value="issues" icon={BugIcon} badge={12}>
      Hatalar
    </TabsTrigger>
    <TabsTrigger value="ai" icon={BotIcon} badgeVariant="dot">
      Yapay zekâ
    </TabsTrigger>
    <TabsTrigger value="draft" onClose={() => close("draft")}>
      Taslak
    </TabsTrigger>
    <TabsTrigger value="archive" disabled>
      Arşiv
    </TabsTrigger>
  </TabsList>
  <TabsContent value="issues" mount="lazy">
    <IssueList />
  </TabsContent>
</Tabs>;
```

| Part                     | Props and behaviour                                                                                                                                                                                                                                                                                                                                                                                                                              |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `Tabs`                   | Radix root (`value`/`defaultValue`/`onValueChange`, `orientation`). Remembers visited tabs for lazy content.                                                                                                                                                                                                                                                                                                                                     |
| `TabsList`               | `variant`, `fullWidth` (equal widths), `action` (controls after the tabs, outside the scroller), `rowClassName`. A row that does not fit scrolls: the wheel scrolls it sideways until an end (then the page scrolls), touch swipes, edge chevrons appear for mice (`pointer: fine`), the edges fade, and the active tab is scrolled into view on change and resize. Vertical orientation stacks full-width rows (line: marker on the left edge). |
| `TabsTrigger`            | `icon`, `badge` (numbers above 99 show 99+), `badgeVariant` (`default \| primary \| danger \| warning \| success \| dot`), `onClose` (close button; Delete/Backspace closes the focused tab), `closeLabel`, `disabled`. Closing the active tab is the caller's choice of the next one.                                                                                                                                                           |
| `TabsContent`            | `mount`: `active` (default, mounted while selected), `lazy` (from the first visit on, kept hidden so state survives), `eager` (always). Children suspend into `fallback` (a skeleton by default), so `React.lazy` sections need no extra boundary.                                                                                                                                                                                               |
| `TabsNav`, `TabsNavItem` | The same row for links (sections in the URL). `TabsNav`: `label`, `variant` (`line`), `fullWidth`, `action`, `className` (row). `TabsNavItem`: `active`, `disabled`, `icon`, `badge`, `badgeVariant`; with `asChild` wrap a router link and pass the text as `label`.                                                                                                                                                                            |
| `TabsBadge`              | The badge on its own.                                                                                                                                                                                                                                                                                                                                                                                                                            |

Keep the active section in the URL when it should be shareable (TabsNav);
use `Tabs` for state within a card or dialog.

### `ui/breadcrumb` — `Breadcrumb`, `BreadcrumbList`, `BreadcrumbItem`, `BreadcrumbLink`, `BreadcrumbPage`, `BreadcrumbSeparator`, `BreadcrumbEllipsis`

Where a page sits: links to the pages above it, then the current page
(shadcn's breadcrumb). In the app bar use `AppShellBreadcrumb`
(`layout/app-shell`), which shows only the current page on phones.

```tsx
<Breadcrumb>
  <BreadcrumbList>
    <BreadcrumbItem>
      <BreadcrumbLink asChild>
        <Link to="/projeler">Projeler</Link>
      </BreadcrumbLink>
    </BreadcrumbItem>
    <BreadcrumbSeparator />
    <BreadcrumbItem>
      <BreadcrumbPage>e-Belediye</BreadcrumbPage>
    </BreadcrumbItem>
  </BreadcrumbList>
</Breadcrumb>;
```

| Part                  | Props and behaviour                                                                                             |
| --------------------- | --------------------------------------------------------------------------------------------------------------- |
| `Breadcrumb`          | `<nav>`, `aria-label` "Konum" by default.                                                                       |
| `BreadcrumbList`      | `<ol>`, muted `text-sm`; wraps (pass `flex-nowrap` to keep one line; items then truncate).                      |
| `BreadcrumbItem`      | `<li>`; text without a link is a level that has no page.                                                        |
| `BreadcrumbLink`      | A page above; `asChild` for router links. Hover and focus states.                                               |
| `BreadcrumbPage`      | The current page: `aria-current="page"`, not a link, stronger text. Always last.                                |
| `BreadcrumbSeparator` | Presentational `<li>` with a chevron; children replace it.                                                      |
| `BreadcrumbEllipsis`  | Levels left out of a long trail; put it in a `DropdownMenuTrigger` with an `aria-label` listing them in a menu. |

### `ui/collapsible` — `Collapsible`, `CollapsibleTrigger`, `CollapsibleContent`

### `ui/scroll-area` — `ScrollArea`, `ScrollBar`

### `ui/separator` — `Separator` (`orientation="horizontal" | "vertical"`)

### `common/kbd` — `Kbd`

```tsx
<Kbd>⌘K</Kbd>;
```

## Data display

### `common/stat-strip` — `StatStrip`, `Stat`

```tsx
<StatStrip stats={[{ label: "Olay", value: formatCompact(48210), note: "kotanın %48'i" }]} />;
```

A responsive grid of cards (2 → 3 → 4/5/6 columns by count).

### `common/data-table` — `DataTable`, types `DataColumn`, `SortState`, `SortValue`

A plain table for showing records (not a spreadsheet): sortable columns, a
column chooser, pagination, loading/refreshing/empty/error states, row
clicks, and a card list on phones. No table library: columns are plain
objects. The header is a quiet band of labels: a light fill
(`--table-header-bg`), sentence-case `text-xs` labels in the muted colour,
shorter than the rows, a rule under it firmer than the hairlines between
rows; the sorted column turns `text-strong` with its arrow in the accent.
Toolbar, header, cells and footer share one 16px inset, so the search
field, labels and values line up. End-aligned columns (numbers, dates) use
tabular figures and never wrap. The column chooser and the pagination use
ghost buttons; with a single page the pagination shows no navigation.

```tsx
const columns: DataColumn<Project>[] = [
  { id: "name", header: "Proje", value: (p) => p.name, sortable: true, hideable: false, mobile: "title" },
  { id: "events", header: "Olay", value: (p) => p.events, sortable: true, align: "end",
    cell: (p) => formatNumber(p.events) },
  { id: "owner", header: "Sorumlu", value: (p) => p.owner, hidden: true },
];

// In the browser
<DataTable columns={columns} rows={projects} getRowId={(p) => p.id} pageSize={20} pageSizes={[20, 50]}
           defaultSort={{ id: "events", desc: true }} columnsStorageKey="projects-columns" itemLabel="proje" />

// On the server
<DataTable columns={columns} rows={q.data?.rows ?? []} getRowId={(p) => p.id} manual
           sort={sort} onSortChange={(s) => { setSort(s); setPage(1); }}
           loading={q.isPending} refreshing={q.isFetching && !q.isPending}
           pagination={{ page, onPageChange: setPage, pageSize: 20, total: q.data?.total ?? 0 }} />
```

| Prop                                  | Meaning                                                                                                                                                                                                                                                                                     |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `columns`                             | `id`, `header` (also the chooser and phone-card label), `value` (sorting and default cell), `cell`, `sortable`, `align` (`end` for numbers and dates, which also get tabular figures), `width`, `hideable` (default true), `hidden` (hidden by default), `mobile` (see below), `className`. |
| `rows`, `getRowId`, `caption`         | Data, a stable key, the screen-reader caption.                                                                                                                                                                                                                                              |
| `sort`, `defaultSort`, `onSortChange` | Controlled or uncontrolled sort. A header click cycles ascending → descending → the data's order; headers carry `aria-sort`. Browser sorting compares numbers, bigints, dates and Turkish text (numeric-aware).                                                                             |
| `manual`                              | Server mode: the table neither sorts nor pages; it reports choices.                                                                                                                                                                                                                         |
| `pageSize`, `pageSizes`               | Browser paging (resets to page 1 on sort and when the data shrinks).                                                                                                                                                                                                                        |
| `pagination`                          | Server paging: `Pagination` props rendered under the table.                                                                                                                                                                                                                                 |
| `loading`, `refreshing`               | Skeleton rows on first load; dimmed rows and waiting controls while a new page or sort loads.                                                                                                                                                                                               |
| `empty`, `error`                      | Replace the rows / the table.                                                                                                                                                                                                                                                               |
| `columnsStorageKey`                   | Remembers hidden columns in the browser. The chooser keeps at least one column and offers "Varsayılana dön".                                                                                                                                                                                |
| `toolbar`                             | Controls before the column chooser (search, filters).                                                                                                                                                                                                                                       |
| `onRowClick`, `rowClassName`          | Clickable rows (Enter works too).                                                                                                                                                                                                                                                           |
| `mobile`                              | Forces the card layout (`true`) or the table (`false`); by default below md the rows become cards and sorting moves into a select.                                                                                                                                                          |

Phone cards place each column by its `mobile` role: `title` (the card's
heading; default the first column), `subtitle` (a muted line under it),
`trailing` (beside the title: a status badge or a code), `detail` (default:
a labelled line), `actions` (buttons in a row under the card, without a
label; tapping them is not a row click) or `hidden`. A lone icon action
reads best as `trailing` (tapping it is not a row click either). A subtitle
or trailing column with a `value` that is empty for a row is left out of that
card instead of showing a dash. `mobileLayout(columns)` returns the
placement. Without roles a card is a title and labelled details, as before.

### `common/pagination` — `Pagination`, `pageWindow`

`page` (1-based), `onPageChange`, `pageSize`, `pageSizes` +
`onPageSizeChange` (a "20 / sayfa" select), `itemLabel`, `disabled`, and
either `total` (numbered: "21–40 / 245 hata", first/previous, page numbers
with gaps, next/last; on phones "2 / 13") or `hasNextPage` (cursor APIs:
previous/next only). With a single page the navigation is left out (and in
cursor mode the "Sayfa 1" label too). `pageWindow(page, pageCount)` returns
the numbers and gaps shown.

### `common/table` — `theadClass`, `thClass`, `trClass`, `tdClass`

Class strings for native tables, matching `DataTable`: a header band of
sentence-case labels (light fill, muted `text-xs`, a firm rule under it),
16px cell inset, density-driven row height, quiet hover. Numbers:
`text-right tabular whitespace-nowrap`. On phones, render a list instead
of the table (`md:hidden` list + `hidden md:block` table).

### `charts/stacked-bars` — `StackedBars`, `BarLayer`, `Point`

```tsx
<StackedBars
  height={180}
  step={3_600_000}
  layers={[{ key: "accepted", label: "Kabul edilen", color: "var(--primary)", points }]}
/>;
```

`Point = { t: Date; v: number }`; `step` is the bucket width in ms (used for
the axis and the hover label). Colours are CSS colours, preferably tokens.

### `charts/sparkline` — `Sparkline`

`points: Point[]`, optional `label` (accessible text; default "Toplam N"),
`height`. Inherits `currentColor` (`className="text-primary"`).

### `ui/avatar` — `Avatar`, `AvatarImage`, `AvatarFallback`, `AvatarStatusDot`, `AvatarBadge`, `AvatarGroup`, `AvatarGroupCount`

`Avatar` `size`: `xs | sm | default | lg | xl | 2xl` (20–64px); `shape`:
`circle` (people) or `square` (organizations, projects). `AvatarStatusDot`
`status`: `online | away | busy | offline`. `AvatarGroup` overlaps its
children with a ring in the surface colour; `AvatarGroupCount` closes it
with "+N".

### `common/user-avatar` — `UserAvatar`, `UserAvatarGroup`, `avatarTone`, type `AvatarPerson`

```tsx
<UserAvatar name="Ayşe Yılmaz" src={user.avatarUrl} size="lg" status="online" tooltip />
<UserAvatar name="Nilüfer Belediyesi" shape="square" />
<UserAvatarGroup label="Atananlar" people={assignees} max={4} />
```

Without a picture the initials (one letter at `xs`) appear on a soft fill
in one of the eight categorical colours, chosen from the name
(`avatarTone`), so a person keeps their colour everywhere. `tooltip` shows
the name and status on hover. `UserAvatarGroup` shows `max` avatars, folds
the rest into "+N" with their names in its tooltip, and leaves status dots
out (they would be covered).

### `common/copy-button` — `CopyButton`, `SecretValue`, `copyText`

`CopyButton value label?` copies and toasts "Kopyalandı"; `SecretValue value`
shows a key/DSN in a code box with a copy button; `copyText(text, done?)` for
custom triggers.

## Appearance

### `common/appearance-panel` — `AppearancePanel`

The controls for every appearance choice (mode, typeface, code typeface, text
size, density, corners, accent, cards), bound to the appearance store. Place it in a sheet, dialog or
settings page. See [theming.md](theming.md).

## Helpers

### `lib/utils` — `cn(...classes)`

`clsx` + `tailwind-merge`: later classes win over earlier conflicting ones.

### `lib/format` (tr-TR)

| Function                                                     | Example                                             |
| ------------------------------------------------------------ | --------------------------------------------------- |
| `formatNumber(n)`                                            | `12.345`                                            |
| `formatCompact(n)`                                           | `1,2 Mn` (exact below 10.000)                       |
| `formatPercent(ratio)`                                       | `%12,5`                                             |
| `formatBytes(n)`                                             | `1,4 MB`                                            |
| `formatDuration(ms)`                                         | `3 dk 12 sn`                                        |
| `formatDateTime(d)` / `formatDate(d)` / `formatShortDate(d)` | `26 Eylül 2026 14:32:05` / `26 Eyl 2026` / `26 Eyl` |
| `formatTime(d)` / `formatClock(d)`                           | `14:32` / `14:32:05`                                |
| `formatRelative(d, now?)`                                    | `az önce`, `5 dk önce`, `2 gün sonra`               |
| `initials(name)`                                             | `AY`                                                |

Numbers accept `number | bigint` (`Numeric`); dates are `Date`.

The date and time formatters take an optional `{ timeZone }`
(`formatDate(d, { timeZone: "Europe/Istanbul" })`). Without it they use the
runtime's zone, which differs between a server and a browser; server-rendered
applications pass the zone. A calendar day stored as midnight UTC is formatted
with `{ timeZone: "UTC" }`.

### `lib/search`

`foldText(text)` (Turkish lowercase without diacritics, index-preserving),
`matchesQuery(query, label, keywords?)`, `matchRange(text, query)` — for
client-side filters such as the sidebar search.

### `lib/theme`

`useAppearance()`, `setAppearance`, `resetAppearance`, `setTheme`,
`configureAppearance`, `classesOf`, `defaultAppearance` and the types
`Appearance`, `ThemeMode`, `FontChoice`, `Density`, `Radius`, `Accent`,
`Elevation`. See [theming.md](theming.md).
