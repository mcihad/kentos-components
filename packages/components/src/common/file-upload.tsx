import {
  CameraIcon,
  CircleAlertIcon,
  CircleCheckIcon,
  FileArchiveIcon,
  FileAudioIcon,
  FileIcon,
  FileImageIcon,
  FileSpreadsheetIcon,
  FileTextIcon,
  FileVideoIcon,
  type LucideIcon,
  RefreshCwIcon,
  UploadIcon,
  XIcon,
} from "lucide-react";
import {
  type ChangeEvent,
  type ComponentProps,
  type DragEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { formatBytes, formatPercent } from "../lib/format";
import { cn, idRefs } from "../lib/utils";
import { type KitSay, sayTurkish, useKitWords } from "../lib/words";
import { Button } from "../ui/button";
import { Progress } from "../ui/progress";
import { ImageViewer, type ImageViewerImage } from "./image-viewer";

/*
 * Attaches files to a form: petitions, documents, field photos. The list is
 * controlled (`value` + `onValueChange`); the component checks type, size and
 * count, shows each file as a row (thumbnail or type icon, size, status) and,
 * when given `onUpload`, runs the uploads with progress, retry and cancel.
 *
 * Phones get one big tap box (plus an optional camera button); the drag and
 * drop wording appears only where a fine pointer exists. The checks are plain
 * functions (`matchesAccept`, `validateFiles`, …) so they are tested without
 * a browser.
 *
 *   <FileUpload value={files} onValueChange={setFiles} accept=".pdf,.jpg" maxSize={10 * 1024 * 1024} maxFiles={5} />
 *   <FileUpload value={files} onValueChange={setFiles} onUpload={(item, { onProgress, signal }) => send(item.file, onProgress, signal)} camera />
 */

/** Where a file is: waiting, being sent, sent or failed. */
export type FileUploadStatus = "pending" | "uploading" | "done" | "error";

/** One attached file, as the list holds it. */
export type FileUploadItem = {
  id: string;
  name: string;
  /** In bytes. */
  size: number;
  /** MIME type; may be empty for files the system cannot identify. */
  type: string;
  status: FileUploadStatus;
  /** 0–100, shown while uploading. */
  progress?: number;
  /** Why it failed, in Turkish, shown with the retry button. */
  error?: string;
  /** A preview or the stored file's address (an image shows it as its thumbnail). */
  url?: string;
  /** The picked file; absent for files that already live on a server. */
  file?: File;
};

/** What `onUpload` receives besides the item: report progress, stop when `signal` aborts. */
export type FileUploadContext = {
  onProgress: (percent: number) => void;
  signal: AbortSignal;
};

/** The size, name and type the checks look at (a `File` fits). */
export type FileLike = { name: string; size: number; type: string };

/** What kind of file it is, for its icon. */
export type FileKind = "image" | "pdf" | "document" | "spreadsheet" | "archive" | "video" | "audio" | "other";

/** Why a file was turned away. */
export type FileRejection<T extends FileLike = File> = {
  file: T;
  reason: "type" | "size" | "count";
  /** The sentence for the user, in Turkish. */
  message: string;
};

/** Every text of `FileUpload`; pass a partial object to change some. */
export type FileUploadLabels = {
  choose: string;
  /** Appended to `choose` where files can be dragged in (fine pointers). */
  drop: string;
  dragging: string;
  /** The button beside a single file that puts another one in its place. */
  replace: string;
  camera: string;
  retry: string;
  pending: string;
  done: string;
  /** Name of the file list for screen readers. */
  list: string;
  uploading: (percent: number) => string;
  remove: (name: string) => string;
  cancel: (name: string) => string;
  open: (name: string) => string;
  rejectType: (name: string, allowed: string) => string;
  rejectSize: (name: string, limit: string) => string;
  rejectCount: (max: number) => string;
  added: (names: readonly string[]) => string;
  removed: (name: string) => string;
  uploaded: (name: string) => string;
  failed: (name: string) => string;
  /** Shown when the upload fails without an error message of its own. */
  uploadFailed: string;
};

const labelsIn = (say: KitSay): FileUploadLabels => ({
  choose: say("Dosya seçin"),
  drop: say("ya da sürükleyip bırakın"),
  dragging: say("Dosyaları bırakın"),
  replace: say("Değiştir"),
  camera: say("Fotoğraf çek"),
  retry: say("Yeniden dene"),
  pending: say("Bekliyor"),
  done: say("Yüklendi"),
  list: say("Eklenen dosyalar"),
  uploading: (percent) => say("Yükleniyor {0}", formatPercent(percent / 100)),
  remove: (name) => say("{0} dosyasını kaldır", name),
  cancel: (name) => say("{0} yüklemesini iptal et", name),
  open: (name) => say("{0} görselini aç", name),
  rejectType: (name, allowed) =>
    allowed
      ? say("«{0}» kabul edilmiyor. İzin verilenler: {1}.", name, allowed)
      : say("«{0}» kabul edilmiyor.", name),
  rejectSize: (name, limit) => say("«{0}» {1} sınırını aşıyor.", name, limit),
  rejectCount: (max) =>
    max === 1
      ? say("Yalnızca bir dosya ekleyebilirsiniz.")
      : say("En fazla {0} dosya ekleyebilirsiniz.", max),
  added: (names) =>
    names.length === 1 ? say("«{0}» eklendi.", names[0] ?? "") : say("{0} dosya eklendi.", names.length),
  removed: (name) => say("«{0}» kaldırıldı.", name),
  uploaded: (name) => say("«{0}» yüklendi.", name),
  failed: (name) => say("«{0}» yüklenemedi; yeniden deneyin.", name),
  uploadFailed: say("Yükleme başarısız oldu. Yeniden deneyin."),
});
const defaultLabels = labelsIn(sayTurkish);

/* ---- Pure checks ------------------------------------------------------- */

const mimeByExtension: Record<string, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  gif: "image/gif",
  webp: "image/webp",
  avif: "image/avif",
  heic: "image/heic",
  heif: "image/heif",
  bmp: "image/bmp",
  svg: "image/svg+xml",
  txt: "text/plain",
  csv: "text/csv",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ppt: "application/vnd.ms-powerpoint",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  zip: "application/zip",
  mp4: "video/mp4",
  mov: "video/quicktime",
  mp3: "audio/mpeg",
  wav: "audio/wav",
};

