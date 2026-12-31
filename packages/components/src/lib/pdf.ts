/*
 * PDF support for `common/pdf-viewer`: the only place pdf.js is imported, and
 * only through a dynamic `import()`, so an application pays nothing (not a
 * byte of its first load) until a PDF is opened; pdf.js is a chunk of its own,
 * like ECharts in `lib/echarts.ts`. The rest of the file is plain functions
 * (zoom steps, page boxes, canvas size, which page is in view, error texts)
 * that are tested without a browser.
 *
 * pdf.js needs a worker. By default each opened document gets its own module
 * worker, started with `new Worker(new URL("pdfjs-dist/build/pdf.worker.min.mjs",
 * import.meta.url), { type: "module" })`, which Vite (and webpack 5) bundle
 * and hash on their own, and which is stopped with the document. A build tool
 * that cannot do this passes `workerSrc`: the URL of a copy of the worker file.
 */

import type { PDFDocumentProxy, PDFPageProxy } from "pdfjs-dist";

/** A PDF as a URL (same origin or CORS-enabled), as its bytes, or as the file that a request answered. */
export type PdfSource = string | URL | Uint8Array | ArrayBuffer | Blob;

/** How pdf.js is set up; every field is optional. */
export type PdfLoadOptions = {
  /**
   * URL of `pdf.worker.min.mjs`. Without it the kit starts the worker itself
   * from `pdfjs-dist` (see the top of this file).
   */
  workerSrc?: string;
  /** Folder of pdf.js' `cmaps/` (with a trailing slash): needed only for PDFs that use non-embedded CJK fonts. */
  cMapUrl?: string;
  /** Folder of pdf.js' `standard_fonts/`: for PDFs that rely on the 14 standard fonts without embedding them. */
  standardFontDataUrl?: string;
  /** Folder of pdf.js' `wasm/`: decoders for some JPEG 2000 and ICC colour images. */
  wasmUrl?: string;
};

/** An opened PDF and the way to release it (the worker, its memory). */
export type PdfHandle = {
  document: PDFDocumentProxy;
  destroy: () => Promise<void>;
};

export type { PDFDocumentProxy as PdfDocument, PDFPageProxy as PdfPage };

/** The size of a page in PDF points at scale 1. */
export type PdfPageSize = { width: number; height: number };

async function toInput(source: PdfSource): Promise<{ url: string } | { data: Uint8Array }> {
  if (typeof source === "string") return { url: source };
  if (source instanceof URL) return { url: source.href };
  if (source instanceof Blob) return { data: new Uint8Array(await source.arrayBuffer()) };
  // pdf.js takes ownership of the bytes it is given; a copy leaves the caller's intact.
  return { data: source instanceof ArrayBuffer ? new Uint8Array(source.slice(0)) : source.slice() };
}

/**
 * Loads pdf.js (once, as its own chunk) and opens a PDF. Rejects with
 * pdf.js' error; `pdfProblem` tells which kind. Call `destroy` when done.
 */
export async function openPdf(source: PdfSource, options: PdfLoadOptions = {}): Promise<PdfHandle> {
  // Read before the worker starts, so a file that cannot be read leaves none behind.
  const input = await toInput(source);
  const pdfjs = await import("pdfjs-dist");
  let worker: InstanceType<typeof pdfjs.PDFWorker> | undefined;
  let port: Worker | undefined;
  if (options.workerSrc) {
    pdfjs.GlobalWorkerOptions.workerSrc = options.workerSrc;
  } else {
    port = new Worker(new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url), { type: "module" });
    worker = pdfjs.PDFWorker.create({ port });
  }
  const task = pdfjs.getDocument({
    ...input,
    ...(worker ? { worker } : {}),
    ...(options.cMapUrl ? { cMapUrl: options.cMapUrl, cMapPacked: true } : {}),
    ...(options.standardFontDataUrl ? { standardFontDataUrl: options.standardFontDataUrl } : {}),
    ...(options.wasmUrl ? { wasmUrl: options.wasmUrl } : {}),
  });
  const release = async () => {
    await task.destroy().catch(() => {});
    worker?.destroy();
    // pdf.js terminates only the workers it made itself, not one given as a port.
    port?.terminate();
  };
  try {
    return { document: await task.promise, destroy: release };
  } catch (error) {
    await release();
    throw error;
  }
}

/** Whether `error` is pdf.js telling that a render was cancelled (a new one replaced it). */
export function isRenderCancelled(error: unknown): boolean {
  return nameOf(error) === "RenderingCancelledException";
}

function nameOf(error: unknown): string {
  return typeof error === "object" && error !== null && "name" in error ? String((error as Error).name) : "";
}

/** Why a PDF did not open. */
export type PdfProblem = "missing" | "invalid" | "password" | "network" | "unknown";

