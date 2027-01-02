# Content layout

## `ui/card` — `Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardAction`, `CardContent`, `CardFooter`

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

| Part          | Props                                                                                                                                                                                                  |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `Card`        | `tone` (`default`, `muted`, `brand`), `interactive` (hover/focus for links), `asChild`                                                                                                                 |
| `CardHeader`  | `divider` (rule below; use before lists and tables); grid with `CardAction` top right                                                                                                                  |
| `CardTitle`   | `h3`; `asChild` for another heading level                                                                                                                                                              |
| `CardContent` | `flush` (no side padding: tables, row lists that pad themselves with `px-(--card-p)`; around a `RecordList`, a `DataTable` or an `EntryTable` none above and below either, and its corners stay round) |
| `CardFooter`  | `divider` (rule above)                                                                                                                                                                                 |

A small control in the `CardAction` (`size="sm"`, `icon-sm`, a badge) stands
level with the title and adds no height, so the cards of a row line up whether
they have one or not. In a narrow card (its header has less than 28rem inside)
the action stands beside the title only, and the description takes the whole
width below them. The header goes by the width that the card is given: a card
with all three that would be as wide as its content needs one, such as
`w-full max-w-md` or `flex-1`.

A whole-card link: `<Card asChild interactive><Link …>…</Link></Card>`.

## `ui/accordion` — `Accordion`, `AccordionItem`, `AccordionTrigger`, `AccordionContent`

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

## `common/description-list` — `DescriptionList`, `DescriptionItem`

Label–value pairs in a `<dl>`. Empty values render a dash (read as "Yok").

| Prop (`DescriptionList`) | Notes                                                                                                                                                                                                                                                                                            |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `layout`                 | `rows` (label column + value; the value under its label where it has less than 14rem, as on phones), `inline` (value right-aligned: side panels), `grid` (label above value), `record` (the dozens of facts of one record: rows of label and value between hairlines, several beside each other) |
| `divided`                | rules between rows (`rows`, `inline`; a `record` always has them)                                                                                                                                                                                                                                |
| `columns`                | `grid`, `record`: at most 2, 3 or 4, as many as fit in the list (`grid`: 8rem each, 12rem each with 2; `record`: 19rem each, and in a list under 28rem two with the label above the value)                                                                                                       |
| `labelWidth`             | `rows`, `record`: label column width, default `10rem`, and in a `record` up to `12.5rem` where its columns are wide                                                                                                                                                                              |

`DescriptionItem`: `label` (required), children (the value), `hint` (muted
line under the value), `mono` (keys, hashes, URLs), `action` (a small button
that belongs to the label, such as its chart; in a `record` these stand in one
line at the end of the label column), `chip` (an `inline` chip that belongs to
the value, such as the law behind it: it stays on the line of the value, is only
its icon where the value leaves too little room, and is gone where not even that
fits, so it never cuts a number or a word), `unbroken` (an amount stays in one
piece: in an `inline` row that is too narrow the label wraps before it).
`span="full"` gives a text of several lines a whole row of a `record` or a `grid`, and `span="narrow"` does so only where
two facts of a `record` stand beside each other on a phone, such as for a number with
a button. The `className` of a `record` goes to the box around its `dl`, by whose
width the columns go.

Every row of a `record` ends at the end of the list. So it takes fewer columns than
it has room for where that fills its rows, such as three for nine facts, and what the
last row still leaves goes to its last facts. Nobody has to count them. A fact with a
whole row to itself does not count, and those after it first fill the row above it. A
screen reader reads the facts in the order of the code: where that matters, let the fact
with its own row be the last one.

```tsx
<DescriptionList layout="rows" divided>
  <DescriptionItem label="Proje">e-Belediye</DescriptionItem>
  <DescriptionItem label="DSN" mono>
    {dsn}
  </DescriptionItem>
</DescriptionList>;

// The page of a record: 3 columns on a laptop, 4 on a wide screen, 2 on a phone
<DescriptionList layout="record" columns={4}>
  <DescriptionItem label="Yapı tipi" action={<ChartButton field="structureKind" />}>
    Betonarme
  </DescriptionItem>
  <DescriptionItem label="Açıklama" span="full">
    {note}
  </DescriptionItem>
</DescriptionList>;
```

