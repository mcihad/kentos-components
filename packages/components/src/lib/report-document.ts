/*
 * Reading and placing a report's HTML artifact: page anchors, the outline the
 * artifact carries, full-text search over its pages, and the zoom rules of the
 * viewer's page frame. Framework free; the parsers need `DOMParser` and
 * return nothing without it.
 */
import type { OutlineNodeDto } from "./report";

/** Every page of the artifact starts at an element with this id plus its number (`kos-page-3`). */
export const PAGE_ANCHOR_PREFIX = "kos-page-";
/** Where the artifact keeps its own outline. */
export const HTML_OUTLINE_SELECTOR = 'nav.kos-outline, nav[class$="-outline"]';

/** A4 in points, for runs that do not say their page size. */
export const DEFAULT_PAGE_WIDTH_PT = 595.28;
export const DEFAULT_PAGE_HEIGHT_PT = 841.89;

/** Points (1/72 in) as CSS pixels (1/96 in). */
export function pointsToPixels(points: number): number {
  return (points * 96) / 72;
}

/**
 * A document of more pages than this is read in parts. A browser makes some two thousand elements of a page: given all of a
 * thousand pages, it holds gigabytes and answers nobody.
 */
export const LONG_DOCUMENT_PAGES = 60;
/** How many pages are read at once then. */
export const DOCUMENT_PART_PAGES = 30;

/** Where a page is read from: the document itself, or the part of a long one that has it. */
export function documentUrlOfPage(
  url: string,
  pattern: string | null | undefined,
  page: number,
  pageCount: number,
): string {
  if (!pattern || pageCount <= LONG_DOCUMENT_PAGES) {
    return url;
  }
  const from = Math.floor((Math.max(1, page) - 1) / DOCUMENT_PART_PAGES) * DOCUMENT_PART_PAGES + 1;
  return pattern.replace("{from}", String(from)).replace("{to}", String(from + DOCUMENT_PART_PAGES - 1));
}

/** The page number an anchor names, or 0. */
export function pageOfAnchor(anchor: string): number {
  if (!anchor.startsWith(PAGE_ANCHOR_PREFIX)) {
    return 0;
  }
  const page = Number.parseInt(anchor.slice(PAGE_ANCHOR_PREFIX.length), 10);
  return Number.isFinite(page) && page > 0 ? page : 0;
}

/** The outline written into the artifact as nested `<ul>` under `nav.kos-outline`. */
export function parseHtmlOutline(html: string): OutlineNodeDto[] {
  if (typeof DOMParser === "undefined") {
    return [];
  }
  const parsed = new DOMParser().parseFromString(html, "text/html");
  const list = parsed.querySelector(HTML_OUTLINE_SELECTOR)?.querySelector(":scope > ul");
  return list ? outlineNodes(list) : [];
}

function outlineNodes(list: Element): OutlineNodeDto[] {
  const nodes: OutlineNodeDto[] = [];
  for (const item of Array.from(list.children)) {
    if (item.tagName.toLowerCase() !== "li") {
      continue;
    }
    const link = item.querySelector(":scope > a");
    const href = link?.getAttribute("href") ?? "";
    const nested = item.querySelector(":scope > ul");
    const text = (link?.textContent ?? "").trim();
    if (text === "" && !nested) {
      continue;
    }
    const anchor = href.startsWith("#") ? href.slice(1) : "";
    nodes.push({ text, page: pageOfAnchor(anchor), anchor, children: nested ? outlineNodes(nested) : [] });
  }
  return nodes;
}

/** One row of a flattened outline. */
export interface OutlineEntry {
  title: string;
  page: number;
  level: number;
  anchor?: string | null;
}

/** The outline tree as rows with their depth. */
export function flattenOutline(nodes: readonly OutlineNodeDto[], level = 0): OutlineEntry[] {
  return nodes.flatMap((node) => [
    { title: node.text, page: node.page, level, anchor: node.anchor || null },
    ...flattenOutline(node.children ?? [], level + 1),
  ]);
}

/** One search hit: the line it is on, and where in that line the match is. */
export interface ReportSearchHit {
  page: number;
  anchor: string;
  text: string;
  start: number;
  length: number;
}

/** The hits of a search; `truncated` when the limit cut it short. */
export interface ReportSearchResult {
  hits: ReportSearchHit[];
  truncated: boolean;
}

/** I, ı and İ all as i, so a Turkish search finds what the reader means. */
export function foldTurkishI(text: string): string {
  return text.replace(/[Iıİ]/g, "i");
}

function normalize(text: string, matchCase: boolean): string {
  return matchCase ? text : foldTurkishI(text).toLowerCase();
}