/** Sorts a pdf.js error into a `PdfProblem` (by its name and, for HTTP errors, its status). */
export function pdfProblem(error: unknown): PdfProblem {
  const name = nameOf(error);
  if (name === "PasswordException") return "password";
  if (name === "InvalidPDFException") return "invalid";
  if (name === "MissingPDFException") return "missing";
  if (name === "ResponseException" || name === "UnexpectedResponseException") {
    const status = (error as { status?: number }).status;
    return status === 404 || (error as { missing?: boolean }).missing ? "missing" : "network";
  }
  if (error instanceof TypeError) return "network";
  return "unknown";
}

/** The Turkish sentence for a `PdfProblem`: what happened, and what to do. */
export function pdfProblemText(problem: PdfProblem): string {
  switch (problem) {
    case "missing":
      return "PDF bulunamadı. Bağlantıyı kontrol edin.";
    case "invalid":
      return "Dosya geçerli bir PDF değil ya da bozuk.";
    case "password":
      return "PDF parolalı olduğu için açılamıyor. İndirip açın.";
    case "network":
      return "PDF yüklenemedi. Bağlantınızı kontrol edip yeniden deneyin.";
    default:
      return "PDF açılamadı. Yeniden deneyin ya da indirin.";
  }
}

/** The zoom levels the buttons and keys step through; 1 is "fit to width". */
export const pdfZoomSteps: readonly number[] = [0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4];

/** Keeps a zoom within `[min, max]`. */
export function clampZoom(zoom: number, min = 0.5, max = 4): number {
  return Math.min(max, Math.max(min, zoom));
}

/** The next zoom level up (`direction` 1) or down (-1) from `zoom`, within `[min, max]`. */
export function stepZoom(zoom: number, direction: 1 | -1, min = 0.5, max = 4): number {
  const eps = 0.001;
  const next =
    direction > 0
      ? (pdfZoomSteps.find((step) => step > zoom + eps) ?? max)
      : ([...pdfZoomSteps].reverse().find((step) => step < zoom - eps) ?? min);
  return clampZoom(next, min, max);
}

/** The zoom for two fingers: the start zoom times how much their distance grew. */
export function pinchZoom(
  startZoom: number,
  startDistance: number,
  distance: number,
  min = 0.5,
  max = 4,
): number {
  if (startDistance <= 0) return clampZoom(startZoom, min, max);
  return clampZoom(startZoom * (distance / startDistance), min, max);
}

/**
 * The scroll offset that keeps the point under `focal` (its distance from the
 * start of the visible area) where it is when the content grows from `oldSize`
 * to `newSize`.
 */
export function anchorScroll(scroll: number, focal: number, oldSize: number, newSize: number): number {
  if (oldSize <= 0) return scroll;
  return Math.max(0, (scroll + focal) * (newSize / oldSize) - focal);
}

/** A page that fits the width is at most so many times as large as on paper: letters larger than that read no better. */
const largestFit = 1.25;

/** CSS pixels in a point, in which a PDF measures. */
const pixelsPerPoint = 96 / 72;

/**
 * The on-screen size (CSS px) of a page: `fitWidth` is the width that fills
 * the viewer, `zoom` 1 shows the page that wide, or 1¼ of its size on paper
 * where the viewer is wider than that; the height keeps the page's
 * proportions.
 */
export function pageBox(natural: PdfPageSize, fitWidth: number, zoom: number): PdfPageSize {
  if (natural.width <= 0 || natural.height <= 0 || fitWidth <= 0) return { width: 0, height: 0 };
  const width = Math.round(Math.min(fitWidth, natural.width * pixelsPerPoint * largestFit) * zoom);
  return { width, height: Math.round((width * natural.height) / natural.width) };
}

/**
 * The canvas scale for drawing a page of `box` CSS px: the screen's pixel
 * ratio, lowered so the canvas stays under `maxPixels` (phones refuse bigger
 * ones, or run out of memory).
 */
export function canvasScale(box: PdfPageSize, pixelRatio: number, maxPixels = 16_000_000): number {
  const wanted = Math.max(1, pixelRatio);
  if (box.width <= 0 || box.height <= 0) return wanted;
  return Math.min(wanted, Math.sqrt(maxPixels / (box.width * box.height)));
}

/**
 * Which page (1-based) the reader is on: the last one whose top has passed a
 * line a third down the viewer; the first at the very top and the last at the
 * very bottom. `tops` are the pages' offsets from the start of the scrolled
 * content.
 */
export function currentPage(
  tops: readonly number[],
  scrollTop: number,
  viewportHeight: number,
  scrollHeight: number,
): number {
  if (tops.length === 0) return 1;
  if (scrollTop <= 1) return 1;
  if (scrollTop + viewportHeight >= scrollHeight - 1) return tops.length;
  const probe = scrollTop + viewportHeight / 3;
  let page = 1;
  for (let i = 0; i < tops.length; i += 1) {
    const top = tops[i];
    if (top !== undefined && top <= probe) page = i + 1;
    else break;
  }
  return page;
}

/** The page counter text: "3 / 12". */
export function pageCounter(page: number, total: number): string {
  return `${page} / ${total}`;
}