const mimeLabels: Record<string, string> = {
  "application/pdf": "PDF",
  "image/jpeg": "JPG",
  "image/png": "PNG",
  "image/webp": "WEBP",
  "image/gif": "GIF",
  "image/heic": "HEIC",
  "image/svg+xml": "SVG",
  "text/plain": "TXT",
  "text/csv": "CSV",
  "application/msword": "DOC",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "DOCX",
  "application/vnd.ms-excel": "XLS",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "XLSX",
  "application/zip": "ZIP",
};

const groupLabels: Record<string, string> = { image: "Görsel", video: "Video", audio: "Ses", text: "Metin" };

type AcceptRule = { kind: "extension" | "mime" | "group"; value: string };

function parseAccept(accept?: string): AcceptRule[] {
  const rules: AcceptRule[] = [];
  for (const raw of (accept ?? "").split(",")) {
    const token = raw.trim().toLowerCase();
    if (!token) continue;
    if (token.startsWith(".")) rules.push({ kind: "extension", value: token.slice(1) });
    else if (token.endsWith("/*")) rules.push({ kind: "group", value: token.slice(0, -2) });
    else rules.push({ kind: "mime", value: token });
  }
  return rules;
}

function extensionOf(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : "";
}

// Some systems report no MIME type for files they do know by extension.
function mimeOf(file: Pick<FileLike, "name" | "type">): string {
  return file.type.toLowerCase() || mimeByExtension[extensionOf(file.name)] || "";
}

/**
 * Whether a file passes an `accept` string (the input's syntax: extensions
 * ".pdf", types "application/pdf", groups "image/*"). Nothing set accepts all.
 */
export function matchesAccept(file: Pick<FileLike, "name" | "type">, accept?: string): boolean {
  const rules = parseAccept(accept);
  if (rules.length === 0) return true;
  const name = file.name.toLowerCase();
  const mime = mimeOf(file);
  return rules.some((rule) => {
    if (rule.kind === "extension") return name.endsWith(`.${rule.value}`);
    if (rule.kind === "group") return mime.startsWith(`${rule.value}/`);
    return mime === rule.value;
  });
}

/** The allowed types for people: ".pdf,.jpg" → "PDF, JPG", "image/*" → "Görsel". */
export function describeAccept(accept?: string): string {
  const labels = parseAccept(accept).map((rule) => {
    // Extensions are technical text: plain upper-casing, not Turkish casing (TIFF, not TİFF).
    if (rule.kind === "extension") return rule.value.toUpperCase();
    if (rule.kind === "group") return groupLabels[rule.value] ?? rule.value;
    return mimeLabels[rule.value] ?? (rule.value.split("/")[1] ?? rule.value).toUpperCase();
  });
  return [...new Set(labels)].join(", ");
}

/** The hint line under "Dosya seçin": types, size and count limits ("PDF, JPG · her dosya en fazla 10 MB"). */
export function describeFileLimits({
  accept,
  maxSize,
  maxFiles,
  multiple = true,
}: {
  accept?: string;
  maxSize?: number;
  maxFiles?: number;
  multiple?: boolean;
}): string {
  const parts: string[] = [];
  const types = describeAccept(accept);
  if (types) parts.push(types);
  if (maxSize !== undefined) parts.push(`${multiple ? "her dosya " : ""}en fazla ${formatBytes(maxSize)}`);
  if (multiple && maxFiles !== undefined) parts.push(`en fazla ${maxFiles} dosya`);
  return parts.join(" · ");
}

