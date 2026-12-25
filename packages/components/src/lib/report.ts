/*
 * The report service contract the report viewer talks to, and the pure rules
 * around it. The server decides everything: the form is its projection
 * (`FormDto`), every edit goes back through `applyForm`, and the document is
 * an HTML artifact paged by `#kos-page-N` anchors. The application supplies an
 * object that implements `ReportViewerApi` (HTTP adapters live with the
 * report service, not in the kit).
 */

/** A value as it travels on the wire: scalars, lists and `{ from, to }` ranges. */
export type WireValue = string | number | boolean | null | WireValue[] | { from?: WireValue; to?: WireValue };
/** The form's values, by parameter name. */
export type FormValues = Record<string, WireValue>;

/** The editor the server picked for a parameter. */
export type EditorKind =
  | "hidden"
  | "text"
  | "multilineText"
  | "integer"
  | "number"
  | "currency"
  | "boolean"
  | "date"
  | "time"
  | "dateTime"
  | "dateRange"
  | "numberRange"
  | "month"
  | "quarter"
  | "year"
  | "timeRange"
  | "treePicker"
  | "multiTreePicker"
  | "select"
  | "multiSelect"
  | "checkList"
  | "entityPicker"
  | "multiEntityPicker";

/** How a field is drawn. */
export type FieldState = "normal" | "modified" | "error" | "disabled";
/** What an export format keeps: the page, the grid or only the data. */
export type ExportFidelity = "page" | "grid" | "data";
/** How a run ended. */
export type RunOutcome = "ready" | "cached" | "queued" | "forbidden" | "notFound" | "failed";

/** One validation error. */
export interface FieldErrorDto {
  name: string;
  code: string;
  message: string;
}

/** One choice of a list, picker or tree (`parentValue` places it in a tree). */
export interface OptionDto {
  value: WireValue;
  display: string;
  description?: string | null;
  isDisabled: boolean;
  parentValue?: WireValue;
}

/** A range as text, and the server's caption for it ("Mart 2026"). */
export interface RangeTextDto {
  from: string;
  to: string;
  caption?: string | null;
}

/** One parameter as the server projects it. */
export interface FormFieldDto {
  name: string;
  caption: string;
  editor: EditorKind;
  valueType: string;
  typeChip: string;
  isMultiValue: boolean;
  isRange: boolean;
  isRequired: boolean;
  placeholder?: string | null;
  helpText?: string | null;
  columnSpan: number;
  order: number;
  dependsOn: string[];
  dependents: string[];
  visible: boolean;
  enabled: boolean;
  dirty: boolean;
  state: FieldState;
  value: WireValue;
  text?: string | null;
  rangeText?: RangeTextDto | null;
  options?: OptionDto[] | null;
  hasOptions: boolean;
  supportsSearch: boolean;
  supportsPaging: boolean;
  pageSize: number;
  errors: FieldErrorDto[];
  /** Server-side presets for date and period fields ("thisMonth", …). */
  presets?: string[];
}

/** A titled group of fields. */
export interface FormSectionDto {
  key?: string | null;
  caption: string;
  order: number;
  fields: string[];
}

/** One export format the report offers. */
export interface ExportFormatDto {
  id: string;
  glyph: string;
  label: string;
  fidelity: ExportFidelity;
}

/** A note the server attaches to the form or to a field. */
export interface FormNoteDto {
  field?: string | null;
  code: string;
  severity: "error" | "warning" | "info";
  message: string;
}

/** The whole parameter form. `level` is the reader's right: none, view, run, publish or manage. */
export interface FormDto {
  code: string;
  name: string;
  description?: string | null;
  level?: string;
  isEmpty: boolean;
  sections: FormSectionDto[];
  fields: FormFieldDto[];
  valid: boolean;
  errors: FieldErrorDto[];
  formats: ExportFormatDto[];
  values: FormValues;
  notes?: FormNoteDto[];
}

