import { useSyncExternalStore } from "react";

/*
 * Overlays and full screen. While one element is full screen
 * (`element.requestFullscreen()`: a report, a map) the browser draws only what
 * is inside it, so a sheet or menu in the body opens behind it, out of sight.
 * The kit's overlays are drawn into `usePortalContainer()`: the body, or a host
 * inside the full-screen element. The host moves back to the body on leaving
 * full screen; an overlay open at that moment keeps what was typed into it.
 *
 *   const container = usePortalContainer();
 *   <DialogPrimitive.Portal container={container}>…</DialogPrimitive.Portal>
 */

// No box of its own, and the body's text style rather than the element's (a map sets its own font).
const hostClass =
  "contents cursor-auto whitespace-normal text-start font-normal font-sans text-foreground text-md normal-case tracking-normal";

/** Elements that show no children. */
const childless = /^(?:audio|canvas|embed|iframe|img|object|svg|video)$/i;

let host: HTMLElement | undefined;
let container: HTMLElement | undefined;
const listeners = new Set<() => void>();

function follow() {
  const element = document.fullscreenElement;
  // The whole page full screen: the body is in it.
  const inside =
    element && !element.contains(document.body) && !childless.test(element.tagName) ? element : null;
  if (inside && !host) {
    host = document.createElement("div");
    host.dataset.slot = "portal-host";
    host.className = hostClass;
  }
  const parent = inside ?? document.body;
  if (host && host.parentNode !== parent) parent.append(host);

  // Moving an open overlay to another container would mount it anew: it stays in the host.
  const next = inside || host?.hasChildNodes() ? host : undefined;
  if (next === container) return;
  container = next;
  for (const listener of listeners) listener();
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  // The same function every time, so it is added once.
  document.addEventListener("fullscreenchange", follow);
  follow();
  return () => {
    listeners.delete(onChange);
  };
}

/**
 * Where an overlay must be drawn to be seen, for a portal's `container`: inside
 * the element shown full screen, otherwise undefined (the body).
 */
export function usePortalContainer(): HTMLElement | undefined {
  return useSyncExternalStore(
    subscribe,
    () => container,
    () => undefined,
  );
}