## `common/inline-edit` — `InlineEdit`, `checkInlineEdit`, `saveInlineEdit`, `inlineEditKeyAction`, type `InlineEditCheck`

A value you change in place, for detail pages: put it inside a
`DescriptionItem`. View mode shows the value (muted "Boş" when empty) and a
pencil named "{label} düzenle"; the pencil opens an input (a textarea with
`multiline`) with save (✓) and cancel (×) buttons. Enter saves (Ctrl/⌘+Enter
when `multiline`), Escape cancels, leaving the text unchanged just closes.
`onSave` may return a promise: the ✓ button spins and the field waits; if it
rejects the field stays open with "Kaydedilemedi. Yeniden deneyin." and
focus returns to it; on success it closes and focus returns to the pencil.

```tsx
<DescriptionItem label="Telefon">
  <InlineEdit
    label="Telefon"
    type="tel"
    value={phone}
    onSave={async (next) => {
      await api.savePhone(next);
      setPhone(next);
    }}
    validate={(v) =>
      /^\d{10,11}$/.test(v.replace(/\s/g, "")) ? null : "Geçerli bir telefon numarası yazın."
    }
  />
</DescriptionItem>;
```

| Prop                                                 | Type                                      | Notes                                                                                  |
| ---------------------------------------------------- | ----------------------------------------- | -------------------------------------------------------------------------------------- |
| `label`                                              | `string`                                  | required; names the pencil and the field                                               |
| `value`, `defaultValue`                              | `string`                                  | the saved value; leave `value` out and the component keeps it                          |
| `onSave`                                             | `(value) => unknown`                      | required; gets the trimmed text; a promise makes the field wait                        |
| `validate`                                           | `(value) => string \| null`               | a sentence refuses the (trimmed) value; shown under the field                          |
| `editing`, `defaultEditing`, `onEditingChange`       | `boolean`, `boolean`, `(editing) => void` | controlled or uncontrolled edit mode; `defaultEditing` opens it without stealing focus |
| `multiline`, `rows`                                  | `boolean`, `number`                       | textarea, 2 lines to start, grows to 8                                                 |
| `type`, `inputMode`, `maxLength`, `placeholder`      | native                                    | for the input                                                                          |
| `display`, `emptyText`, `readOnly`                   | `ReactNode`, `string`, `boolean`          | what the view shows instead of the raw text; "Boş"; no pencil                          |
| `editLabel`, `saveLabel`, `cancelLabel`, `errorText` | `(label) => string`, `string` …           | "{label} düzenle", "Kaydet", "Vazgeç", "Kaydedilemedi. Yeniden deneyin."               |

Helpers (pure, tested): `checkInlineEdit(draft, value, validate)` returns an
`InlineEditCheck` (`unchanged`, `invalid` with `message`, or `ready` with the
trimmed `value`); `saveInlineEdit(value, onSave)` resolves `true` or `false`
when `onSave` threw or rejected; `inlineEditKeyAction(event, multiline)`
returns `"save"`, `"cancel"` or `null`.

Phones: the pencil is always visible (a mouse sees it on hover or focus) and
has a 40px hit area; ✓ and × are 40px, beside a single-line field and under a
multi-line one. Rules: refuse bad input with `validate`, not by rejecting
`onSave` (a rejection always reads "Kaydedilemedi"); there is no save on
blur, so a tap on ✓ is the only way to commit; for a whole form use
`Field` and a save button instead.

## `common/timeline` — `Timeline`, `TimelineItem`, `TimelineTone`

Events along a vertical line (`<ol>`). `Timeline compact` uses small dots.
`TimelineItem`: `title` (required), `time` (text or a `RelativeTime`; with
`dateTime` it is wrapped in a `<time>`, without one in a plain `span`),
`icon` (in a circle; compact shows a dot), `tone` (`TimelineTone`: `default`,
`brand`, `info`, `success`, `warning`, `danger`, `muted`), `pending` (hollow
marker, dashed line), children (details under the title). For a record's
history by day, with actors and comments, use `ActivityFeed`.

