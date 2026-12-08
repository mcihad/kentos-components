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

| Part          | Props                                                                                  |
| ------------- | -------------------------------------------------------------------------------------- |
| `Card`        | `tone` (`default`, `muted`, `brand`), `interactive` (hover/focus for links), `asChild` |
| `CardHeader`  | `divider` (rule below; use before lists and tables); grid with `CardAction` top right  |
| `CardTitle`   | `h3`; `asChild` for another heading level                                              |
| `CardContent` | `flush` (no side padding: tables, row lists that pad themselves with `px-(--card-p)`)  |
| `CardFooter`  | `divider` (rule above)                                                                 |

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

## `common/timeline` — `Timeline`, `TimelineItem`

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