/** One page of a picker's options. */
export interface OptionsPageDto {
  items: OptionDto[];
  totalCount: number;
  hasMore: boolean;
}

/** The values of the reader's last run. */
export interface LastValuesDto {
  runId: string;
  ranUtc: string;
  values: FormValues;
}

/** A saved set of values. */
export interface ParameterSetDto {
  id: number;
  name: string;
  values: FormValues;
  isShared: boolean;
  isMine: boolean;
  ownerName?: string | null;
  updatedUtc: string;
}

/** What saving a set sends. */
export interface ParameterSetInput {
  name: string;
  values?: FormValues;
  share?: boolean;
}

/** What a report filter condition did. */
export type FilterOutcome = "applied" | "narrowed" | "emptied" | "dropped";
/** Where the filter sits in the query. */
export type FilterPlacement = "none" | "inline" | "wrapped";

/** One condition of the report filter. */
export interface RunFilterConditionDto {
  key: string;
  field: string;
  target: string;
  operator: string;
  value?: string | null;
  outcome: FilterOutcome;
}

/** The filter one data source ran with. */
export interface RunFilterDto {
  source: string;
  placement: FilterPlacement;
  appliedCount: number;
  droppedCount: number;
  conditions: RunFilterConditionDto[];
}

/** A warning the run produced. */
export interface RunWarningDto {
  code: string;
  severity: string;
  message: string;
  path?: string;
  elementName?: string;
}

/** The answer to a run. */
export interface RunResultDto {
  outcome: RunOutcome;
  runId: string;
  cacheEntryId?: string | null;
  format: string;
  pageCount: number;
  durationMs: number;
  rowCount: number;
  errorCode?: string | null;
  errorMessage?: string | null;
  filterSummary?: string | null;
  reportFilter?: RunFilterDto[];
  warnings: RunWarningDto[];
  viewUrl?: string | null;
  printUrl?: string | null;
  printPdfUrl?: string | null;
  /** An address with `{format}` in it, for the export menu. */
  exportUrlPattern: string;
  statusUrl?: string | null;
  outputUrl?: string | null;
  /** Page size in points. */
  pageWidth?: number | null;
  pageHeight?: number | null;
  /** Some pages of the document, with `{from}` and `{to}` in it: how a long one is read (`LONG_DOCUMENT_PAGES`). */
  pagesUrlPattern?: string | null;
  /** Where a word stands in all pages of the document, with `{text}` in it; answers with a `ReportSearchResult`. */
  searchUrlPattern?: string | null;
  /** An address with `{page}` in it, for thumbnails. */
  thumbnailUrlPattern?: string | null;
  outlineUrl?: string | null;
  regionsUrl?: string | null;
  interactive?: boolean;
  interaction?: InteractionState | null;
}

/** The state of a queued run. */
export interface RunStatusDto {
  runId: string;
  status: string;
  phase?: string | null;
  pagesCompleted: number;
  rowsRead?: number;
  cacheEntryId?: string | null;
  format: string;
  pageCount: number;
  durationMs: number;
  errorCode?: string | null;
  errorMessage?: string | null;
  isRunning: boolean;
  viewUrl?: string | null;
  printUrl?: string | null;
  printPdfUrl?: string | null;
  outputUrl?: string | null;
  pageWidth?: number | null;
  pageHeight?: number | null;
  pagesUrlPattern?: string | null;
  searchUrlPattern?: string | null;
  thumbnailUrlPattern?: string | null;
  outlineUrl?: string | null;
}

/** Which output an address is asked for. */
export interface OutputRef {
  runId?: string | null;
  cacheEntryId?: string | null;
}
/** A run id or an output reference. */
export type OutputTarget = string | OutputRef;

/** One edit sent to `applyForm`. */
export type FormChange =
  | { kind: "value"; field: string; value: WireValue }
  | { kind: "preset"; field: string; preset: string }
  | { kind: "reset" };

