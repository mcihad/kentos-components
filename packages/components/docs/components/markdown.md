# Markdown

Reports, guides and notes written in Markdown. Showcase page: "Markdown".
Safe for untrusted text: nothing is rendered as HTML (raw tags show as text),
addresses with another scheme than `http`, `https`, `mailto` or `tel` are
dropped, and only the application's own images load.

## `common/markdown` — `Markdown`, type `MarkdownLink`

Markdown as typeset content: headings, emphasis, links, nested and task
lists, quotes, GitHub alerts (`> [!NOTE]`, `TIP`, `IMPORTANT`, `WARNING`,
`CAUTION`) as Turkish callouts, tables (they scroll inside themselves on
phones) and fenced code as `CodeBlock` (language and file name from the info
line: ` ```ts src/a.ts `).

```tsx
<Markdown source={guide} />
<Markdown source={analysis} variant="compact" headingOffset={2} />
<Markdown
  source={doc}
  renderLink={({ href, children, className }) =>
    /^\/(?![/\\])/.test(href) ? (
      <Link to={href} className={className}>
        {children}
      </Link>
    ) : undefined
  }
/>
```

| Prop            | Behaviour                                                                                                                                       |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `source`        | Markdown text, or blocks from `parseMarkdown`.                                                                                                  |
| `variant`       | `"document"` (default) or `"compact"` for cards, reports and messages: smaller, and code without a frame.                                       |
| `headingOffset` | Added to heading levels so they nest under the page's own.                                                                                      |
| `idPrefix`      | Put before heading ids; set it when a page shows several documents.                                                                             |
| `renderLink`    | Gets `MarkdownLink` (`href`, `title`, `className`, `children`); return the router's link or a plain span, or undefined for the default.         |
| `resolveImage`  | The address to load, or undefined to show a link. Default: same origin only. Allowing other sites tells them who opened the document, and when. |

External links open in a new tab and carry an icon; `#section` links scroll
within the document and move focus there without changing the address (safe
with hash routers; draw your own with `renderLink` for hash routes). Tables
fill short rows up to a limit and take at most 128 columns.

## `common/markdown-viewer` — `MarkdownViewer`

A whole document: header with title and reading time, preview / source
switch, copy button and a table of contents that follows the reading
position. With `onSourceChange` the source view is a `MarkdownEditor`
("Düzenle"), as tall as `maxHeight` (32rem without one).

```tsx
<MarkdownViewer source={guide} filename="kilavuz.md" maxHeight="70dvh" />;
```

| Prop                                                      | Behaviour                                                                                                                  |
| --------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `source`                                                  | The Markdown text.                                                                                                         |
| `onSourceChange`                                          | Makes the source view an editor.                                                                                           |
| `title`, `filename`                                       | Header; the title defaults to the first `#` heading.                                                                       |
| `maxHeight`                                               | Scrolls inside with a progress line; without it the page scrolls and the contents stick.                                   |
| `fill`                                                    | Takes the room of the flex column around it, such as the body of a window, and scrolls inside, without a frame of its own. |
| `toc`, `tocDepth`                                         | Contents (default on, to level 3); shown from two sections up.                                                             |
| `sourceView`, `copy`, `actions`, `emptyText`              | The preview / source switch, the copy button, extra header buttons, the empty text.                                        |
| `headingOffset`, `idPrefix`, `renderLink`, `resolveImage` | As on `Markdown`.                                                                                                          |

Layout follows the viewer's own width (container query): a side column when
wide; otherwise an "İçindekiler" button that opens a menu, or a bottom sheet
on phones. Sticky contents need ancestors without `overflow-hidden` (use
`overflow-clip`).

## `common/markdown-editor` — `MarkdownEditor`, type `MarkdownEditorView`

A Markdown text field: formatting toolbar (undo, headings, bold, italic,
strikethrough, code, lists, quote, alerts, link, image, code block, table,
rule), preview and a status line (line, column, words, characters). ⌘/Ctrl+B,
I, E, K; Enter continues lists and quotes and ends them on an empty item; Tab
and Shift+Tab nest list items and leave the field elsewhere (after Esc,
always). Every command edits the field as typing does, so ⌘Z works.

```tsx
<MarkdownEditor value={text} onValueChange={setText} onSave={save} defaultView="split" />;
```

| Prop                                                      | Behaviour                                                                                             |
| --------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `value`, `defaultValue`, `onValueChange`                  | The text, controlled or not.                                                                          |
| `views`, `defaultView`                                    | `"write"`, `"split"`, `"preview"` (all by default). `"split"` shows only when the editor is wide.     |
| `height`                                                  | CSS height of the whole editor (default `min(28rem, 75dvh)`); the text and the preview scroll inside. |
| `label`, `placeholder`, `emptyText`                       | Field name ("Markdown metni" unless `id` / `aria-labelledby`), placeholder, empty preview.            |
| `onSave`                                                  | ⌘/Ctrl+S in the text.                                                                                 |
| `headingOffset`, `idPrefix`, `renderLink`, `resolveImage` | For the preview, as on `Markdown`.                                                                    |
| other textarea props                                      | `name`, `id`, `required`, `disabled`, `readOnly`, `aria-*` go to the textarea (works inside `Field`). |

Phone: the toolbar scrolls sideways, menus are bottom sheets, text is 16px,
and the preview replaces the text instead of sitting beside it. A narrow
editor on a desktop wraps its toolbar.

Rules: inside a dialog Escape closes the dialog, so there Tab leaves the field
only from a line that is not a list item.

## `lib/markdown-edit` — `toggleMark`, `toggleLines`, `insertLink`, `insertSnippet`, `insertCallout`, `continueList`, `indentList`, `markdownStats`

Types: `MarkdownEdit`, `MarkdownMark`, `MarkdownLineStyle`,
`MarkdownSnippet`, `MarkdownCallout`.

The editor's commands as pure functions: each takes `(text, start, end)` and
returns a `MarkdownEdit` (the `TextEdit` of [`lib/text-edit`](code.md)), or
null from `continueList` / `indentList` when the key should do its usual
thing. Use them to build another toolbar; `applyTextEdit` of `lib/text-edit`
makes the replacement and keeps the field's undo history.

## `lib/markdown` — `parseMarkdown`, `markdownOutline`, `readingMinutes`, `inlineText`, `headingId`, `safeUrl`, `revealHeading`

Types: `MarkdownBlock`, `MarkdownInline`, `MarkdownListItem`,
`MarkdownAlign`, `MarkdownAlert`, `MarkdownHeading`.

`parseMarkdown(text)` returns blocks as plain objects, with unique heading
ids; `markdownOutline(blocks, maxLevel = 3)` lists the headings;
`readingMinutes(blocks)` counts 200 words a minute; `inlineText(nodes)` is
the visible text; `headingId(text)` makes an anchor ("İmar planı" →
`imar-planı`); `safeUrl(url)` returns the address or undefined;
`revealHeading(element)` scrolls it into view (inside
`[data-markdown-scroll]` if there is one).

Not supported: raw HTML (only `<br>` and comments are understood), footnotes,
and rare corners of CommonMark. For those, use a full parser in the
application.
