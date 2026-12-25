# Reports

The KentOS Rapor viewer: a parameter form, a paged document, thumbnails, an
outline, search in the document, drill-down rows, sortable columns, export and
print. The viewer talks to the report service only through the
`ReportViewerApi` interface; the HTTP adapter that implements it (base URL,
cookies, tenant headers) belongs to the application or to kentos-report, not
to the kit. The service decides everything about the form: every edit goes
through `applyForm` and the viewer draws the form it gets back.

## `common/report-viewer` — `ReportViewer`, `ReportViewerHandle`, `ReportViewerLabels`, `reportViewerLabels`, `ReportViewerTools`

The whole viewer. On desktop the parameters sit in a left panel (its toggle
is remembered in `localStorage`), the page tools sit in a toolbar above the
document, and thumbnails, outline and search open in a right panel; the search
finds while it is typed. A report that asks nothing starts without the left
panel and has its Çalıştır in the toolbar. On phones
the parameters open in a full-height sheet, a Parametreler / Çalıştır / Dışa
aktar bar stays at the bottom, the page fits the width and the panels open as
sheets. Keyboard (focus in the document or toolbar): ←/→ page, +/− zoom, F
full screen. Its `ref` is a `ReportViewerHandle` with `print()`, for a key or a
menu of the application around it.

```tsx
const api = useMemo(() => createPortalApi(), []); // your adapter, see ReportViewerApi

<div className="h-[min(44rem,85svh)]">
  <ReportViewer
    api={api}
    code="GELIR-01"
    initialValues={{ ilce: "Nilüfer" }}
    shareUrl={location.href}
    onValuesChange={(values) => …} // keep them in the URL
  />
</div>;
```

| Prop                                                 | Type / values                                              | Notes                                                                                                                          |
| ---------------------------------------------------- | ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `api`, `code`                                        | `ReportViewerApi`, `string`                                | required; the viewer fills its parent (give it a height)                                                                       |
| `initialValues`                                      | `FormValues`                                               | wire values the form starts from (a link, the last run)                                                                        |
| `format`                                             | default `"html"`                                           | `"html"` is paged in the viewer; `"pdf"` uses `PdfViewer`; another format is shown as the browser can                          |
| `title`                                              | `ReactNode`                                                | the report's name by default                                                                                                   |
| `autoRun`                                            | `boolean \| "unasked"`                                     | runs once the form is valid; `"unasked"` only a report that asks nothing                                                       |
| `initialInteraction`, `onInteractionChange`          | `InteractionState`                                         | opened rows and sort of the drill-down and sort regions                                                                        |
| `defaultZoom`                                        | `ReportZoom`, default `"auto"`                             | phones always start at `"fitWidth"`                                                                                            |
| `pageWidthPt`, `pageHeightPt`                        | points                                                     | page size when the run does not give it (A4)                                                                                   |
| `shareUrl`                                           | `string`                                                   | shows "Bağlantıyı kopyala"                                                                                                     |
| `onBack`, `backLabel`                                | `() => void`, `string`                                     | a back button before the title                                                                                                 |
| `parametersOpen`, `onParametersOpenChange`           | `boolean`                                                  | the desktop parameter panel, controlled                                                                                        |
| `tools`                                              | `ReportViewerTools`                                        | turn tools off: `print`, `export`, `thumbnails`, `outline`, `search`, `spread`, `fullscreen`, `copyLink`, `parametersDocument` |
| `toolbarExtra`                                       | `ReactNode`                                                | drawn at the end of the toolbar                                                                                                |
| `exportExtraItems`, `overflowItems`                  | `MenuEntry[]`                                              | extra rows in the export and "more" menus                                                                                      |
| `outline`                                            | `OutlineEntry[]`                                           | your own outline instead of the service's or the document's                                                                    |
| `thumbnailDpi`, `dpiChoices`                         | `number`, `number[]` (default `REPORT_DPI_CHOICES`)        | thumbnail resolution; DPI choices for PNG export                                                                               |
| `fitOnNarrow`                                        | default `true`                                             | on phones asks the service to lay HTML out for the screen (retried without it when the service refuses)                        |
| `loadDocument`                                       | `(url) => Promise<string>`                                 | reads the HTML for search and outline; `fetch` with cookies by default                                                         |
| `searchDocument`                                     | `(url) => Promise<ReportSearchResult>`                     | asks the service for the places of a word in a long document; `fetch` with cookies by default                                  |
| `labels`, `formLabels`                               | `Partial<ReportViewerLabels>`, `Partial<ReportFormLabels>` | Turkish defaults in `reportViewerLabels` and `reportFormLabels`                                                                |
| `mobile`                                             | `boolean`                                                  | forces the phone or desktop layout; a viewer under 44rem takes the phone's                                                     |
| `onRun`, `onError`, `onPageChange`, `onValuesChange` | callbacks                                                  | `onError` gets a `ReportViewerError`                                                                                           |