```tsx
<Timeline>
  <TimelineItem icon={BugIcon} tone="danger" title="Hata ilk kez görüldü" time="3 gün önce" dateTime={iso}>
    TimeoutException, OdemeServisi.Tahsil
  </TimelineItem>
  <TimelineItem tone="muted" pending title="Sürümde doğrulanacak" />
</Timeline>;
```

## `common/line-stops` — `LineStops`, `LineStop`

What a line passes from its beginning to its end, drawn as the plan of a tram line
draws its stops: the manholes of a sewer, the points of a road. It stands beside the
`MapView` that shows the same line, in the same colour, and says what the map has no
room for.

```tsx
<LineStops aria-label="Hattın bacaları" color="amber" direction="known">
  <LineStop title="KB3" note="Yunus Emre Caddesi" value="1.283,41" next="20,1 m" full />
  <LineStop title="KB4" value="1.283,12" next="3 baca, 140 m" broken />
  <LineStop title="KB9" value="1.282,07" full />
</LineStops>;
```

`LineStops` is an `<ol>`: `color` is a name of [`lib/tag-color`](feedback.md),
without it the primary colour, and `direction` puts an arrow before each next stop,
filled where the way is `known` and hollow where it is `assumed`, as on the map.
Arrows and discs are only drawn. A screen reader hears the stops in their order, so
say in words beside the list whether the way is only assumed, and in the `note` of a
stop what stands there.

| Prop (`LineStop`) | Notes                                                                                                                                 |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `title`           | required; its name                                                                                                                    |
| `note`            | a few quiet words after the name, such as what stands there                                                                           |
| `value`           | at the end of the row, such as its height                                                                                             |
| `full`            | something stands at the stop: a full disc instead of a ring                                                                           |
| `next`            | what lies before the next stop, such as the distance; the last one has none                                                           |
| `broken`          | stops are left out before the next one: a broken line, and `next` says how many                                                       |
| `action`          | a small button (`size="icon-xs"`) with an `aria-label`; a mouse sees it in place of the `value`, on a touch screen it stands after it |

## `common/approval-flow` — `ApprovalFlow`, `currentApprovalStep`, types `ApprovalStep`, `ApprovalStatus`, `ApprovalFlowLabels`

The paraf and imza order of a document (EBYS): approved steps (green, with
an e-signature mark), the pending desk (brand ring and its `actions`),
waiting, returned or rejected (amber / red, the `note` shown as "Gerekçe"),
skipped. A step shows its role, `kind` (paraf / imza), the person,
"Vekâleten: …" (`onBehalfOf`), the status and time.

| Prop          | Notes                                                                                                               |
| ------------- | ------------------------------------------------------------------------------------------------------------------- |
| `steps`       | `ApprovalStep[]`: `{ id, role, person?, onBehalfOf?, kind?, status, time?, signature?, note?, actions? }`           |
| `orientation` | `"auto"` (default): a column, a row once the component itself is 48rem wide; `"vertical"`, `"horizontal"` (scrolls) |
| `formatTime`  | "3 Ara 2026 14:20" by default                                                                                       |
| `labels`      | `Partial<ApprovalFlowLabels>`: status, kind and signature texts                                                     |

```tsx
<ApprovalFlow
  steps={[
    {
      id: "sef",
      role: "Ruhsat Şefi",
      person: { name: "Ayşe Demir" },
      kind: "paraf",
      status: "approved",
      time,
      signature: "e-imza",
    },
    {
      id: "mudur",
      role: "İmar Müdürü",
      person: { name: "Can Öztürk" },
      kind: "imza",
      status: "pending",
      actions: <Button size="sm">İmzala</Button>,
    },
    { id: "bsk", role: "Başkan Yardımcısı", kind: "imza", status: "waiting" },
  ]}
/>;
```

