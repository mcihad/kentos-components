# Catalog

Every public module of `@kentos/components`, one line each. Find the module
here, then read only its area file in [components/](components/) for props
and examples. Import path: `@kentos/components/<module>` (no barrel file).
`node scripts/docs-check.mjs` keeps this list complete.

Shared conventions:

- Primitives (`ui/`) are shadcn/ui (new-york) on Radix: Radix props plus
  `className` (merged with `cn()`), `data-slot="<part>"` on every part,
  `asChild` to render as the child (a router link).
- Default texts are Turkish ("Kapat", "Kopyala", "Yeniden dene").
- Heights follow the density tokens (`--control-h-*`); never set fixed
  heights. Touch screens (`pointer: coarse`, any width) and phones (below
  `md`) get touch-size controls by themselves (DESIGN.md M2).
- Adaptive components switch at `md` (768px, `lib/use-mobile`): popovers
  and menus become bottom sheets, tables become cards, page actions a FAB.

## Choosing

| Need                               | Use                                                                                           |
| ---------------------------------- | --------------------------------------------------------------------------------------------- |
| App frame, navigation              | `AppShell` + `Sidebar` (admin), `NavRail` (few sections), `AppShellNav` / `AppShellBottomNav` |
| Top menu of a public site          | `SiteMenu` (panels on desktop, a sheet on phones)                                             |
| Menu deeper than one level         | `SidebarTree` + `SidebarTreeBranch` inside the `Sidebar`                                      |
| A content page                     | `PageWrapper` with `PageAction*` (phones get a FAB + sheet)                                   |
| Records list                       | `DataTable` (cards on phones) + `Pagination`                                                  |
| Do something with several records  | `DataTable` `checkable` + `bulkActions` (a bar with the count; Shift for a range)             |
| Sums under a table                 | `total` of a `DataTable` column, and `opening` for what they begin from                       |
| Download a list (Excel, CSV)       | `DataTable` does it in its footer; another kind of list: `TableExport`                        |
| Full text of what "…" cuts         | `DataTable` cells do it; any other box: `OverflowTip`                                         |
| A few records with their actions   | `RecordList` + `RecordRow` (keys, members, sessions)                                          |
| Search and filters above a list    | `FilterBar` (facet chips; sheets on phones), in `DataTable`'s `toolbar`                       |
| Conditions and groups on any field | `AdvancedFilterButton` in `FilterBar` + `AdvancedFilterPanel` (`FilterBuilder` inside)        |
| A saved filter to fill in          | `AdvancedFilterPanel` with `view="form"` (`FilterForm` inside)                                |
| Form field                         | `Field` around `Input` / `Select` / `Combobox` / `DatePicker` / …                             |
| Form of many fields, columns       | `FormLayout` + `FormSection` (section menu, field search, density)                            |
| Crowded form in a window           | `FormTabs` in a `WindowDialog` (its parts as tabs, each counts its errors)                    |
| Properties of what is selected     | `ObjectInspector` with the `Inspector…` fields                                                |
| Panels around a drawing or a map   | `DockLayout` + `useDock`; tools: `Toolbox`; scale: `Ruler`                                    |
| Write a formula, SQL or JSON       | `CodeField`; to show it: `CodeBlock`                                                          |
| Write a script or a settings file  | `CodeEditor` (line numbers, marks at lines, Tab indents)                                      |
| Compare two versions               | of a text or a script: `TextDiff`; of a record: `AuditViewer`; two photos: `BeforeAfter`      |
| Records typed in inside a form     | `FormRows` (a table of fields; cards on phones)                                               |
| Many numbers one after the other   | `EntryTable` (keys of a spreadsheet, paste a column, each number saves itself)                |
| Lines with debit and credit        | `LedgerSheet` (finds the code and the record of a line, proposes what is missing)             |
| An official table with 20 columns  | `SheetTable` (headings in two levels, lines between cells, sums, thousands of rows)           |
| Signature (receipts, records)      | `SignaturePad` (finger, pen or mouse; stroke data, `signatureToSvg`)                          |
| Field with buttons (search, send)  | `ButtonInput` (left/right actions, keyboard shortcuts)                                        |
| Records under their subjects       | `DataTable` `groupOf`: headings between the rows, nothing to open                             |
| Folders to go through              | `Explorer` + `ExplorerPath` (tiles, dragging, keys); as one list: `DataTable` `getSubRows`    |
| Attach files or photos             | `FileUpload` (tap box, camera, progress, retry); view: `ImageViewer`, one: `ImagePreview`     |
| Show something on a picture        | `PictureEditor` (pen, arrow, frame, note, cover, crop); of the page itself: `takePagePicture` |
| Money amount                       | `CurrencyInput` (optional calculator); display: `formatMoney`                                 |
| Amount in words on a paper         | `amountInWords` (one word, as on a cheque; `joined: false` in running text)                   |
| Phone, TC kimlik no, IBAN          | `PhoneInput` / `TcknInput` / `IbanInput`; KVKK display: `maskPhone`                           |
| Plate, VKN, ada/parsel             | `PlateInput` / `VknInput` (`allowTckn`) / `ParcelInput`                                       |
| Legal deadline, working days       | `legalDeadline` + `DeadlineChip`; holidays: `turkishHolidays`                                 |
| Address: il, ilçe, mahalle         | `AddressPicker` (async lists, retry); one line: `formatAddress`                               |
| 2–5 exclusive options              | `Segmented`; more or long labels: `RadioGroup` / `RadioCardGroup`                             |
| Several options, all in sight      | `CheckboxGroup` (rows, list or chips; select all)                                             |
| Settings that apply at once        | `SwitchList` + `SwitchRow` (saving, nested settings)                                          |
| A number range, from–to            | `RangeInput`; one number to slide or type: `SliderInput`                                      |
| A period or band picked on a chart | `RangeChart`; over any picture or scale: `RangeBrush`                                         |
| Pick from many (searchable)        | `Combobox`, `MultiSelect`; in a toolbar or page filters: `MultiSelectButton`                  |
| A colour, a score                  | `ColorPicker`; `Rating` (stars, faces)                                                        |
| Tags people name and colour        | `TagBadge`, `TagList` (one line, "+3"); to choose the colour: `TagColorPicker`                |
| An account, unit or code of a tree | `TreeSelect` (search by name and code; `leavesOnly`)                                          |
| Lookup list users extend (birim)   | `KeyValueSelect` (by category, + to add in place); data: `lib/key-value`                      |
| Foreign key (id shown as a name)   | `ForeignSelect` (`foreignAccessors` from metadata, `resolve` for edits)                       |
| Pick a record from a table         | `EntitySelect` (table dialog; phone list in a bottom sheet)                                   |
| Pick several records from a table  | `EntityMultiSelect` (check boxes, "Seç (n)")                                                  |
| Tick items of a hierarchy          | `TreeView` `checkable` (tri-state branches) + `query` (search)                                |
| Row or overflow actions            | `ActionMenu` (dropdown on desktop, sheet on phones)                                           |
| A button that is off for now       | `DisabledReason` (says why); `ToolbarButton` `disabledReason`, `PageAction` `description`     |
| Ask before acting                  | `ConfirmDialog` / `dialogs.confirm`; never `window.confirm`                                   |
| Show a new user around             | `Tour` + `useTour`                                                                            |
| Protect a form with unsaved edits  | `useUnsavedChanges` + `UnsavedChangesDialog` (pages and drawers); dirty check: `isDirty`      |
| Result of an action                | `toast()` (sonner); a lasting state on the page: `Alert`                                      |
| Bell with unread count; offline    | `NotificationPanel` (bell + list); `ConnectionBanner` (offline)                               |
| Add or edit a record in a form     | `WindowDialog` (moves, resizes, fills the screen; at the bottom on phones)                    |
| Side details, filters              | `Drawer` (bottom sheet on phones); inside a dialog: `SidePanelArea` + `SidePanel`             |
| Empty / failed / success / loading | `EmptyState` / `ErrorState` / `SuccessState` / content-shaped `Skeleton`                      |
| KPI numbers                        | `StatStrip` + `Stat`; a trend inside one: `Sparkline`                                         |
| How full: quota, budget, tank      | `Meter` (limits with colours); work under way: `Progress`                                     |
| Two amounts against each other     | `TwoSidedBar` (debit and credit, in and out; its stems meet down a table)                     |
| What a whole is made of            | `ShareStrip` (one strip), `ShareList` (rows with shares), in the colours and signs of a map   |
| A chart of any kind                | `EChart` with an ECharts option (never hand-drawn, no other library)                          |
| Label–value details                | `DescriptionList`                                                                             |
| Edit a detail value in place       | `InlineEdit` inside a `DescriptionItem` (pencil, ✓ / ×, async save)                           |
| Change history of records, undo    | `AuditList` + `AuditViewer`                                                                   |
| A record's activity and comments   | `ActivityFeed` (by day, actors, attachments, comment slot)                                    |
| An AI assistant chat               | `ChatThread` + `ChatMessage` + `PromptInput` (see ai.md)                                      |
| Mark text written by AI            | `AiDisclosure` (badge beside it, note under a chat)                                           |
| Markdown text: reports, guides     | `Markdown`; a whole document: `MarkdownViewer`; writing: `MarkdownEditor`                     |
| Numbers, dates, relative time      | `lib/format`, `lib/date`, `RelativeTime` (never `toLocaleString()`)                           |
| A time, or a day with a time       | `TimePicker`; `DateTimePicker` (`DatePicker` for a bare day)                                  |
| A month or a year, no day          | `MonthPicker`, `YearPicker`                                                                   |
| Appointments on a day or week grid | `ScheduleView` (overlaps, now line, bookable slots; day strip on phones)                      |
| Inspection form in the field       | `InspectionChecklist` (uygun / uygun değil, note and photo on failure)                        |
| Records waiting to be sent         | `SyncQueueButton` in the app bar, `SyncQueue` on a page                                       |
| Stops of a day's route             | `RouteList` (current stop open, skip reasons, reorder)                                        |
| Before and after photos            | `BeforeAfter` (divider to drag, or side by side)                                              |
| Scan a barcode or QR code          | `BarcodeScanner` (browser detector, typing fallback; no decoding library)                     |
| Show a QR code to scan             | `QrCode` (dark on light in either theme; `uqr` as an optional peer)                           |
| Show a PDF                         | `PdfViewer` (pdf.js loads on first use, as its own chunk)                                     |
| Where something is, on a map       | `MapView` (GeoJSON on OpenStreetMap, with layers; OpenLayers loads on first use)              |
| Draw on a map: a point, line, area | `MapView` with a `sketch`, and `MapSketchCard` for its words and buttons                      |
| Numbers beside a map as a page     | `MapPanel` with `MapPanelSection`s of dense `RecordList`s, and `MapSign` for their signs      |
| Coordinates as a file, or from one | `CoordinateMenu` (TXT, NCN, CSV, GSI, SDR, KML, KMZ, GeoJSON), `CoordinateImport`             |
| Which law/article applies; KVKK    | `LegalChip`; personal-data notices: `KvkkChip`                                                |