/** Paging of an options request. */
export interface OptionPage {
  skip?: number;
  take?: number;
}

/** Extra settings of a run. */
export interface RunOptions {
  pageRange?: string;
  dpi?: number;
  fit?: RunFit;
  interaction?: InteractionState;
  parentRunId?: string;
  expandAll?: boolean;
  signal?: AbortSignal;
}

/** The reader's drill-downs and sort on an interactive report. */
export interface InteractionState {
  toggled: string[];
  sort: InteractiveSortState | null;
  expandAll: boolean;
}

/** The column an interactive report is sorted by. */
export interface InteractiveSortState {
  bandName: string;
  fieldName: string;
  descending: boolean;
}

/** What a clickable region does. */
export type RegionKind = "drillDown" | "sort" | "navigate";

/** A clickable area of a page, in points from the page's top left. */
export interface Region {
  kind: RegionKind;
  key: string;
  x: number;
  y: number;
  width: number;
  height: number;
  expanded: boolean | null;
  label: string;
  target: string | null;
  window?: string | null;
}

/** Every clickable region of a run. */
export interface RegionsDocument {
  unit: "pt";
  pageWidth: number;
  pageHeight: number;
  pages: RegionsPage[];
}

/** The regions of one page (`index` counts from 0). */
export interface RegionsPage {
  index: number;
  regions: Region[];
}

/** What an interaction re-run sends. */
export interface InteractRequest extends RunOptions {
  values: FormValues;
  format: string;
}

/** Lay the HTML out for the screen's width. */
export type RunFit = "width";

/** One heading of the document outline. */
export interface OutlineNodeDto {
  text: string;
  page: number;
  anchor: string;
  children: OutlineNodeDto[];
}

/** A run's outline. */
export interface RunOutlineDto {
  runId: string;
  pageCount: number;
  nodes: OutlineNodeDto[];
}

/** Formats the parameter document can be had in. */
export type ParametersDocumentFormat = "markdown" | "json" | "json-schema" | "openapi";

/** A file describing the report's parameters. */
export interface ParametersDocument {
  format: ParametersDocumentFormat;
  contentType: string;
  fileName: string;
  text: string;
}

/** The report service, as the application provides it to `ReportViewer` and `ReportParameterForm`. */
export interface ReportViewerApi {
  getForm(code: string, values?: FormValues, signal?: AbortSignal): Promise<FormDto>;
  applyForm(code: string, state: FormValues, change: FormChange, signal?: AbortSignal): Promise<FormDto>;
  getOptions(
    code: string,
    field: string,
    search?: string,
    parent?: FormValues,
    page?: OptionPage,
    signal?: AbortSignal,
  ): Promise<OptionsPageDto>;
  run(code: string, values: FormValues, format: string, options?: RunOptions): Promise<RunResultDto>;
  getRunStatus(runId: string, signal?: AbortSignal): Promise<RunStatusDto>;
  outputUrl(target: OutputTarget, format: string): string;
  thumbnailUrl?(runId: string, page: number, dpi?: number): string;
  getOutline?(runId: string, documentUrl?: string | null, signal?: AbortSignal): Promise<RunOutlineDto>;
  parametersDocument?(code: string, format: ParametersDocumentFormat): Promise<ParametersDocument>;
  resolveDisplay?(
    code: string,
    field: string,
    values: FormValues,
    resolve: WireValue[],
  ): Promise<OptionsPageDto>;
  cancelRun?(runId: string): Promise<void>;
  getLastValues?(code: string, signal?: AbortSignal): Promise<LastValuesDto | null>;
  getParameterSets?(code: string, signal?: AbortSignal): Promise<ParameterSetDto[]>;
  saveParameterSet?(code: string, input: ParameterSetInput): Promise<ParameterSetDto>;
  updateParameterSet?(code: string, id: number, input: ParameterSetInput): Promise<ParameterSetDto>;
  deleteParameterSet?(code: string, id: number): Promise<void>;
  listFormats?(code?: string): Promise<ExportFormatDto[]>;
  getRegions?(code: string, runId: string, signal?: AbortSignal): Promise<RegionsDocument>;
  interact?(
    code: string,
    runId: string,
    state: InteractionState,
    request: InteractRequest,
  ): Promise<RunResultDto>;
  navigateToReport?(code: string, values: Record<string, string>, target?: string | null): void;
}

