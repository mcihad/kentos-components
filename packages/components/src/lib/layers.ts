// Rules that every layer of the kit shares: Dialog, AlertDialog, Sheet,
// Drawer and ActionSheet, and for a submit the panel of a SidePanelArea too.
//
// React passes the events of a portal to the components around it in the
// React tree, not in the page. A form inside a dialog that was opened from
// inside another form would therefore submit that form too, and close or save
// the layer below. Each layer stops a submit at its edge, after its own
// handlers ran.
//
// Toasts stand above every layer and close by themselves. A press on a toast,
// or the focus moving into one, is not outside a layer, so it never closes the
// dialog or the drawer below it.

/** The element of sonner that holds the toasts. */
export const toasterSelector = "[data-sonner-toaster]";

/** Whether an event started in a toast. */
export function isInToast(target: EventTarget | null): boolean {
  return (
    typeof Element !== "undefined" && target instanceof Element && target.closest(toasterSelector) !== null
  );
}

/** Wraps the `onSubmit` of a layer's content: the given handler runs, then the submit goes no further. */
export function stopSubmitAtEdge<E extends { stopPropagation(): void }>(handler?: (event: E) => void) {
  return (event: E) => {
    handler?.(event);
    event.stopPropagation();
  };
}

/** Wraps the `onInteractOutside` of a layer: a press on a toast, or the focus moving to one, keeps it open. */
export function keepOpenOnToast<E extends Event>(handler?: (event: E) => void) {
  return (event: E) => {
    handler?.(event);
    if (isInToast(event.target)) event.preventDefault();
  };
}
