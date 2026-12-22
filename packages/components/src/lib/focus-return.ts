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

export function useFocusReturn(): { remember: () => void; giveBack: (event: Event) => void } {
  const origin = useRef<HTMLElement | null>(null);
  return useMemo(
    () => ({
      remember: () => {
        origin.current = focusOrigin(document.activeElement);
      },
      giveBack: (event) => {
        const to = origin.current;
        origin.current = null;
        if (event.defaultPrevented || !to?.isConnected) return;
        event.preventDefault();
        to.focus({ preventScroll: true });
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
