import { useCallback, useEffect, useRef, useState } from "react";

/** Whether a scroll box is at (or within `threshold` px of) its end. */
export function isAtBottom(
  el: Pick<HTMLElement, "scrollTop" | "scrollHeight" | "clientHeight">,
  threshold = 48,
): boolean {
  return el.scrollHeight - el.scrollTop - el.clientHeight <= threshold;
}

/**
 * Keeps a scroll box pinned to its end while its content grows (a chat whose
 * answer streams in), and lets go as soon as the reader scrolls up. Returns
 * the ref for the box, whether it is at the end, and a function to go there.
 */
export function useStickToBottom<T extends HTMLElement = HTMLDivElement>(): {
  ref: (el: T | null) => void;
  atBottom: boolean;
  scrollToBottom: (behavior?: ScrollBehavior) => void;
} {
  const [el, setEl] = useState<T | null>(null);
  const [atBottom, setAtBottom] = useState(true);
  // Read in observers without re-subscribing them.
  const stuck = useRef(true);

  const scrollToBottom = useCallback(
    (behavior: ScrollBehavior = "auto") => {
      if (!el) return;
      stuck.current = true;
      setAtBottom(true);
      el.scrollTo({ top: el.scrollHeight, behavior });
    },
    [el],
  );

  useEffect(() => {
    if (!el) return;
    el.scrollTop = el.scrollHeight;
    const onScroll = () => {
      const bottom = isAtBottom(el);
      stuck.current = bottom;
      setAtBottom(bottom);
    };
    const follow = () => {
      if (stuck.current) el.scrollTop = el.scrollHeight;
      else setAtBottom(isAtBottom(el));
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    const resize = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(follow);
    const watch = () => {
      if (!resize) return;
      resize.disconnect();
      resize.observe(el);
      for (const child of Array.from(el.children)) resize.observe(child);
      follow();
    };
    const mutation = typeof MutationObserver === "undefined" ? null : new MutationObserver(watch);
    mutation?.observe(el, { childList: true });
    watch();
    return () => {
      el.removeEventListener("scroll", onScroll);
      resize?.disconnect();
      mutation?.disconnect();
    };
  }, [el]);

  return { ref: setEl, atBottom, scrollToBottom };
}
