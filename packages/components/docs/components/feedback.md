# Feedback

## `ui/alert` — `Alert`, `AlertTitle`, `AlertDescription`, `AlertActions`, `AlertDismiss`, `alertVariants`

Inline messages that stay on the page. `variant`: `default | info | success |
warning | destructive`; status variants tint the box with the
`--status-*` tokens. An icon as the first child gets its own column.
`AlertActions` holds buttons under the description; `AlertDismiss`
(`onClick`, `label` "Kapat") puts a close button in the corner. Warning and
destructive alerts use `role="alert"`, the others `role="status"`. With `flush`
an alert reaches from edge to edge at the top of what frames it, such as above
the rows of a table with `flush` in a window, and has only a line below it.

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

## `ui/badge` — `Badge`, `BadgeAnchor`, `badgeVariants`, `formatCount`

Statuses, counts and tags. `variant`: solid `default` (brand) and
`destructive`; soft tones `secondary`, `neutral`, `brand`, `info`, `success`,
`warning`, `danger` (status tokens, readable in every theme); quiet
`outline`, `ghost`, `link`. `size`: `sm | md | lg`; `shape`: `pill | square`
(versions, identifiers). `dot` leads with a dot (`pulse` for live states),
`icon` with an icon, `onRemove` adds a remove button (filter chips, tags);
below `md` and on touch screens a removable badge grows to 36px with a 32px
remove button whose hit area is 40px (it reaches past the chip's edge).
`tagColor` gives it one of the ten colours of tags that people define, in
place of a variant: a colour they chose, not a state (`common/tag-badge`).

A badge is never wider than its container: a text label longer than the room
ends in an ellipsis (an element child is clipped, except in a removable
badge, which does not clip so the remove button's hit area can reach past the
edge: keep its children short). A container that takes its
width from its content (a grid `auto` column, a flex item) still needs
`min-w-0`, or it grows to the label first: on a phone one long department name
then widens the whole page.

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

Type: `BadgeVariant` (the `variant` values).

## `common/tag-badge` — `TagBadge`, `TagList`, types `TagBadgeProps`, `TagListItem`, `TagLinkProps`

Tags that people name and colour themselves, such as "üretim" in red. Built on
`Badge`; what a record is or how it goes ("Taslak", "Çalışıyor") stays a
`Badge` with a `variant`, where the colour has a meaning.

```tsx
<TagBadge name="üretim" color="red" />
<TagBadge name="üretim" color="red" onRemove={() => remove(tag)} />
<TagBadge name="üretim" color="red" renderLink={(props) => <Link to="/etiketler/$id" params={{ id }} {...props} />} />

<TagList tags={server.tags} size="sm" />
<TagList tags={server.tags.map((tag) => ({ ...tag, onClick: () => filterBy(tag) }))} max={3} />
```

| Prop                        | Notes                                                                                        |
| --------------------------- | -------------------------------------------------------------------------------------------- |
| `name`, `color`             | the text, and a `TagColor` (`"gray"` by default)                                             |
| `renderLink`, `onClick`     | make the tag a link or a button; a press anywhere on it counts, and 40px high under a finger |
| `onRemove`, `removeLabel`   | a remove button beside the link, never in it; "üretim etiketini kaldır" by default           |
| `size`, `icon`, `className` | as on `Badge`                                                                                |
| `TagList`: `tags`           | `{ name, color?, icon?, renderLink?, onClick? }[]`; other fields of a record are left alone  |
| `TagList`: `max`            | no more than this many, however much room there is                                           |

A name longer than its place ends in "…" and shows itself whole in a tooltip:
under the mouse, with the focus (the tag is a tab stop only then) and, where a
tap does nothing else, after a tap. A long name widens nothing around the tag.

`TagList` stays in one line and measures itself: the tags that have room, then
"+3" with the names of the others in a tooltip and for screen readers. It takes
the width of its place. Directly in a table cell it asks for the width of all
its tags and, where the table has no room and scrolls sideways, at least for the
first one, up to 8rem of it, and for the counter.
To show every tag, put `TagBadge`s into a `flex flex-wrap gap-1`.

To choose the colour in a form: `TagColorPicker` ([choices.md](choices.md)).

## `lib/tag-color` — `tagColors`, `tagColorNames`, type `TagColor`

The ten colours by name, as an application stores them: `gray`, `red`,
`orange`, `amber`, `green`, `teal`, `blue`, `indigo`, `purple`, `pink`.
`tagColorNames.amber` is "Kehribar"; in an application that is read in another
language `useKitWords()(tagColorNames.amber)`. What they look like are the
tokens `--tag-*` ([tokens.md](../tokens.md)); a dot takes the tone as it is:
`bg-(--tag-amber)`.

## `ui/skeleton` — `Skeleton`

Placeholder block; give it the shape of the content (`h-5 w-1/2`). Prefer
skeletons to spinners for loading lists and pages. It is a veil in the colour of
the text around it, so it shows on the page, on a card, and on a dark bar alike.

## `ui/sonner` — `Toaster`, `tintedToastClassNames`, type `ToastTone`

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
To tint one type for the whole application, such as every error:
`<Toaster toastOptions={{ classNames: { error: tintedToastClassNames.error } }} />`.
The close button, "Bildirimi kapat", is drawn at 20px; its area reaches the
target of a mouse (24px) and of a finger (36px). Screen readers name the list
"Bildirimler".

Toasts stand above everything. The toaster is drawn in a portal at the end of
the body, or inside the element shown full screen, above every layer of the
kit, and a toast takes presses even while a modal dialog turns the rest of the
page off. A press on a toast never closes the dialog, sheet, drawer or popover
below it ([`lib/layers`](helpers.md)).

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

## `common/spinner` — `Spinner`

Rotating indicator (`label` for screen readers, default "Yükleniyor"; `null`
when text beside it says the same); size with `className="size-5"`. In a
button use its `loading` prop.

## `ui/progress` — `Progress`

Radix progress bar for work under way (a level is a `Meter`): `value` and
`max`; `value={null}` sweeps indeterminately. Name it with `aria-label`. The indicator moves with `transform`; colour with
`indicatorClassName`.

## `common/meter` — `Meter`, `meterLevel`, types `MeterLevel`, `MeterTone`

How full something is: an appropriation, a quota, a water tank. A level, not
work under way (that is `Progress`).

```tsx
<Meter
  label="Akaryakıt ödeneği"
  value={spent}
  max={budget}
  levels={[
    { from: 0.8, tone: "warning", label: "Ödeneğin sonuna yaklaşıldı" },
    { from: 1, tone: "danger", label: "Ödenek aşıldı" },
  ]}
/>;
```

| Prop                    | Notes                                                                                                                                                                                                                   |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `value`, `min`, `max`   | a value over `max` fills the bar and is written as it is ("%112")                                                                                                                                                       |
| `levels`                | `{ from, tone, label }[]`, `from` as a part of the whole (0–1); tones `brand`, `success`, `warning`, `danger`. Works downwards too: `from: 0` danger, `0.4` brand. Always give a `label`: colour alone tells too little |
| `valueText`             | the value in words ("640 / 800 m³"); the percentage by default                                                                                                                                                          |
| `target`, `targetLabel` | a mark where the value should be by now                                                                                                                                                                                 |
| `hint`, `size`          | a line under the bar; `sm`, `default`, `lg`                                                                                                                                                                             |
| `layout`                | `stacked`, or `inline`: one line for the cell of a table or a dense row (below)                                                                                                                                         |

`layout="inline"` is the bar and behind it the value, in the colour of its level
and with its icon. The label is for screen readers only, the words of a level
for them and under the pointer; `hint` and the mark of `target` are not drawn.
Every row keeps the same room for the value, enough for "%100" and the icon, so
the bars of a column line up; a longer `valueText` takes its room from the bar.
A column of a table needs `9rem`:

```tsx
{
  id: "memory",
  header: "Bellek",
  value: (server) => server.memory,
  width: "9rem",
  cell: (server) => (
    <Meter layout="inline" label={`${server.name}, Bellek`} value={server.memory} levels={load} />
  ),
}
```

## `common/two-sided-bar` — `TwoSidedBar`

Two amounts that stand against each other on the two sides of a stem, as in the
account of a ledger: debit and credit, what came in and what went out. For a part
of a whole use `Meter`, and for how amounts change over time a chart.

```tsx
{
  id: "sides",
  header: "",
  exportValue: null,
  width: "10rem",
  cell: (account) => (
    <TwoSidedBar className="[--stem-reach:2rem]" start={account.debit} end={account.credit} max={largest} />
  ),
}
```

| Prop                     | Notes                                                                                                                                                                        |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `start`, `end`           | the amounts at the left and at the right of the stem, at least zero. A very small one still shows as a thin line                                                             |
| `max`                    | the amount that fills one side: the largest one of either side in all rows, so the bars can be compared down the column                                                      |
| `label`                  | what the bar says, "Borç 1.200,00, alacak 800,00". Leave it out where both amounts stand beside the bar, as in a table: screen readers then skip it                          |
| `startColor`, `endColor` | those of the same series in a chart beside it. The first and the third hue of `theme.palette` by default, which more readers tell apart than any other two of the first four |

Rules:

- Put it between the columns of its two amounts, so each bar leads to its number.
- `--stem-reach` is how far the stem goes beyond the bar. In a table give it more than
  the padding of the cell: the cell cuts it off, and the stems of the rows meet to one line.

## `common/share-list` — `ShareStrip`, `ShareList`, type `SharePart`

What a whole is made of, drawn as a [`MapView`](maps.md) draws it: the ground of a
park by its surfaces, or its benches and lamps by their number. `ShareStrip` shows it
at a glance as one strip, and `ShareList` gives the numbers in rows. Both take the
same `parts`, in the same order: first by group, and what nobody knows last.

```tsx
<ShareStrip label="Parkın zemini" parts={ground} />
<ShareList title="Zemin" parts={ground} total={area} noteTitle="Adet" valueTitle="Alan" />
```

| Prop                             | Notes                                                                                                                                                                    |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `parts`                          | `{ id, label, value, valueText?, note?, color?, mark?, pattern?, icon?, unknown? }[]`; the look as in [`MapSign`](maps.md), `unknown` for what nobody has named or drawn |
| `label` (strip)                  | what the whole is; screen readers also hear every part with its share                                                                                                    |
| `title` (list)                   | what the rows are, at the head of their column                                                                                                                           |
| `total` (list)                   | the whole, which adds the shares in percent; it may be larger than the sum                                                                                               |
| `noteTitle`, `valueTitle` (list) | what the two numbers are; without `valueTitle` screen readers hear `title`, and without `noteTitle` there is no `note`                                                   |

The bars of a list are as long as their value beside that of the largest part. They and
the `note` go where the list is narrower than `28rem`, and the share stands below the value
where it is narrower than `18rem`, so that the names keep their room. For parts that change
over time, or for more than about a dozen, use a chart.

## `common/states` — `EmptyState`, `ErrorState`, `SuccessState`

```tsx
<EmptyState icon={SearchXIcon} title="Eşleşen hata yok" action={<Button size="sm">Filtreleri temizle</Button>}>
  Aramayı genişletin.
</EmptyState>
<ErrorState title="Hatalar yüklenemedi" message="Sunucuya ulaşılamadı." onRetry={refetch} />
<SuccessState
  title="Başvurunuz alındı"
  reference={{ label: "Takip no", value: "2026-000123" }}
  actions={<Button onClick={reset}>Yeni başvuru</Button>}
>
  Sonucu e-posta ile bildireceğiz.
</SuccessState>
```

`ErrorState` takes a ready `message`; applications map their errors to text.
`title` says what could not be loaded, `message` why; `icon` and `retryLabel`
("Yeniden dene") have defaults.

`SuccessState` closes a flow that finished (the end of a `Wizard`, a payment).
It has `role="status"`; the title is a `string`, the description its children.

| Prop        | Type / values                      | Notes                                                      |
| ----------- | ---------------------------------- | ---------------------------------------------------------- |
| `icon`      | `LucideIcon`                       | default `CircleCheckIcon`, in the success status tokens    |
| `reference` | `{ label: string; value: string }` | a number to keep: mono, tabular, with a `CopyButton`       |
| `copyLabel` | `string`                           | the copy button's accessible name, "Kopyala"               |
| `actions`   | `ReactNode`                        | next steps; stacked full width on phones, a row from `sm`  |
| `autoFocus` | `boolean` (default `false`)        | focuses the title (`tabIndex={-1}`) when the state appears |

Rules: one success state per flow, replacing the form (not beside it); put
long text in `Alert`, not here. A transient result without a next step is a
`toast`. Set `autoFocus` when it replaces the form the user was in (the end of
a `Wizard`): the form's focus is gone with it and a screen reader would not
announce the new content. Leave it off for a state that is part of the page,
so it does not take the focus or scroll.
