# Design surfaces

What stands around a drawing, a form or a report that somebody designs: its
tools, the properties of what is selected, rulers, and the panels that hold
them. The drawing itself is the application's.

Showcase: "Tasarım yüzeyi" in the menu.

## `layout/dock-layout` — `DockLayout`, types `DockPanel`, `DockMoveLabels`

Panels around a work area. A side shows one panel at a time under a row of
tabs, folds to a rail of its icons, and is resized at its edge (pointer, arrow
keys, double click resets). A tab that is dragged to another side takes its panel
there, and the menu of the tab (right click, menu key) does the same without a
drag and puts everything back. Give it the state of `useDock`.

| Prop                       | Type / values                                                       | Notes                                                                       |
| -------------------------- | ------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| `dock`                     | `Dock`                                                              | from `useDock`, which also says on which side each panel stands             |
| `panels`                   | `DockPanel[]`: `id`, `title`, `icon`, `badge`, `actions`, `content` | `content` fills the height; let it scroll by itself                         |
| `label`                    | `string`                                                            | names the rails and the phone bar                                           |
| `status`                   | `ReactNode`                                                         | at the end of the bar along the bottom, whose start opens the bottom panels |
| `foldLabel`, `resizeLabel` | `string`                                                            | "Paneli gizle", "Paneli boyutlandır"                                        |
| `moveLabels`               | `DockMoveLabels`: `left`, `right`, `bottom`, `reset`                | "Sola taşı" …, "Panelleri ilk yerlerine al"                                 |

```tsx
const places = [
  { id: "tools", side: "left" },
  { id: "properties", side: "right" },
] as const;
const dock = useDock({ storageKey: "plan.panels", panels: places, defaultShown: { right: "properties" } });

<DockLayout dock={dock} label="Paneller" panels={[{ id: "tools", title: "Araçlar", icon: ShapesIcon, content: <Toolbox … /> }]}>
  …the drawing…
</DockLayout>;
```

Its own width decides, not the window's: under 900px (`narrowBelow`) the panels
lie over the work area one at a time, without a backdrop, so the drawing can
still be used; under 600px they come from below and a bar at the bottom opens
them. Rules:
give it a height; declare `places` and `defaultShown` outside the component, so
they stay the same between renders.

## `lib/dock` — `useDock`, `readDock`, `showPanel`, `movePanel`, `placesOf`, `foldSide`, `dockSizes`, types `Dock`, `DockPlace`, `DockSide`, `DockState`

The state behind `DockLayout`: `useDock({ panels, defaultShown, storageKey })`
gives `isShown(id)`, `show(id)`, `hide(id)`, `toggle(id)`, `resize(side, size)`,
`move(id, side)` and `reset()`, for the menu and the shortcuts of the
application; its `panels` say where each one stands now. `readDock`, `showPanel`,
`movePanel` and `foldSide` are its pure steps, `placesOf` the panels with the
sides somebody gave them, and `dockSizes` how large a side starts and how small
it may be.

## `common/object-inspector` — `ObjectInspector`, `useInspectorLabel`, `useInspectorCellLabels`, `inspectorCellLabels`, types `InspectorProperty`, `InspectorMarker`, `InspectorCellLabels`, `ObjectInspectorHandle`

The properties of what is selected as names and cells: headings that fold,
favourites first (and not repeated), a search, the alphabetical view, parts of a
property under it, and an explanation below (not on phones).

| `InspectorProperty` | Notes                                                                                                   |
| ------------------- | ------------------------------------------------------------------------------------------------------- |
| `id`, `label`       | `keywords` are searched too                                                                             |
| `group`             | the `id` of one of `groups`                                                                             |
| `editor`            | the cell, a node or a function called only while the row shows: a field of `inspector-fields`, or yours |
| `modified`          | somebody decided the value: its name is written stronger                                                |
| `favorite`          | stands under the first heading                                                                          |
| `description`       | shown below while the row is in use                                                                     |
| `children`          | parts (`Sol`, `Üst`…), opened with a chevron                                                            |
| `marker`            | `InspectorMarker`: a small button at the end, coloured while `active` (the value comes from a formula)  |
| `menu`              | a function that gives the row's `MenuEntry[]`                                                           |