## Buttons — [components/buttons.md](components/buttons.md)

- `ui/button` Button, buttonVariants — variants (`soft`: seen beside the primary one), sizes, icon buttons, `loading`.
- `common/disabled-reason` DisabledReason — why a button cannot be used now: in a tooltip that the keyboard and a tap open too, and for screen readers; around an `ActionMenu` or in it, whose menu then stays closed.
- `common/button-group` ButtonGroup, SplitButton — joined buttons; main action + menu chevron.

## Form controls — [components/form-controls.md](components/form-controls.md)

- `ui/input` Input — native input; 16px text on phones.
- `ui/textarea` Textarea — auto-growing, `minRows`/`maxRows`, `showCount`.
- `common/input-group` InputGroup…, ButtonInput, SearchInput, PasswordInput, NumberInput — inputs with addons or joined buttons (with shortcuts); ready-made search/password/number.
- `common/otp-input` OtpInput — one-time code boxes (SMS autofill).
- `common/signature-pad` SignaturePad, signatureToSvg, signatureToPath, normalizeSignature… — draw a signature with finger, pen or mouse; stroke data.
- `ui/label` Label — Radix label.
- `common/field` Field, CheckField, RequiredMark, FormError — label + control + hint/error wiring; its place in a form's grid.
- `ui/select` Select… — short option lists; bottom sheet on phones.
- `ui/checkbox` Checkbox; `ui/switch` Switch — boolean controls (sizes; a switch can be `pending` and carry icons).
- `ui/radio-group` RadioGroup, RadioGroupItem — exclusive options.
- `common/segmented` Segmented, SegmentedOption — 2–5 exclusive options as a track with a sliding thumb; breaks into rows when they do not fit; icons, counts, approve/reject colours.
- `ui/toggle` Toggle; `ui/toggle-group` ToggleGroup — pressed-state buttons.
- `lib/segment-layout` segmentLayout — how `Segmented` uses the width it has.

