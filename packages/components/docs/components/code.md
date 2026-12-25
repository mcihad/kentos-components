# Code and data

Things looked at while debugging, the field in which code is written, and two
versions of a text beside each other. Showcase pages: "Kod ve veri", "Kod
düzenleyici" and "Metin karşılaştırma". Colours come from the `--code-*` tokens
(light and dark): `--code-bg`, `--code-gutter`, `--code-line-hl` /
`--code-line-hl-border`, `--code-comment`, `--code-string`, `--code-number`,
`--code-keyword`, `--code-type`.

## `lib/highlight` — `highlightLines`, `highlightLine`, `lineStates`, `languageOf`, `tokenClass`

A small line-based highlighter, not a parser: comments, strings, numbers,
keywords, literals (`true`, `null`, `None`…) and capitalised type names for
`js`, `ts`, `csharp`, `python`, `bash`, `go`, `sql`, `dart`, `java`,
`kotlin`, `rust`; keys apart from values for `json`, `yaml` and `ini`
(`.env`, TOML, nginx too); tags and attributes for `xml`; the first line, the
headers and the JSON body of a message for `http`; `plain` turns it off. Block
comments carry across lines. `languageOf(fileName)` picks the
language from an extension or a name. No grammar library is shipped.

For a text of which only a part is drawn: `lineStates(lines, lang, before)`
says for each line what it begins in (a block comment, the body of a message),
and `highlightLine(line, lang, state)` colours that line alone. Given the
answer for the text as it was before, `lineStates` reads only the lines that
changed.

Types: `Language` (`plain | js | ts | json | csharp | python | bash | go | sql | dart | java | kotlin | rust | yaml | ini | xml | http`), `Token` (`{ kind, text }`), `TokenKind`, `LineState`, `LineStates`.

## `common/code-block` — `CodeBlock`, `CodeText`

Read-only code. Props: `code`, `language` (default from `filename`),
`filename` or `title` (header), `startLine` (for a slice of a file),
`highlight` (line numbers as shown), `marks` (what there is to say about
lines, by the same numbers: see `common/code-mark` below),
`lineNumbers` (default true), `wrap` (controlled; without it a wrap toggle
sits in the header), `copy` (default true), `maxHeight`, `actions` (extra
header buttons). The line-number gutter stays put while long lines scroll
sideways. Wrapped, a line ends at a space, and inside a word only where that
word alone is longer than a line, so that an option of a command never looks
like two words. Without a header the copy button appears on hover (always on
phones). `CodeText` (`text`, `language`, `state`) is one line of code in its
colours, for a view that draws its lines itself.

## `common/code-editor` — `CodeEditor`, type `CodeEditorHandle`

A field in which people write code: a script, a configuration file. It is a
textarea with the colours of `lib/highlight` drawn behind its letters, so
undo, selecting, screen readers and phones work as in every text field.

```tsx
const editor = useRef<CodeEditorHandle>(null);

<Field label="Betik" error={errors.script}>
  <CodeEditor ref={editor} name="script" language="bash" value={script} onValueChange={setScript} marks={findings} />
</Field>
// from a list of findings beside it:
<Button onClick={() => editor.current?.showLine(finding.line)}>…</Button>
```

| Prop                     | Type                        | Notes                                                                                                                                                       |
| ------------------------ | --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `value`, `onValueChange` | `string`, `(value) => void` | the text, with `\n` between its lines                                                                                                                       |
| `language`               | `Language`                  | its colours; "plain" (no colours) by default                                                                                                                |
| `marks`                  | `CodeMark[]`                | what there is to say about lines, see `common/code-mark`. Give an empty list while there is nothing, so that the text does not move when there is something |
| `indent`                 | `number \| "tab"`           | what Tab inserts: so many spaces (2 by default), or a tab                                                                                                   |
| `minRows`, `maxRows`     | `number`                    | it grows with its text from 6 to 24 lines, never over three quarters of the window                                                                          |
| `height`                 | `string`                    | a fixed height instead, such as "24rem", or "100%" of the box around it                                                                                     |
| `lineNumbers`, `copy`    | `boolean`                   | both true by default                                                                                                                                        |
| `ref`                    | `CodeEditorHandle`          | `focus()`; `showLine(line, { focus })` brings a line into sight, in the field and on the page, and puts the caret there                                     |
| the rest                 | the props of a `textarea`   | `name`, `id`, `disabled`, `readOnly`, `required`, `maxLength`, `placeholder`, `aria-*`; `className` and `style` go to the frame                             |

