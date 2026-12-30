// biome-ignore-all lint/suspicious/noArrayIndexKey: server lists (warnings, hits, regions, outline) carry no ids, may repeat a value and are redrawn whole
import {
  ArrowLeftIcon,
  BookOpenIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  DownloadIcon,
  EllipsisIcon,
  FileCodeIcon,
  FileImageIcon,
  FileSpreadsheetIcon,
  FilesIcon,
  FileTextIcon,
  LayoutGridIcon,
  ListTreeIcon,
  LockIcon,
  MaximizeIcon,
  MinimizeIcon,
  MinusIcon,
  PanelLeftCloseIcon,
  PanelLeftOpenIcon,
  PlayIcon,
  PlusIcon,
  PrinterIcon,
  SearchIcon,
  SlidersHorizontalIcon,
  TriangleAlertIcon,
  XIcon,
} from "lucide-react";
import {
  type ComponentType,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
  type TouchEvent,
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import { writeClipboard } from "../lib/clipboard";
import { formatNumber } from "../lib/format";
import {
  asReportError,
  canPrintPdfInFrame,
  cycleSort,
  type ExportFormatDto,
  type FormValues,
  type InteractionState,
  type InteractRequest,
  isDefaultInteraction,
  isReportLink,
  NO_INTERACTION,
  normalizePageRange,
  orderFormats,
  outputHref,
  PAGE_PER_FILE_FORMATS,
  parseReportLink,
  RASTER_FORMAT,
  REPORT_DPI_CHOICES,
  type Region,
  type RegionsDocument,
  type ReportViewerApi,
  type ReportViewerError,
  type RunOptions,
  type RunResultDto,
  type RunStatusDto,
  regionsOfPage,
  sortDirectionOf,
  thumbnailHref,
  toggleRegion,
} from "../lib/report";
import {
  DEFAULT_PAGE_HEIGHT_PT,
  DEFAULT_PAGE_WIDTH_PT,
  documentUrlOfPage,
  flattenOutline,
  LONG_DOCUMENT_PAGES,
  type OutlineEntry,
  PAGE_ANCHOR_PREFIX,
  parseHtmlOutline,
  pointsToPixels,
  REPORT_ZOOM_STEPS,
  type ReportSearchResult,
  type ReportZoom,
  resolveReportScale,
  searchReportHtml,
  stepReportZoom,
} from "../lib/report-document";
import { useIsNarrow } from "../lib/use-mobile";
import { cn } from "../lib/utils";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Switch } from "../ui/switch";
import { ActionMenu, type MenuEntry } from "./action-menu";
import { Combobox } from "./combobox";
import { Drawer, DrawerBody, DrawerContent, DrawerFooter, DrawerHeader, DrawerTitle } from "./drawer";
import { PdfViewer } from "./pdf-viewer";
import {
  type ReportFormLabels,
  ReportParameterForm,
  type ReportParameterFormState,
  useReportParameterForm,
} from "./report-parameter-form";
import { Segmented } from "./segmented";
import { Spinner } from "./spinner";
import { EmptyState } from "./states";
import {
  Toolbar,
  ToolbarButton,
  ToolbarGroup,
  ToolbarMenu,
  ToolbarToggleGroup,
  ToolbarToggleItem,
} from "./toolbar";
import {
  WindowDialog,
  WindowDialogBody,
  WindowDialogFooter,
  WindowDialogForm,
  WindowDialogHeader,
} from "./window-dialog";

/*
 * The report viewer: the parameter form beside (desktop) or in a sheet over
 * (phone) the produced document, with paging, zoom, thumbnails, outline,
 * search, drill-down and sort regions, export and print. It talks only to the
 * `ReportViewerApi` the application passes in.
 */

/** Interface texts of the report viewer (Turkish by default). */
export type ReportViewerLabels = {
  viewer: string;
  back: string;
  previousPage: string;
  nextPage: string;
  page: (page: number) => string;
  pageOf: (page: number, count: number) => string;
  goToPage: string;
  zoom: string;
  zoomIn: string;
  zoomOut: string;
  fitWidth: string;
  fitPage: string;
  spread: string;
  thumbnails: string;
  outline: string;
  outlineEmpty: string;
  search: string;
  searchPlaceholder: string;
  searchHits: (count: number) => string;
  searchNoHits: string;
  searchTruncated: (count: number) => string;
  close: string;
  print: string;
  printDocument: string;
  printFile: string;
  printNote: string;
  export: string;
  /** Heads the kinds of files that few people take. */
  otherFormats: string;
  exportOptions: string;
  exportOptionsTitle: string;
  exportNote: string;
  format: string;
  resolution: string;
  dpi: (dpi: number) => string;
  pageRange: string;
  pageRangePlaceholder: string;
  pageRangeHint: string;
  pageRangeInvalid: string;
  expandAll: string;
  zip: string;
  zipNote: string;
  exporting: string;
  parametersDocument: string;
  moreTools: string;
  copyLink: string;
  linkCopied: string;
  fullscreen: string;
  exitFullscreen: string;
  parameters: string;
  showParameters: string;
  hideParameters: string;
  run: string;
  reset: string;
  starting: string;
  queued: string;
  progressPages: (count: number) => string;
  progressRows: (count: number) => string;
  /** Stops a run that waits or works. */
  cancel: string;
  /** Leaves a window without doing anything. */
  giveUp: string;
  /** How long something took, in the unit it can be read in: `87 msn`, `1,8 sn`. */
  duration: (milliseconds: number) => string;
  summary: (duration: string, pages: number, rows: string) => string;
  fromCache: string;
  rendering: string;
  filterSummary: (text: string) => string;
  reportFilter: string;
  filterEmptied: (field: string) => string;
  filterDropped: (count: number) => string;
  warnings: string;
  failedTitle: string;
  idleTitle: string;
  idleDetail: string;
  loading: string;
  forbiddenTitle: string;
  forbiddenDetail: string;
  retry: string;
  regionExpand: string;
  regionCollapse: string;
  sortAscending: string;
  sortDescending: string;
  sortClear: string;
  sortable: (label: string) => string;
  sortedAscending: (label: string) => string;
  sortedDescending: (label: string) => string;
  opensReport: (label: string) => string;
  opensLink: (label: string) => string;
};

/** The default (Turkish) texts of `ReportViewer`. */
export const reportViewerLabels: ReportViewerLabels = {
  viewer: "Rapor önizleme",
  back: "Geri",
  previousPage: "Önceki sayfa",
  nextPage: "Sonraki sayfa",
  page: (page) => `Sayfa ${page}`,
  pageOf: (page, count) => `${page} / ${count}`,
  goToPage: "Sayfaya git",
  zoom: "Yakınlaştırma",
  zoomIn: "Yakınlaştır",
  zoomOut: "Uzaklaştır",
  fitWidth: "Genişliğe sığdır",
  fitPage: "Sayfaya sığdır",
  spread: "İki sayfa yan yana",
  thumbnails: "Sayfalar",
  outline: "İçindekiler",
  outlineEmpty: "Bu raporda yer imi yok.",
  search: "Belgede ara",
  searchPlaceholder: "Aranacak metin",
  searchHits: (count) => `${count} sonuç`,
  searchNoHits: "Sonuç yok",
  searchTruncated: (count) => `İlk ${count} sonuç gösteriliyor; belge daha fazlasını içeriyor.`,
  close: "Kapat",
  print: "Yazdır",
  printDocument: "Belgeyi yazdır",
  printFile: "PDF'i yeni sekmede aç",
  printNote: "Ölçülü baskıda PDF'i açıp ölçeği “Gerçek boyut” ya da %100 seçin.",
  export: "Dışa aktar",
  otherFormats: "Başka biçimler",
  exportOptions: "Seçeneklerle dışa aktar…",
  exportOptionsTitle: "Dışa aktarma seçenekleri",
  exportNote: "Veri biçimleri raporu satırlara indirger; kart, grafik ve barkod bantları taşınmaz.",
  format: "Biçim",
  resolution: "Çözünürlük",
  dpi: (dpi) => `${dpi} dpi`,
  pageRange: "Sayfa aralığı",
  pageRangePlaceholder: "örn. 1-5, 8",
  pageRangeHint: "Boş bırakılırsa bütün sayfalar aktarılır.",
  pageRangeInvalid: "Geçerli bir sayfa aralığı yazın (örn. 1-5, 8).",
  expandAll: "Bütün bölümler açık aktarılsın",
  zip: "ZIP",
  zipNote: "Birden çok sayfa ZIP olarak iner; sayfa başına bir dosya.",
  exporting: "Hazırlanıyor",
  parametersDocument: "Parametre dökümanı",
  moreTools: "Diğer araçlar",
  copyLink: "Bağlantıyı kopyala",
  linkCopied: "Bağlantı kopyalandı",
  fullscreen: "Tam ekran",
  exitFullscreen: "Tam ekrandan çık",
  parameters: "Parametreler",
  showParameters: "Parametreleri göster",
  hideParameters: "Parametreleri gizle",
  run: "Çalıştır",
  reset: "Sıfırla",
  starting: "Rapor hazırlanıyor",
  queued: "Kuyrukta",
  progressPages: (count) => `${count} sayfa hazır`,
  progressRows: (count) => `${formatNumber(count)} satır okundu`,
  cancel: "İptal et",
  giveUp: "Vazgeç",
  duration: (milliseconds) =>
    milliseconds < 1000
      ? `${Math.round(milliseconds)} msn`
      : `${secondsFormat.format(milliseconds / 1000)} sn`,
  summary: (duration, pages, rows) => `${duration} · ${pages} sayfa · ${rows} satır`,
  fromCache: "Önbellekten",
  rendering: "Yeniden çiziliyor",
  filterSummary: (text) => `Filtre: ${text}`,
  reportFilter: "Rapor filtresi",
  filterEmptied: (field) => `${field}: boş olanlar`,
  filterDropped: (count) => `${count} alan boş bırakıldı, rapor bu alanlara göre daraltılmadı.`,
  warnings: "Uyarılar",
  failedTitle: "Rapor üretilemedi",
  idleTitle: "Rapor bekliyor",
  idleDetail: "Parametreleri doldurun ve raporu çalıştırın.",
  loading: "Yükleniyor",
  forbiddenTitle: "Bu raporu çalıştırma yetkiniz yok",
  forbiddenDetail: "Yetkilendirme için yöneticinize başvurun.",
  retry: "Yeniden dene",
  regionExpand: "Bölümü aç",
  regionCollapse: "Bölümü kapat",
  sortAscending: "Artan sırala",
  sortDescending: "Azalan sırala",
  sortClear: "Sıralamayı kaldır",
  sortable: (label) => `${label} — sıralanabilir sütun`,
  sortedAscending: (label) => `${label} — artan sıralı`,
  sortedDescending: (label) => `${label} — azalan sıralı`,
  opensReport: (label) => `${label} — başka bir raporu açar`,
  opensLink: (label) => `${label} — bağlantıyı açar`,
};