Other props: `groups`, `label`, `header`, `storageKey` (view, width of the names
and folded headings per browser), `foldedAtFirst` (the headings that wait to be
opened wherever there are favourites above them, so there is little to read),
`explainAtFirst`, `emptyText`, and a `ref` with
`focusProperty(id)`, which opens what hides a property and puts the caret into
its cell. `cellLabels` replaces the words of the cells that belong to no single
property ("Karışık", "Kalın", "Sol"), for an application in another language. A
control of your own takes its name from the row with
`aria-labelledby={useInspectorLabel()}`. Tab goes from cell to cell, Ctrl with
the up and down arrows from row to row.

```tsx
<ObjectInspector
  label="Özellikler"
  storageKey="plan.inspector"
  groups={[{ id: "layout", label: "Yerleşim" }]}
  properties={[
    {
      id: "width",
      label: "Genişlik",
      group: "layout",
      modified: width !== undefined,
      editor: () => <InspectorNumber value={width} unit="mm" units={{ cm: 10 }} onValueChange={setWidth} />,
      menu: () => [{ label: "Varsayılana dön", icon: RotateCcwIcon, onSelect: () => setWidth(undefined) }],
    },
  ]}
/>;
```

## `common/inspector-fields` — `InspectorText`, `InspectorNumber`, `InspectorSwitch`, `InspectorSelect`, `InspectorChoice`, `InspectorColor`, `InspectorFont`, `InspectorBorders`, `InspectorPadding`, `InspectorAlign`, `InspectorFlags`, `InspectorWindow`, `InspectorPanelField`

The cells of an `ObjectInspector`: controls without a frame, as high as a small
control (in a `WindowDialogBody` as high as the fields of a form), named by
their row (outside one give `aria-label`). All take `value`
(`undefined` is empty), `onValueChange`, `mixed` ("Karışık": the things selected
differ), `readOnly`, `placeholder`.

| Field                 | Value                 | Notes                                                                                                                       |
| --------------------- | --------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `InspectorText`       | `string`              | written after 150 ms of rest (`delay`, `null` waits), Enter or leaving; `multiline`, `mono`; Escape puts back               |
| `InspectorNumber`     | `number`              | `unit`, `units` (`{ cm: 10 }`), `step`, `min`, `max`, `decimals`; reads "12,5", "210/2", "2 cm"; arrows step, Shift tenfold |
| `InspectorSwitch`     | `boolean`             | a check box                                                                                                                 |
| `InspectorSelect`     | `string`              | `options` (`InspectorOption`), `noneLabel` for having none                                                                  |
| `InspectorChoice`     | `string`              | free text with suggestions; `options` may be a function that gives a promise                                                |
| `InspectorColor`      | `InspectorColorValue` | "#rrggbb" and `opacity`; `noneLabel`, `transparentLabel`, `nullable`, `swatches`                                            |
| `InspectorFont`       | `InspectorFontValue`  | `families`, `fallback` (what holds while it is empty)                                                                       |
| `InspectorBorders`    | `InspectorEdge[]`     | each edge and all of them                                                                                                   |
| `InspectorPadding`    | `InspectorBox`        | the four together or apart; `unit`, `units`                                                                                 |
| `InspectorAlign`      | `InspectorAlignment`  | twelve places in a box                                                                                                      |
| `AlignmentPad`        | `InspectorAlignment`  | the box of `InspectorAlign` alone, for the panel of a toolbar                                                               |
| `InspectorFlags`      | `string[]`            | several of `options`                                                                                                        |
| `InspectorWindow`     | —                     | `text` and `onOpen`: what needs a window                                                                                    |
| `InspectorPanelField` | —                     | the shell of the ones that open a small panel (a sheet on phones): `text`, `leading`, `title`, children                     |

## `lib/inspector` — `inspectorSections`, `searchProperties`, `readCellNumber`, `writeCellNumber`, `FAVORITES`, types `InspectorEntry`, `InspectorGroup`, `InspectorSection`, `InspectorView`

The inspector without its looks: properties under their headings, what a search
leaves of them, and a number as a narrow cell reads and writes it.
`readCellNumber("2 cm", { mm: 1, cm: 10 })` is 20; null when it is no number.

