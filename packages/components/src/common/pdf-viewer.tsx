import {
  ChevronDownIcon,
  ChevronUpIcon,
  DownloadIcon,
  FileWarningIcon,
  MoveHorizontalIcon,
  ZoomInIcon,
  ZoomOutIcon,
} from "lucide-react";
import {
  type ComponentProps,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type Ref,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  anchorScroll,
  canvasScale,
  clampZoom,
  currentPage,
  isRenderCancelled,
  openPdf,
  type PdfDocument,
  type PdfLoadOptions,
  type PdfPage,
  type PdfPageSize,
  type PdfSource,
  pageBox,
  pageCounter,
  pdfProblem,
  pdfProblemText,
  pinchZoom,
  stepZoom,
} from "../lib/pdf";
import { cn } from "../lib/utils";
import { Button } from "../ui/button";
import { Skeleton } from "../ui/skeleton";
import { ErrorState } from "./states";

/*
 * A PDF in the page: the pages one under the other in a scrolling frame, a
 * toolbar with page navigation ("3 / 12"), zoom, fit to width and a download
 * link, and pdf.js behind it, loaded only when a PDF is opened (lib/pdf.ts).
 *
 * Pages are drawn on canvases at the screen's pixel ratio, and only the ones
 * near the viewport: a page that scrolls far away gives its canvas back, so a
 * 300-page document costs a handful of canvases. Every page box is sized from
 * the first page up front (a page of another size corrects itself when it is
 * first reached), so nothing shifts while pages draw.
 * Phones: the toolbar sits at the bottom with 40px buttons, the page fits the
 * width, two fingers pinch to zoom (the buttons do the same). Desktop: the
 * toolbar is on top; Ctrl + wheel or a trackpad pinch zooms, + - 0 on the
 * frame zoom and reset.
 *
 *   <PdfViewer src="/belgeler/ruhsat.pdf" fileName="ruhsat.pdf" className="h-[70dvh]" />
 *
 * There is no text layer: text cannot be selected or read by a screen reader,
 * so offer the download (the toolbar and the error state do).
 */

/** One page: a skeleton-filled box that draws a canvas while it is near the viewer. */
function PdfPageView({
  pdf,
  number,
  box,
  scroller,
  label,
  failedText,
  onSize,
  ref,
}: {
  pdf: PdfDocument;
  number: number;
  box: PdfPageSize;
  scroller: HTMLElement | null;
  label: string;
  failedText: string;
  onSize: (number: number, size: PdfPageSize) => void;
  ref?: Ref<HTMLDivElement>;
}) {
  const own = useRef<HTMLDivElement | null>(null);
  const host = useRef<HTMLDivElement | null>(null);
  const [near, setNear] = useState(typeof IntersectionObserver === "undefined");
  const [drawn, setDrawn] = useState(false);
  const [failed, setFailed] = useState(false);
  // The pdf.js page last drawn: its decoded fonts and images are freed with it.
  const loaded = useRef<PdfPage | null>(null);

  // Near = within a viewport's height of the scrolling frame, above or below.
  useEffect(() => {
    const el = own.current;
    if (!el || !scroller || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry) setNear(entry.isIntersecting);
      },
      { root: scroller, rootMargin: "100% 0px 100% 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [scroller]);

  // Draws the page on a fresh canvas and swaps it in when done: the old picture
  // (stretched by CSS) stays up while a zoom redraws, so there is no blank flash.
  useEffect(() => {
    const target = host.current;
    if (!target) return;
    if (!near || box.width <= 0) {
      releaseCanvases(target);
      loaded.current?.cleanup();
      loaded.current = null;
      setDrawn(false);
      return;
    }
    let cancelled = false;
    let task: { cancel: () => void; promise: Promise<unknown> } | undefined;
    const timer = window.setTimeout(async () => {
      try {
        const page = await pdf.getPage(number);
        if (cancelled) return;
        loaded.current = page;
        const natural = page.getViewport({ scale: 1 });
        onSize(number, { width: natural.width, height: natural.height });
        const cssHeight = (box.width * natural.height) / natural.width;
        const scale = canvasScale({ width: box.width, height: cssHeight }, window.devicePixelRatio || 1);
        const viewport = page.getViewport({ scale: (box.width / natural.width) * scale });
        const canvas = window.document.createElement("canvas");
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        canvas.setAttribute("aria-hidden", "true");
        canvas.className = "absolute inset-0 size-full";
        task = page.render({ canvas, viewport });
        await task.promise;
        if (cancelled) {
          releaseCanvas(canvas);
          return;
        }
        target.append(canvas);
        for (const old of Array.from(target.children)) if (old !== canvas) releaseCanvas(old);
        setDrawn(true);
        setFailed(false);
      } catch (error) {
        if (!cancelled && !isRenderCancelled(error)) setFailed(true);
      }
    }, 60);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      task?.cancel();
    };
  }, [pdf, number, near, box.width, onSize]);

  // Canvases hold memory (phones are strict about it): give them back on unmount.
  useEffect(() => {
    const target = host.current;
    return () => {
      if (target) releaseCanvases(target);
      loaded.current?.cleanup();
    };
  }, []);

  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset cannot be a sized box that holds a canvas.
    <div
      ref={(el) => {
        own.current = el;
        if (typeof ref === "function") ref(el);
        else if (ref) ref.current = el;
      }}
      role="group"
      aria-label={label}
      data-slot="pdf-viewer-page"
      data-page={number}
      style={{ width: box.width, height: box.height }}
      className="relative shrink-0 overflow-hidden rounded-xs bg-card shadow-(--shadow-sm)"
    >
      {drawn ? null : <Skeleton aria-hidden className="absolute inset-0 rounded-none" />}
      <div ref={host} className="absolute inset-0" />
      {failed ? (
        <p
          role="status"
          className="absolute inset-0 grid place-content-center px-4 text-center text-muted-foreground text-sm"
        >
          {failedText}
        </p>
      ) : null}
    </div>
  );
}