Keys: Tab and Shift+Tab indent the line or every line of the selection, which
stays; Enter begins the next line as far in as this one; Ctrl+Z takes each of
them back in one step. So that nobody is caught in it, Escape gives Tab its
usual meaning for the next press, and closes no dialog, drawer or side panel
around the field that time; screen readers hear this as the description of the
field, and whoever comes with the keyboard sees it in the corner. A field that
is `readOnly` or `disabled` leaves Tab alone.

Lines do not wrap: a long one scrolls sideways under the numbers. Only the
lines in sight are drawn, so a text of 100,000 letters is written without a
delay. For a formula or a query that wraps, has problems underlined in its
lines, or needs completion, use [`CodeField`](design-tools.md); to show code
that nobody changes, `CodeBlock`. Rules: with `grows` on the `Field`,
give the editor `className="max-h-none"`; keep `marks` the same between
renders while nothing about them changes (`useMemo`, or a state).

## `common/code-mark` — `CodeLineMark`, `marksByLine`, `useMarkStop`, `codeMarkLine`

What there is to say about a line, such as the finding of a checker:
`marks={[{ line: 3, tone: "warning", message: "Değişken tırnak içinde değil." }]}`
for a `CodeBlock` or a `CodeEditor`. The number of the line gets the shape and
the colour of the `tone` (`info`, `warning`, `danger`), the line a tint, and
the messages show on hover, with the focus and after a tap. All marks of a box
are one stop of the Tab key, and the arrow keys, Home and End go through them;
a screen reader hears "Satır 3. Uyarı: Değişken tırnak içinde değil." In a
`CodeEditor` a click or Enter goes to the line. A mark of a line that is not
there is left out, and what is selected and copied has none of them. The
findings themselves belong in a list as well, where all of them can be read: a
mark is their place, and as high as its line. A finger reaches it from the
lines beside it too, but not where these have marks of their own.

Types: `CodeMark` (`{ line, tone, message }`), `CodeMarkTone`.

For another view of code: `marksByLine(marks)` sorts them by line, the gravest
first; `CodeLineMark` (`line`, `marks` as `marksByLine` returned them,
`lineNumber`, `onPick`) is the button at the number; `useMarkStop(lines)`
returns the line whose button has `tabIndex={0}` and the handlers of the box
around them; `codeMarkLine` has the classes of the tint.

## `lib/text-edit` — `indentText`, `outdentText`, `breakLine`, `applyTextEdit`, `keepUndoSteps`, `widestColumns`

Edits that a text field does not make by itself, as pure functions of the text
and its selection: `indentText(text, start, end, indent)`,
`outdentText(…)` and `breakLine(text, start, end)` (a new line that begins as
far in) return a `TextEdit` (`from`, `to`, `insert`, `selStart`, `selEnd`), or
null when there is nothing to do. `applyTextEdit(field, edit)` makes it as if
it was typed: the field sends its `input` event, and Ctrl+Z takes it back in
one step.

`keepUndoSteps(field)` is for a textarea with a `value` in which people write
much: without it Chrome takes back one letter at a time, because React writes
the default value of the field at every letter. Call it in an effect and
return what it returns. `widestColumns(lines, tab)` counts the columns that
the widest line of a monospaced text takes.

Types: `TextEdit`, `Indent` (`number | "tab"`).

## `common/text-diff` — `TextDiff`

Two versions of a text line by line: what was added, what was removed, and the
lines around it that stayed.

```tsx
<TextDiff before={old.script} after={script} beforeLabel="Sürüm 4" afterLabel="Sürüm 5" language="bash" />;
```

| Prop                        | Type        | Notes                                                                                 |
| --------------------------- | ----------- | ------------------------------------------------------------------------------------- |
| `before`, `after`           | `string`    | the older and the newer text                                                          |
| `beforeLabel`, `afterLabel` | `ReactNode` | what they are, "Önce" and "Sonra" by default                                          |
| `language`                  | `Language`  | the colours of its letters; "plain" (none) by default                                 |
| `context`                   | `number`    | equal lines in sight above and below a change, 3 by default; `Infinity` folds none    |
| `columns`                   | `1 \| 2`    | one column, or both texts side by side; without it two from 56rem of its own width on |
| `maxHeight`                 | `string`    | the lines scroll inside it, such as "24rem"                                           |

A changed line has a tint, a sign (+ or −) and a word for screen readers
("Eklendi, satır 5:"), and the head sums up: "3 satır eklendi, 1 satır
silindi". Long equal parts fold under "42 satır daha": a press shows them where
they belong, and the focus goes to the first of them. Of thousands of changes
the first are drawn, and a button at the end brings the others. Long lines
wrap. A selection copies the lines without their numbers and signs: in two
columns those of one version, in one column whatever it runs over, so across a
change the removed and the added ones. For a whole version put a `CopyButton`
beside it. Two equal texts say so, and so do line ends that differ (CRLF of
Windows, LF): they show in no line, and a script can fail over them.