/**
 * Sorts picked files into accepted and rejected. Each file is checked for
 * type, then size, then room (`maxFiles` minus `existing`); rejections carry
 * the Turkish sentence to show.
 */
export function validateFiles<T extends FileLike>(
  files: readonly T[],
  {
    accept,
    maxSize,
    maxFiles,
    existing = 0,
    messages,
  }: {
    accept?: string;
    /** Largest file, in bytes. */
    maxSize?: number;
    /** Most files in the list, counting `existing`. */
    maxFiles?: number;
    /** Files already in the list. */
    existing?: number;
    messages?: Partial<Pick<FileUploadLabels, "rejectType" | "rejectSize" | "rejectCount">>;
  } = {},
): { accepted: T[]; rejected: FileRejection<T>[] } {
  const say = { ...defaultLabels, ...messages };
  const accepted: T[] = [];
  const rejected: FileRejection<T>[] = [];
  const room = maxFiles === undefined ? Number.POSITIVE_INFINITY : Math.max(0, maxFiles - existing);
  for (const file of files) {
    if (!matchesAccept(file, accept)) {
      rejected.push({ file, reason: "type", message: say.rejectType(file.name, describeAccept(accept)) });
    } else if (maxSize !== undefined && file.size > maxSize) {
      rejected.push({ file, reason: "size", message: say.rejectSize(file.name, formatBytes(maxSize)) });
    } else if (accepted.length >= room) {
      rejected.push({ file, reason: "count", message: say.rejectCount(maxFiles ?? 0) });
    } else {
      accepted.push(file);
    }
  }
  return { accepted, rejected };
}

/** What a file is, from its type or extension: picks its icon and tells images (which get a thumbnail). */
export function fileKind(file: Pick<FileLike, "name" | "type">): FileKind {
  const mime = mimeOf(file);
  const extension = extensionOf(file.name);
  if (mime.startsWith("image/")) return "image";
  if (mime === "application/pdf") return "pdf";
  if (mime.startsWith("video/")) return "video";
  if (mime.startsWith("audio/")) return "audio";
  if (mime.includes("spreadsheet") || mime.includes("ms-excel") || mime === "text/csv") return "spreadsheet";
  if (/zip|compressed|rar|7z|tar/.test(mime) || ["zip", "rar", "7z", "tar", "gz"].includes(extension))
    return "archive";
  if (mime.startsWith("text/") || /word|presentation|powerpoint|opendocument/.test(mime)) return "document";
  return "other";
}

/**
 * Which files an uploader starts now: those waiting (or marked "uploading"
 * with no upload running for them), in list order, while fewer than
 * `concurrency` uploads (`active` ids) are running.
 */
export function nextUploads(
  items: readonly FileUploadItem[],
  { concurrency, active }: { concurrency: number; active: ReadonlySet<string> },
): FileUploadItem[] {
  const room = Math.max(1, concurrency) - active.size;
  if (room <= 0) return [];
  return items
    .filter((item) => (item.status === "pending" || item.status === "uploading") && !active.has(item.id))
    .slice(0, room);
}

let counter = 0;

/** Turns a picked `File` into a list item (status "pending", a fresh id). */
export function createFileUploadItem(file: File): FileUploadItem {
  const id =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `file-${Date.now()}-${counter++}`;
  return { id, name: file.name, size: file.size, type: file.type, status: "pending", progress: 0, file };
}

/* ---- Component --------------------------------------------------------- */

const kindIcons: Record<FileKind, LucideIcon> = {
  image: FileImageIcon,
  pdf: FileTextIcon,
  document: FileTextIcon,
  spreadsheet: FileSpreadsheetIcon,
  archive: FileArchiveIcon,
  video: FileVideoIcon,
  audio: FileAudioIcon,
  other: FileIcon,
};

function useLatest<T>(value: T) {
  const ref = useRef(value);
  ref.current = value;
  return ref;
}

// Object URLs for the thumbnails of picked image files; revoked when the file
// leaves the list and when the component unmounts.
function usePreviews(items: readonly FileUploadItem[]): Record<string, string> {
  const [previews, setPreviews] = useState<Record<string, string>>({});
  const urls = useRef(new Map<string, { file: File; url: string }>());

  useEffect(() => {
    let changed = false;
    const live = new Set<string>();
    for (const item of items) {
      if (!item.file || fileKind(item) !== "image") continue;
      live.add(item.id);
      const known = urls.current.get(item.id);
      if (known?.file === item.file) continue;
      if (known) URL.revokeObjectURL(known.url);
      urls.current.set(item.id, { file: item.file, url: URL.createObjectURL(item.file) });
      changed = true;
    }
    for (const [id, known] of urls.current) {
      if (live.has(id)) continue;
      URL.revokeObjectURL(known.url);
      urls.current.delete(id);
      changed = true;
    }
    if (changed) {
      setPreviews(Object.fromEntries([...urls.current].map(([id, known]) => [id, known.url])));
    }
  }, [items]);

  useEffect(
    () => () => {
      for (const known of urls.current.values()) URL.revokeObjectURL(known.url);
      urls.current.clear();
    },
    [],
  );

  return previews;
}