/** An RFC 7807 problem document. */
export interface ProblemDocument {
  status?: number;
  title?: string;
  detail?: string;
  errorCode?: string;
  errors?: FieldErrorDto[];
  [extension: string]: unknown;
}

/** The error every `ReportViewerApi` call rejects with. */
export class ReportViewerError extends Error {
  readonly status: number;
  readonly errorCode: string;
  readonly errors?: FieldErrorDto[];
  readonly problem: ProblemDocument;

  constructor(status: number, problem: ProblemDocument) {
    super(problem.detail ?? problem.title ?? `HTTP ${status}`);
    this.name = "ReportViewerError";
    this.status = status;
    this.errorCode = problem.errorCode ?? problem.title ?? `HTTP${status}`;
    this.problem = problem;
    if (problem.errors && problem.errors.length > 0) {
      this.errors = problem.errors;
    }
  }
}

/** Any thrown value as a `ReportViewerError`. */
export function asReportError(failure: unknown): ReportViewerError {
  return failure instanceof ReportViewerError
    ? failure
    : new ReportViewerError(0, { detail: failure instanceof Error ? failure.message : String(failure) });
}

// ── Form values ────────────────────────────────────────────────────────────

/** The values after a change, as the browser keeps them until the server answers. */
export function applyChange(state: FormValues, change: FormChange): FormValues {
  if (change.kind === "reset") {
    return {};
  }
  if (change.kind === "preset") {
    return { ...state };
  }
  const next = { ...state };
  const empty =
    change.value === null ||
    change.value === undefined ||
    change.value === "" ||
    (Array.isArray(change.value) && change.value.length === 0);
  if (empty) {
    delete next[change.field];
  } else {
    next[change.field] = change.value;
  }
  return next;
}

/** A wire value as a comparable text key (options are compared by it). */
export function optionKey(value: WireValue | undefined): string {
  return value === null || value === undefined
    ? ""
    : typeof value === "object"
      ? JSON.stringify(value)
      : String(value);
}

/** The option value a key stands for, or the key itself. */
export function fromKey(key: string, options: readonly OptionDto[]): WireValue {
  return options.find((option) => optionKey(option.value) === key)?.value ?? key;
}

/** The `{ from, to }` of a range value, or empties. */
export function rangeOf(value: WireValue): { from: WireValue; to: WireValue } {
  return value && typeof value === "object" && !Array.isArray(value)
    ? { from: value.from ?? null, to: value.to ?? null }
    : { from: null, to: null };
}

/** A range value from its ends; both empty gives `null`. */
export function toRange(from: WireValue, to: WireValue): WireValue {
  const blank = (v: WireValue) => v === null || v === undefined || v === "";
  return blank(from) && blank(to) ? null : { from: blank(from) ? null : from, to: blank(to) ? null : to };
}

/** The values of a multi field as a list. */
export function listOf(value: WireValue): WireValue[] {
  return Array.isArray(value) ? value : value === null || value === undefined || value === "" ? [] : [value];
}

const pad = (n: number) => String(n).padStart(2, "0");

/** A local day as the wire's `yyyy-mm-dd`. */
export function isoDay(day: Date): string {
  return `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`;
}

/** A local time as the wire's `yyyy-mm-ddTHH:mm`. */
export function isoDateTime(moment: Date): string {
  return `${isoDay(moment)}T${pad(moment.getHours())}:${pad(moment.getMinutes())}`;
}