/** Tools of the viewer that can be turned off (all on by default). */
export type ReportViewerTools = {
  print?: boolean;
  export?: boolean;
  thumbnails?: boolean;
  outline?: boolean;
  search?: boolean;
  spread?: boolean;
  fullscreen?: boolean;
  copyLink?: boolean;
  parametersDocument?: boolean;
};

type Panel = "thumbnails" | "outline" | "search";

const POLL_INTERVAL_MS = 1500;
const MAX_EXPORT_POLLS = 800;
const PANEL_STATE_KEY = "kentos.report-viewer.parameters";
// The artifact's own sheet puts 18px around its pages and keeps a thin scrollbar's width on the right.
const DOC_PAD_PX = 18;
const DOC_SCROLLBAR_PX = 11;

const secondsFormat = new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

function readPanelState(): boolean | null {
  try {
    const stored = window.localStorage.getItem(PANEL_STATE_KEY);
    return stored === null ? null : stored === "1";
  } catch {
    return null;
  }
}

function writePanelState(open: boolean): void {
  try {
    window.localStorage.setItem(PANEL_STATE_KEY, open ? "1" : "0");
  } catch {
    // Private mode or storage turned off: the choice lasts for this page only.
  }
}

function defaultSearchDocument(url: string): Promise<ReportSearchResult> {
  return fetch(url, { credentials: "include", headers: { accept: "application/json" } }).then((response) =>
    response.ok
      ? (response.json() as Promise<ReportSearchResult>)
      : Promise.reject(new Error(`${response.status}`)),
  );
}

function defaultLoadDocument(url: string): Promise<string> {
  return fetch(url, { credentials: "include" }).then((response) =>
    response.ok ? response.text() : Promise.reject(new Error(`HTTP ${response.status}`)),
  );
}

function saveFile(href: string): void {
  const anchor = document.createElement("a");
  anchor.href = href;
  anchor.download = "";
  anchor.rel = "noreferrer";
  anchor.style.display = "none";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}

function downloadText(fileName: string, text: string, contentType: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: contentType }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}

/** The kinds of files that stand in the menu by themselves. */
const USUAL_FORMATS: ReadonlySet<string> = new Set(["pdf", "xlsx", "docx"]);

/** More kinds than this are a list to search through, and the rare ones go behind one entry. */
const MOST_FORMATS = 6;

const formatIcons: Record<string, ComponentType<{ className?: string }>> = {
  pdf: FileTextIcon,
  xlsx: FileSpreadsheetIcon,
  ods: FileSpreadsheetIcon,
  csv: FileSpreadsheetIcon,
  html: FileCodeIcon,
  png: FileImageIcon,
  svg: FileImageIcon,
};

// ── Run controller ─────────────────────────────────────────────────────────

type RunController = {
  result: RunResultDto | null;
  status: RunStatusDto | null;
  starting: boolean;
  queued: boolean;
  interacting: boolean;
  error: ReportViewerError | null;
  run: (values: FormValues, format: string, options?: RunOptions) => Promise<RunResultDto | null>;
  interact: (
    runId: string,
    state: InteractionState,
    request: InteractRequest,
  ) => Promise<RunResultDto | null>;
  cancel: () => void;
};

function useReportRun(
  api: ReportViewerApi,
  code: string,
  onRun?: (result: RunResultDto) => void,
  onError?: (error: ReportViewerError) => void,
): RunController {
  const [result, setResult] = useState<RunResultDto | null>(null);
  const [status, setStatus] = useState<RunStatusDto | null>(null);
  const [starting, setStarting] = useState(false);
  const [polling, setPolling] = useState(false);
  const [interacting, setInteracting] = useState(false);
  const [error, setError] = useState<ReportViewerError | null>(null);
  const events = useRef({ onRun, onError });
  events.current = { onRun, onError };

  const run = useCallback(
    async (values: FormValues, format: string, options?: RunOptions) => {
      setStarting(true);
      setError(null);
      setStatus(null);
      try {
        let answer: RunResultDto;
        try {
          answer = await api.run(code, values, format, options);
        } catch (failure) {
          // A server that cannot lay out for the screen says 400: run again without `fit`.
          if (!options?.fit || asReportError(failure).status !== 400) throw failure;
          const { fit: _fit, ...rest } = options;
          answer = await api.run(code, values, format, rest);
        }
        setResult(answer);
        setPolling(answer.outcome === "queued");
        events.current.onRun?.(answer);
        return answer;
      } catch (failure) {
        const problem = asReportError(failure);
        setError(problem);
        setResult(null);
        setPolling(false);
        events.current.onError?.(problem);
        return null;
      } finally {
        setStarting(false);
      }
    },
    [api, code],
  );

  const interact = useCallback(
    async (runId: string, state: InteractionState, request: InteractRequest) => {
      if (!api.interact) return null;
      setInteracting(true);
      setError(null);
      try {
        const answer = await api.interact(code, runId, state, request);
        setResult(answer);
        setStatus(null);
        setPolling(answer.outcome === "queued");
        events.current.onRun?.(answer);
        return answer;
      } catch (failure) {
        const problem = asReportError(failure);
        setError(problem);
        events.current.onError?.(problem);
        return null;
      } finally {
        setInteracting(false);
      }
    },
    [api, code],
  );

  const runId = result?.runId;
  useEffect(() => {
    if (!polling || !runId) return;
    let stopped = false;
    const ask = async () => {
      try {
        const answer = await api.getRunStatus(runId);
        if (stopped) return;
        setStatus(answer);
        if (!answer.isRunning) setPolling(false);
      } catch (failure) {
        if (stopped) return;
        setPolling(false);
        const problem = asReportError(failure);
        setError(problem);
        events.current.onError?.(problem);
      }
    };
    const handle = window.setInterval(() => void ask(), POLL_INTERVAL_MS);
    void ask();
    return () => {
      stopped = true;
      window.clearInterval(handle);
    };
  }, [api, polling, runId]);

  const cancel = useCallback(() => {
    setPolling(false);
    setResult(null);
    setStatus(null);
    if (runId && api.cancelRun) void api.cancelRun(runId).catch(() => undefined);
  }, [api, runId]);

  return { result, status, starting, queued: polling, interacting, error, run, interact, cancel };
}

async function followExport(api: ReportViewerApi, result: RunResultDto): Promise<RunResultDto> {
  for (let attempt = 0; attempt < MAX_EXPORT_POLLS; attempt += 1) {
    await new Promise((resolve) => window.setTimeout(resolve, POLL_INTERVAL_MS));
    const status = await api.getRunStatus(result.runId);
    if (!status.isRunning) {
      return {
        ...result,
        outcome: "ready",
        cacheEntryId: status.cacheEntryId ?? result.cacheEntryId ?? null,
        outputUrl: status.outputUrl ?? null,
      };
    }
  }
  return result;
}

function producedHref(api: ReportViewerApi, result: RunResultDto, format: string): string {
  if (result.outputUrl) return result.outputUrl;
  if (result.cacheEntryId)
    return api.outputUrl({ runId: result.runId, cacheEntryId: result.cacheEntryId }, format);
  return result.runId === "" ? "" : outputHref(api, result, format);
}

// ── Viewer ─────────────────────────────────────────────────────────────────

/** What an application may ask of a viewer, for a key or a menu of its own. */
export type ReportViewerHandle = {
  /** Prints the document that is shown, as the viewer's print menu does. Without one nothing happens. */
  print: () => void;
};

/**
 * A report's viewer: parameters, the produced document and its tools. Give it
 * the report service (`api`) and the report `code`; everything else is
 * optional. Fill the space it is placed in (`h-full` of a sized parent).
 */
