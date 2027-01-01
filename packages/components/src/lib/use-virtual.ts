import {
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from "react";
import { flushSync } from "react-dom";

/*
 * Windowing for long lists: only the rows in (and just around) the visible
 * part of a scrolling element are rendered. Rows may have any height: each
 * starts at `estimate` and is measured as it is drawn, before the browser
 * paints it (a ResizeObserver keeps the measurement current when it wraps or
 * grows later). What is on the screen stays where it is when rows above it
 * turn out taller or shorter than the estimate.
 *
 *   const v = useVirtualizer({ count: rows.length, estimate: 28, scrollRef });
 *   <div ref={scrollRef} className="relative overflow-auto">
 *     <div style={{ height: v.totalSize, position: "relative" }}>
 *       {v.items.map((item) => (
 *         <div key={item.index} ref={v.measure(item.index)} style={{ position: "absolute", top: item.start, insetInline: 0 }}>…</div>
 *       ))}
 *     </div>
 *   </div>
 */

export type VirtualItem = { index: number; start: number; size: number };

type Align = "start" | "center" | "end" | "auto";

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

export function useVirtualizer({
  count,
  estimate,
  overscan = 8,
  keep,
  scrollRef,
}: {
  count: number;
  /** Height of a row before it is measured (px). */
  estimate: number;
  /** Extra rows rendered above and below the visible ones. */
  overscan?: number;
  /** A row that stays drawn wherever the box stands, such as the one with the focus, which would be lost with it. */
  keep?: number;
  scrollRef: RefObject<HTMLElement | null>;
}) {
  const sizes = useRef<number[]>([]);
  const [version, bump] = useReducer((n: number) => n + 1, 0);
  const [view, setView] = useState({ top: 0, height: 0 });

  // Prefix sums of row heights: offsets[i] is where row i starts.
  // biome-ignore lint/correctness/useExhaustiveDependencies: version changes when a measurement (kept in a ref) does.
  const offsets = useMemo(() => {
    const out = new Float64Array(count + 1);
    let sum = 0;
    for (let i = 0; i < count; i++) {
      sum += sizes.current[i] ?? estimate;
      out[i + 1] = sum;
    }
    return out;
  }, [count, estimate, version]);

  // First row whose bottom is below `y` (binary search).
  const rowAt = (y: number) => {
    let lo = 0;
    let hi = count - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      const bottom = offsets[mid + 1];
      if (bottom !== undefined && bottom <= y) lo = mid + 1;
      else hi = mid;
    }
    return Math.max(0, lo);
  };

  // The rows in view at a scroll position, and `spare` more on each side; none of an empty list.
  const rowsAt = (top: number, height: number, spare: number) => ({
    first: Math.max(0, rowAt(top) - spare),
    last: Math.min(count - 1, rowAt(top + Math.max(height, estimate)) + spare),
  });

  const { first, last } = rowsAt(view.top, view.height, overscan);
  const items: VirtualItem[] = [];
  const add = (index: number) => {
    const start = offsets[index];
    const end = offsets[index + 1];
    if (start !== undefined && end !== undefined) items.push({ index, start, size: end - start });
  };
  // In the order of the rows, which is the order of Tab too.
  if (keep !== undefined && keep >= 0 && keep < first) add(keep);
  for (let i = first; i <= last; i++) add(i);
  if (keep !== undefined && keep > last && keep < count) add(keep);

  // Where to scroll so that row `index` stands as asked, by the heights known now.
  const placeOf = (el: HTMLElement, index: number, align: Align) => {
    const top = offsets[index];
    const bottom = offsets[index + 1];
    // Missing only for an index that is not a whole number: no row to scroll to.
    if (top === undefined || bottom === undefined) return null;
    const h = el.clientHeight;
    if (align === "start") return top;
    if (align === "end") return Math.max(0, bottom - h);
    if (align === "center") return Math.max(0, top - (h - (bottom - top)) / 2);
    if (top < el.scrollTop) return top;
    if (bottom > el.scrollTop + h) return bottom - h;
    return el.scrollTop;
  };

  // What was drawn last, for the listeners and the functions below, which outlive a drawing.
  const now = { count, estimate, offsets, rowAt, rowsAt, placeOf, first, last };
  const drawn = useRef(now);
  useIsoLayoutEffect(() => {
    drawn.current = now;
  });

  const read = useCallback((el: HTMLElement) => setView({ top: el.scrollTop, height: el.clientHeight }), []);
  // Whether the rows drawn last reach over what the box shows. Half of the spare rows may be used up before the list is
  // drawn again: not at every step of a scroll.
  const covered = useCallback(
    (el: HTMLElement) => {
      const need = drawn.current.rowsAt(el.scrollTop, el.clientHeight, Math.ceil(overscan / 2));
      return drawn.current.first <= need.first && drawn.current.last >= need.last;
    },
    [overscan],
  );

  useIsoLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    read(el);
    // At once: a later drawing would leave the box empty for a frame after a long jump.
    const moved = () => {
      if (!covered(el)) flushSync(() => read(el));
    };
    el.addEventListener("scroll", moved, { passive: true });
    const ro = new ResizeObserver(moved);
    ro.observe(el);
    return () => {
      el.removeEventListener("scroll", moved);
      ro.disconnect();
    };
  }, [scrollRef, read, covered]);

  const nodes = useRef(new Map<Element, number>());
  // Rows whose height is not known yet.
  const fresh = useRef(new Set<Element>());
  // How far the box has to scroll with the next drawing for what is on the screen to stay in place.
  const shift = useRef(0);
  // The row that `scrollToIndex` went to, and where that was; until the box is scrolled from there.
  const goal = useRef<{ index: number; align: Align; top: number } | null>(null);

  const seek = useCallback((el: HTMLElement, index: number, align: Align) => {
    const target = drawn.current.placeOf(el, index, align);
    if (target === null) return;
    el.scrollTop = target;
    goal.current = { index, align, top: el.scrollTop };
  }, []);

  /** Takes the heights of rows; a height that the list was not drawn with draws it again. */
  const take = useCallback(
    (rows: Iterable<Element>) => {
      const el = scrollRef.current;
      const top = el?.scrollTop ?? 0;
      const firstInView = drawn.current.rowAt(top);
      let above = 0;
      let all = 0;
      let changed = false;
      for (const node of rows) {
        const index = nodes.current.get(node);
        if (index === undefined) continue;
        const height = Math.round((node as HTMLElement).offsetHeight);
        // Not shown, such as in a closed tab.
        if (height <= 0) continue;
        const was = sizes.current[index] ?? drawn.current.estimate;
        sizes.current[index] = height;
        if (height === was) continue;
        changed = true;
        all += height - was;
        if (index < firstInView) above += height - was;
      }
      if (!changed) return;
      if (el) {
        // A box that was scrolled to its end stays there, such as a log that follows its last line.
        const atEnd = top > 0 && top + el.clientHeight >= el.scrollHeight - 1;
        shift.current += atEnd ? all : above;
        setView({ top: top + shift.current, height: el.clientHeight });
      }
      bump();
    },
    [scrollRef],
  );

  // With each drawing at other heights.
  useIsoLayoutEffect(() => {
    const el = scrollRef.current;
    const by = shift.current;
    shift.current = 0;
    if (!el) return;
    const to = goal.current;
    if (to && Math.abs(el.scrollTop - to.top) <= 1) seek(el, to.index, to.align);
    else {
      goal.current = null;
      if (by) el.scrollBy({ top: by, behavior: "instant" });
    }
    // A short list is drawn whole wherever its box stands. When it grows again, such as after a filter, the box has not
    // moved since, so nothing else would tell that other rows are needed.
    if (!covered(el)) read(el);
  }, [offsets, scrollRef, seek, read, covered]);

  // Rows that have just been drawn are measured before the browser paints them, so none shows at a guessed place.
  useIsoLayoutEffect(() => {
    if (!fresh.current.size) return;
    const rows = [...fresh.current];
    fresh.current.clear();
    take(rows);
  });

  // One observer for all rendered rows; heights that change later are batched per frame.
  const observer = useRef<ResizeObserver | null>(null);
  useEffect(() => {
    const waiting = new Set<Element>();
    let frame = 0;
    observer.current = new ResizeObserver((entries) => {
      for (const { target } of entries) waiting.add(target);
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const rows = [...waiting];
        waiting.clear();
        flushSync(() => take(rows));
      });
    });
    for (const el of nodes.current.keys()) observer.current.observe(el);
    return () => {
      observer.current?.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [take]);

  /** Callback ref for row `index`: measures it. */
  const measure = useCallback(
    (index: number) => (el: HTMLElement | null) => {
      if (!el) return;
      for (const [node, i] of nodes.current)
        if (i === index && node !== el) {
          observer.current?.unobserve(node);
          nodes.current.delete(node);
        }
      if (nodes.current.get(el) === index) return;
      nodes.current.set(el, index);
      fresh.current.add(el);
      observer.current?.observe(el);
    },
    [],
  );

  // Drop nodes React has removed.
  useEffect(() => {
    for (const node of nodes.current.keys())
      if (!node.isConnected) {
        observer.current?.unobserve(node);
        nodes.current.delete(node);
      }
  });

  /**
   * Scrolls so row `index` is visible (`auto`: only if it is not). It stays where it was asked to be while the rows
   * around it are measured.
   */
  const scrollToIndex = useCallback(
    (index: number, align: Align = "auto") => {
      const el = scrollRef.current;
      const { count } = drawn.current;
      if (el && count > 0) seek(el, Math.min(Math.max(0, index), count - 1), align);
    },
    [scrollRef, seek],
  );

  /** Forgets measured heights (e.g. after toggling line wrapping); the row at the top stays there. */
  const reset = useCallback(() => {
    const el = scrollRef.current;
    const { rowAt, offsets, estimate } = drawn.current;
    const row = rowAt(el?.scrollTop ?? 0);
    shift.current += row * estimate - (offsets[row] ?? 0);
    sizes.current = [];
    for (const node of nodes.current.keys()) fresh.current.add(node);
    bump();
  }, [scrollRef]);

  return { items, totalSize: offsets[count] ?? 0, measure, scrollToIndex, reset };
}