/** A wire date or date-time (`2026-03-01`, `2026-03-01T09:30`) as a local `Date`. */
export function wireDate(value: WireValue | undefined): Date | null {
  if (typeof value !== "string") {
    return null;
  }
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/.exec(value);
  if (!m) {
    return null;
  }
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4] ?? 0), Number(m[5] ?? 0));
  return Number.isNaN(d.getTime()) || d.getMonth() !== Number(m[2]) - 1 ? null : d;
}

/** A wire time (`09:30`, `09:30:00`) as `HH:mm`, or `null`. */
export function wireTime(value: WireValue | undefined): string | null {
  return typeof value === "string" && /^\d{2}:\d{2}/.test(value) ? value.slice(0, 5) : null;
}

/** The year and month a period value starts at (`{ from: "2026-04-01" }`, `2026-04` and `2026-Q2` → 2026, 4). */
export function periodParts(value: WireValue): { year: number; month: number } | null {
  const from = rangeOf(value).from ?? value;
  const parts = typeof from === "string" ? /^(\d{4})(?:-Q([1-4])|-(\d{2})\b.*)?$/.exec(from) : null;
  if (!parts) {
    return null;
  }
  const month = parts[2] ? Number(parts[2]) * 3 - 2 : Number(parts[3] ?? 1);
  return month >= 1 && month <= 12 ? { year: Number(parts[1]), month } : null;
}

/** The wire value of a period cell: `2026`, `2026-Q2` or `2026-04`. */
export function periodValue(kind: "month" | "quarter" | "year", year: number, part = 1): string {
  return kind === "year" ? String(year) : kind === "quarter" ? `${year}-Q${part}` : `${year}-${pad(part)}`;
}

/** Fields that need a whole row of the form grid. */
export function isWideEditor(editor: EditorKind): boolean {
  return (
    editor === "dateRange" ||
    editor === "numberRange" ||
    editor === "timeRange" ||
    editor === "multilineText" ||
    editor === "multiSelect" ||
    editor === "checkList" ||
    editor === "multiEntityPicker" ||
    editor === "treePicker" ||
    editor === "multiTreePicker"
  );
}

/** The visible fields grouped by section in order, with fields no section names in a last, untitled group. */
export function formSections(form: FormDto): { key: string; caption: string; fields: FormFieldDto[] }[] {
  const byName = new Map(form.fields.map((field) => [field.name, field]));
  const placed = new Set<string>();
  const groups = [...form.sections]
    .sort((a, b) => a.order - b.order)
    .map((section, index) => {
      const fields = section.fields
        .map((name) => byName.get(name))
        .filter((field): field is FormFieldDto => field !== undefined);
      for (const field of fields) {
        placed.add(field.name);
      }
      return {
        key: section.key ?? `section-${index}`,
        caption: section.caption,
        fields: fields.filter(shown).sort((a, b) => a.order - b.order),
      };
    });
  const rest = form.fields
    .filter((field) => !placed.has(field.name) && shown(field))
    .sort((a, b) => a.order - b.order);
  if (rest.length > 0) {
    groups.push({ key: "rest", caption: "", fields: rest });
  }
  return groups.filter((group) => group.fields.length > 0);
}

function shown(field: FormFieldDto): boolean {
  return field.visible && field.editor !== "hidden";
}

// ── Option trees ───────────────────────────────────────────────────────────

/** One option in its place in a tree. */
export interface OptionTreeNode {
  option: OptionDto;
  /** 0 for a root. */
  depth: number;
  hasChildren: boolean;
  /** Captions from the root down to this one. */
  path: string[];
}

/**
 * A flat page of options in the order a tree is drawn: each root followed by
 * everything under it, siblings in the server's order. An option whose parent
 * is missing (another page, a search, a cycle) becomes a root.
 */
