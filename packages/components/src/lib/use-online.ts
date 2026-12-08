import { useSyncExternalStore } from "react";

/*
 * Whether the browser has a network connection, updated live from the
 * window's `online` and `offline` events. `navigator.onLine` only says the
 * device is attached to a network, not that the server is reachable: use it
 * to explain a failure ("İnternet bağlantısı yok"), never to decide that a
 * request cannot succeed.
 *
 *   const online = useOnline();
 */

/** Calls `onChange` when the browser goes online or offline; returns the unsubscribe. */
export function subscribeOnline(onChange: () => void): () => void {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

/** `navigator.onLine` now; true where it is unknown (no navigator). */
export function getOnline(): boolean {
  return typeof navigator === "undefined" || navigator.onLine !== false;
}

/**
 * Whether the browser is online, updated live. Under server rendering it is
 * `true` (the connected markup) until hydration reads the real value.
 */
export function useOnline(): boolean {
  return useSyncExternalStore(subscribeOnline, getOnline, () => true);
}