export function ReportViewer({
  api,
  code,
  initialValues,
  format = "html",
  title,
  autoRun = false,
  initialInteraction,
  defaultZoom = "auto",
  pageWidthPt,
  pageHeightPt,
  shareUrl,
  onBack,
  backLabel,
  parametersOpen: parametersOpenProp,
  onParametersOpenChange,
  tools = {},
  toolbarExtra,
  exportExtraItems,
  overflowItems,
  outline: outlineProp,
  thumbnailDpi,
  dpiChoices = REPORT_DPI_CHOICES,
  fitOnNarrow = true,
  loadDocument = defaultLoadDocument,
  searchDocument = defaultSearchDocument,
  labels: labelsProp,
  formLabels,
  mobile,
  className,
  onRun,
  onError,
  onPageChange,
  onValuesChange,
  onInteractionChange,
  ref,
}: {
  api: ReportViewerApi;
  code: string;
  initialValues?: FormValues;
  /** The format the document is drawn in: "html" (paged in the viewer), "pdf", or another the browser shows. */
  format?: string;
  /** Shown in the toolbar; the report's name by default. */
  title?: ReactNode;
  /**
   * Runs the report once its form is loaded and complete; `"unasked"` only one that asks nothing, because there is
   * nothing left to say.
   */
  autoRun?: boolean | "unasked";
  initialInteraction?: InteractionState;
  defaultZoom?: ReportZoom;
  /** Page size in points when the run does not say it (A4 by default). */
  pageWidthPt?: number;
  pageHeightPt?: number;
  /** A link to this report with its values; shows "Copy link". */
  shareUrl?: string;
  onBack?: () => void;
  backLabel?: string;
  /** Desktop parameter panel, controlled; kept in localStorage when left out. */
  parametersOpen?: boolean;
  onParametersOpenChange?: (open: boolean) => void;
  tools?: ReportViewerTools;
  /** Drawn at the end of the toolbar. */
  toolbarExtra?: ReactNode;
  /** Extra rows at the end of the export menu. */
  exportExtraItems?: readonly MenuEntry[];
  /** Extra rows at the end of the "more" menu. */
  overflowItems?: readonly MenuEntry[];
  /** An outline of your own instead of the service's or the document's. */
  outline?: readonly OutlineEntry[];
  thumbnailDpi?: number;
  dpiChoices?: readonly number[];
  /** On phones, asks the service to lay the HTML out for the screen's width. */
  fitOnNarrow?: boolean;
  /** Reads the HTML document for search and outline; `fetch` with cookies by default. */
  loadDocument?: (url: string) => Promise<string>;
  /** Asks the service for the places of a word in a long document (`searchUrlPattern`); `fetch` with cookies by default. */
  searchDocument?: (url: string) => Promise<ReportSearchResult>;
  labels?: Partial<ReportViewerLabels>;
  formLabels?: Partial<ReportFormLabels>;
  /** Forces the phone (true) or desktop (false) layout; a viewer narrower than 44rem takes the phone's by itself. */
  mobile?: boolean;
  className?: string;
  onRun?: (result: RunResultDto) => void;
  onError?: (error: ReportViewerError) => void;
  onPageChange?: (page: number) => void;
  onValuesChange?: (values: FormValues) => void;
  onInteractionChange?: (state: InteractionState) => void;
  ref?: Ref<ReportViewerHandle>;
}) {
  const labels = { ...reportViewerLabels, ...labelsProp };
  const root = useRef<HTMLElement>(null);
  const formId = useId();
  // The parameters take 20rem: with less than this beside them, a report cannot be read.
  const phone = useIsNarrow(root, 44, mobile);
  const state = useReportParameterForm({ api, code, initialValues, onValuesChange, onError });
  const run = useReportRun(api, code, onRun, onError);

  const [rememberedOpen, setRememberedOpen] = useState(() => readPanelState() ?? true);
  // A report that asks nothing gets the whole width: the panel would only say so. Whoever opens it keeps it open here,
  // and what is remembered for the reports that do ask stays as it was.
  const asksNothing = state.form?.fields.every((field) => !field.visible) ?? false;
  const [openedForNothing, setOpenedForNothing] = useState(false);
  const panelOpen = parametersOpenProp ?? (asksNothing ? openedForNothing : rememberedOpen);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [spread, setSpread] = useState(false);
  const [page, setPage] = useState(1);
  const [anchor, setAnchor] = useState<string | null>(null);
  const [zoom, setZoom] = useState<ReportZoom>(phone ? "fitWidth" : defaultZoom);
  const [scale, setScale] = useState(1);
  const [copied, setCopied] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [canFullscreen, setCanFullscreen] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [exporting, setExporting] = useState<string | null>(null);
  const [serviceOutline, setServiceOutline] = useState<OutlineEntry[] | null>(null);
  const [interaction, setInteraction] = useState<InteractionState>(initialInteraction ?? NO_INTERACTION);
  const [regions, setRegions] = useState<RegionsDocument | null>(null);
  const canvas = useRef<HTMLDivElement>(null);
  const printFrame = useRef<HTMLIFrameElement>(null);
  const keepPlace = useRef(false);
  const started = useRef(false);
  const documents = useRef(new Map<string, Promise<string>>());

  const readDocument = useCallback(
    (url: string) => {
      const known = documents.current.get(url);
      if (known) return known;
      const loading = loadDocument(url);
      documents.current.set(url, loading);
      loading.catch(() => documents.current.delete(url));
      return loading;
    },
    [loadDocument],
  );

  const result = run.result;
  const ready = result && (result.outcome === "ready" || result.outcome === "cached") ? result : null;
  const finished = run.status && !run.status.isRunning && run.status.viewUrl ? run.status : null;
  const output = ready ?? finished;
  const viewUrl = output?.viewUrl ?? null;
  const printUrl = output?.printUrl ?? null;
  const printPdfUrl = output?.printPdfUrl ?? null;
  const runId = output?.runId ?? null;
  const pageCount = Math.max(1, output?.pageCount ?? 0);

  // A long document is searched where it lies: to search it here, all of it would have to come.
  const searchPattern = pageCount > LONG_DOCUMENT_PAGES ? (output?.searchUrlPattern ?? null) : null;
  const find = useCallback(
    async (term: string): Promise<ReportSearchResult> => {
      if (searchPattern) return searchDocument(searchPattern.replace("{text}", encodeURIComponent(term)));
      return viewUrl ? searchReportHtml(await readDocument(viewUrl), term) : { hits: [], truncated: false };
    },
    [readDocument, searchDocument, searchPattern, viewUrl],
  );
  const queued = run.queued || (result?.outcome === "queued" && run.status === null);
  const failure =
    result?.outcome === "failed"
      ? { code: result.errorCode, message: result.errorMessage }
      : run.status?.status === "failed"
        ? { code: run.status.errorCode, message: run.status.errorMessage }
        : run.error
          ? { code: run.error.errorCode, message: run.error.message }
          : null;
  const paged = format.toLowerCase() === "html";
  const level = state.form?.level;
  const forbidden = level === "none" || level === "view";
  const pageWidth = output?.pageWidth || pageWidthPt || DEFAULT_PAGE_WIDTH_PT;
  const pageHeight = output?.pageHeight || pageHeightPt || DEFAULT_PAGE_HEIGHT_PT;

  const togglePanel = useCallback(() => {
    const next = !panelOpen;
    if (parametersOpenProp === undefined && asksNothing) {
      setOpenedForNothing(next);
    } else if (parametersOpenProp === undefined) {
      setRememberedOpen(next);
      writePanelState(next);
    }
    onParametersOpenChange?.(next);
  }, [asksNothing, panelOpen, parametersOpenProp, onParametersOpenChange]);

  const renderOptions = useMemo<RunOptions | undefined>(
    () => (fitOnNarrow && phone && paged ? { fit: "width" } : undefined),
    [fitOnNarrow, phone, paged],
  );

  const execute = useCallback(async () => {
    // Run pressed right after an edit: judge the form the service gives back for it.
    const form = await state.settle();
    state.reveal();
    if (form && !form.valid) {
      if (phone) setSheetOpen(true);
      return;
    }
    setSheetOpen(false);
    setInteraction(NO_INTERACTION);
    setRegions(null);
    void run.run(state.getValues(), format, renderOptions);
  }, [format, phone, renderOptions, run, state]);

  useEffect(() => {
    if (!autoRun || started.current || !state.form?.valid || (autoRun === "unasked" && !asksNothing)) return;
    started.current = true;
    void run.run(state.getValues(), format, {
      ...renderOptions,
      ...(initialInteraction && !isDefaultInteraction(initialInteraction)
        ? { interaction: initialInteraction }
        : {}),
    });
  }, [asksNothing, autoRun, format, initialInteraction, renderOptions, run, state]);

  const interactionEvent = useRef(onInteractionChange);
  interactionEvent.current = onInteractionChange;
  useEffect(() => {
    interactionEvent.current?.(interaction);
  }, [interaction]);

  // A new document opens at its first page, unless a drill-down redrew the same one.
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs when the document changes
  useEffect(() => {
    if (keepPlace.current) {
      keepPlace.current = false;
      return;
    }
    setPage(1);
    setAnchor(null);
  }, [viewUrl]);
  useEffect(() => setPage((current) => Math.min(current, pageCount)), [pageCount]);
  useEffect(() => setZoom(phone ? "fitWidth" : defaultZoom), [phone, defaultZoom]);

  const goToPage = useCallback(
    (next: number) => {
      const bounded = Math.min(Math.max(1, next), pageCount);
      setPage(bounded);
      setAnchor(null);
      onPageChange?.(bounded);
    },
    [onPageChange, pageCount],
  );
  const goToEntry = useCallback(
    (entry: OutlineEntry) => {
      if (entry.page > 0) {
        const bounded = Math.min(Math.max(1, entry.page), pageCount);
        setPage(bounded);
        onPageChange?.(bounded);
      }
      setAnchor(entry.anchor ?? null);
    },
    [onPageChange, pageCount],
  );

  useEffect(() => {
    // Some phones (iPhones) cannot show an element full screen.
    setCanFullscreen(document.fullscreenEnabled);
    const listener = () => setFullscreen(document.fullscreenElement === root.current);
    document.addEventListener("fullscreenchange", listener);
    return () => document.removeEventListener("fullscreenchange", listener);
  }, []);

  // Outline: the service's, or the one written into the HTML document.
  useEffect(() => {
    setServiceOutline(null);
    if (outlineProp || !runId || !viewUrl || tools.outline === false || !paged) return;
    let live = true;
    const fromDocument = () =>
      readDocument(viewUrl)
        .then((html) => flattenOutline(parseHtmlOutline(html)))
        .catch(() => []);
    // The service's answer is the answer, also when there is no outline: to look for one in the document is to read all of it again.
    const ask = api.getOutline
      ? api
          .getOutline(runId, viewUrl)
          .then((answer) => flattenOutline(answer.nodes))
          .catch(fromDocument)
      : fromDocument();
    void ask.then((entries) => live && setServiceOutline(entries));
    return () => {
      live = false;
    };
  }, [api, outlineProp, paged, readDocument, runId, tools.outline, viewUrl]);
  const outline = outlineProp ?? serviceOutline ?? [];

  const interactive = Boolean(api.getRegions && api.interact && paged && result?.interactive);
  useEffect(() => {
    setRegions(null);
    if (!interactive || !runId || !api.getRegions) return;
    let live = true;
    api
      .getRegions(code, runId)
      .then((answer) => live && setRegions(answer))
      .catch(() => live && setRegions(null));
    return () => {
      live = false;
    };
  }, [api, code, interactive, runId]);

  const rerender = useCallback(
    (next: InteractionState, previous: InteractionState) => {
      if (!runId) return;
      const node = canvas.current;
      const place = node ? { top: node.scrollTop, left: node.scrollLeft } : null;
      setInteraction(next);
      keepPlace.current = true;
      void run
        .interact(runId, next, { values: state.getValues(), format, ...renderOptions })
        .then((answer) => {
          if (!answer) {
            setInteraction(previous);
            keepPlace.current = false;
            return;
          }
          if (node && place) {
            node.scrollTop = place.top;
            node.scrollLeft = place.left;
          }
        });
    },
    [format, renderOptions, run, runId, state],
  );
  const onRegion = useCallback(
    (region: Region) => {
      if (region.kind === "drillDown") return rerender(toggleRegion(interaction, region.key), interaction);
      if (region.kind === "sort") return rerender(cycleSort(interaction, region.key), interaction);
      const address = region.target ?? "";
      const link = parseReportLink(address);
      if (link) api.navigateToReport?.(link.target, link.values, region.window ?? null);
      else if (/^https?:\/\//i.test(address)) window.open(address, "_blank", "noopener,noreferrer");
    },
    [api, interaction, rerender],
  );

  const toggleFullscreen = useCallback(() => {
    const node = root.current;
    if (!node) return;
    if (document.fullscreenElement === node) void document.exitFullscreen?.();
    else void node.requestFullscreen?.().catch(() => undefined);
  }, []);

  const copyLink = useCallback(() => {
    if (!shareUrl) return;
    void writeClipboard(shareUrl).then((isCopied) => {
      if (!isCopied) return;
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    });
  }, [shareUrl]);

  const stepZoom = useCallback((direction: 1 | -1) => setZoom(stepReportZoom(scale, direction)), [scale]);

  const runExport = useCallback(
    (request: ExportRequest) => {
      const key = `${request.format}-${request.dpi ?? 0}`;
      setExporting(key);
      setOptionsOpen(false);
      const options: RunOptions = {};
      if (request.format === RASTER_FORMAT && request.dpi) options.dpi = request.dpi;
      if (request.pageRange) options.pageRange = request.pageRange;
      if (request.expandAll) options.expandAll = true;
      if (!isDefaultInteraction(interaction)) options.interaction = interaction;
      void api
        .run(code, state.getValues(), request.format, options)
        .then((answer) => (answer.outcome === "queued" ? followExport(api, answer) : answer))
        .then((answer) => {
          const href = producedHref(api, answer, request.format);
          if (href !== "") saveFile(href);
        })
        .catch((error: unknown) => onError?.(asReportError(error)))
        .finally(() => setExporting((current) => (current === key ? null : current)));
    },
    [api, code, interaction, onError, state],
  );

  const formats = useMemo(() => orderFormats(state.form?.formats ?? []), [state.form]);
  const exportEntries: MenuEntry[] = [];
  if (tools.export !== false && result && formats.length > 0) {
    const entryOf = (one: (typeof formats)[number]): MenuEntry => ({
      label: pageCount > 1 && PAGE_PER_FILE_FORMATS.has(one.id) ? `${one.label} · ${labels.zip}` : one.label,
      icon: formatIcons[one.id.toLowerCase()] ?? FileTextIcon,
      onSelect: () => saveFile(outputHref(api, result, one.id)),
    });
    // What nearly everybody takes stands first: nobody finds Excel among a dozen kinds of files.
    const usual = formats.filter((one) => USUAL_FORMATS.has(one.id.toLowerCase()));
    const others =
      usual.length > 0 && formats.length > MOST_FORMATS ? formats.filter((one) => !usual.includes(one)) : [];
    exportEntries.push(
      { type: "label", label: labels.export },
      ...(others.length > 0 ? usual : formats).map(entryOf),
    );
    if (others.length > 0)
      exportEntries.push({
        type: "submenu",
        label: labels.otherFormats,
        icon: FilesIcon,
        items: others.map(entryOf),
      });
    exportEntries.push(
      { type: "separator" },
      { label: labels.exportOptions, icon: SlidersHorizontalIcon, onSelect: () => setOptionsOpen(true) },
    );
  }
  const parametersDocument = api.parametersDocument;
  if (tools.parametersDocument !== false && parametersDocument && state.form) {
    exportEntries.push(
      { type: "separator" },
      {
        label: labels.parametersDocument,
        icon: FileCodeIcon,
        onSelect: () => {
          void parametersDocument
            .call(api, code, "markdown")
            .then((file) => downloadText(file.fileName, file.text, file.contentType))
            .catch((error: unknown) => onError?.(asReportError(error)));
        },
      },
    );
  }
  if (exportExtraItems && exportEntries.length > 0)
    exportEntries.push({ type: "separator" }, ...exportExtraItems);

  const printDocument = useCallback(() => {
    const frame = printFrame.current;
    if (!frame || !printUrl) return;
    frame.onload = () => frame.contentWindow?.print();
    frame.src = printPdfUrl && canPrintPdfInFrame() ? printPdfUrl : printUrl;
  }, [printPdfUrl, printUrl]);
  useImperativeHandle(ref, () => ({ print: printDocument }), [printDocument]);
  const pdfHref = printPdfUrl ?? (result ? outputHref(api, result, "pdf") : printUrl);
  const printEntries: MenuEntry[] =
    tools.print === false || !printUrl
      ? []
      : [
          { label: labels.printDocument, icon: PrinterIcon, onSelect: printDocument },
          {
            label: labels.printFile,
            icon: FileTextIcon,
            description: labels.printNote,
            onSelect: () => pdfHref && window.open(pdfHref, "_blank", "noopener,noreferrer"),
          },
        ];

  const hasDocument = viewUrl !== null;
  const panels: { value: Panel; label: string; icon: ComponentType<{ className?: string }> }[] =
    hasDocument && paged
      ? [
          ...(tools.thumbnails === false
            ? []
            : [{ value: "thumbnails" as const, label: labels.thumbnails, icon: LayoutGridIcon }]),
          ...(tools.outline === false || outline.length === 0
            ? []
            : [{ value: "outline" as const, label: labels.outline, icon: ListTreeIcon }]),
          ...(tools.search === false
            ? []
            : [{ value: "search" as const, label: labels.search, icon: SearchIcon }]),
        ]
      : [];
  const openPanel = panel && panels.some((one) => one.value === panel) ? panel : null;

  const moreEntries: MenuEntry[] = [];
  if (phone) {
    for (const one of panels)
      moreEntries.push({ label: one.label, icon: one.icon, onSelect: () => setPanel(one.value) });
    if (printEntries.length > 0) {
      if (moreEntries.length > 0) moreEntries.push({ type: "separator" });
      moreEntries.push(...printEntries);
    }
  }
  if (hasDocument && paged) {
    if (moreEntries.length > 0) moreEntries.push({ type: "separator" });
    moreEntries.push(
      { label: labels.fitWidth, onSelect: () => setZoom("fitWidth") },
      { label: labels.fitPage, onSelect: () => setZoom("fitPage") },
    );
  }
  const linkAndScreen: MenuEntry[] = [
    ...(shareUrl && tools.copyLink !== false ? [{ label: labels.copyLink, onSelect: copyLink }] : []),
    ...(tools.fullscreen === false || !canFullscreen
      ? []
      : [
          {
            label: fullscreen ? labels.exitFullscreen : labels.fullscreen,
            icon: fullscreen ? MinimizeIcon : MaximizeIcon,
            onSelect: toggleFullscreen,
          },
        ]),
  ];
  if (linkAndScreen.length > 0) {
    if (moreEntries.length > 0) moreEntries.push({ type: "separator" });
    moreEntries.push(...linkAndScreen);
  }
  if (overflowItems?.length) moreEntries.push({ type: "separator" }, ...overflowItems);

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const target = event.target as HTMLElement;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) || target.isContentEditable) return;
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (!target.closest("[data-slot=report-stage], [data-slot=report-toolbar]")) return;
    if (paged && hasDocument && event.key === "ArrowLeft") goToPage(page - (spread ? 2 : 1));
    else if (paged && hasDocument && event.key === "ArrowRight") goToPage(page + (spread ? 2 : 1));
    else if (paged && hasDocument && (event.key === "+" || event.key === "=")) stepZoom(1);
    else if (paged && hasDocument && event.key === "-") stepZoom(-1);
    else if ((event.key === "f" || event.key === "F") && tools.fullscreen !== false) toggleFullscreen();
    else return;
    event.preventDefault();
  };

  const reportName = title ?? state.form?.name ?? code;
  // A queued run finishes in its status; the result still carries the filter and warnings.
  const summary = output
    ? labels.summary(
        labels.duration(output.durationMs),
        output.pageCount,
        formatNumber(ready?.rowCount ?? run.status?.rowsRead ?? result?.rowCount ?? 0),
      )
    : null;
  const hasStatus = Boolean(summary || exporting || run.interacting || copied);
  const status = (
    <span aria-live="polite" className="contents">
      {summary ? (
        <Badge variant="neutral" className="shrink-0 tabular">
          {summary}
        </Badge>
      ) : null}
      {ready?.outcome === "cached" ? <Badge variant="secondary">{labels.fromCache}</Badge> : null}
      {exporting ? <Badge variant="warning">{labels.exporting}</Badge> : null}
      {run.interacting ? <Badge variant="warning">{labels.rendering}</Badge> : null}
      {copied ? <Badge variant="success">{labels.linkCopied}</Badge> : null}
    </span>
  );

  const form = forbidden ? (
    <EmptyState icon={LockIcon} title={labels.forbiddenTitle}>
      {labels.forbiddenDetail}
    </EmptyState>
  ) : (
    <ReportParameterForm
      id={formId}
      state={state}
      onRun={execute}
      busy={run.starting}
      header={!phone}
      footer={!phone}
      leading={
        phone ? null : (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={labels.hideParameters}
            aria-expanded
            onClick={togglePanel}
          >
            <PanelLeftCloseIcon />
          </Button>
        )
      }
      labels={{ run: labels.run, ...formLabels }}
      mobile={phone}
      className="min-h-0 flex-1"
    />
  );

  const panelBody =
    openPanel === "thumbnails" ? (
      <PageRail
        api={api}
        output={output}
        dpi={thumbnailDpi}
        page={page}
        pageCount={pageCount}
        pageWidth={pageWidth}
        pageHeight={pageHeight}
        labels={labels}
        onPage={(next) => {
          goToPage(next);
          if (phone) setPanel(null);
        }}
      />
    ) : openPanel === "outline" ? (
      <OutlineList
        entries={outline}
        page={page}
        anchor={anchor}
        labels={labels}
        onSelect={(entry) => {
          goToEntry(entry);
          if (phone) setPanel(null);
        }}
      />
    ) : openPanel === "search" && viewUrl ? (
      <SearchPanel
        find={find}
        page={page}
        labels={labels}
        onGoTo={(next) => {
          goToPage(next);
          if (phone) setPanel(null);
        }}
      />
    ) : null;
  const panelTitle = panels.find((one) => one.value === openPanel)?.label ?? "";

  return (
    <section
      ref={root}
      data-slot="report-viewer"
      aria-label={labels.viewer}
      className={cn("relative flex h-full min-h-0 w-full overflow-hidden bg-background", className)}
      onKeyDown={onKeyDown}
    >
      {!phone && panelOpen ? (
        <aside
          data-slot="report-parameters"
          aria-label={labels.parameters}
          className="flex w-80 shrink-0 flex-col border-r bg-card lg:w-88"
        >
          {form}
        </aside>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <div
          data-slot="report-toolbar"
          className="flex min-h-12 shrink-0 items-center gap-1.5 border-b bg-card px-2 py-1.5 md:gap-2"
        >
          {!phone && !panelOpen ? (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={labels.showParameters}
              aria-expanded={false}
              onClick={togglePanel}
            >
              <PanelLeftOpenIcon />
            </Button>
          ) : null}
          {onBack ? (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={backLabel ?? labels.back}
              onClick={onBack}
            >
              <ArrowLeftIcon />
            </Button>
          ) : null}
          {/* With the parameter panel open its header names the report. */}
          <h2
            className={cn("min-w-0 flex-1 truncate font-semibold text-sm", !phone && panelOpen && "sr-only")}
          >
            {reportName}
          </h2>
          {!phone && panelOpen ? <span className="flex-1" /> : null}
          {/* The panel holds the button that runs the report. Without the panel it stands here, once there is a page to
              stand over: until then it is on the empty page. */}
          {!phone && !panelOpen && !forbidden && state.form && hasDocument ? (
            <Button type="button" variant="outline" size="sm" loading={run.starting} onClick={execute}>
              <PlayIcon />
              {labels.run}
            </Button>
          ) : null}
          {hasDocument || exportEntries.length > 0 || moreEntries.length > 0 ? (
            <Toolbar aria-label={labels.viewer} framed={false} className="max-md:shrink-0">
              {hasDocument && paged ? (
                <ToolbarGroup framed>
                  <ToolbarButton
                    icon={ChevronLeftIcon}
                    label={labels.previousPage}
                    disabled={page <= 1}
                    onClick={() => goToPage(page - (spread ? 2 : 1))}
                  />
                  <PageBox page={page} pageCount={pageCount} labels={labels} onPage={goToPage} />
                  <ToolbarButton
                    icon={ChevronRightIcon}
                    label={labels.nextPage}
                    disabled={page >= pageCount}
                    onClick={() => goToPage(page + (spread ? 2 : 1))}
                  />
                </ToolbarGroup>
              ) : null}
              {hasDocument && paged && !phone ? (
                <ToolbarGroup framed>
                  <ToolbarButton icon={MinusIcon} label={labels.zoomOut} onClick={() => stepZoom(-1)} />
                  <ToolbarMenu
                    label={`%${Math.round(scale * 100)}`}
                    showLabel
                    align="center"
                    className="tabular"
                    entries={[
                      { label: labels.fitWidth, onSelect: () => setZoom("fitWidth") },
                      { label: labels.fitPage, onSelect: () => setZoom("fitPage") },
                      { type: "separator" },
                      ...REPORT_ZOOM_STEPS.map((step) => ({
                        label: `%${Math.round(step * 100)}`,
                        onSelect: () => setZoom(step),
                      })),
                    ]}
                  />
                  <ToolbarButton icon={PlusIcon} label={labels.zoomIn} onClick={() => stepZoom(1)} />
                </ToolbarGroup>
              ) : null}
              {!phone && panels.length > 0 ? (
                <ToolbarGroup framed>
                  <ToolbarToggleGroup
                    type="single"
                    value={openPanel ?? ""}
                    onValueChange={(value) => setPanel((value || null) as Panel | null)}
                  >
                    {panels.map((one) => (
                      <ToolbarToggleItem
                        key={one.value}
                        value={one.value}
                        icon={one.icon}
                        label={one.label}
                      />
                    ))}
                  </ToolbarToggleGroup>
                  {tools.spread === false || pageCount < 2 ? null : (
                    <ToolbarToggleGroup
                      type="single"
                      value={spread ? "spread" : ""}
                      onValueChange={(value) => setSpread(value === "spread")}
                    >
                      <ToolbarToggleItem value="spread" icon={BookOpenIcon} label={labels.spread} />
                    </ToolbarToggleGroup>
                  )}
                </ToolbarGroup>
              ) : null}
              {!phone && printEntries.length > 0 ? (
                <ToolbarGroup framed>
                  <ToolbarMenu icon={PrinterIcon} label={labels.print} entries={printEntries} />
                </ToolbarGroup>
              ) : null}
              {!phone && exportEntries.length > 0 ? (
                // Beside an open form its own button is the main one of the screen, and one is enough.
                <ToolbarGroup framed={panelOpen}>
                  <ToolbarMenu
                    icon={DownloadIcon}
                    label={labels.export}
                    showLabel
                    tone={panelOpen ? "neutral" : "primary"}
                    entries={exportEntries}
                    contentClassName="min-w-64"
                  />
                </ToolbarGroup>
              ) : null}
              {moreEntries.length > 0 ? (
                <ToolbarGroup framed>
                  <ToolbarMenu icon={EllipsisIcon} label={labels.moreTools} entries={moreEntries} />
                </ToolbarGroup>
              ) : null}
            </Toolbar>
          ) : null}
          {toolbarExtra}
        </div>

        <RunNotes result={output ? result : null} labels={labels} status={hasStatus ? status : null} />

        <div className="relative flex min-h-0 flex-1">
          <div
            ref={canvas}
            data-slot="report-stage"
            className="relative flex min-h-0 min-w-0 flex-1 flex-col bg-(--surface-muted)"
          >
            {viewUrl && !paged ? (
              format.toLowerCase() === "pdf" ? (
                <PdfViewer src={viewUrl} className="min-h-0 flex-1 rounded-none border-0" />
              ) : (
                <iframe
                  title={String(reportName)}
                  src={viewUrl}
                  className="min-h-0 flex-1 border-0 bg-card"
                />
              )
            ) : viewUrl ? (
              <DocumentFrame
                title={`${typeof reportName === "string" ? reportName : code} · ${labels.page(page)}`}
                urlOf={(number) => documentUrlOfPage(viewUrl, output?.pagesUrlPattern, number, pageCount)}
                page={page}
                pageCount={pageCount}
                anchor={anchor}
                zoom={zoom}
                spread={spread && !phone}
                pageWidthPt={pageWidth}
                pageHeightPt={pageHeight}
                onPageChange={goToPage}
                onScale={setScale}
                overlay={(number) =>
                  interactive && regions ? (
                    <RegionOverlay
                      regions={regionsOfPage(regions, number)}
                      pageWidthPt={regions.pageWidth}
                      pageHeightPt={regions.pageHeight}
                      interaction={interaction}
                      busy={run.interacting}
                      labels={labels}
                      onRegion={onRegion}
                    />
                  ) : null
                }
              />
            ) : (
              <StageMessage
                state={state}
                forbidden={forbidden}
                starting={run.starting}
                queued={queued}
                status={run.status}
                failure={failure}
                labels={labels}
                onRun={execute}
                onCancel={run.cancel}
                formId={!phone && panelOpen ? formId : undefined}
                offersRun={!phone && !panelOpen}
              />
            )}
          </div>
          {!phone && openPanel ? (
            <aside
              data-slot="report-side-panel"
              aria-label={panelTitle}
              className="flex w-64 shrink-0 flex-col border-l bg-card"
            >
              <div className="flex h-10 shrink-0 items-center gap-2 border-b pr-1 pl-3">
                <span className="min-w-0 flex-1 truncate font-medium text-sm">{panelTitle}</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  aria-label={labels.close}
                  onClick={() => setPanel(null)}
                >
                  <XIcon />
                </Button>
              </div>
              {panelBody}
            </aside>
          ) : null}
        </div>

        {phone ? (
          <div data-slot="report-mobile-bar" className="@container shrink-0 border-t bg-card">
            {/* With large text three buttons do not fit side by side: the main one goes under the other two. */}
            <div className="grid grid-cols-2 gap-2 px-2 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] @[19rem]:grid-cols-3">
              <Button type="button" variant="outline" className="px-2" onClick={() => setSheetOpen(true)}>
                {labels.parameters}
              </Button>
              <Button
                type="button"
                className="order-last col-span-2 @[19rem]:order-none @[19rem]:col-span-1"
                onClick={execute}
                disabled={run.starting || forbidden || !state.form}
              >
                <PlayIcon />
                {labels.run}
              </Button>
              {exportEntries.length > 0 ? (
                <ActionMenu entries={exportEntries} title={labels.export} mobile>
                  <Button type="button" variant="outline" className="px-2">
                    {labels.export}
                  </Button>
                </ActionMenu>
              ) : (
                <Button type="button" variant="outline" className="px-2" disabled>
                  {labels.export}
                </Button>
              )}
            </div>
          </div>
        ) : null}
      </div>

      {phone ? (
        <>
          <Drawer open={sheetOpen} onOpenChange={setSheetOpen}>
            <DrawerContent mobile mobileSize="full" closeLabel={labels.close}>
              <DrawerHeader>
                <DrawerTitle>{labels.parameters}</DrawerTitle>
              </DrawerHeader>
              <DrawerBody className="flex min-h-0 flex-col p-0">{form}</DrawerBody>
              <DrawerFooter className="flex-row">
                <Button type="button" variant="ghost" onClick={state.reset}>
                  {labels.reset}
                </Button>
                {/* Sends the form above: a typed day that says none holds the run back there. */}
                <Button
                  type="submit"
                  form={formId}
                  className="flex-1"
                  disabled={run.starting || forbidden || !state.form}
                >
                  {labels.run}
                </Button>
              </DrawerFooter>
            </DrawerContent>
          </Drawer>
          <Drawer open={openPanel !== null} onOpenChange={(open) => !open && setPanel(null)}>
            <DrawerContent mobile mobileSize="lg" closeLabel={labels.close}>
              <DrawerHeader>
                <DrawerTitle>{panelTitle}</DrawerTitle>
              </DrawerHeader>
              <DrawerBody className="flex min-h-0 flex-col p-0">{panelBody}</DrawerBody>
            </DrawerContent>
          </Drawer>
        </>
      ) : null}

      {optionsOpen ? (
        <ExportOptionsDialog
          formats={formats}
          dpiChoices={dpiChoices}
          pageCount={pageCount}
          interactive={interactive}
          busy={exporting !== null}
          labels={labels}
          onClose={() => setOptionsOpen(false)}
          onExport={runExport}
        />
      ) : null}
      <iframe
        ref={printFrame}
        title={labels.print}
        aria-hidden="true"
        tabIndex={-1}
        className="pointer-events-none absolute size-0 border-0 opacity-0"
      />
    </section>
  );
}

// ── Toolbar parts ──────────────────────────────────────────────────────────

function PageBox({
  page,
  pageCount,
  labels,
  onPage,
}: {
  page: number;
  pageCount: number;
  labels: ReportViewerLabels;
  onPage: (page: number) => void;
}) {
  const [text, setText] = useState(String(page));
  useEffect(() => setText(String(page)), [page]);
  const go = () => {
    const next = Number.parseInt(text, 10);
    if (Number.isFinite(next)) onPage(next);
    else setText(String(page));
  };
  return (
    <span className="flex items-center gap-1 px-1 text-muted-foreground text-xs tabular">
      <input
        aria-label={labels.goToPage}
        inputMode="numeric"
        value={text}
        onChange={(event) => setText(event.target.value.replace(/\D/g, ""))}
        onBlur={go}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            go();
          }
        }}
        className="h-7 w-9 rounded-sm border border-(--input-border) max-md:h-9 bg-(--input-bg) text-center text-base text-foreground outline-none focus-visible:border-(--input-border-focus) focus-visible:shadow-(--focus-shadow-bordered) md:w-10 md:text-xs"
      />
      <span aria-hidden>/ {pageCount}</span>
    </span>
  );
}