## Form layout — [components/form-layout.md](components/form-layout.md)

- `common/form-layout` FormLayout, FormSection, FormGroup, FormActions, FormErrorSummary, FormViewProvider — forms from five to hundreds of fields: columns, label places, spacing, plain / card / ruled, sections, save bar, errors; one look for every form of an application.
- `common/form-rows` FormRows, FormRowsColumn — repeating records as a table of fields; cards on phones.
- `common/form-tabs` FormTabs — the parts of a crowded form as tabs that count their errors, so its window stays low.
- `common/form-view-menu` FormViewMenu, FormViewOptions — the person filling in the form chooses columns, labels, spacing, surface.
- `common/form-view-preview` FormViewPreview, FormViewPicture — a picture of a form in that choice, for a settings page, and a small sketch of one for the card of each choice.
- `common/form-nav` FormNav, FormSectionState — section menu with progress, errors and a field search (`FormLayout nav` shows it).
- `lib/form-layout` useFormLayout, isFilled, parseFormView, formWindowSize… — the form's sections, fields and errors, live; saved views; the window a view needs.
- `lib/form-state` useFormState, focusFormOnOpen, controlsOf, scrollerOf — what makes a `<form>` of your own a form of the kit; where a panel with a form puts the focus as it opens.

## Turkish identity and contact fields — [components/tr-fields.md](components/tr-fields.md)

- `common/phone-input` PhoneInput, phoneMessages… — Turkish phone number as 10 national digits, written "0532 123 45 67"; reads "+90 …" pastes; `scope="any"` also 0850, 444 and other countries.
- `common/tckn-input` TcknInput, tcknMessages — TC kimlik no as 11 digits; checksum verified when the field is left.
- `common/iban-input` IbanInput, ibanMessages — Turkish IBAN with a fixed "TR", groups of four, mod 97 check.
- `common/plate-input` PlateInput, plateMessages — Turkish vehicle plate, compact value "34ABC123", written "34 ABC 123" with a TR band and the il name.
- `common/vkn-input` VknInput, vknMessages, taxIdLengthMessage — vergi kimlik no (10 digits, check digit); `allowTckn` for a VKN / TCKN field.
- `common/parcel-input` ParcelInput, parcelMessages — ada and parsel in one control; reads a pasted "1234/5".
- `common/address-picker` AddressPicker, AddressOption, AddressLoader — Turkish address: il → ilçe → mahalle searchable pickers (sheets on phones; arrays or async loaders with retry; lays out by its own width), then sokak, bina no, daire, posta kodu.
- `lib/photo` getLocation, stampPhoto, stampLines, formatCoordinates… — browser location and writing time and place onto a picture.
- `lib/permissions` setPermissions, grantState, permissionChanges… — role grants as plain data and their diff.
- `lib/phone` parsePhone, formatPhone, phoneProblem, phoneE164, maskPhone… — phone rules without a field.
- `lib/tckn` parseTckn, tcknProblem, isValidTckn, maskTckn… — TC kimlik no checksum and KVKK mask.
- `lib/iban` normalizeIban, formatIban, ibanProblem, ibanBankCode, maskIban… — IBAN grouping, mod 97-10, bank code.
- `lib/plate` parsePlate, formatPlate, plateProblem, plateProvince, plateProvinces… — plate shape rules and il names by kodu.
- `lib/vkn` parseVkn, vknProblem, isValidVkn, taxIdKind, vknMask… — VKN check digit; tells a VKN from a TCKN.
- `lib/parcel` ParcelValue, parseParcel, parcelProblem, formatParcel… — ada/parsel values and "1234 ada 5 parsel".
- `lib/address` AddressValue, emptyAddress, changeAddress, formatAddress, normalizePostaKodu, createOptionLoader — the address value as plain ids and text; one Turkish line "Atatürk Mah. 12. Sok. No: 4 D: 3, Nilüfer/Bursa"; the per-parent list loading behind the pickers.
- `lib/org` OrgUnit, AssigneeRef, flattenOrg, findOrgEntry, orgPeople… — the organisation tree (units, people) as data.
- `lib/input-mask` useMaskedInput, maskInput, maskPaste — caret-keeping masks for fields whose text has separators.

## Money and calculator — [components/money.md](components/money.md)

- `common/currency-input` CurrencyInput — amounts grouped while typing, any currency; optional calculator (sheet on phones).
- `common/debt-list` DebtList — debts and instalments by kind with lateness and late fee; pick (optionally oldest first), sticky total and pay button on phones.
- `common/calculator` Calculator — keypad with history and percentages; confirm shortcut.
- `lib/money` formatMoney, formatAmount, parseAmount, maskAmount… — money text.
- `lib/number-words` amountInWords, numberInWords — amounts and numbers in Turkish words, for receipts, cheques and contracts.
- `lib/debt` DebtItem, debtTotals, toggleDebt, overdueDebts, lateFee… — debt sums in kuruş, oldest-first picking, 6183-style late fee.
- `lib/calculator` evaluate, pressKey, formatExpression — exact decimal arithmetic.

## Choices — [components/choices.md](components/choices.md)