export function arrangeTree(options: readonly OptionDto[]): OptionTreeNode[] {
  const byKey = new Map<string, OptionDto>();
  for (const option of options) {
    const id = optionKey(option.value);
    if (!byKey.has(id)) {
      byKey.set(id, option);
    }
  }
  const children = new Map<string, OptionDto[]>();
  const roots: OptionDto[] = [];
  for (const option of options) {
    const parent = optionKey(option.parentValue);
    if (parent === "" || !byKey.has(parent) || parent === optionKey(option.value)) {
      roots.push(option);
      continue;
    }
    const list = children.get(parent);
    if (list) {
      list.push(option);
    } else {
      children.set(parent, [option]);
    }
  }
  const arranged: OptionTreeNode[] = [];
  const drawn = new Set<string>();
  const walk = (option: OptionDto, depth: number, above: string[]): void => {
    const id = optionKey(option.value);
    if (drawn.has(id)) {
      return;
    }
    drawn.add(id);
    const path = [...above, option.display];
    const under = children.get(id) ?? [];
    arranged.push({ option, depth, hasChildren: under.length > 0, path });
    for (const child of under) {
      walk(child, depth + 1, path);
    }
  };
  for (const root of roots) {
    walk(root, 0, []);
  }
  for (const option of options) {
    const id = optionKey(option.value);
    if (!drawn.has(id)) {
      drawn.add(id);
      arranged.push({ option, depth: 0, hasChildren: false, path: [option.display] });
    }
  }
  return arranged;
}

/** Every option at or under `value`: what ticking a branch ticks. */
export function branchOf(arranged: readonly OptionTreeNode[], value: WireValue): OptionDto[] {
  const id = optionKey(value);
  const start = arranged.findIndex((node) => optionKey(node.option.value) === id);
  if (start < 0) {
    return [];
  }
  const head = arranged[start] as OptionTreeNode;
  const branch = [head.option];
  for (let i = start + 1; i < arranged.length && (arranged[i] as OptionTreeNode).depth > head.depth; i++) {
    branch.push((arranged[i] as OptionTreeNode).option);
  }
  return branch;
}

/** The rows a search leaves: what matched and the ancestors that lead to it. */
export function filterTree(arranged: readonly OptionTreeNode[], term: string): OptionTreeNode[] {
  const text = term.trim().toLocaleLowerCase("tr");
  if (text === "") {
    return [...arranged];
  }
  const keep = new Set<number>();
  arranged.forEach((node, index) => {
    if (!node.option.display.toLocaleLowerCase("tr").includes(text)) {
      return;
    }
    keep.add(index);
    let depth = node.depth;
    for (let above = index - 1; above >= 0 && depth > 0; above--) {
      const row = arranged[above] as OptionTreeNode;
      if (row.depth < depth) {
        keep.add(above);
        depth = row.depth;
      }
    }
  });
  return arranged.filter((_, index) => keep.has(index));
}

/** The rows left visible when the given branches are collapsed. */
export function visibleTreeRows(
  arranged: readonly OptionTreeNode[],
  collapsed: ReadonlySet<string>,
): OptionTreeNode[] {
  const rows: OptionTreeNode[] = [];
  let hideBelow = Number.POSITIVE_INFINITY;
  for (const node of arranged) {
    if (node.depth > hideBelow) {
      continue;
    }
    hideBelow = Number.POSITIVE_INFINITY;
    rows.push(node);
    if (node.hasChildren && collapsed.has(optionKey(node.option.value))) {
      hideBelow = node.depth;
    }
  }
  return rows;
}

// ── Interaction ────────────────────────────────────────────────────────────

/** No drill-down, no sort. */
export const NO_INTERACTION: InteractionState = { toggled: [], sort: null, expandAll: false };

/** True when the reader has not changed the report's own drill-downs or sort. */
export function isDefaultInteraction(state: InteractionState): boolean {
  return state.toggled.length === 0 && state.sort === null && !state.expandAll;
}