function linesOf(page: Element): string[] {
  const lines: string[] = [];
  const walk = (node: Element) => {
    let own = "";
    for (const child of Array.from(node.childNodes)) {
      if (child.nodeType === 3) {
        own += child.nodeValue ?? "";
      } else if (child.nodeType === 1) {
        walk(child as Element);
      }
    }
    const text = own.replace(/\s+/g, " ").trim();
    if (text !== "") {
      lines.push(text);
    }
  };
  walk(page);
  return lines;
}

/**
 * Finds a term in the artifact's pages (elements with `data-page`), line by
 * line, with `context` characters around each hit. Case and the Turkish I are
 * folded unless `matchCase`.
 */
export function searchReportHtml(
  html: string,
  term: string,
  {
    matchCase = false,
    limit = 200,
    context = 40,
  }: { matchCase?: boolean; limit?: number; context?: number } = {},
): ReportSearchResult {
  if (typeof DOMParser === "undefined" || term.trim() === "") {
    return { hits: [], truncated: false };
  }
  const parsed = new DOMParser().parseFromString(html, "text/html");
  for (const nav of Array.from(parsed.querySelectorAll(HTML_OUTLINE_SELECTOR))) {
    nav.remove();
  }
  const needle = normalize(term.trim(), matchCase);
  const hits: ReportSearchHit[] = [];
  for (const element of Array.from(parsed.querySelectorAll("[data-page]"))) {
    const page = Number.parseInt(element.getAttribute("data-page") ?? "", 10);
    const anchor = `${PAGE_ANCHOR_PREFIX}${Number.isFinite(page) && page > 0 ? page : 1}`;
    for (const line of linesOf(element)) {
      const folded = normalize(line, matchCase);
      let from = 0;
      for (;;) {
        const at = folded.indexOf(needle, from);
        if (at < 0) {
          break;
        }
        if (hits.length >= limit) {
          return { hits, truncated: true };
        }
        const left = Math.max(0, at - context);
        const right = Math.min(line.length, at + needle.length + context);
        hits.push({
          page: Number.isFinite(page) ? page : 0,
          anchor,
          text: (left > 0 ? "…" : "") + line.slice(left, right) + (right < line.length ? "…" : ""),
          start: at - left + (left > 0 ? 1 : 0),
          length: needle.length,
        });
        from = at + Math.max(1, needle.length);
      }
    }
  }
  return { hits, truncated: false };
}

/** A zoom factor, fit to the frame's width or to a whole page, or `"auto"`: the width, as long as the page is not blown up. */
export type ReportZoom = number | "auto" | "fitWidth" | "fitPage";
/** The steps + and − move through. */
export const REPORT_ZOOM_STEPS = [0.5, 0.75, 1, 1.2, 1.5, 2];
const MIN_SCALE = 0.5;
const MAX_SCALE = 2;
// Fitting may go lower, so a whole page shows on a phone even when the service cannot lay out for its width.
const MIN_FIT_SCALE = 0.25;
// Letters of a page that fills a wide window are twice the size of everything around it, and ten rows fill the screen.
const MAX_AUTO_SCALE = 1.2;

function clampScale(scale: number, min = MIN_SCALE): number {
  return Math.min(MAX_SCALE, Math.max(min, scale));
}

/** The scale a zoom setting gives in a box of the given size (pages in CSS pixels): 50–200 %, fits down to 25 %. */
export function resolveReportScale(
  zoom: ReportZoom,
  box: { width: number; height: number },
  pageWidth: number,
  pageHeight: number,
): number {
  if (typeof zoom === "number") {
    return clampScale(zoom);
  }
  if (box.width === 0) {
    return 1;
  }
  const byWidth = box.width / pageWidth;
  if (zoom === "auto") {
    return clampScale(Math.min(byWidth, MAX_AUTO_SCALE), MIN_FIT_SCALE);
  }
  if (zoom === "fitWidth" || box.height === 0) {
    return clampScale(byWidth, MIN_FIT_SCALE);
  }
  return clampScale(Math.min(byWidth, box.height / pageHeight), MIN_FIT_SCALE);
}

/** The next zoom step from the current scale (direction 1 in, −1 out). */
export function stepReportZoom(scale: number, direction: 1 | -1): number {
  let best = 0;
  REPORT_ZOOM_STEPS.forEach((step, index) => {
    if (Math.abs(step - scale) < Math.abs((REPORT_ZOOM_STEPS[best] as number) - scale)) {
      best = index;
    }
  });
  const index = Math.min(REPORT_ZOOM_STEPS.length - 1, Math.max(0, best + direction));
  return REPORT_ZOOM_STEPS[index] as number;
}
