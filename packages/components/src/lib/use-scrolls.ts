import { useEffect, useState } from "react";

/**
 * Whether an element's content overflows it, so the element scrolls. A
 * scrollable region must take focus for a keyboard to scroll it (WCAG 2.1.1),
 * and only then: a box that fits is not an extra tab stop. Put `ref` on the
 * element (it may mount later) and `tabIndex={scrolls ? 0 : undefined}`.
 * `scrolls` is false where ResizeObserver is missing. With `axis="x"` only
 * content that is too wide counts.
 */
export function useScrolls<T extends HTMLElement = HTMLDivElement>(
  axis?: "x",
): {
  ref: (el: T | null) => void;
  scrolls: boolean;
} {
  const [el, setEl] = useState<T | null>(null);
  const [scrolls, setScrolls] = useState(false);
  useEffect(() => {
    if (!el || typeof ResizeObserver === "undefined") {
      setScrolls(false);
      return;
    }
    const check = () => setScrolls(overflows(el, axis));
    const resize = new ResizeObserver(check);
    const watch = () => {
      resize.disconnect();
      resize.observe(el);
      for (const child of Array.from(el.children)) resize.observe(child);
      check();
    };
    // New content (a streamed message, a longer file) can make it overflow.
    const mutation = typeof MutationObserver === "undefined" ? null : new MutationObserver(watch);
    mutation?.observe(el, { childList: true });
    watch();
    return () => {
      resize.disconnect();
      mutation?.disconnect();
    };
  }, [el, axis]);
  return { ref: setEl, scrolls };
}

/** Whether `el` has more content than room (1px of rounding allowed): on either axis, or in width alone. */
export function overflows(
  el: Pick<HTMLElement, "scrollWidth" | "clientWidth" | "scrollHeight" | "clientHeight">,
  axis?: "x",
) {
  return el.scrollWidth > el.clientWidth + 1 || (axis !== "x" && el.scrollHeight > el.clientHeight + 1);
}