- `common/choice-card` CheckboxCard, SwitchCard, RadioCardGroup, RadioCard — options with a sentence each, as cards; `picture` for choices that are quicker seen than read.
- `common/checkbox-group` CheckboxGroup — several choices in sight: plain rows, a bordered list or chips; groups, select all, a limit.
- `common/rating` Rating — stars or faces to give a score, or to show one.
- `common/color-picker` ColorPicker, ColorPalette — a map layer's or category's colour: swatches, area, code.
- `common/tag-color-picker` TagColorPicker — one of the ten colours of a tag, as radio buttons with their names.
- `common/switch-list` SwitchList, SwitchRow — a settings screen; saves with a promise, turns back when it fails, nested settings.
- `common/combobox` Combobox (also typed text, a server's value, and an open list from outside), MultiSelect, MultiSelectButton, ComboboxList — searchable pickers (sheet on phones); one line for toolbars; the bare option list for custom triggers (with an optional "“x” ekle" row).
- `common/tree-select` TreeSelect — one item of a tree in a field: an account, a unit, a filing code; search by name and code, optionally only leaves; sheet on phones.
- `common/key-value-select` KeyValueSelect — a value from a key-value list by category ("birim-tipi"); + joined to the field and "“Koli” ekle" add values in place in a dialog; optional category picker.
- `common/entity-select` EntitySelect, EntityMultiSelect, EntityPicker — one or several records from another table: field + searchable table in a dialog (bottom sheet and phone list on phones), keyboard picking, check boxes and "Seç (n)" for several, browser or server search and paging, the list's filters beside the search, full screen, its size remembered.
- `common/foreign-select` ForeignSelect — a foreign key: stores the key, shows "{kod} – {ad}"; quick search, `resolve` for keys not loaded, "Tabloda ara" opens the table, `onCreate` for a missing record.
- `lib/key-value` KeyValueItem, KeyValueSource, keyValueKey, keyValueProblem, memoryKeyValueSource… — key-value lists as data: items by category, key suggestion, add rules, an in-memory source.
- `lib/foreign-key` ForeignKeyMeta, foreignAccessors, foreignLabel, filterRows, batchResolve… — foreign keys as data: key field and display template to picker accessors; many lookups in one request.
- `common/assignee-picker` AssigneePicker, assigneeOptions — people or units from an org tree for havale/assignment; grouped by unit path, avatars, Turkish search, sheet on phones.
- `lib/selection` selectionState, selectMany, optionRun… — "select all", runs picked with Shift.
- `lib/color` parseColor, textOn, contrastRatio, colorSwatches… — colours people pick, as data.

## Ranges — [components/range.md](components/range.md)

- `ui/slider` Slider — one or two thumbs.
- `common/range-input` RangeInput, SliderInput — numbers slid or typed: from–to (open ends, uneven stops, a distribution above) or one.
- `common/range-brush` RangeBrush — drag over a picture or a plain track to pick a stretch of it; keyboard too.
- `charts/range-chart` RangeChart, barsBetween — small ECharts bars under a brush, to choose the period a list or larger chart shows.
- `lib/range` NumberRange, inRange, readNumber, countBars, drawSpan… — number ranges, uneven scales, distributions.
- `lib/fit-labels` fitLabels, useFitLabels, fitRow — hides labels along a scale that do not fit; how many items of a row do, beside a "+3".

## Dates — [components/dates.md](components/dates.md)

- `common/calendar` Calendar — Turkish month grid, single/range; month and year pickers, swipe on phones.
- `common/date-picker` DatePicker, DateRangePicker — field + calendar (sheet on phones); `editable` to type "GG.AA.YYYY", and no form is sent with a text that is no day.
- `common/month-picker` MonthPicker, YearPicker — a month or a year (accrual, budget, report periods).
- `common/time-picker` TimePicker — time of day "09:30" by `step`, `min`/`max`; list on desktop, hour/minute sheet on phones; `editable` to type "SS:DD", and no form is sent with a text that is no time.
- `common/date-time-picker` DateTimePicker — `Date` edited as date + time fields on one row; `editable` to type both.
- `common/schedule` ScheduleView — day/week appointment grid: overlaps side by side, now line, bookable slots, hatched unavailable times; on phones a day strip and swipe.
- `common/deadline-chip` DeadlineChip, deadlineChipContent — "3 iş günü kaldı" / "Bugün son gün" / "2 gün gecikti" chip for legal deadlines; on time or late once done.
- `common/picker-field` PickerField, pickerInputClass — the field shell the date and time pickers share (value button or input, ×, joined action buttons, dropdown or phone sheet); build your own picker on it.
- `common/picker-grid` PickerGrid — months or years as a grid of buttons with arrow keys.
- `lib/typed-value` useTypedValue, finishTyped — a value that is typed into a picker of your own: when its text is read, why it is none, and that no form is sent with such a text; the same question for a button that stores the values of a form without sending it.
- `lib/schedule` layoutDay, daySlots, weekDays, moveSlotFocus, swipeDirection… — the schedule's overlap layout, slots and keyboard maths.
- `lib/business-days` legalDeadline, deadlineStatus, addBusinessDays, businessDaysBetween, turkishHolidays, workCalendar… — Turkish working days with public holidays and bayram eves; legal deadlines that move past days off.
- `lib/date` startOfDay, addDays, monthGrid, parseDay, formatRange, groupByDay… — day maths, tr-TR day formats, grouping dated items by day.
- `lib/time` parseTime, formatTime, timeOptions, applyDay… — time of day as minutes; parsing, "SS:DD" mask, option lists.

## Feedback — [components/feedback.md](components/feedback.md)

- `ui/alert` Alert… — inline message that stays on the page; `flush` from edge to edge above a table.
- `ui/badge` Badge, BadgeAnchor, formatCount — status, count.
- `common/tag-badge` TagBadge, TagList — tags that people name and colour: as a link, a button, removable; a list in one line with "+3".
- `lib/tag-color` tagColors, tagColorNames, TagColor — the ten colours of tags by name.
- `ui/skeleton` Skeleton — loading placeholder.
- `ui/sonner` Toaster, ToastTone — toasts (mount once).
- `common/spinner` Spinner — rotating indicator.
- `ui/progress` Progress — progress bar, indeterminate with `null`.
- `common/share-list` ShareStrip, ShareList — what a whole is made of, in the colours, patterns and pictograms of a map: one strip at a glance, and rows with bars, numbers and shares.
- `common/meter` Meter — how full a quota, budget or tank is; changes colour past its limits; one line in a table (`inline`).
- `common/two-sided-bar` TwoSidedBar — two amounts against each other on the two sides of a stem, such as debit and credit, in a column of a table.
- `common/states` EmptyState, ErrorState, SuccessState — nothing to show / failed with retry / done, with a reference to keep.

## Overlays — [components/overlays.md](components/overlays.md)

- `ui/dialog` Dialog… — modal; scrolls, stays above the keyboard.
- `ui/sheet` Sheet… — side or bottom panel, swipe to close.
- `ui/popover` Popover… — anchored floating panel.
- `ui/dropdown-menu` DropdownMenu… — desktop menu (prefer `ActionMenu`).
- `ui/context-menu` ContextMenu… — right-click / long-press menu.
- `common/action-menu` ActionMenu, ActionContextMenu, MenuEntry — menus as data; dropdown or bottom sheet by device. Entries can be links, carry an avatar or a check (switching organization, assigning a person).
- `ui/tooltip` Tooltip… — short hints (needs `TooltipProvider`); `openOnTap` for touch.
- `ui/hover-card` HoverCard… — link preview on hover (desktop only by nature).
- `ui/command` Command, CommandDialog… — command palette (cmdk).
- `common/tour` Tour — shows a new user around a screen, step by step.
- `lib/tour` useTour, placeTourCard — opens a tour on the first visit.

## Dialogs — [components/dialogs.md](components/dialogs.md)

- `ui/alert-dialog` AlertDialog… — Radix alert dialog.
- `common/dialogs` MessageDialog, ConfirmDialog, InputDialog, BusyDialog, ProgressDialog, LoadingDialog, CountdownDialog — ready dialogs for common moments.
- `common/drawer` Drawer… — edge panel; bottom sheet on phones.
- `common/window-dialog` WindowDialog, WindowDialogForm, WindowDialogHeader… — a modal like a window for dense forms: low coloured header, moves, resizes, fills the screen with a gap, remembers its size; a bottom sheet on phones. Work in steps: `steps` in the header, and `WindowDialogAside`, a column beside the body that stays from step to step. `WindowDialogActions` puts a button into the header of every window.
- `lib/window-frame` moveFrame, resizeFrame, fitFrame, windowWidths — where a window stands, whole on its screen; its sizes.
- `common/dialog-host` DialogHost, dialogs — the same dialogs as awaitable calls.
- `common/unsaved-changes` useUnsavedChanges, UnsavedChangesDialog — guard a dirty form: the browser's prompt on close, `confirmLeave()` and its dialog ("Sayfada kal" / "Çık" / "Kaydet ve çık") before the app's own navigation.
- `lib/dirty` isDirty, createLeaveGate, runSave, guardUnload — deep "was the form changed" check; the promise behind `confirmLeave`; the save outcome and the `beforeunload` guard.

## Notifications and connection — [components/notifications.md](components/notifications.md)

- `common/notification-panel` NotificationPanel, NotificationList, NotificationItem, groupNotificationsByDay… — bell with unread count (popover; bottom sheet on phones) and the day-grouped list.
- `common/connection-banner` ConnectionBanner — offline warning and "reconnected" confirmation strip for the shell's banner area.
- `lib/use-online` useOnline — live `navigator.onLine`.

## Application shell — [components/app-shell.md](components/app-shell.md)

- `layout/app-shell` AppShell, AppShellSidebar, AppShellHeader, AppShellMain, AppShellBottomNav, useAppShell… — the app frame by regions.
- `layout/page-tabs` PageTabs, tabAfterClose — the open pages as tabs in the app bar (`pageHeader="tabs"`), each with a menu that closes it, the others, those to its right, or all; a bottom sheet on phones.
- `layout/nav-rail` NavRail — narrow rail of a few main sections, panels for their pages; the tab bar on phones.

## Application sidebar — [components/sidebar.md](components/sidebar.md)

- `layout/sidebar` SidebarProvider, Sidebar, SidebarItem, SidebarGroup, SidebarTree, SidebarTreeBranch, SidebarUser… — dark rail, flat or multi-level tree menu; drawer on phones.

## Page frame and actions — [components/page.md](components/page.md)

- `layout/page` PageWrapper, PageAction, PageActionMenu, PageActionToolbar… — page header, body, footer; `subject` names the record of a page in two lines at most, beside its actions; actions become FAB + sheet on phones.
- `common/action-sheet` ActionSheet… — bottom sheet of actions.
- `common/fab` Fab, useHideOnScroll, useFabRoom, hiddenAfterScroll, needsFabRoom — floating action button.
- `common/toolbar` Toolbar, ToolbarButton, ToolbarMenu, ToolbarPanel… — one-tab-stop toolbar; scrolls inside on phones.
- `common/folding-toolbar` FoldingToolbar, foldedParts — an editor's toolbar that follows what is in hand: one line, and what does not fit folds behind a button, the least needed first.

## Content layout — [components/content.md](components/content.md)

- `ui/card` Card… — the basic surface.
- `ui/accordion` Accordion… — collapsible sections.
- `common/description-list` DescriptionList, DescriptionItem — label–value pairs; `layout="record"` for the dozens of facts on the page of a record.
- `common/inline-edit` InlineEdit, checkInlineEdit… — a value edited in place (pencil, ✓ / ×, async save).
- `common/timeline` Timeline, TimelineItem — events on a line.
- `common/line-stops` LineStops, LineStop — the points of a line in their order, as on the plan of a tram line, beside the map that draws it: name, note, number, distance to the next one, direction.
- `common/approval-flow` ApprovalFlow, currentApprovalStep — EBYS paraf/imza chain: approved, pending desk with its buttons, returned with reason; column or row by its own width.
- `common/activity-feed` ActivityFeed, ActivityItem… — a record's history by day: actors, tone icons, relative times, comment quotes, file chips, "Daha fazla göster", a comment-form slot.

## Basics — [components/basics.md](components/basics.md)

- `common/relative-time` RelativeTime, useNow — "5 dk önce", live.
- `common/filter-bar` FilterBar, FilterFacetChip, isFilterActive… — search + one chip per facet above a list, apart or `joined` as one control; dropdowns on desktop, sheets on phones; a facet of the type `text` is typed into the bar.
- `common/filter-chip` FilterChip, FilterChipGroup — toggle chips above a list.
- `common/filter-builder` FilterBuilder, FilterValueEditor — the conditions of an advanced filter in groups of "Tümü" and "Herhangi biri", groups inside groups; each value with its form's component (`renderValue`).
- `common/filter-form` FilterForm — an advanced filter as a form to fill in: the names of its fields and their values, without the choice of fields and comparisons.
- `common/advanced-filter` AdvancedFilterButton, AdvancedFilterPanel — "Gelişmiş filtre" chip with the number in force, and its panel: from the right without a backdrop, the page usable; a sheet on phones.
- `common/tag-input` TagInput — free-text tags.
- `common/stepper` Stepper, Step — multi-step progress.
- `common/wizard` Wizard, WizardStep, wizardNav… — multi-step form: stepper (compact header on phones), per-step validation, sticky Geri / İleri.
- `common/tree-view` TreeView, filterTree, findInTree, treePath — ARIA tree: selection (several, for what is selected elsewhere) or check boxes (tri-state branches), search filter with marked words.
- `common/marked-text` MarkedText — a text with the words of a search marked, for cells and rows that a search narrowed.

## Files and images — [components/files.md](components/files.md)

- `common/explorer` Explorer, ExplorerItem, ExplorerPath, ExplorerMoves, FolderGlyph, SheetGlyph — folders and what is in them as tiles that are entered in place, with the path above, a menu on each, moving by dragging, and pictures of folders and kinds of pages.
- `common/file-upload` FileUpload, validateFiles, matchesAccept, describeAccept… — attach files: tap box (drop zone on desktop), camera, type/size/count checks, per-file progress, retry, cancel.
- `common/image-viewer` ImageViewer, ImageGallery, ImagePreview, clampView, zoomAt, swipeDecision… — full-screen photo viewer (swipe, pinch, double-tap, keys), a thumbnail grid that opens it, and one picture shown whole that opens it.
- `common/photo-capture` PhotoCapture — field photos from the camera, stamped with time, location and a note, scaled before upload; tiles open full screen.
- `common/barcode-scanner` BarcodeScanner, BarcodeFallback — read QR codes and barcodes with the camera (browser `BarcodeDetector`); torch, camera switch, typed code and photo fallback; sheet on phones.
- `common/picture-editor` PictureEditor — a picture to show something on: pen, arrow, frame, numbered note, cover, crop, with undo; what is drawn is data.
- `common/pdf-viewer` PdfViewer — PDF pages in a scrolling frame: counter "3 / 12", page buttons, zoom, fit width, pinch, download; pdf.js loads lazily.
- `lib/grid-focus` tileAfter, nameAfter — where a key leads in a grid of tiles that wraps, and to the next name that begins with what was typed.
- `lib/barcode` barcodeFormats, usableFormats, scanProblem, scanMode, shouldReport… — the scanner's pure helpers and the detector wrapper.
- `lib/picture-marks` drawPicture, pictureNotes, emptyDrawing, markShapes… — what somebody drew on a picture as data, and the finished file of both, in which nothing under a cover is left.
- `lib/page-picture` takePagePicture — a picture of the page as somebody sees it, without asking or sharing a screen, with personal numbers taken out.
- `lib/pdf` openPdf, pdfProblem, stepZoom, pageBox, currentPage… — the only module that imports pdf.js, and the viewer's pure maths.

## Field work — [components/field-work.md](components/field-work.md)

- `common/inspection-checklist` InspectionChecklist — denetim form: one-tap answers, note and photos under failures, progress and finish at the bottom on phones; `readOnly` report.
- `common/sync-queue` SyncQueue, SyncQueueButton — records saved offline and waiting to be sent: list with errors and retry; cloud button with a count for the app bar.
- `common/route-list` RouteList — a day's stops: current one open with directions, call, done and skip; finished ones folded; reorder.
- `common/before-after` BeforeAfter — two photos under a draggable divider, or side by side.
- `lib/inspection` inspectionSummary, inspectionProblem… — inspection answers as data: counts, score, what is missing.
- `lib/sync` syncSummary, sortSyncItems — the queue's counts and order.
- `lib/route` routeSummary, moveStop, directionsUrl, formatDistance… — stops, distances and map links.

## Code and data — [components/code.md](components/code.md)

- `lib/highlight` highlightLines, languageOf — small syntax highlighter.
- `common/code-block` CodeBlock — read-only code with copy, and marks at its lines.
- `common/code-editor` CodeEditor — a field for scripts and settings files: coloured, line numbers, marks at lines, Tab indents.
- `common/code-mark` CodeMark, CodeLineMark — what there is to say about a line of code, at its number: the finding of a checker.
- `lib/text-edit` indentText, breakLine, applyTextEdit… — edits of a text field that Ctrl+Z takes back like typing.
- `common/text-diff` TextDiff — two versions of a text line by line: added, removed, equal parts folded; one column or side by side.
- `lib/text-diff` diffLines, diffRows — which lines of two texts stayed, and the rows to draw.
- `common/json-viewer` JsonViewer — collapsible JSON.
- `common/stack-trace` StackTrace — exception frames.
- `common/log-viewer` LogViewer — virtualised log lines.
- `lib/use-virtual` useVirtualizer — windowing hook.
- `lib/use-scrolls` useScrolls, overflows — whether a box scrolls, so it takes focus only then.
- `common/qr-code` QrCode — a QR code to scan: a link, an authenticator's set-up address (`uqr`, optional peer).
- `lib/qr` qrModules, qrPath — the module grid and its SVG path.

## Markdown — [components/markdown.md](components/markdown.md)

- `common/markdown` Markdown — Markdown as typeset content, safe for untrusted text.
- `common/markdown-viewer` MarkdownViewer — document viewer: contents, source view or editor, copy.
- `common/markdown-editor` MarkdownEditor — Markdown field with toolbar, shortcuts, preview.
- `lib/markdown` parseMarkdown, markdownOutline, safeUrl… — the parser.
- `lib/markdown-edit` toggleMark, toggleLines, continueList… — editing commands.

## AI assistant — [components/ai.md](components/ai.md)

- `common/chat-thread` ChatThread — chat column that follows the newest message, with a jump-to-end button.
- `common/chat-message` ChatMessage, ChatMessageActions — a user bubble or a streamed Markdown answer; copy, regenerate, thumbs.
- `common/prompt-input` PromptInput, PromptAttachment — growing prompt box with send/stop, attachments and tools.
- `common/prompt-suggestions` PromptSuggestions — suggested prompts as chips or cards.
- `common/reasoning` Reasoning — thinking steps folded under one line.
- `common/tool-call` ToolCall — a tool call's status, input and output; asks for approval.
- `common/sources` SourceList, Citation, citationLinks — the sources of an answer and the numbers in its text.
- `common/ai-disclosure` AiDisclosure — "Yapay zekâ ile üretildi" badge or reminder line.
- `lib/markdown-stream` closeStreamingMarkdown — closes half-written Markdown while it streams.
- `lib/use-stick-to-bottom` useStickToBottom, isAtBottom — keep a scroll box at its end while it grows.

## Audit log — [components/audit.md](components/audit.md)

- `common/audit-log` AuditList, AuditViewer — history of changes: list, field-by-field detail, revert.
- `lib/audit` diffRecords, revertPlan, groupAuditByDay… — audit records and what reverting does.

## Panels and long lists — [components/panels.md](components/panels.md)

- `common/resizable` ResizablePanelGroup, ResizablePanel, ResizableHandle — split views (stacked on phones, and in a narrow place with `stackBelow`).
- `common/side-panel` SidePanelArea, SidePanel, useSidePanelOpen — a panel inside a dialog or a part of the page that narrows what stands beside it, with a splitter; its share and whether it was open can be remembered.
- `common/virtual-list` VirtualList — windowed list.

## Design surfaces — [components/design-tools.md](components/design-tools.md)

- `layout/dock-layout` DockLayout, DockPanel — tabbed panels around a drawing: fold, resize, remembered; over it in a narrow window, from below on phones.
- `common/object-inspector` ObjectInspector, InspectorProperty… — the properties of what is selected: categories, favourites, search, parts, explanation.
- `common/inspector-fields` InspectorText, InspectorNumber, InspectorColor, InspectorFont, AlignmentPad… — its cells: frameless controls named by their row.
- `common/toolbox` Toolbox — tools to press, double press or drag onto a drawing; one may ask something first.
- `common/grid-size-picker` GridSizePicker — how many columns and rows a new table has, pointed at.
- `common/ruler` Ruler — a ruler at any zoom, in stretches that each begin at zero.
- `common/code-field` CodeField — a field for a formula, SQL or JSON, coloured as it is typed, problems underlined, with completion.
- `common/template-field` TemplateField — a text with named places in it that are filled in later, as chips: a form letter, a label.
- `common/rich-text-editor` RichTextEditor — formatted text as one writes a letter: headings, lists, tables, colours, and named places filled in later.
- `lib/dock` useDock… — which panels stand around a work area.
- `lib/inspector` inspectorSections, readCellNumber… — the inspector's order, search and numbers.
- `lib/ruler` rulerTicks — the marks of a ruler.
- `lib/template` normalizeTemplate, sameTemplate, templateText — the value of a TemplateField, joined, compared and read out.
- `lib/rich-text` cleanRichText, richTextParts, richTextLetters — the small HTML of a RichTextEditor, cleaned, taken apart and read out.
- `lib/focus-return` useFocusReturn, focusPlace — the focus goes back to where it was when a layer closes, or stays near it.
- `lib/words` KitWords, useKitWords — the words components say by themselves, in another language; `lib/english` english — those of English.
- `lib/pointer-drag` startPointerDrag — a drag with threshold, one call per frame, keys and Escape.

## Module launcher — [components/launcher.md](components/launcher.md)

- `common/module-launcher` ModuleLauncher, ModuleGroup, ModuleGrid, ModuleTile, searchModules — searchable app grid.

## Navigation and layout — [components/navigation.md](components/navigation.md)

- `ui/tabs` Tabs…, TabsNav — page sections; link tabs. A row that does not fit scrolls and has a menu of the other tabs.
- `common/tabs-menu` TabsMenu, useTabsOverflow, tabsFade — that menu, for a row of tabs of your own.
- `ui/breadcrumb` Breadcrumb… — parent pages trail.
- `common/site-menu` SiteMenu — a public site's top menu: panels of links on desktop, a sheet on phones.
- `ui/navigation-menu` NavigationMenu… — the Radix parts behind it.
- `lib/place-panel` placePanel — where a panel drawn in place opens so that it can be seen.
- `ui/collapsible` Collapsible… — show/hide region.
- `ui/scroll-area` ScrollArea — styled scroll container.
- `ui/separator` Separator — rule.
- `common/kbd` Kbd — keyboard key.

## Maps — [components/maps.md](components/maps.md)

- `common/map-view` MapView — GeoJSON drawings on a street map, pictures from above or no ground, with zoom, "back to the drawing", layers of thousands of shapes with their colours, marks, patterns and pictograms, a legend and a key, arrows on lines that run one way, and a card for a pressed one; somebody can put a point on it or draw a line that goes exactly onto what is there; in a card, a dialog or a whole page; OpenLayers loads lazily.
- `common/map-base` MapBases, openStreetMap, googleSatellite, useMapBase, noMapBase — the grounds that every map offers behind its button "Altlık", and the choice that the browser remembers.
- `common/map-sketch-card` MapSketchCard — the card on the map while somebody draws: what the next press does, a problem with the place, and the buttons.
- `common/map-panel` MapPanel, MapPanelSection — what a page says beside the map that fills it, such as the numbers of an answer: what it is about at the top, and cards below it; under the map on a phone.
- `common/map-sign` MapSign — the sign of a layer or a shape as the map draws it, also a disc with a number or a pictogram and a field with a pattern, for the words beside the map.
- `common/map-key` MapKey, namedLayers — what the colours, patterns and pictograms of a map mean, by layer; `MapView` opens it with a button.
- `common/place-icons` SwingIcon, SlideIcon, BasketballIcon, FootballIcon, BenchIcon, GazeboIcon, FloodlightIcon… — pictograms of outdoor places that lucide-react lacks, for maps, menus and buttons.
- `common/coordinate-menu` CoordinateMenu — "Koordinatları indir": the corners of a drawing as TXT, NCN, CSV, GSI, SDR, KML, KMZ or GeoJSON.
- `common/coordinate-import` CoordinateImport, drawingOf — reads such a file, lists its points and draws them.
- `lib/coordinate-file` coordinateFile, coordinateText, coordinatePoints, coordinateFileName, coordinateFormats — the files, without a button.
- `lib/coordinate-read` readCoordinates, shapeOfPoints, coordinateFileTypes — reads them, by what they hold.
- `lib/map-shapes` geometryExtent, focusExtent, sameShapes, holds, widened, scaleBar — the types of the shapes and the arithmetic around them.
- `lib/map-sketch` metersBetween, bearingBetween, metersAlong, metersText, nearestOnLine… — lengths and areas on the ground, and what a place on a map goes onto.
- `lib/map-looks` mapPatterns, patternFill, iconLines, iconImage… — the patterns of areas and the pictograms on a map.
- `lib/map-flow` flowRuns, flowArrows, arrowImage… — the arrows on lines that run one way: where they stand, how they glide, and their picture.
- `lib/map` openMap, readMapPaint — the one place OpenLayers is imported; what `MapView` is built on.

## Charts — [components/charts.md](components/charts.md)

Every chart is Apache ECharts; do not draw one by hand or add a library.

- `charts/echart` EChart — any ECharts option in the kit's theme, with a data table.
- `lib/chart-theme` ChartTheme, withAlpha, verticalFade, escapeHtml… — chart colours from tokens.
- `lib/echarts` echarts — the kit's ECharts build (Turkish locale).
- `charts/stacked-bars` StackedBars — small stacked bars over time (SVG).
- `charts/sparkline` Sparkline — tiny trend line (SVG).

## Data display — [components/data-display.md](components/data-display.md)

- `common/stat-strip` StatStrip, Stat, StatTrend — KPI cards grid, with the change since the period before and a small chart.
- `common/permission-matrix` PermissionMatrix — role × permission table for hundreds of both: windowed, sticky names, groups, search, unsaved changes; one role at a time on phones.
- `common/data-table` DataTable, DataColumn, groupRows, treeRows — sortable records table: frozen first column and fixed header for wide tables, headings between the rows (`groupOf`), tree rows (`getSubRows`, `outline` for a chart or a table of contents), a current row, checked rows with a bar for bulk actions (`checkable`, `bulkActions`), totals (`total` of a column); one-line cells, whole under the pointer; download in the footer; a native-style list with a sort sheet on phones.
- `common/entry-table` EntryTable, EntryColumn, EntryChange — many numbers typed one after the other: Enter goes to the next row, a copied column fills the rows below, each number saves itself, sums in the headings and at the end; a list with one field a row on phones.
- `common/sheet-table` SheetTable, SheetColumn, SheetRow — an official table to read: headings in two levels, lines between the cells, sums in bold, the first columns in place while the others scroll, only the rows in view drawn.
- `common/ledger-sheet` LedgerSheet, LedgerField, LedgerNumber, LedgerNote, LedgerRow, LedgerEntry, LedgerControl — the sheet of a ledger as the printed form has it: fields, lines with a code and an amount on one of two sides, sums, and a foot between the same vertical lines; written with the keyboard alone, with a search for the code and for the record of a line, thousands of lines with a search; blocks and a sheet for each line on phones.
- `lib/ledger-lines` ledgerSums, ledgerGap, gapFor, sideFor, afterEnter, findLines, isBlankLine, isWholeCode, withCode, withSubject — exact sums of both sides, what one lacks, what another code or another record changes in a line, and the keys and the search of a `LedgerSheet`.
- `lib/sheet-layout` sheetHeadings, pinnedOffsets, sheetPlaces, rowsInView — the headings, the places, and the rows in view of a sheet, without a page.
- `lib/entry-grid` columnsThatFit, columnWidths, headedRows, pastedCells, entryMove — the columns, the headings, the paste, and the keys of `EntryTable`.
- `lib/entry-queue` createEntryQueue, isUnsaved — values that save themselves, one save after the other, with those that failed.
- `common/table-export` TableExport, TableExportProvider — "Dışa aktar": the records on the screen or all of them as an Excel, OpenOffice, CSV or text file.
- `common/overflow-tip` OverflowTip — the whole of the texts that "…" cuts, in one tooltip for a table or list.
- `common/record-list` RecordList, RecordRow — a few records as rows: leading picture, title, badge, a line, actions or a number at the end; `renderLink` makes a row one link, `onSelect` one button that chooses it; `dense` for a narrow place.
- `common/pagination` Pagination, pageWindow — pages and page size.
- `common/table` theadClass, thClass, trClass, tdClass — classes for native tables.
- `ui/avatar` Avatar… — picture/initials, status, groups.
- `common/user-avatar` UserAvatar, UserAvatarGroup — avatar from a person.
- `lib/clipboard` writeClipboard — copies a text, on a page without https too, and says whether it did.
- `common/copy-button` CopyButton, SecretValue, WholeWords, copyText — copy with toast; a secret in a code box (`wrap` shows a long one whole); the letters of a command that wraps at its spaces.

## Reports — [components/reports.md](components/reports.md)

- `common/report-viewer` ReportViewer — KentOS Rapor viewer: parameter panel, paged HTML document, thumbnails, outline, search, drill-down and sort regions, export, print; sheets and a bottom bar on phones.
- `common/report-parameter-form` ReportParameterForm, useReportParameterForm — the report's parameter form alone; every edit goes through the service.
- `lib/report` ReportViewerApi, ReportViewerError… — the report service contract (implement it in the app) and form, tree, interaction and export helpers.
- `lib/report-document` searchReportHtml, parseHtmlOutline, documentUrlOfPage, resolveReportScale… — search, outline, parts and zoom for the paged HTML document.

## Legal references — [components/legal.md](components/legal.md)

- `common/legal-chip` LegalChip, LegalArticle, formatArticles… — legal text + articles as a chip coloured by importance; details in a popover or sheet.
- `common/kvkk-chip` KvkkChip, kvkkArticleTitle — personal-data (KVKK) notice with its legal grounds.

## Appearance — [components/appearance.md](components/appearance.md)

- `common/appearance-panel` AppearancePanel — every appearance choice.

## Helpers — [components/helpers.md](components/helpers.md)

- `lib/utils` cn, idRefs, ariaOn, switchedOff — class merging, the ids of an `aria-describedby`, an `aria-*` state, a link that is off.
- `lib/format` formatNumber, formatDecimals, formatDate, formatRelative… — tr-TR formatting.
- `lib/search` foldText, matchesQuery, matchRanges, compareText — Turkish-aware filtering, match marking and sorting.
- `lib/filter` toWire, parseFilter, serializeFilter, filterStructure, fillFilter, withKnownFields, countConditions… — the advanced filter as data and its JSON: complete conditions only, a template's structure without values, and the values of a filter put back into it.
- `lib/theme` useAppearance, configureAppearance, setBrandColor, onAppearanceChange, restoreAppearance… — appearance store, with the institution's colour ([theming.md](theming.md)).
- `lib/use-mobile` useIsMobile, useIsNarrow — the phone/desktop switch (768px); a box too narrow for a wide layout.
- `lib/size-memory` SizeMemoryProvider, useSavedSize — the sizes people give to windows, drawers and panels: in the browser, or in the user's settings on the server.
- `lib/shortcut` useShortcuts, useShortcutFocus, formatShortcut… — keyboard shortcuts and their keycap texts.
- `lib/sheet-drag` useSheetDrag — pulls a bottom sheet down to close it.
- `lib/scrollbar` useScrollbarWidth, scrollbarWidth — the room of a scroll bar, so nothing moves when it comes or goes.
- `lib/hold-place` holdPlace — a page scrolled down stays there when its content gets shorter.
- `lib/sheet-viewport` followVisualViewport, focusSheetOnTouch — sheets above the keyboard.
- `lib/fullscreen` usePortalContainer — overlays above an element shown full screen.
- `lib/opening-press` endsOpeningPress — the release that opened a menu chooses nothing.
- `lib/swipe-dismiss` attachSwipeDismiss — swipe to close side panels.
- `lib/layers` stopSubmitAtEdge, keepOpenOnToast — a form in a layer never submits the one below, and a toast press never closes a layer.
- `lib/table-file` tableFile, tableFileName — a table as an Excel, OpenOffice, CSV or text file, without a library.
- `lib/save-file` saveFile — puts a file made in the browser in the downloads.
- `lib/print-file` printFile, canPrintPdfInFrame — prints a PDF that the application holds, in the print window of the browser or in a tab of its own.
- `lib/zip` zip, unzip, crc32 — a ZIP archive, for formats that are one inside.

Tokens: [tokens.md](tokens.md). Appearance: [theming.md](theming.md).
Wiring an app: [integration.md](integration.md). Design rules:
[../DESIGN.md](../DESIGN.md).