/** Opens or closes one drill-down (the set stays sorted, so equal states compare equal). */
export function toggleRegion(state: InteractionState, key: string): InteractionState {
  const toggled = state.toggled.includes(key)
    ? state.toggled.filter((one) => one !== key)
    : [...state.toggled, key].sort();
  return { ...state, toggled };
}

/** The regions of a page counted from 1. */
export function regionsOfPage(document: RegionsDocument | null, page: number): Region[] {
  return document?.pages.find((one) => one.index === page - 1)?.regions ?? [];
}

/** True when any page has a region. */
export function hasRegions(document: RegionsDocument | null): boolean {
  return (document?.pages ?? []).some((page) => page.regions.length > 0);
}

/** A sort direction; empty when the column is not the sorted one. */
export type SortDirection = "" | "asc" | "desc";

function parseSortKey(key: string): { bandName: string; fieldName: string } | null {
  const cut = key.indexOf("|");
  return cut <= 0 || cut === key.length - 1
    ? null
    : { bandName: key.slice(0, cut), fieldName: key.slice(cut + 1) };
}

function sameColumn(sort: InteractiveSortState, bandName: string, fieldName: string): boolean {
  return (
    sort.bandName.toLowerCase() === bandName.toLowerCase() &&
    sort.fieldName.toLowerCase() === fieldName.toLowerCase()
  );
}

/** Sorts by a `band|field` column: ascending, then descending, then off. */
export function cycleSort(state: InteractionState, key: string): InteractionState {
  const parsed = parseSortKey(key);
  if (!parsed) {
    return state;
  }
  const current = state.sort;
  if (current && sameColumn(current, parsed.bandName, parsed.fieldName)) {
    return { ...state, sort: current.descending ? null : { ...current, descending: true } };
  }
  return { ...state, sort: { ...parsed, descending: false } };
}

/** The direction a `band|field` column is sorted in. */
export function sortDirectionOf(state: InteractionState, key: string): SortDirection {
  const parsed = parseSortKey(key);
  if (!parsed || !state.sort || !sameColumn(state.sort, parsed.bandName, parsed.fieldName)) {
    return "";
  }
  return state.sort.descending ? "desc" : "asc";
}

// ── Report links ───────────────────────────────────────────────────────────

/** A `report://code?p_name=value` link, read. */
export interface ReportLinkTarget {
  target: string;
  /** True when the target looks like a file path rather than a report code. */
  isFile: boolean;
  values: Record<string, string>;
}

const LINK_SCHEME = "report://";
const VALUE_PREFIX = "p_";

/** True for a `report://` link. */
export function isReportLink(url: string | null | undefined): boolean {
  return typeof url === "string" && url.trimStart().toLowerCase().startsWith(LINK_SCHEME);
}