// The stem gives way to an ellipsis first; the extension always stays visible.
function splitFileName(name: string): [string, string] {
  const dot = name.lastIndexOf(".");
  return dot > 0 && name.length - dot <= 8 ? [name.slice(0, dot), name.slice(dot)] : [name, ""];
}

function FileRow({
  item,
  preview,
  previewable,
  labels,
  disabled,
  canRetry,
  dragging = false,
  replace,
  nameId,
  onRemove,
  onRetry,
  onOpen,
}: {
  item: FileUploadItem;
  preview?: string;
  previewable: boolean;
  labels: FileUploadLabels;
  disabled: boolean;
  canRetry: boolean;
  /** A file hangs over a single one, which takes its place. */
  dragging?: boolean;
  /** The button that takes another file instead of a single one. */
  replace?: ReactNode;
  /** Of the name, which describes that button. */
  nameId?: string;
  onRemove: () => void;
  onRetry: () => void;
  onOpen: () => void;
}) {
  const [brokenSrc, setBrokenSrc] = useState<string>();
  const Icon = kindIcons[fileKind(item)];
  const src = preview && preview !== brokenSrc ? preview : undefined;
  const [stem, extension] = splitFileName(item.name);
  const progress = Math.round(Math.min(100, Math.max(0, item.progress ?? 0)));
  const uploading = item.status === "uploading";
  const state =
    item.status === "pending" ? (
      <span>{labels.pending}</span>
    ) : uploading ? (
      <span className="tabular">{labels.uploading(progress)}</span>
    ) : item.status === "done" ? (
      <span className="inline-flex items-center gap-1 text-(--status-success-fg)">
        <CircleCheckIcon aria-hidden className="size-3.5" />
        {labels.done}
      </span>
    ) : null;
  const tile = cn(
    "relative grid size-10 shrink-0 place-items-center overflow-hidden rounded-md bg-(--surface-muted) text-muted-foreground",
    // In a very narrow field the name of the file needs the room beside the two buttons.
    replace && "@max-[15rem]/file:hidden",
  );
  const picture = src ? (
    <img
      src={src}
      alt=""
      loading="lazy"
      decoding="async"
      draggable={false}
      onError={() => setBrokenSrc(src)}
      className="size-full object-cover"
    />
  ) : (
    <Icon aria-hidden className="size-5" />
  );

  return (
    <li
      data-slot="file-upload-item"
      data-status={item.status}
      className={cn(
        "@container/file flex items-start gap-3 rounded-lg border bg-card p-2.5",
        // A single file is the field: softly red as the box, with the state on its button.
        "has-[[aria-invalid=true]]:border-(--input-border-invalid) has-[[aria-invalid=true]]:bg-(--input-bg-invalid)",
        item.status === "error" && "border-(--status-danger-border)",
        dragging && "border-primary bg-(--surface-brand-subtle)",
      )}
    >
      {src && previewable ? (
        <button
          type="button"
          data-slot="file-upload-thumbnail"
          aria-label={labels.open(item.name)}
          onClick={onOpen}
          className={cn(
            tile,
            "outline-none transition-opacity duration-(--duration-fast) hover:opacity-85 focus-visible:shadow-(--focus-shadow)",
          )}
        >
          {picture}
        </button>
      ) : (
        <span data-slot="file-upload-thumbnail" className={tile}>
          {picture}
        </span>
      )}

      <div className="min-w-0 flex-1">
        <p id={nameId} title={item.name} className="flex min-w-0 font-medium text-sm text-strong">
          <span className="truncate">{stem}</span>
          <span className="shrink-0">{extension}</span>
        </p>
        <p className="flex flex-wrap items-center gap-x-1.5 text-muted-foreground text-xs">
          {dragging ? (
            labels.dragging
          ) : (
            <>
              <span className="tabular">{formatBytes(item.size)}</span>
              {state ? (
                <>
                  <span aria-hidden>·</span>
                  {state}
                </>
              ) : null}
            </>
          )}
        </p>
        {uploading ? (
          <Progress
            value={progress}
            aria-label={`${item.name}: ${labels.uploading(progress)}`}
            className="mt-1.5 h-1.5"
          />
        ) : null}
        {item.status === "error" ? (
          <div className="mt-1 grid justify-items-start gap-2">
            <p className="flex items-start gap-1.5 text-(--status-danger-fg) text-xs leading-relaxed">
              <CircleAlertIcon aria-hidden className="mt-0.5 size-3.5 shrink-0" />
              <span>{item.error ?? labels.uploadFailed}</span>
            </p>
            {canRetry ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={disabled}
                aria-label={`${labels.retry}: ${item.name}`}
                onClick={onRetry}
              >
                <RefreshCwIcon />
                {labels.retry}
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>

      {/* As high as the picture beside it, so the buttons stand in its middle. */}
      <div className="flex min-h-10 shrink-0 items-center gap-1">
        {replace}
        <Button
          type="button"
          variant="ghost"
          size="icon"
          disabled={disabled}
          aria-label={uploading ? labels.cancel(item.name) : labels.remove(item.name)}
          onClick={onRemove}
          className="shrink-0 text-muted-foreground"
        >
          <XIcon />
        </Button>
      </div>
    </li>
  );
}

const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer?.types ?? []).includes("Files");

/**
 * The attached-files field: a tap box (drop zone on desktop), an optional
 * camera button and the file rows with status. Controlled by `value`; with
 * `onUpload` it also sends the files, with progress, retry and cancel.
 */
export function FileUpload({
  value,
  defaultValue,
  onValueChange,
  accept,
  maxSize,
  maxFiles,
  multiple = true,
  compact = false,
  fill = false,
  onUpload,
  onRetry,
  concurrency = 3,
  camera = false,
  previewable = true,
  disabled = false,
  onReject,
  hint,
  labels: labelOverrides,
  id,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledby,
  "aria-describedby": ariaDescribedby,
  "aria-invalid": ariaInvalid,
  className,
  ...props
}: Omit<ComponentProps<"div">, "defaultValue" | "children" | "onChange"> & {
  /** The files; control it with `onValueChange`. */
  value?: FileUploadItem[];
  defaultValue?: FileUploadItem[];
  onValueChange?: (items: FileUploadItem[]) => void;
  /** Allowed types, as the input's `accept`: ".pdf,.jpg", "image/*". */
  accept?: string;
  /** Largest file, in bytes. */
  maxSize?: number;
  /** Most files in the list (ignored when `multiple` is false). */
  maxFiles?: number;
  /** false: one file; picking another replaces it. */
  multiple?: boolean;
  /** The box is only as high as the row of a file, so nothing below a field for one file moves when somebody picks it. */
  compact?: boolean;
  /**
   * The box takes the height of its place, such as the part of a window that shows what is in the file once somebody chose it.
   * Not with `compact`.
   */
  fill?: boolean;
  /**
   * Sends one file. Report progress with `onProgress(0–100)`, stop when
   * `signal` aborts, resolve with the stored address (optional); throw an
   * `Error` with a Turkish message to show it next to "Yeniden dene".
   */
  // biome-ignore lint/suspicious/noConfusingVoidType: an async function that returns nothing must fit
  onUpload?: (item: FileUploadItem, context: FileUploadContext) => Promise<string | void>;
  /**
   * Called when "Yeniden dene" is tapped on a failed file you upload yourself
   * (without `onUpload`, which retries on its own). Giving it shows the button.
   */
  onRetry?: (item: FileUploadItem) => void;
  /** Uploads running at once (default 3); the rest wait as "Bekliyor". */
  concurrency?: number;
  /** Adds a "Fotoğraf çek" button that opens the camera on phones. */
  camera?: boolean;
  /** Tapping an image thumbnail opens it in the `ImageViewer` (default true). */
  previewable?: boolean;
  disabled?: boolean;
  /** Called with the files that were turned away (type, size, count). */
  onReject?: (rejected: FileRejection<File>[]) => void;
  /** The line under "Dosya seçin", which goes with the box; defaults to the types and limits. */
  hint?: ReactNode;
  labels?: Partial<FileUploadLabels>;
}) {
  const say = useKitWords();
  const labels: FileUploadLabels = { ...labelsIn(say), ...labelOverrides };
  const [inner, setInner] = useState<FileUploadItem[]>(defaultValue ?? []);
  const items = value ?? inner;
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const controlled = useLatest(value !== undefined);
  const onChange = useLatest(onValueChange);
  const upload = useLatest(onUpload);
  const labelsRef = useLatest(labels);
  const controllers = useRef(new Map<string, AbortController>());
  const input = useRef<HTMLInputElement>(null);
  const cameraInput = useRef<HTMLInputElement>(null);
  const depth = useRef(0);
  const seen = useRef(new Map<string, FileUploadStatus>());
  const baseId = useId();
  const choiceId = `${baseId}-choice`;
  const hintId = `${baseId}-hint`;
  const nameId = `${baseId}-name`;
  const [dragging, setDragging] = useState(false);
  const [notes, setNotes] = useState<string[]>([]);
  const [announcement, setAnnouncement] = useState("");
  const [viewer, setViewer] = useState({ open: false, index: 0 });
  const previews = usePreviews(items);

  // Updates go through itemsRef first, so progress ticks that arrive before the
  // parent has re-rendered build on each other instead of on a stale list.
  const commit = useCallback(
    (next: FileUploadItem[]) => {
      itemsRef.current = next;
      if (!controlled.current) setInner(next);
      onChange.current?.(next);
    },
    [controlled, onChange],
  );

  const patch = useCallback(
    (itemId: string, changes: Partial<FileUploadItem>) => {
      const current = itemsRef.current;
      if (!current.some((item) => item.id === itemId)) return;
      commit(current.map((item) => (item.id === itemId ? { ...item, ...changes } : item)));
    },
    [commit],
  );

  const start = useCallback(
    (item: FileUploadItem) => {
      const send = upload.current;
      if (!send) return;
      controllers.current.get(item.id)?.abort();
      const controller = new AbortController();
      controllers.current.set(item.id, controller);
      const running: FileUploadItem = { ...item, status: "uploading", progress: 0, error: undefined };
      patch(item.id, { status: "uploading", progress: 0, error: undefined });
      const release = () => {
        if (controllers.current.get(item.id) === controller) controllers.current.delete(item.id);
      };
      Promise.resolve()
        .then(() =>
          send(running, {
            signal: controller.signal,
            onProgress: (percent) => {
              if (controller.signal.aborted) return;
              patch(item.id, { progress: Math.round(Math.min(100, Math.max(0, percent))) });
            },
          }),
        )
        .then(
          (url) => {
            if (controller.signal.aborted) return;
            release();
            patch(item.id, { status: "done", progress: 100, error: undefined, ...(url ? { url } : {}) });
          },
          (error: unknown) => {
            if (controller.signal.aborted) return;
            release();
            const message =
              error instanceof Error && error.message ? error.message : labelsRef.current.uploadFailed;
            patch(item.id, { status: "error", error: message });
          },
        );
    },
    [labelsRef, patch, upload],
  );

  // With onUpload the component owns the uploads: it starts every file that is
  // waiting (or marked uploading without a running upload), a few at a time.
  const uploads = Boolean(onUpload);
  useEffect(() => {
    if (!uploads) return;
    for (const item of nextUploads(items, { concurrency, active: new Set(controllers.current.keys()) })) {
      start(item);
    }
  }, [items, uploads, concurrency, start]);

  // A file that leaves the list (removed here or by the parent) stops uploading.
  useEffect(() => {
    const ids = new Set(items.map((item) => item.id));
    for (const [itemId, controller] of controllers.current) {
      if (ids.has(itemId)) continue;
      controller.abort();
      controllers.current.delete(itemId);
    }
  }, [items]);

  useEffect(
    () => () => {
      for (const controller of controllers.current.values()) controller.abort();
      controllers.current.clear();
    },
    [],
  );

  // Screen readers hear when a file finishes or fails.
  useEffect(() => {
    const said: string[] = [];
    const present = new Set<string>();
    for (const item of items) {
      present.add(item.id);
      const before = seen.current.get(item.id);
      if (before && before !== item.status) {
        if (item.status === "done") said.push(labelsRef.current.uploaded(item.name));
        else if (item.status === "error") said.push(labelsRef.current.failed(item.name));
      }
      seen.current.set(item.id, item.status);
    }
    for (const known of seen.current.keys()) if (!present.has(known)) seen.current.delete(known);
    if (said.length) setAnnouncement(said.join(" "));
  }, [items, labelsRef]);

  const full = multiple && maxFiles !== undefined && items.length >= maxFiles;
  // A single file stands where the box was, which nothing else goes into, with the button for another one beside it.
  const only = !multiple && items.length === 1 ? items[0] : undefined;

  // What somebody pressed goes with the box or with the file, and their focus with it: it stays in the field, on what
  // opens the chooser there now. Only the change that they made counts, not one that comes later from elsewhere.
  const trigger = useRef<HTMLButtonElement>(null);
  const wasInside = useRef(false);
  const noteFocus = () => {
    const field = trigger.current?.closest('[data-slot="file-upload"]');
    wasInside.current = field?.contains(document.activeElement) ?? false;
  };
  useLayoutEffect(() => {
    if (wasInside.current && document.activeElement === document.body) {
      trigger.current?.focus({ preventScroll: true });
    }
    wasInside.current = false;
  });

  const add = (files: File[]) => {
    if (disabled || files.length === 0) return;
    const current = itemsRef.current;
    const { accepted, rejected } = validateFiles(files, {
      accept,
      maxSize,
      maxFiles: multiple ? maxFiles : 1,
      existing: multiple ? current.length : 0,
      messages: labels,
    });
    const problems = [...new Set(rejected.map((r) => r.message))];
    setNotes(problems);
    if (rejected.length) onReject?.(rejected);
    setAnnouncement(
      [accepted.length ? labels.added(accepted.map((file) => file.name)) : "", ...problems]
        .filter(Boolean)
        .join(" "),
    );
    if (accepted.length === 0) return;
    noteFocus();
    const created = accepted.map(createFileUploadItem);
    commit(multiple ? [...current, ...created] : created);
  };

  const pick = (e: ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files ? Array.from(e.target.files) : [];
    // Emptied so that choosing the same file again fires a change.
    e.target.value = "";
    add(picked);
  };

  const remove = (item: FileUploadItem) => {
    controllers.current.get(item.id)?.abort();
    controllers.current.delete(item.id);
    setNotes([]);
    noteFocus();
    setAnnouncement(labels.removed(item.name));
    commit(itemsRef.current.filter((other) => other.id !== item.id));
  };

  const pictures = items.flatMap((item) => {
    const src = previews[item.id] ?? (fileKind(item) === "image" ? item.url : undefined);
    return src
      ? [{ id: item.id, image: { src, alt: item.name, caption: `${item.name} · ${formatBytes(item.size)}` } }]
      : [];
  });
  const viewerImages: ImageViewerImage[] = pictures.map((p) => p.image);

  const hintText =
    full && maxFiles !== undefined
      ? labels.rejectCount(maxFiles)
      : (hint ?? describeFileLimits({ accept, maxSize, maxFiles, multiple }));
  const nativeMultiple = multiple && (maxFiles === undefined || maxFiles > 1);
  // What opens the chooser takes what a `Field` hands down.
  const wiring = {
    ref: trigger,
    type: "button",
    id,
    disabled,
    "aria-label": ariaLabel,
    "aria-labelledby": ariaLabelledby,
    "aria-invalid": ariaInvalid,
    "data-slot": "file-upload-trigger",
  } as const;
  const describedBy = (besideId: string | false) =>
    idRefs(
      // A label (or aria-label) takes over the button's name: keep "Dosya seçin" as its description.
      (ariaLabel || ariaLabelledby || id) && choiceId,
      besideId,
      ariaDescribedby,
    );
  const rowOf = (item: FileUploadItem) => ({
    item,
    preview: previews[item.id] ?? (fileKind(item) === "image" ? item.url : undefined),
    previewable,
    labels,
    disabled,
    canRetry: Boolean(onUpload || onRetry),
    onRemove: () => remove(item),
    onRetry: () => (onUpload ? start(item) : onRetry?.(item)),
    onOpen: () => {
      const at = pictures.findIndex((p) => p.id === item.id);
      if (at >= 0) setViewer({ open: true, index: at });
    },
  });

  return (
    <div
      data-slot="file-upload"
      // A single shrinkable column: a long file name truncates instead of widening the list on phones.
      className={cn(
        "grid w-full min-w-0 grid-cols-[minmax(0,1fr)] gap-3",
        // A single file that somebody chose is one row, and files below the box leave it as high as its words.
        fill && !only && "h-full grid-rows-[minmax(min-content,1fr)]",
        className,
      )}
      {...props}
    >
      {/* biome-ignore lint/a11y/noStaticElementInteractions: dropping files is a pointer extra; the button inside is the keyboard path */}
      <div
        data-slot="file-upload-drop"
        onDragEnter={(e) => {
          if (!hasFiles(e)) return;
          e.preventDefault();
          depth.current += 1;
          if (!disabled) setDragging(true);
        }}
        onDragOver={(e) => {
          if (!hasFiles(e)) return;
          e.preventDefault();
          e.dataTransfer.dropEffect = disabled ? "none" : "copy";
        }}
        onDragLeave={(e) => {
          if (!hasFiles(e)) return;
          depth.current = Math.max(0, depth.current - 1);
          if (depth.current === 0) setDragging(false);
        }}
        onDrop={(e) => {
          if (!hasFiles(e)) return;
          e.preventDefault();
          depth.current = 0;
          setDragging(false);
          add(Array.from(e.dataTransfer.files));
        }}
        className="grid"
      >
        {only ? (
          <ul
            data-slot="file-upload-list"
            aria-label={labels.list}
            className="grid grid-cols-[minmax(0,1fr)]"
          >
            <FileRow
              key={only.id}
              {...rowOf(only)}
              dragging={dragging}
              nameId={nameId}
              replace={
                <Button
                  {...wiring}
                  variant="outline"
                  aria-describedby={describedBy(nameId)}
                  onClick={() => input.current?.click()}
                  // The row around it is red when the file is wrong.
                  className="shrink-0 aria-invalid:border-(--border-default) @max-sm/file:w-(--control-h-md) @max-sm/file:min-w-10 @max-sm/file:px-0"
                >
                  <UploadIcon />
                  <span id={choiceId} className="@max-sm/file:sr-only">
                    {labels.replace}
                  </span>
                </Button>
              }
            />
          </ul>
        ) : (
          <button
            {...wiring}
            // Full is aria-disabled, not disabled: adding the last file by keyboard keeps the focus here.
            aria-disabled={full || undefined}
            aria-describedby={describedBy(Boolean(hintText) && hintId)}
            data-placeholder={items.length ? undefined : ""}
            data-dragging={dragging ? "" : undefined}
            onClick={() => {
              if (!full) input.current?.click();
            }}
            className={cn(
              "group/drop flex w-full min-w-0 items-center rounded-lg border-2 border-dashed border-(--border-strong) bg-(--surface-sunken) outline-none transition-colors duration-(--duration-fast)",
              compact
                ? "@container/drop min-h-15.5 gap-3 px-2.5 py-1.5 text-start"
                : "min-h-28 flex-col justify-center gap-1.5 px-4 py-5 text-center md:min-h-32",
              fill && "text-balance",
              "hover:border-primary hover:bg-(--surface-hover) focus-visible:border-primary focus-visible:shadow-(--focus-shadow)",
              "data-[dragging]:border-primary data-[dragging]:bg-(--surface-brand-subtle)",
              "aria-invalid:border-(--input-border-invalid) aria-invalid:bg-(--input-bg-invalid) aria-invalid:focus-visible:border-destructive aria-invalid:focus-visible:shadow-(--shadow-focus-danger)",
              "disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:border-(--border-strong) disabled:hover:bg-(--surface-sunken)",
              "aria-disabled:cursor-not-allowed aria-disabled:opacity-60 aria-disabled:hover:border-(--border-strong) aria-disabled:hover:bg-(--surface-sunken)",
            )}
          >
            <UploadIcon
              aria-hidden
              strokeWidth={fill ? 1.5 : undefined}
              className={cn(
                "shrink-0 text-muted-foreground transition-colors duration-(--duration-fast) group-data-[dragging]/drop:text-primary",
                // In the middle of where the picture of a file stands.
                compact ? "mx-2.5 size-5" : fill ? "mb-1.5 size-9" : "size-6",
              )}
            />
            <span className={compact ? "grid min-w-0" : "contents"}>
              <span id={choiceId} className={cn("font-medium text-strong", fill ? "text-base" : "text-sm")}>
                {dragging ? labels.dragging : labels.choose}
                {dragging ? null : (
                  <span
                    className={cn(
                      "hidden font-normal text-muted-foreground",
                      // A second line would make the low box higher than the row of a file.
                      compact ? "@xs/drop:pointer-fine:inline" : "pointer-fine:inline",
                    )}
                  >
                    {" "}
                    {labels.drop}
                  </span>
                )}
              </span>
              {hintText ? (
                <span
                  id={hintId}
                  // The size stands before the height of the lines, which it would take away.
                  className={cn(
                    "max-w-prose text-muted-foreground",
                    fill ? "text-sm" : "text-xs",
                    "leading-relaxed",
                  )}
                >
                  {hintText}
                </span>
              ) : null}
            </span>
          </button>
        )}
      </div>

      {camera ? (
        <Button
          type="button"
          variant="outline"
          disabled={disabled || full}
          onClick={() => cameraInput.current?.click()}
          data-slot="file-upload-camera"
          className="w-full md:w-auto md:justify-self-start"
        >
          <CameraIcon />
          {labels.camera}
        </Button>
      ) : null}

      <input
        ref={input}
        type="file"
        hidden
        tabIndex={-1}
        aria-hidden
        accept={accept}
        multiple={nativeMultiple}
        disabled={disabled}
        onChange={pick}
      />
      {camera ? (
        <input
          ref={cameraInput}
          type="file"
          hidden
          tabIndex={-1}
          aria-hidden
          accept="image/*"
          capture="environment"
          disabled={disabled}
          onChange={pick}
        />
      ) : null}

      {notes.length > 0 ? (
        <ul
          data-slot="file-upload-rejections"
          className="grid gap-1 text-(--status-danger-fg) text-xs leading-relaxed"
        >
          {notes.map((note) => (
            <li key={note} className="flex items-start gap-1.5">
              <CircleAlertIcon aria-hidden className="mt-0.5 size-3.5 shrink-0" />
              <span>{note}</span>
            </li>
          ))}
        </ul>
      ) : null}

      {items.length > 0 && !only ? (
        <ul
          data-slot="file-upload-list"
          aria-label={labels.list}
          className="grid grid-cols-[minmax(0,1fr)] gap-2"
        >
          {items.map((item) => (
            <FileRow key={item.id} {...rowOf(item)} />
          ))}
        </ul>
      ) : null}

      <p role="status" aria-live="polite" className="sr-only">
        {announcement}
      </p>

      {previewable ? (
        <ImageViewer
          images={viewerImages}
          index={viewer.index}
          onIndexChange={(index) => setViewer({ open: true, index })}
          open={viewer.open && viewerImages.length > 0}
          onOpenChange={(open) => setViewer((v) => ({ ...v, open }))}
        />
      ) : null}
    </div>
  );
}
