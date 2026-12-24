# Legal references

Chips that tie a record to the legislation behind it. Showcase page:
"Mevzuat ve KVKK".

## `common/legal-chip` — `LegalChip`, `formatArticles`, `highestSeverity`, types `LegalArticle`, `LegalSeverity`

`LegalChip` shows which legal text and which articles apply to a record
("İmar K. | m. 21, 32 +1"), coloured by importance. A click opens the
details: the heading, a summary, each article's heading, text and a note on
what it means here, "Atfı kopyala" (copies "3194 sayılı İmar Kanunu m. 21,
32, 42") and a link to the full text. Popover on desktop, bottom sheet on
phones (dragging its header down closes it).

| Prop          | Type / values                         | Notes                                                    |
| ------------- | ------------------------------------- | -------------------------------------------------------- |
| `law`         | `string`                              | required; full name, used in the panel and the citation  |
| `articles`    | `LegalArticle[]`                      | `{ article, title?, text?, note?, severity? }`           |
| `label`       | `string`                              | short name on the chip ("DİK"); default `law`            |
| `kind`        | `string`                              | small label above the heading ("Kanun"); "Mevzuat"       |
| `heading`     | `ReactNode`                           | panel heading for the record; `law` then shows below it  |
| `summary`     | `ReactNode`                           | one paragraph under the heading                          |
| `severity`    | `low \| medium \| high \| critical`   | default: the highest of the articles' levels, else `low` |
| `href`        | `string`                              | link to the full text ("Mevzuatı aç")                    |
| `maxArticles` | `number`                              | references on the chip before "+N"; default 2            |
| `details`     | `ReactNode`                           | extra panel sections above the articles                  |
| `open`, …     | `open`, `defaultOpen`, `onOpenChange` | optional control                                         |
| `mobile`      | `boolean`                             | force the sheet (true) or the popover (false)            |
| `inline`      | `boolean`                             | beside a label or a value: only an icon without room     |
| `icon`        | icon component                        | icon of an `inline` chip: `ScaleIcon`, `ShieldUserIcon`  |

Levels: `low` "Düşük" neutral, `medium` "Orta" info, `high` "Yüksek"
warning, `critical` "Kritik" solid danger. A four-bar meter on the chip
repeats the level, so colour is never the only cue. Each article can carry
its own level (shown in the panel); texts are overridable
(`severityLabels`, `articlesLabel`, `copyLabel`, `copiedLabel`,
`linkLabel`, `closeLabel`). `formatArticles(articles, max?)` gives "m. 75,
80 +2" (added and temporary articles: "Ek m. 2", "Geçici m. 3");
`highestSeverity(levels)` the most severe level. The chip's accessible
name is its visible text plus the level.

```tsx
<LegalChip
  law="3194 sayılı İmar Kanunu"
  label="İmar K."
  kind="Kanun"
  heading="Ruhsatsız kat"
  articles={[
    { article: "32", title: "Kanuna ve esaslara aykırı yapılar", text: "…", note: "…", severity: "high" },
    { article: "42", title: "İdari müeyyideler", text: "…", severity: "critical" },
  ]}
  href="https://www.mevzuat.gov.tr/…"
/>;
```

`inline` is for a place beside the label of a field (`action` of `Field`) or
after a value: a low chip that keeps the row of labels in line. On a phone,
in a narrow column of labels (`labels="start"` and `"end"` of a form), after
the label of a check box in a narrow cell, and after a value in a narrow column
of facts (`DescriptionList` with `layout="record"`), it is a bare icon in the
colour of its level, right after the text, so it never leaves its cell. On a
phone the icon has a finger's hit area. A screen reader hears the same name
everywhere. The meter has no room beside the icon, so there the level in
words stands in the panel; use the full chip where people must see the level
before they open it.

Clicks on the chip and inside its panel do not reach a clickable row
(`DataTable` `onRowClick`). Rules: pass the official article text (or the
part that applies), not a paraphrase presented as the law; keep `note` to
what this record needs; one chip per legal text (several chips for several
texts); `critical` only where a sanction or invalidity follows.

## `common/kvkk-chip` — `KvkkChip`, `kvkkArticleTitle`

A personal-data notice (Law No. 6698) as a `LegalChip`: the panel heading
is what to watch out for (`notice`), then the data involved, what to do and
the legal grounds. Chip label "KVKK"; link to the law on mevzuat.gov.tr.

| Prop         | Type / values                | Notes                                                                                          |
| ------------ | ---------------------------- | ---------------------------------------------------------------------------------------------- |
| `notice`     | `ReactNode`                  | required; the situation to watch out for                                                       |
| `basis`      | `(string \| LegalArticle)[]` | required; "5/2-ç", "12" get their headings from the law                                        |
| `categories` | `string[]`                   | personal data categories ("Kimlik", "Sağlık")                                                  |
| `guidance`   | `string[]`                   | what to do or avoid, one sentence each                                                         |
| `severity`   | `LegalSeverity`              | default: the highest level set on `basis` items; else `high` for article 6, `medium` otherwise |
| `href`       | `string \| null`             | the law on mevzuat.gov.tr by default; `null` hides the link                                    |
| labels       | `string`                     | `basisLabel`, `categoriesLabel`, `guidanceLabel`, `kind`, `label`                              |

Other `LegalChip` props (`summary`, `open`, `mobile`, …) pass through.
`kvkkArticleTitle(ref)` returns the heading of an article or of an
article-5 ground ("5/2-ç", "5/2(c)", "m. 10", "12/1" → article 12), or
`undefined` (also for an unknown ground such as "5/2-g"). Article
headings are the law's; the article-5 grounds are VERBİS-style short names.

```tsx
<KvkkChip
  notice="Bu formda T.C. kimlik numarası işleniyor."
  basis={["5/2-ç", "10", "12"]}
  categories={["Kimlik", "İletişim"]}
  guidance={["Ekran görüntüsü almayın.", "Başvuru sahibine aydınlatma metnini gösterin."]}
/>;
```

Rules: place it next to the field, list or action that handles the data
(a form label, an export button), not in the page header; special
categories (health, biometrics, criminal records) cite article 6.