// ── Stage ──────────────────────────────────────────────────────────────────

function StageMessage({
  state,
  forbidden,
  starting,
  queued,
  status,
  failure,
  labels,
  onRun,
  onCancel,
  formId,
  offersRun,
}: {
  state: ReportParameterFormState;
  forbidden: boolean;
  starting: boolean;
  queued: boolean;
  status: RunStatusDto | null;
  failure: { code?: string | null; message?: string | null } | null;
  labels: ReportViewerLabels;
  onRun: () => void;
  onCancel: () => void;
  /** The form, while it stands beside the page. */
  formId?: string;
  /** Neither the form beside the page nor the bar under it has the button. */
  offersRun: boolean;
}) {
  let body: ReactNode;
  if (forbidden) {
    body = (
      <EmptyState icon={LockIcon} title={labels.forbiddenTitle}>
        {labels.forbiddenDetail}
      </EmptyState>
    );
  } else if (starting || queued) {
    const progress =
      status && status.pagesCompleted > 0
        ? labels.progressPages(status.pagesCompleted)
        : status && (status.rowsRead ?? 0) > 0
          ? labels.progressRows(status.rowsRead ?? 0)
          : null;
    body = (
      <div className="flex flex-col items-center gap-3 text-center" aria-live="polite">
        <Spinner label={null} />
        <p className="font-medium text-sm">{queued ? labels.queued : labels.starting}</p>
        {progress ? <p className="text-muted-foreground text-sm tabular">{progress}</p> : null}
        {queued ? (
          <Button type="button" variant="outline" onClick={onCancel}>
            {labels.cancel}
          </Button>
        ) : null}
      </div>
    );
  } else if (failure) {
    body = (
      <EmptyState
        title={labels.failedTitle}
        action={
          // Sends the form where there is one: a typed day that says none holds the run back there.
          <Button
            type={formId ? "submit" : "button"}
            form={formId}
            variant="outline"
            onClick={formId ? undefined : onRun}
          >
            {labels.retry}
          </Button>
        }
      >
        {failure.code ? <span className="font-mono text-xs">{failure.code} </span> : null}
        {failure.message}
      </EmptyState>
    );
  } else {
    body = (
      <EmptyState
        icon={FileTextIcon}
        title={labels.idleTitle}
        action={
          offersRun && state.form ? (
            <Button type="button" onClick={onRun}>
              <PlayIcon />
              {labels.run}
            </Button>
          ) : null
        }
      >
        {labels.idleDetail}
      </EmptyState>
    );
  }
  return <div className="relative grid min-h-0 flex-1 place-items-center overflow-auto p-6">{body}</div>;
}