The document is the service's HTML artifact in a sandboxed `iframe`, paged by
`#kos-page-N` anchors. A document of more than 60 pages is read 30 pages at a
time when the run gives a `pagesUrlPattern` (`…?sayfalar={from}-{to}`): a
browser that is given a thousand pages at once holds gigabytes. Such a one is
searched by the service at the `searchUrlPattern` (`…?metin={text}`), which
answers with a `ReportSearchResult`; without these two addresses the whole
document is read. Queued runs show their progress and can be cancelled;
exports follow the run status and download when ready. The export menu names
the kinds of files by the labels that the API gives; with more than six of them,
PDF, Excel, and Word stand by themselves and the rest behind "Başka biçimler". "Seçeneklerle dışa
aktar…" asks for a page range (and DPI for PNG).

## `common/report-parameter-form` — `ReportParameterForm`, `useReportParameterForm`, `ReportParameterFormState`, `ReportFormLabels`, `reportFormLabels`

The parameter form on its own (the viewer uses it). `useReportParameterForm`
loads the form, sends every edit to `applyForm`, keeps the latest answer only
(a preset that an edit overtakes is asked for again after it) and exposes the
values; `ReportParameterForm` draws it: sections, the service's presets as small
buttons, errors and notes, saved parameter sets (chips; "Bu değerleri kaydet"
saves what the fields show, and nothing while one of them has a day that is none)
and Run / Reset. `reveal()`, for a run that was refused, shows every error and
goes to the first field that lacks an answer. Each editor kind maps to a kit
control: dates to `DatePicker`, `DateRangePicker`, `DateTimePicker`,
`TimePicker`; months and quarters to a period picker; lists to `Combobox` and
`MultiSelect`; trees to a searchable checklist; entities to a server-searched
picker; amounts to `CurrencyInput`; booleans to `Switch`.

```tsx
const state = useReportParameterForm({ api, code: "GELIR-01", onValuesChange: setValues });

<ReportParameterForm
  state={state}
  busy={running}
  onRun={async () => {
    const form = await state.settle(); // Run pressed right after an edit
    state.reveal();
    if (form?.valid) run(state.getValues());
  }}
/>;
```

