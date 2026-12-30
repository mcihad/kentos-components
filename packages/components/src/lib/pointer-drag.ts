/*
 * A drag with the pointer, for what is moved on a surface of its own: a panel's
 * edge, a tool taken from a box, a shape on a drawing. It begins once the
 * pointer has gone far enough to mean it, calls back at most once per frame,
 * follows Shift, Ctrl and Alt also while the pointer rests, and Escape gives
 * the drag up. For lists that people reorder use `lib/selection` and buttons
 * as well: a drag is never the only way.
 *
 *   onPointerDown={(e) => startPointerDrag(e, {
 *     onMove: (step) => setWidth(start + step.dx),
 *     onCancel: () => setWidth(start),
 *   })}
 */

/** Where a drag is: the pointer, how far it has come, and the keys that are held. */
export type DragStep = {
  /** The pointer, from the corner of the window. */
  x: number;
  y: number;
  /** From where it went down. */
  dx: number;
  dy: number;
  /** Every place that it went through since the last `onMove`, of which a fast one has several, for a line that follows it. */
  through: readonly { x: number; y: number }[];
  shiftKey: boolean;
  ctrlKey: boolean;
  altKey: boolean;
  metaKey: boolean;
};

export type PointerDrag = {
  /** How far the pointer goes before it is a drag, in pixels (default 3). */
  threshold?: number;
  /** The cursor while dragging, whatever is under the pointer. */
  cursor?: string;
  /** The pointer has gone far enough. `onMove` follows with the same step. */
  onStart?: (step: DragStep) => void;
  /** At most once per frame. */
  onMove?: (step: DragStep) => void;
  /** The pointer was released; the last step has gone to `onMove` already. */
  onEnd?: (step: DragStep) => void;
  /** Escape, or the browser took the pointer away: put things back. */
  onCancel?: () => void;
  /** The pointer was released before it was a drag. */
  onClick?: (step: DragStep) => void;
};

/** What of a pointer event a drag needs; React's and the browser's both fit. */
type Down = {
  pointerId: number;
  clientX: number;
  clientY: number;
  shiftKey: boolean;
  ctrlKey: boolean;
  altKey: boolean;
  metaKey: boolean;
};

const modifiers = ["Shift", "Control", "Alt", "Meta"];

/** Follows a pointer that has just gone down. Returns a function that gives the drag up. */
export function startPointerDrag(down: Down, drag: PointerDrag): () => void {
  const threshold = drag.threshold ?? 3;
  let last: DragStep = stepAt(down, down);
  let through: { x: number; y: number }[] = [];
  let started = false;
  let frame = 0;

  const flush = () => {
    frame = 0;
    const step = { ...last, through };
    through = [];
    drag.onMove?.(step);
  };

  const move = (event: PointerEvent) => {
    if (event.pointerId !== down.pointerId) return;
    last = stepAt(event, down);
    // The browser hands over several movements of the pointer at once.
    const events = event.getCoalescedEvents?.() ?? [];
    for (const { clientX: x, clientY: y } of events.length ? events : [event]) through.push({ x, y });
    if (!started) {
      if (Math.abs(last.dx) < threshold && Math.abs(last.dy) < threshold) return;
      started = true;
      hold(drag.cursor);
      drag.onStart?.(last);
    }
    if (!frame) frame = requestAnimationFrame(flush);
  };

  const up = (event: PointerEvent) => {
    if (event.pointerId !== down.pointerId) return;
    last = stepAt(event, down);
    release();
    if (!started) {
      drag.onClick?.(last);
      return;
    }
    drag.onMove?.({ ...last, through: [...through, { x: last.x, y: last.y }] });
    drag.onEnd?.(last);
  };

  const cancel = () => {
    release();
    if (started) drag.onCancel?.();
  };

  const lost = (event: PointerEvent) => {
    if (event.pointerId === down.pointerId) cancel();
  };

  const key = (event: KeyboardEvent) => {
    if (event.key === "Escape") {
      // The drag is what is being left, and not the dialog or the selection around it.
      event.preventDefault();
      event.stopPropagation();
      cancel();
      return;
    }
    if (!started || !modifiers.includes(event.key)) return;
    // Alt alone moves the focus to the browser's menu on some systems.
    event.preventDefault();
    const { shiftKey, ctrlKey, altKey, metaKey } = event;
    last = { ...last, shiftKey, ctrlKey, altKey, metaKey };
    if (!frame) frame = requestAnimationFrame(flush);
  };

  const release = () => {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", up);
    window.removeEventListener("pointercancel", lost);
    window.removeEventListener("keydown", key, true);
    window.removeEventListener("keyup", key, true);
    if (started) letGo();
  };

  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", up);
  window.addEventListener("pointercancel", lost);
  window.addEventListener("keydown", key, true);
  window.addEventListener("keyup", key, true);
  return cancel;
}

function stepAt(event: Down, down: Down): DragStep {
  const { shiftKey, ctrlKey, altKey, metaKey } = event;
  return {
    x: event.clientX,
    y: event.clientY,
    dx: event.clientX - down.clientX,
    dy: event.clientY - down.clientY,
    through: [],
    shiftKey,
    ctrlKey,
    altKey,
    metaKey,
  };
}

/** The page neither selects text nor changes the cursor while something is dragged over it. */
function hold(cursor: string | undefined) {
  document.body.style.userSelect = "none";
  if (cursor) document.body.style.cursor = cursor;
}

function letGo() {
  document.body.style.removeProperty("user-select");
  document.body.style.removeProperty("cursor");
}
