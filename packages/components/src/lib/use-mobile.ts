import { type RefObject, useLayoutEffect, useState, useSyncExternalStore } from "react";

/** Below Tailwind's md breakpoint: phones and small tablets in portrait. */
export const mobileQuery = "(max-width: 767px)";

function subscribe(onChange: () => void) {
  const media = window.matchMedia(mobileQuery);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

/**
 * Whether the viewport is below the md breakpoint, updated live. `force`
 * overrides it (showcases, previews).
 */
export function useIsMobile(force?: boolean): boolean {
  const matches = useSyncExternalStore(
    subscribe,
    () => window.matchMedia(mobileQuery).matches,
    () => false,
  );
  return force ?? matches;
}

/**
 * Whether `box` has no room for a wide arrangement, such as a list beside a
 * record: on a phone, and where the box itself is narrower than `rem`, as beside
 * a menu on a tablet or in a drawer. The box has to be there from the first
 * drawing on, and to get its width from its place, not from what is in it.
 * `force` overrides the answer.
 */
export function useIsNarrow(box: RefObject<HTMLElement | null>, rem: number, force?: boolean): boolean {
  const phone = useIsMobile(force);
  const [small, setSmall] = useState(false);
  // Measured before the first paint: nobody sees the wide arrangement first.
  useLayoutEffect(() => {
    const el = box.current;
    if (!el || force !== undefined || typeof ResizeObserver === "undefined") return;
    const check = () => {
      const size = Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
      // A hidden box has no width to go by.
      if (el.clientWidth > 0) setSmall(el.clientWidth < rem * size);
    };
    check();
    const resize = new ResizeObserver(check);
    resize.observe(el);
    // Another size of the text takes more or less room in a box of the same width.
    const look = new MutationObserver(check);
    look.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "style"] });
    return () => {
      resize.disconnect();
      look.disconnect();
    };
  }, [box, rem, force]);
  return force ?? (phone || small);
}