## `common/toolbox` — `Toolbox`, types `ToolboxGroup`, `ToolboxItem`, `ToolboxDrag`

The things that can be put on a drawing. A press arms a tool (`armed`,
`onArmedChange`), so the next press on the drawing puts it there; a double press
or Enter adds it (`onAdd`); with a mouse or a pen it is dragged out of the box
(`onDrag(item, { phase, x, y, altKey })`, in window coordinates, `phase` is
`move`, `end` or `cancel`). Its name follows the pointer, except where `onDrag`
answers `true`: there the drawing shows the tool itself, as large as it will be.
One tab stop, arrow keys walk. `groups` hold items
(`id`, `label`, `icon`, `description`, `keywords`, `disabled`), `query` narrows
them. A tool that has to ask something first brings a `panel`: `(close) => …`,
opened beside it by a press in place of arming it; such a tool can still be
dragged. A `foldable` group begins closed under its heading, for what is rarely
used (`storageKey` remembers which are open, a search looks into all of them); a
group without a `label` has no heading. `layout="list"` puts long names one under
the other, such as the columns of a table; without `onArmedChange` a press arms
nothing.

Phones: a finger scrolls the box, so a tool is armed and then placed. Rules:
never make the drag the only way.

## `common/grid-size-picker` — `GridSizePicker`, type `GridSize`

How large a new table is, pointed at in a picture of it: `onPick({ rows,
columns })`, `label`, `maxRows` and `maxColumns` (8), `start` (what it shows
first), `describe` (the size in words). One tab stop; the arrow keys change the
size, Enter takes it. Put it into the `panel` of a tool or a `ToolbarPanel`.

## `common/ruler` — `Ruler`, `RULER_SIZE`, type `RulerSegment`

A ruler for a drawing at any zoom: `segments` in pixels, each measured from its
own zero (the page, the bands of a report), `length`, `pixelsPerUnit`,
`orientation`, `highlight` (from and to of the thing in hand). Hidden from
screen readers. Place it `sticky` in the box that scrolls; it is `RULER_SIZE`
(20) pixels thick.

## `lib/ruler` — `rulerTicks`, `rulerStep`, type `RulerTick`

The marks of a ruler: a number wherever there is room for one (1, 2, 5, 10, …
units), a middle line, and small ones between.

## `common/template-field` — `TemplateField`, `templateSummary`, types `TemplateToken`, `TemplateFieldHandle`

A text with places in it that are filled in later, as in a form letter: they
stand in it as chips, are walked over and deleted like one letter, and nobody
learns how one is written. `value` is a list of texts and places
(`["Sayın ", { id: "ad" }, ","]`), `token(id)` says what a place is called
(`label`, `title`, `invalid`). Put one in with the `ref`: `insert({ id })` goes to
where the caret is, or was last, with a space before it when it follows a letter.

| Prop                             | Notes                                                                                            |
| -------------------------------- | ------------------------------------------------------------------------------------------------ |
| `label`, `placeholder`           | the accessible name; what belongs into an empty one                                              |
| `multiline`                      | Enter begins a line; otherwise only Shift with it, and Enter calls `onEnter`                     |
| `onEnter`, `onEscape`            | for a text that is edited where it stands                                                        |
| `onTokenPress(id)`               | a press on a place                                                                               |
| `askOn`, `onAsk(caret)`          | a letter such as "[" that asks for a place; open a list at the rectangle and `insert` the choice |
| `bare`                           | without the frame of a field                                                                     |
| `autoFocus`, `readOnly`, `style` | `autoFocus` selects everything                                                                   |

```tsx
const field = useRef<TemplateFieldHandle>(null);
<TemplateField ref={field} label="Metin" value={text} onValueChange={setText} token={(id) => ({ label: names[id] })} />
<Button onClick={() => field.current?.insert({ id: "ad" })}>Ad</Button>
```

It keeps its own history (Ctrl+Z, Ctrl+Y) and takes pasted text without its looks.
`templateSummary(value, token)` is the text in one line.

## `lib/template` — `normalizeTemplate`, `sameTemplate`, `templateText`, `CARET_ROOM`, types `TemplatePart`, `TemplateValue`