function RunNotes({
  result,
  labels,
  status,
}: {
  result: RunResultDto | null;
  labels: ReportViewerLabels;
  status: ReactNode;
}) {
  if (!result) {
    return status ? (
      <div className="flex shrink-0 flex-wrap gap-1.5 border-b bg-card px-3 py-2">{status}</div>
    ) : null;
  }
  const conditions = (result.reportFilter ?? []).flatMap((filter) => filter.conditions);
  const applied = conditions.filter((condition) => condition.outcome !== "dropped");
  const dropped = conditions.filter((condition) => condition.outcome === "dropped");
  const warnings = result.warnings ?? [];
  if (
    !status &&
    !result.filterSummary &&
    applied.length === 0 &&
    dropped.length === 0 &&
    warnings.length === 0
  )
    return null;
  return (
    <div data-slot="report-run-notes" className="flex shrink-0 flex-col gap-2 border-b bg-card px-3 py-2">
      {status || result.filterSummary || applied.length > 0 || dropped.length > 0 ? (
        <section
          aria-label={labels.reportFilter}
          className="scrollbar-none relative flex items-center gap-1.5 overflow-x-auto whitespace-nowrap text-xs md:flex-wrap md:whitespace-normal"
        >
          {status}
          {result.filterSummary ? (
            <span className="text-muted-foreground">{labels.filterSummary(result.filterSummary)}</span>
          ) : null}
          {applied.map((condition, index) => (
            <Badge
              key={`${condition.field}-${index}`}
              variant="secondary"
              className="shrink-0"
              title={`${condition.target} ${condition.operator} ${condition.value ?? ""}`}
            >
              {condition.outcome === "emptied"
                ? labels.filterEmptied(condition.field)
                : `${condition.field}: ${condition.value ?? ""}`}
            </Badge>
          ))}
          {dropped.length > 0 ? (
            <span
              className="text-muted-foreground"
              title={dropped.map((condition) => condition.field).join(", ")}
            >
              {labels.filterDropped(dropped.length)}
            </span>
          ) : null}
        </section>
      ) : null}
      {warnings.length > 0 ? (
        <details
          data-slot="report-warnings"
          className="group rounded-md border border-(--status-warning-border) bg-(--status-warning-bg) text-(--status-warning-fg) text-sm"
        >
          <summary className="flex min-h-9 cursor-pointer list-none items-center gap-2 px-3 py-1.5 font-medium outline-none focus-visible:shadow-(--focus-shadow) md:min-h-[max(var(--control-h-sm),2rem)] [&::-webkit-details-marker]:hidden">
            <TriangleAlertIcon aria-hidden className="size-4 shrink-0" />
            <span className="min-w-0 flex-1 truncate">
              {labels.warnings} ({warnings.length})
              <span className="font-normal group-open:hidden"> · {warnings[0]?.message}</span>
            </span>
            <ChevronDownIcon
              aria-hidden
              className="size-4 shrink-0 transition-transform group-open:rotate-180"
            />
          </summary>
          <ul className="flex flex-col gap-1 px-3 pb-2">
            {warnings.map((warning, index) => (
              <li key={`${warning.code}-${index}`}>
                <span className="font-mono text-xs">{warning.code}</span> {warning.message}
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </div>
  );
}

/** The HTML document at one page (or two), zoomed by scaling a frame laid out at the reciprocal size. */
function DocumentFrame({
  title,
  urlOf,
  page,
  pageCount,
  anchor,
  zoom,
  spread,
  pageWidthPt,
  pageHeightPt,
  onPageChange,
  onScale,
  overlay,
}: {
  title: string;
  /** Where a page is read from: a long document comes in parts. */
  urlOf: (page: number) => string;
  page: number;
  pageCount: number;
  anchor: string | null;
  zoom: ReportZoom;
  spread: boolean;
  pageWidthPt: number;
  pageHeightPt: number;
  onPageChange: (page: number) => void;
  onScale: (scale: number) => void;
  overlay: (page: number) => ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const touch = useRef<{ x: number; y: number } | null>(null);
  useEffect(() => {
    const node = box.current;
    if (!node) return;
    const measure = () => setSize({ width: node.clientWidth, height: node.clientHeight });
    measure();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", measure);
      return () => window.removeEventListener("resize", measure);
    }
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  const facing = spread && pageCount > 1;
  const second = facing && page + 1 <= pageCount;
  const pageWidth = pointsToPixels(pageWidthPt) + DOC_PAD_PX * 2 + DOC_SCROLLBAR_PX;
  const pageHeight = pointsToPixels(pageHeightPt) + DOC_PAD_PX * 2;
  const scale = resolveReportScale(zoom, size, facing ? pageWidth * 2 : pageWidth, pageHeight);
  useEffect(() => onScale(scale), [scale, onScale]);

  const swipe = (event: TouchEvent<HTMLDivElement>, phase: "start" | "end") => {
    const point = event.changedTouches[0];
    if (!point) return;
    if (phase === "start") {
      touch.current = { x: point.clientX, y: point.clientY };
      return;
    }
    const start = touch.current;
    touch.current = null;
    if (!start || pageCount <= 1) return;
    const dx = point.clientX - start.x;
    const dy = point.clientY - start.y;
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    const step = facing ? 2 : 1;
    const next = dx < 0 ? page + step : page - step;
    if (next >= 1 && next <= pageCount) onPageChange(next);
  };

  return (
    <div
      ref={box}
      data-slot="report-document"
      className="relative min-h-0 flex-1 touch-pan-y overflow-hidden"
      onTouchStart={(event) => swipe(event, "start")}
      onTouchEnd={(event) => swipe(event, "end")}
    >
      <div
        className="absolute top-0 left-0 flex origin-top-left"
        style={{ width: `${100 / scale}%`, height: `${100 / scale}%`, transform: `scale(${scale})` }}
      >
        <div className="relative min-w-0 flex-1">
          <iframe
            title={title}
            src={`${urlOf(page)}#${anchor || `${PAGE_ANCHOR_PREFIX}${page}`}`}
            sandbox=""
            className="block size-full border-0"
          />
          {overlay(page)}
        </div>
        {second ? (
          <div className="relative min-w-0 flex-1 border-l">
            <iframe
              title={`${title} (${page + 1})`}
              src={`${urlOf(page + 1)}#${PAGE_ANCHOR_PREFIX}${page + 1}`}
              sandbox=""
              className="block size-full border-0"
            />
            {overlay(page + 1)}
          </div>
        ) : null}
      </div>
    </div>
  );
}

/** Transparent buttons over the page's drill-down, sort and link areas. */
function RegionOverlay({
  regions,
  pageWidthPt,
  pageHeightPt,
  interaction,
  busy,
  labels,
  onRegion,
}: {
  regions: readonly Region[];
  pageWidthPt: number;
  pageHeightPt: number;
  interaction: InteractionState;
  busy: boolean;
  labels: ReportViewerLabels;
  onRegion: (region: Region) => void;
}) {
  if (regions.length === 0) return null;
  return (
    <div
      data-slot="report-regions"
      aria-busy={busy || undefined}
      className="pointer-events-none absolute inset-0 overflow-hidden"
      style={{ paddingLeft: DOC_PAD_PX, paddingRight: DOC_PAD_PX + DOC_SCROLLBAR_PX }}
    >
      <div
        className="relative mx-auto"
        style={{ width: pointsToPixels(pageWidthPt), height: pointsToPixels(pageHeightPt) }}
      >
        {regions.map((region, index) => {
          const direction = region.kind === "sort" ? sortDirectionOf(interaction, region.key) : "";
          const name =
            region.kind === "navigate"
              ? isReportLink(region.target)
                ? labels.opensReport(region.label)
                : labels.opensLink(region.label)
              : region.kind === "sort"
                ? direction === "asc"
                  ? labels.sortedAscending(region.label)
                  : direction === "desc"
                    ? labels.sortedDescending(region.label)
                    : labels.sortable(region.label)
                : region.label;
          const hint =
            region.kind === "navigate"
              ? (region.target ?? "")
              : region.kind === "sort"
                ? direction === "asc"
                  ? labels.sortDescending
                  : direction === "desc"
                    ? labels.sortClear
                    : labels.sortAscending
                : region.expanded
                  ? labels.regionCollapse
                  : labels.regionExpand;
          return (
            <button
              key={`${region.kind}-${region.key}-${index}`}
              type="button"
              data-region={region.kind}
              aria-label={name}
              aria-expanded={region.expanded ?? undefined}
              title={hint}
              disabled={busy && region.kind !== "navigate"}
              onClick={() => onRegion(region)}
              className="pointer-events-auto absolute cursor-pointer rounded-xs outline-none hover:bg-brand-subtle/40 hover:shadow-(--focus-shadow) focus-visible:shadow-(--focus-shadow) disabled:cursor-progress"
              style={{
                left: pointsToPixels(region.x),
                top: pointsToPixels(region.y),
                width: pointsToPixels(region.width),
                height: pointsToPixels(region.height),
              }}
            />
          );
        })}
      </div>
    </div>
  );
}

// ── Side panels ────────────────────────────────────────────────────────────

function PageRail({
  api,
  output,
  dpi,
  page,
  pageCount,
  pageWidth,
  pageHeight,
  labels,
  onPage,
}: {
  api: ReportViewerApi;
  output: Pick<RunResultDto, "runId" | "thumbnailUrlPattern"> | null;
  dpi?: number;
  page: number;
  pageCount: number;
  pageWidth: number;
  pageHeight: number;
  labels: ReportViewerLabels;
  onPage: (page: number) => void;
}) {
  const [failed, setFailed] = useState<ReadonlySet<number>>(new Set());
  const current = useRef<HTMLButtonElement>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: scrolls when the page changes
  useEffect(() => {
    // Braces: scroll methods may return a promise, and an effect must return nothing but a cleanup.
    current.current?.scrollIntoView({ block: "nearest" });
  }, [page]);
  return (
    <nav
      aria-label={labels.thumbnails}
      className="relative grid min-h-0 flex-1 auto-rows-min grid-cols-3 gap-3 overflow-y-auto overscroll-contain p-3 md:grid-cols-1 md:px-8"
    >
      {Array.from({ length: pageCount }, (_, index) => index + 1).map((number) => {
        const source = failed.has(number) ? null : thumbnailHref(api, output, number, dpi);
        const selected = number === page;
        return (
          <button
            key={number}
            ref={selected ? current : undefined}
            type="button"
            aria-label={labels.page(number)}
            aria-current={selected ? "page" : undefined}
            onClick={() => onPage(number)}
            className="group flex flex-col items-center gap-1 rounded-md p-1 outline-none focus-visible:shadow-(--focus-shadow)"
          >
            <span
              className={cn(
                "grid w-full place-items-center overflow-hidden rounded-sm border bg-card text-muted-foreground text-xs shadow-(--shadow-xs) group-hover:border-(--border-strong)",
                selected && "border-primary ring-2 ring-primary/30",
              )}
              style={{ aspectRatio: `${pageWidth} / ${pageHeight}` }}
            >
              {source ? (
                <img
                  src={source}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className="size-full object-contain"
                  onError={() => setFailed((pages) => new Set(pages).add(number))}
                />
              ) : (
                number
              )}
            </span>
            <span
              className={cn(
                "text-xs tabular",
                selected ? "font-semibold text-foreground" : "text-muted-foreground",
              )}
            >
              {number}
            </span>
          </button>
        );
      })}
    </nav>
  );
}

function OutlineList({
  entries,
  page,
  anchor,
  labels,
  onSelect,
}: {
  entries: readonly OutlineEntry[];
  page: number;
  anchor: string | null;
  labels: ReportViewerLabels;
  onSelect: (entry: OutlineEntry) => void;
}) {
  return (
    <nav
      aria-label={labels.outline}
      className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain py-1"
    >
      {entries.length === 0 ? (
        <p className="px-3 py-4 text-muted-foreground text-sm">{labels.outlineEmpty}</p>
      ) : (
        entries.map((entry, index) => {
          const current = entry.anchor ? entry.anchor === anchor : entry.page === page && !anchor;
          return (
            <button
              key={`${entry.anchor ?? entry.page}-${index}`}
              type="button"
              aria-current={current ? "location" : undefined}
              onClick={() => onSelect(entry)}
              className={cn(
                "flex min-h-10 w-full items-center gap-2 pr-3 text-left text-sm outline-none hover:bg-(--surface-hover) focus-visible:bg-(--surface-hover) md:min-h-[max(var(--control-h-sm),2rem)]",
                current && "bg-brand-subtle font-medium text-brand-ink",
              )}
              style={{ paddingLeft: `${0.75 + entry.level * 0.875}rem` }}
            >
              <span className="min-w-0 flex-1 truncate">{entry.title}</span>
              {entry.page > 0 ? (
                <span className="shrink-0 text-muted-foreground text-xs tabular">{entry.page}</span>
              ) : null}
            </button>
          );
        })
      )}
    </nav>
  );
}

function SearchPanel({
  find,
  page,
  labels,
  onGoTo,
}: {
  /** Where a word stands in the document. */
  find: (term: string) => Promise<ReportSearchResult>;
  page: number;
  labels: ReportViewerLabels;
  onGoTo: (page: number) => void;
}) {
  const [term, setTerm] = useState("");
  const [result, setResult] = useState<ReportSearchResult | null>(null);
  const [busy, setBusy] = useState(false);
  const asked = useRef(0);
  const search = useCallback(
    async (wanted: string) => {
      asked.current += 1;
      const turn = asked.current;
      if (wanted.trim() === "") {
        setResult(null);
        setBusy(false);
        return;
      }
      setBusy(true);
      let found: ReportSearchResult;
      try {
        found = await find(wanted);
      } catch {
        found = { hits: [], truncated: false };
      }
      // Somebody went on typing while the document came.
      if (turn === asked.current) {
        setResult(found);
        setBusy(false);
      }
    },
    [find],
  );

  // Found while it is typed: a search that waits for Enter looks like one that finds nothing.
  useEffect(() => {
    const timer = setTimeout(() => void search(term), term.trim() === "" ? 0 : 250);
    return () => clearTimeout(timer);
  }, [search, term]);
  return (
    <section aria-label={labels.search} className="flex min-h-0 flex-1 flex-col">
      <form
        className="relative shrink-0 border-b p-2"
        onSubmit={(event) => {
          event.preventDefault();
          void search(term);
        }}
      >
        <SearchIcon
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          type="search"
          value={term}
          autoFocus
          placeholder={labels.searchPlaceholder}
          aria-label={labels.search}
          onChange={(event) => setTerm(event.target.value)}
          className="pl-8"
        />
      </form>
      <div className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain" aria-live="polite">
        {busy ? (
          <div className="grid place-items-center py-6">
            <Spinner label={labels.loading} />
          </div>
        ) : result === null ? null : result.hits.length === 0 ? (
          <p className="px-3 py-4 text-muted-foreground text-sm">{labels.searchNoHits}</p>
        ) : (
          <>
            <p className="px-3 pt-2 pb-1 text-muted-foreground text-xs">
              {result.truncated
                ? labels.searchTruncated(result.hits.length)
                : labels.searchHits(result.hits.length)}
            </p>
            {result.hits.map((hit, index) => (
              <button
                key={`${hit.page}-${index}`}
                type="button"
                aria-current={hit.page === page ? "page" : undefined}
                onClick={() => onGoTo(hit.page > 0 ? hit.page : 1)}
                className="flex w-full items-start gap-2 px-3 py-2 text-left text-sm outline-none hover:bg-(--surface-hover) focus-visible:bg-(--surface-hover) aria-[current=page]:bg-(--surface-muted)"
              >
                <span className="min-w-0 flex-1 break-words">
                  {hit.text.slice(0, hit.start)}
                  <mark className="rounded-xs bg-(--status-warning-bg) px-0.5 text-(--status-warning-fg)">
                    {hit.text.slice(hit.start, hit.start + hit.length)}
                  </mark>
                  {hit.text.slice(hit.start + hit.length)}
                </span>
                {hit.page > 0 ? (
                  <span className="shrink-0 text-muted-foreground text-xs tabular">{hit.page}</span>
                ) : null}
              </button>
            ))}
          </>
        )}
      </div>
    </section>
  );
}

// ── Export options ─────────────────────────────────────────────────────────

type ExportRequest = { format: string; dpi?: number; pageRange?: string; expandAll?: boolean };

function ExportOptionsDialog({
  formats,
  dpiChoices,
  pageCount,
  interactive,
  busy,
  labels,
  onClose,
  onExport,
}: {
  formats: readonly ExportFormatDto[];
  dpiChoices: readonly number[];
  pageCount: number;
  interactive: boolean;
  busy: boolean;
  labels: ReportViewerLabels;
  onClose: () => void;
  onExport: (request: ExportRequest) => void;
}) {
  const [format, setFormat] = useState(formats[0]?.id ?? "pdf");
  const [dpi, setDpi] = useState(String(dpiChoices[1] ?? dpiChoices[0] ?? 150));
  const [range, setRange] = useState("");
  const [expandAll, setExpandAll] = useState(false);
  const normalized = normalizePageRange(range, pageCount);
  const chosen = formats.find((one) => one.id === format);
  return (
    <WindowDialog variant="brand" size="sm" open onOpenChange={(open) => !open && onClose()}>
      <WindowDialogForm
        onSubmit={(event) => {
          event.preventDefault();
          event.stopPropagation();
          if (normalized === null) return;
          onExport({
            format,
            ...(format === RASTER_FORMAT ? { dpi: Number(dpi) } : {}),
            ...(normalized ? { pageRange: normalized } : {}),
            ...(expandAll ? { expandAll: true } : {}),
          });
        }}
      >
        <WindowDialogHeader icon={DownloadIcon} title={labels.exportOptionsTitle} />
        <WindowDialogBody className="grid content-start gap-(--form-gap)">
          <div className="grid gap-1.5">
            <Label htmlFor="report-export-format">{labels.format}</Label>
            <Combobox
              id="report-export-format"
              options={formats.map((one) => ({
                value: one.id,
                label: one.label,
              }))}
              value={format}
              onValueChange={(value) => value && setFormat(value)}
              title={labels.format}
            />
            {pageCount > 1 && PAGE_PER_FILE_FORMATS.has(format) ? (
              <p className="text-muted-foreground text-xs">{labels.zipNote}</p>
            ) : null}
            {chosen?.fidelity === "data" ? (
              <p className="text-muted-foreground text-xs">{labels.exportNote}</p>
            ) : null}
          </div>
          {format === RASTER_FORMAT ? (
            <div className="grid gap-1.5">
              <span className="font-medium text-sm">{labels.resolution}</span>
              <Segmented
                label={labels.resolution}
                value={dpi}
                onValueChange={setDpi}
                options={dpiChoices.map((one) => ({ value: String(one), label: labels.dpi(one) }))}
              />
            </div>
          ) : null}
          {pageCount > 1 ? (
            <div className="grid gap-1.5">
              <Label htmlFor="report-export-range">{labels.pageRange}</Label>
              <Input
                id="report-export-range"
                value={range}
                inputMode="numeric"
                placeholder={labels.pageRangePlaceholder}
                aria-invalid={normalized === null || undefined}
                aria-describedby="report-export-range-hint"
                onChange={(event) => setRange(event.target.value)}
              />
              <p
                id="report-export-range-hint"
                className={cn(
                  "text-xs",
                  normalized === null ? "text-(--status-danger-fg)" : "text-muted-foreground",
                )}
              >
                {normalized === null ? labels.pageRangeInvalid : labels.pageRangeHint}
              </p>
            </div>
          ) : null}
          {interactive ? (
            <div className="flex items-center justify-between gap-3">
              <Label htmlFor="report-export-expand">{labels.expandAll}</Label>
              <Switch id="report-export-expand" checked={expandAll} onCheckedChange={setExpandAll} />
            </div>
          ) : null}
        </WindowDialogBody>
        <WindowDialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            {labels.giveUp}
          </Button>
          <Button type="submit" disabled={busy || normalized === null}>
            {labels.export}
          </Button>
        </WindowDialogFooter>
      </WindowDialogForm>
    </WindowDialog>
  );
}