`currentApprovalStep(steps)` is the first pending step. Rules: `actions`
show only on the pending step — pass them only to the person whose desk it
is; the record's full history belongs in `ActivityFeed`.

## `common/activity-feed` — `ActivityFeed`, `ActivityFeedProps`, `ActivityItem`, `ActivityActor`, `ActivityAttachment`, `ActivityTone`

The history of one record, on `Timeline`: "Başvuru oluşturuldu", "Ahmet Y.
belgeyi onayladı", a comment with its files. Items are grouped by local day
("Bugün", "Dün", then the date; `groupByDay` of `lib/date`, the grouping of
`NotificationList` too), newest first. Each shows the actor's avatar and
name, a tone icon, the `RelativeTime` (the exact date appears on hover and
keyboard focus; needs a `TooltipProvider` like `RelativeTime`), the comment as
a quoted card and attachments as file chips.

```tsx
<ActivityFeed
  items={[
    {
      id: "1",
      actor: { name: "Ahmet Yıldız" },
      action: "belgeyi onayladı",
      tone: "success",
      time: new Date(),
    },
    {
      id: "2",
      actor: { name: "Zeynep Kaya" },
      action: "yorum ekledi",
      time: new Date(Date.now() - 3_600_000),
      body: "Tapu fotokopisi eksik görünüyor.",
      attachments: [{ name: "tapu-fotokopisi.pdf" }],
    },
    { id: "3", action: "Başvuru oluşturuldu", time: new Date(Date.now() - 86_400_000) }, // no actor: a system event
  ]}
  initialCount={7}
  onAttachmentClick={(file) => download(file)}
  composer={<CommentForm />}
/>;
```

| `ActivityItem` field | Type / values                                                      | Notes                                                                                             |
| -------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------- |
| `id`                 | `string`                                                           | unique; keys the row                                                                              |
| `actor`              | `ActivityActor`: `{ name, src? }`                                  | avatar (picture or initials) and bold name; leave out for events nobody did                       |
| `action`             | `ReactNode`                                                        | after the name: "belgeyi onayladı"; alone for a system event                                      |
| `time`               | `Date`                                                             | grouped and shown as a relative time                                                              |
| `tone`, `icon`       | `ActivityTone` (`info \| success \| warning \| danger`), component | colours the marker and gives it the tone's icon; `icon` replaces the icon; none shows a plain dot |
| `body`               | `ReactNode`                                                        | a comment, as a quote card (a string keeps its line breaks)                                       |
| `attachments`        | `ActivityAttachment[]`: `{ name, href? }`                          | chips: a link with `href`, a button when `onAttachmentClick` is given, else plain text            |

| `ActivityFeedProps`              | Notes                                                                                                                                                                 |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `items`                          | any order                                                                                                                                                             |
| `initialCount`                   | shows that many items across days and a "Daha fazla göster (N)" button (`showMoreLabel(hidden)`) for the rest; it shows all and moves the focus to the first new item |
| `onAttachmentClick`              | `(attachment, item) => void` for chips without `href`                                                                                                                 |
| `composer`                       | `ReactNode` at the end, below a rule: your own comment form; stays while loading and when empty                                                                       |
| `loading`                        | skeletons shaped like the feed (announced with `loadingLabel`)                                                                                                        |
| `emptyTitle`, `emptyDescription` | "Henüz hareket yok" / "Kayıtla ilgili işlemler ve notlar burada görünür."                                                                                             |
| `todayLabel`, `yesterdayLabel`   | "Bugün" / "Dün"; older days read as `formatDay`                                                                                                                       |

Phones: the day headings are small rules with a label, the show-more button
and the file chips are 40px tall (chip names truncate), the time wraps under a
long sentence. Rules: the feed does not write or send comments (the
application owns the form and the data: pass newest items in as they arrive);
the date headings come from the clock, so test with times relative to now; keep
`action` short, long text belongs in `body`. Every time is a tab stop (the exact
date shows on focus), so a long feed adds many: shorten it with `initialCount`.
The day headings are `h3`.