For the changed fields of a record use `AuditViewer`, for two photos
`BeforeAfter`.

## `lib/text-diff` — `diffLines`, `diffRows`

`diffLines(before, after)` finds the lines that stayed, with as few changes as
possible, and returns a `LineDiff`: the lines of both texts, the `parts` they
fall into (`DiffPart`: `same`, `beforeFrom`, `beforeTo`, `afterFrom`,
`afterTo`, counted from 0), how many were `added` and `removed`, and the `ends`
of the lines where they differ. A change goes where people would begin it, such
as at the start of a function and not at the end of the one above. The work is
limited: a very long text that was written anew is compared in several goes,
and may show a few changes more than it needs. `diffRows(parts, { context,
columns, opened })` makes the rows to draw, for one column or two, with folds.

Types: `LineDiff`, `DiffPart`, `DiffRow`, `LineEnd` (`"LF" | "CRLF" | "CR" | "mixed"`).

## `common/json-viewer` — `JsonViewer`

Collapsible JSON-like data. Props: `value`, `defaultExpandDepth` (default
1; 0 all closed, `Infinity` all open), `sortKeys`, `toolbar` (default true:
"Tümünü aç", "Tümünü kapat", copy as JSON), `label`. Collapsed containers
show their key or item count; strings over 160 characters are cut with a
"Tamamını göster" button; bigints are copied as strings.

## `common/stack-trace` — `StackTrace`, `stackTraceText`, types `StackException`, `StackFrame`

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

## `common/log-viewer` — `LogViewer`, types `LogLine`, `LogLevel`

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

## `lib/use-virtual` — `useVirtualizer`

Windowing hook: `count`, `estimate` (row height before measuring),
`overscan`, `scrollRef`. Returns `items` (`index`, `start`, `size`),
`totalSize`, `measure(index)` (callback ref; a ResizeObserver keeps
heights current, so rows may wrap or grow), `scrollToIndex(index, align)`
and `reset()` (forget measurements after the row content changes, e.g. a
filter or wrapping).

A row is measured before the browser paints it, and what is on the screen
stays where it is: when a row above turns out higher or lower than `estimate`,
the box scrolls by the difference. A box at its end stays at its end,
`scrollToIndex` holds its row while those around it are measured, and
`reset()` keeps the row at the top. The list is drawn again when half of
`overscan` is used up, not at each step of a scroll.

Type: `VirtualItem` (`{ index, start, size }`).

## `lib/use-scrolls` — `useScrolls`, `overflows`

Whether a box's content overflows it. A scrollable region must take focus
for a keyboard to scroll it (WCAG 2.1.1), but a box that fits should not be a
tab stop: `CodeBlock`, Markdown tables, the Markdown editor preview and
`ScrollArea` use it. With `"x"` only the width counts, as for `Toolbar`, whose
box scrolls sideways alone.

```tsx
const { ref, scrolls } = useScrolls();
<div ref={ref} tabIndex={scrolls ? 0 : undefined} className="relative overflow-auto">
  …
</div>;
```

A ResizeObserver (on the box and its children) and a MutationObserver keep it
current; it is `false` where ResizeObserver is missing. `overflows(el)` is the
test itself (1px of rounding allowed).

## `common/qr-code` — `QrCode`

A QR code for a phone to read: a link, an authenticator's set-up address
(`otpauth://…`), any text. Props: `value`, `label` (what screen readers
hear — never the value, which may be a secret), `level` (error correction,
`L | M | Q | H`, default `M`), `margin` (quiet zone in modules, default 4,
the standard's), `tooLongLabel` (shown in the code's place when the value
fits no QR code), and the `svg`'s own props. Size it with `className`
(default `size-48`). Always dark modules on a white ground, in either
theme: a code drawn light on dark is not read by every camera. Encoded by
`uqr`, an optional peer dependency: install it in an application that
draws one.

```tsx
<QrCode value={setup.authenticatorUri} label="Kimlik doğrulayıcı kurulum kodu" className="size-44" />;
```

## `lib/qr` — `qrModules`, `qrPath`, type `QrLevel`

What `QrCode` draws, as plain functions: `qrModules(value, level?, margin?)`
is the module grid (`true` is dark, quiet zone included; throws when the
value does not fit), `qrPath(modules)` one SVG path for the dark modules, a
run of neighbours as one rectangle. The only place `uqr` is imported.