function decode(text: string): string {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

/** Reads a `report://` link; values come from `p_`-prefixed query keys. */
export function parseReportLink(url: string | null | undefined): ReportLinkTarget | null {
  if (!isReportLink(url)) {
    return null;
  }
  const rest = (url as string).trim().slice(LINK_SCHEME.length);
  const cut = rest.indexOf("?");
  const target = decode(cut < 0 ? rest : rest.slice(0, cut)).trim();
  if (target.length === 0) {
    return null;
  }
  const values: Record<string, string> = {};
  if (cut >= 0) {
    for (const pair of rest.slice(cut + 1).split("&")) {
      if (pair.length === 0) {
        continue;
      }
      const equals = pair.indexOf("=");
      const key = decode(equals < 0 ? pair : pair.slice(0, equals));
      if (!key.startsWith(VALUE_PREFIX) || key.length === VALUE_PREFIX.length) {
        continue;
      }
      values[key.slice(VALUE_PREFIX.length)] = equals < 0 ? "" : decode(pair.slice(equals + 1));
    }
  }
  return { target, isFile: /[./\\]/.test(target), values };
}

// ── Outputs and exports ────────────────────────────────────────────────────

/** The export menu's order; formats the kit does not know follow in the server's order. */
export const REPORT_FORMAT_ORDER = [
  "pdf",
  "xlsx",
  "ods",
  "docx",
  "odt",
  "csv",
  "txt",
  "html",
  "png",
  "svg",
  "krep",
];
/** Formats that produce one file per page (a ZIP for many pages). */
export const PAGE_PER_FILE_FORMATS: ReadonlySet<string> = new Set(["png", "svg"]);
/** The raster format, which takes a resolution. */
export const RASTER_FORMAT = "png";
/** Resolutions offered for the raster format. */
export const REPORT_DPI_CHOICES = [96, 150, 300];

/** The formats in menu order. */
export function orderFormats(formats: readonly ExportFormatDto[]): ExportFormatDto[] {
  const rank = (id: string) => {
    const at = REPORT_FORMAT_ORDER.indexOf(id.toLowerCase());
    return at < 0 ? REPORT_FORMAT_ORDER.length : at;
  };
  return formats
    .map((format, index) => ({ format, index }))
    .sort((a, b) => rank(a.format.id) - rank(b.format.id) || a.index - b.index)
    .map((one) => one.format);
}

/** The address of a run's output in another format. */
export function outputHref(
  api: Pick<ReportViewerApi, "outputUrl">,
  result: RunResultDto,
  format: string,
): string {
  if (result.exportUrlPattern?.includes("{format}")) {
    return result.exportUrlPattern.replace("{format}", format);
  }
  return api.outputUrl({ runId: result.runId, cacheEntryId: result.cacheEntryId ?? null }, format);
}

/** The address of a page's thumbnail, or `null` when the service draws none. */
export function thumbnailHref(
  api: Pick<ReportViewerApi, "thumbnailUrl">,
  output: Pick<RunResultDto, "runId" | "thumbnailUrlPattern"> | null,
  page: number,
  dpi?: number,
): string | null {
  const pattern = output?.thumbnailUrlPattern;
  if (pattern?.includes("{page}")) {
    const url = pattern.replace("{page}", String(page));
    return dpi && !/[?&]dpi=/.test(url) ? `${url}${url.includes("?") ? "&" : "?"}dpi=${dpi}` : url;
  }
  return api.thumbnailUrl && output?.runId ? api.thumbnailUrl(output.runId, page, dpi) : null;
}

/**
 * Checks a page range ("1-5, 8") against the page count. Returns the range
 * normalised ("1-5,8"), `""` for empty (all pages), or `null` when invalid.
 */
export function normalizePageRange(text: string, pageCount: number): string | null {
  const trimmed = text.replace(/\s+/g, "");
  if (trimmed === "") {
    return "";
  }
  const parts = trimmed.split(",");
  const out: string[] = [];
  for (const part of parts) {
    const m = /^(\d+)(?:-(\d+))?$/.exec(part);
    if (!m) {
      return null;
    }
    const from = Number(m[1]);
    const to = m[2] === undefined ? from : Number(m[2]);
    if (from < 1 || to < from || to > pageCount) {
      return null;
    }
    out.push(from === to ? String(from) : `${from}-${to}`);
  }
  return out.join(",");
}

/** True when a PDF can be printed from a hidden frame (not Safari, and a PDF viewer is on). */
export function canPrintPdfInFrame(
  nav: (Pick<Navigator, "userAgent"> & { pdfViewerEnabled?: boolean }) | undefined = typeof navigator ===
  "undefined"
    ? undefined
    : navigator,
): boolean {
  const agent = nav?.pdfViewerEnabled === true ? nav.userAgent : null;
  if (agent === null) {
    return false;
  }
  return !(/safari/i.test(agent) && !/(chrome|chromium|crios|fxios|edg|android)/i.test(agent));
}
