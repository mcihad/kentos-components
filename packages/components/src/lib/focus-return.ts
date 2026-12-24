import { useMemo, useRef, useState } from "react";

/*
 * The focus goes back to where it was when a window closes. Radix gives it to
 * the trigger of a dialog; one that an application opens by its state has none,
 * and with the window the focus was gone: a keyboard, and whoever hears the
 * page, began at its top again.
 *
 *   const focus = useFocusReturn();
 *   <DialogPrimitive.Content onCloseAutoFocus={(e) => { onCloseAutoFocus?.(e); focus.giveBack(e); }}>
 *     <FocusOrigin remember={focus.remember} />
 *     …
 */

/** What the focus goes back to: an entry of a menu is gone by then, so it is what opened the menu. */
export function focusOrigin(active: Element | null): HTMLElement | null {
  let from = active;
  for (let menu = from?.closest("[role=menu]"); menu; menu = from?.closest("[role=menu]")) {
    const opener = document.getElementById(menu.getAttribute("aria-labelledby") ?? "");
    if (!opener || menu.contains(opener)) return null;
    from = opener;
  }
  return from instanceof HTMLElement && from !== document.body ? from : null;
}

/**
 * Puts the focus on a part of the page that takes none by itself, such as a table whose button is gone, until it moves
 * on: Tab goes on from there, and not from the top of the page.
 */
export function focusPlace(place: HTMLElement): void {
  if (place.tabIndex < 0 && !place.hasAttribute("tabindex")) {
    const { outline } = place.style;
    place.tabIndex = -1;
    // Nothing can be done with the place itself, so no ring says that it has the focus.
    place.style.outline = "none";
    const leave = () => {
      place.removeAttribute("tabindex");
      place.style.outline = outline;
    };
    place.addEventListener("blur", leave, { once: true });
  }
  place.focus({ preventScroll: true });
}

export function useFocusReturn(): { remember: () => void; giveBack: (event: Event) => void } {
  // Where the focus was, and what stands around it, from the nearest.
  const origin = useRef<HTMLElement[]>([]);
  return useMemo(
    () => ({
      remember: () => {
        origin.current = [];
        for (let at = focusOrigin(document.activeElement); at && at !== document.body; at = at.parentElement)
          origin.current.push(at);
      },
      giveBack: (event) => {
        const [from, ...around] = origin.current;
        origin.current = [];
        if (event.defaultPrevented || !from) return;
        if (from.isConnected) {
          event.preventDefault();
          from.focus({ preventScroll: true });
          return;
        }
        // What was confirmed in the window took its button away, with the row that it stood in: the focus stays at that
        // place, unless the page has put it somewhere itself.
        const place = around.find((element) => element.isConnected);
        if (!place || (document.activeElement && document.activeElement !== document.body)) return;
        event.preventDefault();
        focusPlace(place);
      },
    }),
    [],
  );
}

/**
 * The first thing in a layer: notes where the focus is while the layer is still being drawn, before a field in it with
 * `autoFocus` has taken it.
 */
export function FocusOrigin({ remember }: { remember: () => void }): null {
  useState(remember);
  return null;
}