function releaseCanvas(canvas: Element) {
  if (canvas instanceof HTMLCanvasElement) {
    // Zero size releases the pixels at once (Safari keeps them otherwise).
    canvas.width = 0;
    canvas.height = 0;
  }
  canvas.remove();
}

function releaseCanvases(host: HTMLElement) {
  for (const child of Array.from(host.children)) releaseCanvas(child);
}

type Load =
  | { kind: "loading" }
  | { kind: "ready"; pdf: PdfDocument; pages: number; first: PdfPageSize }
  | { kind: "error"; message: string };

type Anchor = { x: number; y: number; left: number; top: number; width: number; height: number };

/**
 * A PDF viewer: scrolling pages, page counter and navigation, zoom, fit to
 * width and a download link. pdf.js loads when the viewer first mounts, as a
 * chunk of its own.
 */
export function PdfViewer({
  src,
  fileName,
  downloadUrl,
  page: pageProp,
  defaultPage = 1,
  onPageChange,
  defaultZoom = 1,
  minZoom = 0.5,
  maxZoom = 4,
  loadOptions,
  onLoad,
  onError,
  label = "PDF belgesi",
  loadingLabel = "PDF yükleniyor",
  errorText,
  retryLabel = "Yeniden dene",
  downloadLabel = "İndir",
  previousLabel = "Önceki sayfa",
  nextLabel = "Sonraki sayfa",
  zoomInLabel = "Yakınlaştır",
  zoomOutLabel = "Uzaklaştır",
  fitLabel = "Genişliğe sığdır",
  pageLabel = (number: number) => `Sayfa ${number}`,
  pageFailedText = "Sayfa çizilemedi. Belgeyi indirip açabilirsiniz.",
  className,
  ...props
}: Omit<ComponentProps<"div">, "children" | "onError" | "onLoad"> & {
  /** The PDF: a URL (same origin or CORS-enabled), its bytes, or a `Blob`. Keep it stable between renders. */
  src: PdfSource;
  /** The name the download link saves under. */
  fileName?: string;
  /** What the download link points to; defaults to `src` when that is a URL. */
  downloadUrl?: string;
  /** The page shown (1-based), controlled; scrolling reports it through `onPageChange`. */
  page?: number;
  defaultPage?: number;
  onPageChange?: (page: number) => void;
  /** Zoom at the start; 1 fits the page to the width. */
  defaultZoom?: number;
  minZoom?: number;
  maxZoom?: number;
  /** pdf.js setup: worker URL, cMap and font folders (see `lib/pdf`). */
  loadOptions?: PdfLoadOptions;
  onLoad?: (info: { pages: number }) => void;
  /** Called with pdf.js' error when the document does not open. */
  onError?: (error: unknown) => void;
  /** Name of the scrolling frame ("PDF belgesi"). */
  label?: string;
  loadingLabel?: string;
  /** Replaces the sentence for a document that did not open. */
  errorText?: ReactNode;
  retryLabel?: string;
  downloadLabel?: string;
  previousLabel?: string;
  nextLabel?: string;
  zoomInLabel?: string;
  zoomOutLabel?: string;
  fitLabel?: string;
  /** The name of a page: "Sayfa 3". */
  pageLabel?: (number: number) => string;
  pageFailedText?: string;
}) {
  const [load, setLoad] = useState<Load>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [sizes, setSizes] = useState<Record<number, PdfPageSize>>({});
  const [boxWidth, setBoxWidth] = useState(0);
  const [zoom, setZoom] = useState(() => clampZoom(defaultZoom, minZoom, maxZoom));
  const [ownPage, setOwnPage] = useState(defaultPage);
  const [frame, setFrame] = useState<HTMLElement | null>(null);

  const ruler = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const pageEls = useRef<(HTMLDivElement | null)[]>([]);
  const zoomRef = useRef(zoom);
  const anchor = useRef<Anchor | null>(null);
  const detected = useRef(1);
  const opened = useRef(false);
  const scrollRequest = useRef(0);

  // The latest callbacks, without restarting effects when a parent passes new functions.
  const callbacks = useRef({ onLoad, onError, onPageChange });
  callbacks.current = { onLoad, onError, onPageChange };

  const { workerSrc, cMapUrl, standardFontDataUrl, wasmUrl } = loadOptions ?? {};
  // Opens the document; a new `src` or a retry starts over.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `attempt` restarts the load on a retry.
  useEffect(() => {
    let cancelled = false;
    let release: (() => Promise<void>) | null = null;
    setLoad({ kind: "loading" });
    setSizes({});
    setOwnPage(defaultPage);
    detected.current = 1;
    openPdf(src, { workerSrc, cMapUrl, standardFontDataUrl, wasmUrl })
      .then(async (handle) => {
        release = handle.destroy;
        // Opened after the effect was cleaned up: nobody else will close it.
        if (cancelled) {
          void handle.destroy();
          return;
        }
        const first = await handle.document.getPage(1);
        if (cancelled) return;
        const view = first.getViewport({ scale: 1 });
        const pages = handle.document.numPages;
        setLoad({
          kind: "ready",
          pdf: handle.document,
          pages,
          first: { width: view.width, height: view.height },
        });
        callbacks.current.onLoad?.({ pages });
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setLoad({ kind: "error", message: pdfProblemText(pdfProblem(error)) });
        callbacks.current.onError?.(error);
      });
    return () => {
      cancelled = true;
      void release?.();
    };
  }, [src, workerSrc, cMapUrl, standardFontDataUrl, wasmUrl, attempt]);

  // The frame's width, measured on a ruler inside its padding: pages fit that.
  useEffect(() => {
    const el = ruler.current;
    if (!el) return;
    setBoxWidth(Math.floor(el.getBoundingClientRect().width));
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setBoxWidth(Math.floor(entry.contentRect.width));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const ready = load.kind === "ready" ? load : null;
  const total = ready?.pages ?? 0;
  const measured = boxWidth > 0;
  const current = Math.min(Math.max(pageProp ?? ownPage, 1), Math.max(total, 1));

  // A page that is not the size of the first reports its own.
  const first = ready?.first;
  const reportSize = useCallback(
    (number: number, size: PdfPageSize) => {
      setSizes((previous) => {
        const known = previous[number] ?? first;
        if (known && known.width === size.width && known.height === size.height) return previous;
        return { ...previous, [number]: size };
      });
    },
    [first],
  );

  const boxes = useMemo(
    () =>
      ready
        ? Array.from({ length: ready.pages }, (_, i) => pageBox(sizes[i + 1] ?? ready.first, boxWidth, zoom))
        : [],
    [ready, sizes, boxWidth, zoom],
  );

  /** Where page `index` (0-based) starts in the scrolled content, read from the DOM. */
  const pageTop = useCallback(
    (index: number) => {
      const pageEl = pageEls.current[index];
      if (!frame || !pageEl) return null;
      return pageEl.getBoundingClientRect().top - frame.getBoundingClientRect().top + frame.scrollTop;
    },
    [frame],
  );

  const scrollToPage = useCallback(
    (number: number) => {
      const top = pageTop(number - 1);
      if (!frame || top === null) return;
      frame.scrollTo({
        top: Math.max(0, top - Number.parseFloat(getComputedStyle(frame).paddingTop || "0")),
      });
    },
    [frame, pageTop],
  );

  /** Shows a page without telling the parent (it asked for it, or it is the start page). */
  const showPage = useCallback(
    (number: number) => {
      scrollToPage(number);
      detected.current = number;
      setOwnPage(number);
    },
    [scrollToPage],
  );

  const goTo = useCallback(
    (number: number) => {
      if (total === 0) return;
      const next = Math.min(Math.max(number, 1), total);
      showPage(next);
      callbacks.current.onPageChange?.(next);
    },
    [showPage, total],
  );

  // Follows the scroll: which page is in view (once per frame).
  const syncPage = useCallback(() => {
    scrollRequest.current = 0;
    if (!frame || total === 0) return;
    const tops: number[] = [];
    for (let i = 0; i < total; i += 1) tops.push(pageTop(i) ?? Number.POSITIVE_INFINITY);
    const page = currentPage(tops, frame.scrollTop, frame.clientHeight, frame.scrollHeight);
    if (page === detected.current) return;
    detected.current = page;
    setOwnPage(page);
    callbacks.current.onPageChange?.(page);
  }, [frame, pageTop, total]);

  const onScroll = () => {
    if (!scrollRequest.current) scrollRequest.current = window.requestAnimationFrame(syncPage);
  };

  useEffect(
    () => () => {
      if (scrollRequest.current) window.cancelAnimationFrame(scrollRequest.current);
    },
    [],
  );

  // Once the pages have their boxes, open at the wanted page; a controlled page that changes later is scrolled to.
  // biome-ignore lint/correctness/useExhaustiveDependencies: only when the pages first exist or `page` changes.
  useEffect(() => {
    if (!ready || !measured) {
      opened.current = false;
      return;
    }
    const wanted = opened.current ? pageProp : (pageProp ?? defaultPage);
    opened.current = true;
    if (wanted === undefined) return;
    const target = Math.min(Math.max(wanted, 1), ready.pages);
    if (target !== detected.current) showPage(target);
  }, [ready, measured, pageProp]);

  /** Changes the zoom, keeping the point under `focal` (client coordinates; the frame's centre by default). */
  const zoomTo = useCallback(
    (next: number, focal?: { x: number; y: number }) => {
      const target = clampZoom(next, minZoom, maxZoom);
      if (!frame || target === zoomRef.current) return;
      const rect = frame.getBoundingClientRect();
      anchor.current = {
        x: focal ? focal.x - rect.left : frame.clientWidth / 2,
        y: focal ? focal.y - rect.top : frame.clientHeight / 2,
        left: frame.scrollLeft,
        top: frame.scrollTop,
        width: frame.scrollWidth,
        height: frame.scrollHeight,
      };
      zoomRef.current = target;
      setZoom(target);
    },
    [frame, maxZoom, minZoom],
  );

  // Once the pages have their new size, scroll so the anchored point stays under the finger or cursor.
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs when the zoom changes.
  useLayoutEffect(() => {
    const a = anchor.current;
    anchor.current = null;
    if (!frame || !a) return;
    frame.scrollLeft = anchorScroll(a.left, a.x, a.width, frame.scrollWidth);
    frame.scrollTop = anchorScroll(a.top, a.y, a.height, frame.scrollHeight);
  }, [zoom]);

  // Two-finger pinch (touch) and Ctrl + wheel (mouse, trackpad pinch): native listeners, because
  // React's are passive and could not stop the browser's own page zoom and scroll.
  useEffect(() => {
    const pages = content.current;
    if (!frame || !pages) return;
    type Pinch = { distance: number; zoom: number; next: number; focal: { x: number; y: number } };
    let pinch: Pinch | null = null;
    // The two fingers of a pinch: how far apart they are, and the point between them.
    const touchDistance = (a: Touch, b: Touch) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    const focalOf = (a: Touch, b: Touch) => ({
      x: (a.clientX + b.clientX) / 2,
      y: (a.clientY + b.clientY) / 2,
    });
    const onStart = (e: TouchEvent) => {
      const a = e.touches[0];
      const b = e.touches[1];
      if (e.touches.length !== 2 || !a || !b) return;
      e.preventDefault();
      pinch = {
        distance: touchDistance(a, b),
        zoom: zoomRef.current,
        next: zoomRef.current,
        focal: focalOf(a, b),
      };
      pages.style.willChange = "transform";
    };
    const onMove = (e: TouchEvent) => {
      const a = e.touches[0];
      const b = e.touches[1];
      if (!pinch || e.touches.length !== 2 || !a || !b) return;
      e.preventDefault();
      pinch.next = pinchZoom(pinch.zoom, pinch.distance, touchDistance(a, b), minZoom, maxZoom);
      pinch.focal = focalOf(a, b);
      const rect = frame.getBoundingClientRect();
      // The pages scale around the fingers while they move, and redraw sharp once the fingers lift.
      const originX = frame.scrollLeft + pinch.focal.x - rect.left - pages.offsetLeft;
      const originY = frame.scrollTop + pinch.focal.y - rect.top - pages.offsetTop;
      pages.style.transformOrigin = `${originX}px ${originY}px`;
      pages.style.transform = `scale(${pinch.next / pinch.zoom})`;
    };
    const onEnd = (e: TouchEvent) => {
      if (!pinch || e.touches.length >= 2) return;
      const done = pinch;
      pinch = null;
      pages.style.transform = "";
      pages.style.transformOrigin = "";
      pages.style.willChange = "";
      zoomTo(done.next, done.focal);
    };
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      const delta = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY;
      zoomTo(zoomRef.current * Math.exp(-delta * 0.01), { x: e.clientX, y: e.clientY });
    };
    frame.addEventListener("touchstart", onStart, { passive: false });
    frame.addEventListener("touchmove", onMove, { passive: false });
    frame.addEventListener("touchend", onEnd);
    frame.addEventListener("touchcancel", onEnd);
    frame.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      frame.removeEventListener("touchstart", onStart);
      frame.removeEventListener("touchmove", onMove);
      frame.removeEventListener("touchend", onEnd);
      frame.removeEventListener("touchcancel", onEnd);
      frame.removeEventListener("wheel", onWheel);
    };
  }, [frame, minZoom, maxZoom, zoomTo]);

  const onKeyDown = (e: ReactKeyboardEvent<HTMLElement>) => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.target !== e.currentTarget) return;
    if (e.key === "+" || e.key === "=") zoomTo(stepZoom(zoomRef.current, 1, minZoom, maxZoom));
    else if (e.key === "-" || e.key === "_") zoomTo(stepZoom(zoomRef.current, -1, minZoom, maxZoom));
    else if (e.key === "0") zoomTo(1);
    else return;
    e.preventDefault();
  };

  const download = downloadUrl ?? (typeof src === "string" ? src : src instanceof URL ? src.href : undefined);
  const idle = load.kind !== "ready";
  const fitted = Math.abs(zoom - 1) < 0.001;

  return (
    <div
      data-slot="pdf-viewer"
      aria-busy={load.kind === "loading" || undefined}
      className={cn(
        "flex h-[min(40rem,80dvh)] min-h-0 flex-col overflow-hidden rounded-lg border bg-card",
        className,
      )}
      {...props}
    >
      {load.kind === "error" ? null : (
        <div
          data-slot="pdf-viewer-toolbar"
          // Phones: at the bottom, under the thumb; desktop: on top.
          className="order-last flex shrink-0 flex-wrap items-center justify-between gap-1 border-t bg-card p-1 md:order-first md:gap-2 md:border-t-0 md:border-b md:p-2"
        >
          <div className="flex items-center gap-1 md:gap-2">
            <Button
              variant="ghost"
              size="icon"
              aria-label={previousLabel}
              title={previousLabel}
              disabled={idle || current <= 1}
              onClick={() => goTo(current - 1)}
            >
              <ChevronUpIcon />
            </Button>
            <span
              role="status"
              data-slot="pdf-viewer-counter"
              className="tabular min-w-12 text-center font-medium text-sm text-strong"
            >
              {ready ? pageCounter(current, total) : "– / –"}
            </span>
            <Button
              variant="ghost"
              size="icon"
              aria-label={nextLabel}
              title={nextLabel}
              disabled={idle || current >= total}
              onClick={() => goTo(current + 1)}
            >
              <ChevronDownIcon />
            </Button>
          </div>
          <div className="flex items-center gap-1 md:gap-2">
            <Button
              variant="ghost"
              size="icon"
              aria-label={zoomOutLabel}
              title={zoomOutLabel}
              disabled={idle || zoom <= minZoom + 0.001}
              onClick={() => zoomTo(stepZoom(zoomRef.current, -1, minZoom, maxZoom))}
            >
              <ZoomOutIcon />
            </Button>
            <span
              aria-hidden
              className="tabular hidden min-w-10 text-center text-muted-foreground text-xs md:inline"
            >
              %{Math.round(zoom * 100)}
            </span>
            <Button
              variant="ghost"
              size="icon"
              aria-label={zoomInLabel}
              title={zoomInLabel}
              disabled={idle || zoom >= maxZoom - 0.001}
              onClick={() => zoomTo(stepZoom(zoomRef.current, 1, minZoom, maxZoom))}
            >
              <ZoomInIcon />
            </Button>
            <Button
              variant={fitted ? "secondary" : "ghost"}
              size="icon"
              aria-label={fitLabel}
              aria-pressed={fitted}
              title={fitLabel}
              disabled={idle}
              onClick={() => zoomTo(1)}
            >
              <MoveHorizontalIcon />
            </Button>
            {download ? (
              <Button asChild variant="ghost" size="icon">
                <a
                  href={download}
                  download={fileName ?? ""}
                  aria-label={downloadLabel}
                  title={downloadLabel}
                  data-slot="pdf-viewer-download"
                >
                  <DownloadIcon />
                </a>
              </Button>
            ) : null}
          </div>
        </div>
      )}

      <section
        ref={setFrame}
        data-slot="pdf-viewer-frame"
        aria-label={label}
        // biome-ignore lint/a11y/noNoninteractiveTabindex: a scrolling region must be reachable by keyboard.
        tabIndex={0}
        onScroll={onScroll}
        onKeyDown={onKeyDown}
        // kit-lint-ignore focus-ring: an outline stands above the pages that scroll through; a shadow lies under them
        className="relative min-h-0 flex-1 touch-pan-x touch-pan-y overflow-auto overscroll-contain bg-(--surface-muted) p-2 outline-none focus-visible:-outline-offset-2 focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-solid md:p-4"
      >
        <div ref={ruler} aria-hidden className="h-0 w-full" />
        <div
          ref={content}
          className={cn(
            "mx-auto flex w-max min-w-full flex-col items-center gap-2 md:gap-3",
            load.kind === "error" && "min-h-full justify-center",
          )}
        >
          {load.kind === "error" ? (
            <div data-slot="pdf-viewer-error" className="grid justify-items-center gap-1">
              <FileWarningIcon aria-hidden className="size-10 text-muted-foreground" strokeWidth={1.5} />
              <ErrorState
                message={errorText ?? load.message}
                onRetry={() => setAttempt((n) => n + 1)}
                retryLabel={retryLabel}
                className="py-3"
              />
              {download ? (
                <Button asChild variant="outline">
                  <a href={download} download={fileName ?? ""}>
                    <DownloadIcon />
                    {downloadLabel}
                  </a>
                </Button>
              ) : null}
            </div>
          ) : ready && measured ? (
            boxes.map((box, i) => (
              <PdfPageView
                // biome-ignore lint/suspicious/noArrayIndexKey: pages are positional; a page has no id
                key={i}
                ref={(el) => {
                  pageEls.current[i] = el;
                }}
                pdf={ready.pdf}
                number={i + 1}
                box={box}
                scroller={frame}
                label={pageLabel(i + 1)}
                failedText={pageFailedText}
                onSize={reportSize}
              />
            ))
          ) : (
            <Skeleton
              data-slot="pdf-viewer-skeleton"
              className="aspect-[595/842] w-full max-w-3xl rounded-xs"
            />
          )}
        </div>
        {load.kind === "loading" ? (
          <span role="status" className="sr-only">
            {loadingLabel}
          </span>
        ) : null}
      </section>
    </div>
  );
}