`ReportParameterFormState` carries `form`, `values`, `getValues()` (current
values, also right after an edit inside an event handler), `pending` (the edits
that the service has not answered yet, which the fields show at once, and the
typed ones that it refused), `loading`, `applying`, `error`, `showErrors`, and the
actions `commit`, `applyPreset`, `apply`, `reset`, `reveal` (show every error),
`reload` and `settle` (waits for the edit the service is still answering; check
`valid` on the form it resolves with, not on `form`). Form props: `header` (title
row), `leading` (before the title), `footer` (Run / Reset), `labels`, `mobile`,
`className`, and `id` for a run button that stands outside of the form:
`<Button type="submit" form={id}>`. One with an `onClick` would run past a
[typed day that says none](dates.md#typed-days-and-times-in-a-form).

## `lib/report` — the service contract and form helpers

The types the viewer and the service exchange, and pure helpers.

- **Service.** `ReportViewerApi` (required: `getForm`, `applyForm`,
  `getOptions`, `run`, `getRunStatus`, `outputUrl`; optional: thumbnails,
  outline, parameter sets, last values, regions and `interact`,
  `navigateToReport`, `cancelRun`, `listFormats`, `parametersDocument`,
  `resolveDisplay`). Errors: `ProblemDocument`, `ReportViewerError`,
  `asReportError`.
- **Form.** `WireValue`, `FormValues`, `EditorKind`, `FieldState`,
  `FormFieldDto`, `FormSectionDto`, `FormNoteDto`, `FormDto`, `FieldErrorDto`,
  `OptionDto`, `RangeTextDto`, `OptionsPageDto`, `OptionPage`, `FormChange`,
  `LastValuesDto`, `ParameterSetDto`, `ParameterSetInput`, `ExportFormatDto`,
  `ExportFidelity`, `ParametersDocumentFormat`, `ParametersDocument`.
- **Run.** `RunOptions`, `RunFit`, `RunResultDto`, `RunStatusDto`,
  `RunOutcome`, `RunWarningDto`, `RunFilterDto`, `RunFilterConditionDto`,
  `FilterOutcome`, `FilterPlacement`, `OutputRef`, `OutputTarget`,
  `OutlineNodeDto`, `RunOutlineDto`.
- **Interaction.** `InteractionState`, `InteractiveSortState`, `RegionKind`,
  `Region`, `RegionsDocument`, `RegionsPage`, `InteractRequest`,
  `NO_INTERACTION`, `isDefaultInteraction`, `toggleRegion`, `regionsOfPage`,
  `hasRegions`, `SortDirection`, `cycleSort`, `sortDirectionOf`.
- **Links.** `ReportLinkTarget`, `isReportLink`, `parseReportLink`
  (`report://CODE?p_field=value`).
- **Values.** `applyChange`, `optionKey`, `fromKey`, `rangeOf`, `toRange`,
  `listOf`, `isoDay`, `isoDateTime`, `wireDate`, `wireTime`, `periodParts`,
  `periodValue`, `isWideEditor`, `formSections`.
- **Trees.** `OptionTreeNode`, `arrangeTree`, `branchOf`, `filterTree`,
  `visibleTreeRows`.
- **Output.** `REPORT_FORMAT_ORDER`, `PAGE_PER_FILE_FORMATS`, `RASTER_FORMAT`,
  `REPORT_DPI_CHOICES`, `orderFormats`, `outputHref`, `thumbnailHref`,
  `normalizePageRange` (`"1-3, 5"` checked against the page count),
  `canPrintPdfInFrame`.

## `lib/report-document` — reading the HTML document

Helpers for the paged HTML artifact. They use `DOMParser` and return nothing
without it (server or tests).

- **Pages.** `PAGE_ANCHOR_PREFIX` (`kos-page-`), `pageOfAnchor`,
  `DEFAULT_PAGE_WIDTH_PT`, `DEFAULT_PAGE_HEIGHT_PT`, `pointsToPixels`.
- **Long documents.** `documentUrlOfPage(url, pattern, page, pageCount)` is the
  address that a page is read from: the document itself, or, above
  `LONG_DOCUMENT_PAGES` (60), the part of `DOCUMENT_PART_PAGES` (30) pages
  that has it.
- **Outline.** `HTML_OUTLINE_SELECTOR`, `parseHtmlOutline`, `flattenOutline`,
  `OutlineEntry`.
- **Search.** `searchReportHtml(html, term, { matchCase, limit, context })`
  returns a `ReportSearchResult` of `ReportSearchHit`s with their page;
  `foldTurkishI` makes "ihsaniye" find "İhsaniye".
- **Zoom.** `ReportZoom` (a scale, `"fitWidth"`, `"fitPage"`, or `"auto"`: the
  width, but no more than 120 %),
  `REPORT_ZOOM_STEPS`, `resolveReportScale` (50–200 %, fitting down to 25 %),
  `stepReportZoom`.