The value of a `TemplateField` without a browser: joined, compared, and read out.

## `common/rich-text-editor` — `RichTextEditor`, type `RichTextEditorHandle`

Formatted text as one writes a letter: a toolbar for headings, letters, colours,
alignment, lists, links and a table with its rows and columns, and places that
are filled in later. `value` is the HTML of `lib/rich-text` and nothing else: what
a browser leaves behind and what a paste brings along is read into it. For text
that a page prints; for text that a screen shows, a `MarkdownEditor` is enough.

| Prop                           | Notes                                                                           |
| ------------------------------ | ------------------------------------------------------------------------------- |
| `label`, `placeholder`         | the accessible name; what belongs into an empty one                             |
| `token(id)`, `onTokenPress`    | what a place is called (`label`, `title`, `invalid`); a press on one            |
| `ref`: `insert(id)`, `focus()` | puts a place where the caret is, or was last                                    |
| `tools`                        | what else belongs into the toolbar, such as the menu of the places              |
| `swatches`                     | the ready colours of the letters and of what is behind them                     |
| `paper`                        | on white in the dark theme too: the colours of the letters are chosen for paper |
| `readOnly`, `className`        | without the toolbar; give it a height, and the text scrolls in it               |

```tsx
const editor = useRef<RichTextEditorHandle>(null);
<RichTextEditor ref={editor} label="Yazı" value={html} onValueChange={setHtml} token={(id) => ({ label: names[id] })} paper />
<Button onClick={() => editor.current?.insert("ad")}>Ad</Button>
```

It keeps its own history (Ctrl+Z, Ctrl+Y). Tab goes from cell to cell in a table and
one step inwards in a list.

## `lib/rich-text` — `cleanRichText`, `richTextLetters`, `richTextParts`, `richTextOf`, types `RichTextBlock`, `RichTextPart`

The formatted text without a browser: `p`, `h1`–`h4`, `blockquote`, lists, tables, `hr`,
`b`, `i`, `u`, `s`, `mark`, links, and a `span` for a colour, a size, a font, or a place
(`<span data-token="…"></span>`). `cleanRichText` reads any HTML into that, and its own
text comes back unchanged; `richTextParts` takes a text apart at its places.

## `common/code-field` — `CodeField`, types `CodeProblem`, `CodeCompletion`, `CodeCompletions`, `CodeFieldHandle`

A multi-line field for code: a textarea with the colours of `lib/highlight`
drawn under it, so selecting, undo and phones work as in any field. Props:
`value`, `onValueChange`, `label` (or a `Field` around it), `language`,
`tokenize` (a language the kit does not know: the tokens of each line),
`problems` (`{ start, length, message }`, underlined), `rows`, `lineNumbers`
(each beside the first row of its line, however many rows the line takes),
`invalid`. It grows with its text up to the height of `className` (24rem). Tab
leaves it; Ctrl+] and Ctrl+[ indent. To show code use `CodeBlock`, and for a
script of many lines, with marks at them, [`CodeEditor`](code.md). Keep
`problems` and `tokenize` the same between renders (`useMemo`, or outside the
component): with a new one the whole text is coloured again.

`complete(text, caret, asked)` answers how the word at the caret may go on
(`{ from, items }`, each with `label`, `insert`, `caret`, `icon`, `hint`,
`description`) or null. It is asked with every letter and, with `asked`, for
Ctrl+Space. The arrows choose, Enter or Tab takes, Escape puts the list away and
nothing else. `ref.insert(text, caret)` writes at the caret, for a list of names
beside the field.

## `lib/pointer-drag` — `startPointerDrag`, types `PointerDrag`, `DragStep`

A drag with the pointer for a surface of your own: begins after 3 pixels
(`threshold`), `onMove` once per frame, follows Shift, Ctrl and Alt while the
pointer rests, Escape cancels (`onCancel`), a press without movement is
`onClick`. It returns a function that gives the drag up. `through` of a step has
every place that a fast pointer went through since the last frame, for a line that
follows a pen.

```tsx
onPointerDown={(e) => startPointerDrag(e, { onMove: (step) => move(step.dx, step.dy), onCancel: putBack })}
```
