# Code and data

Things looked at while debugging. Showcase page: "Kod ve veri". Colours
come from the `--code-*` tokens (light and dark): `--code-bg`,
`--code-gutter`, `--code-line-hl` / `--code-line-hl-border`,
`--code-comment`, `--code-string`, `--code-number`, `--code-keyword`,
`--code-type`.

## `lib/highlight` — `highlightLines`, `languageOf`, `tokenClass`

A small line-based highlighter, not a parser: comments, strings, numbers,
keywords, literals (`true`, `null`, `None`…) and capitalised type names for
`js`, `ts`, `csharp`, `python`, `bash`, `go`, `sql`, `dart`, `java`,
`kotlin`, `rust`; keys apart from values for `json`, `yaml` and `ini`
(`.env`, TOML, nginx too); tags and attributes for `xml`; the first line, the
headers and the JSON body of a message for `http`; `plain` turns it off. Block
comments carry across lines. `languageOf(fileName)` picks the
language from an extension or a name. No grammar library is shipped.

Types: `Language` (`plain | js | ts | json | csharp | python | bash | go | sql | dart | java | kotlin | rust | yaml | ini | xml | http`), `Token` (`{ kind, text }`), `TokenKind`.

## `common/code-block` — `CodeBlock`

Read-only code. Props: `code`, `language` (default from `filename`),
`filename` or `title` (header), `startLine` (for a slice of a file),
`highlight` (line numbers as shown), `lineNumbers` (default true), `wrap`
(controlled; without it a wrap toggle sits in the header), `copy` (default
true), `maxHeight`, `actions` (extra header buttons). The line-number
gutter stays put while long lines scroll sideways. Without a header the
copy button appears on hover (always on phones).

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
<div ref={ref} tabIndex={scrolls ? 0 : undefined} className="overflow-auto">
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
