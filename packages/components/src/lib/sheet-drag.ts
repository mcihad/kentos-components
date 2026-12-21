import { type PointerEvent, type RefObject, useMemo, useRef } from "react";

/*
 * Pulling a bottom sheet down to close it (common/action-sheet, common/drawer, common/window-dialog on phones).
 *
 * The panel has the class `kentos-sheet` and its backdrop `kentos-backdrop` (styles/tokens.css). Both follow the finger
 * through `--sheet-drag` and `--sheet-backdrop`, and the closing animation goes on from where the finger let go. A short
 * pull glides back. So does a sheet that the application keeps open, such as to ask about unsaved changes first.
 */

// Pulled further than this share of its height, or flicked faster than this many px/ms, the sheet closes.
const dismissShare = 0.28;
const dismissVelocity = 0.55;
// A finger that rested this long before it let go flicked nothing, however quickly it came there; in milliseconds.
const restTime = 100;
// A press that moves less is a tap.
const slop = 4;
// How long the application has to close the sheet before it glides back, in milliseconds.
const answerTime = 60;

type Drag = {
  startY: number;
  lastY: number;
  lastT: number;
  velocity: number;
  height: number;
  moved: boolean;
};

/** Downwards the sheet follows the finger; upwards it resists like rubber. */
function follow(dy: number): number {
  return dy < 0 ? -Math.sqrt(-dy) * 2 : dy;
}

type SheetDragOptions = {
  panel: RefObject<HTMLElement | null>;
  backdrop: RefObject<HTMLElement | null>;
  /** Asks to close the sheet (for Radix: click a hidden Close). */
  onDismiss: () => void;
  /** How far the sheet moves for a pull of `dy` pixels; `height` is its height when the pull began. */
  offsetOf?: (dy: number, height: number) => number;
  /** Runs before the sheet glides back. */
  onSettle?: (panel: HTMLElement) => void;
};

/** What `useSheetDrag` returns: spread it on the handle of a sheet. */
export type SheetDragHandlers = Record<
  "onPointerDown" | "onPointerMove" | "onPointerUp" | "onPointerCancel",
  (e: PointerEvent<HTMLElement>) => void
>;

/**
 * The pointer handlers of the parts that pull a bottom sheet down, such as its handle; give those `touch-none` too. The
 * handlers stay the same for the life of the sheet.
 */
export function useSheetDrag(options: SheetDragOptions): SheetDragHandlers {
  const latest = useRef(options);
  latest.current = options;
  const drag = useRef<Drag | null>(null);
  return useMemo(() => {
    const settle = (el: HTMLElement) => {
      const { backdrop, onSettle } = latest.current;
      onSettle?.(el);
      el.setAttribute("data-settling", "");
      el.removeAttribute("data-dragging");
      backdrop.current?.removeAttribute("data-dragging");
    };

    const onPointerDown = (e: PointerEvent<HTMLElement>) => {
      const el = latest.current.panel.current;
      if (e.button !== 0 || !e.isPrimary || !el) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      drag.current = {
        startY: e.clientY,
        lastY: e.clientY,
        lastT: e.timeStamp,
        velocity: 0,
        height: el.offsetHeight,
        moved: false,
      };
    };

    const onPointerMove = (e: PointerEvent<HTMLElement>) => {
      const { panel, backdrop, offsetOf = follow } = latest.current;
      const d = drag.current;
      const el = panel.current;
      if (!d || !el) return;
      const dy = e.clientY - d.startY;
      if (!d.moved && Math.abs(dy) < slop) return;
      d.moved = true;
      const dt = e.timeStamp - d.lastT;
      if (dt > 0) d.velocity = (e.clientY - d.lastY) / dt;
      d.lastY = e.clientY;
      d.lastT = e.timeStamp;
      const offset = offsetOf(dy, d.height);
      el.removeAttribute("data-settling");
      el.setAttribute("data-dragging", "");
      el.style.setProperty("--sheet-drag", `${offset}px`);
      const shade = backdrop.current;
      if (!shade) return;
      const share = Math.min(1, Math.max(0, offset / el.offsetHeight));
      shade.setAttribute("data-dragging", "");
      shade.style.setProperty("--sheet-backdrop", String(1 - share));
    };

    const onPointerUp = (e: PointerEvent<HTMLElement>) => {
      const { panel, onDismiss } = latest.current;
      const d = drag.current;
      const el = panel.current;
      drag.current = null;
      if (!d?.moved || !el) return;
      const offset = Number.parseFloat(el.style.getPropertyValue("--sheet-drag")) || 0;
      const far = offset > el.offsetHeight * dismissShare;
      const flicked = d.velocity > dismissVelocity && offset > 8 && e.timeStamp - d.lastT < restTime;
      if (!far && !flicked) {
        settle(el);
        return;
      }
      onDismiss();
      window.setTimeout(() => {
        if (el.isConnected && el.getAttribute("data-state") === "open") settle(el);
      }, answerTime);
    };

    // The system took the finger away, such as for a gesture of its own: nobody let go, so nobody asked to close.
    const onPointerCancel = () => {
      const el = latest.current.panel.current;
      if (drag.current?.moved && el) settle(el);
      drag.current = null;
    };

    return { onPointerDown, onPointerMove, onPointerUp, onPointerCancel };
  }, []);
}
