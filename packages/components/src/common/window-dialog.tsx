import { CheckIcon, type LucideIcon, Maximize2Icon, Minimize2Icon, XIcon } from "lucide-react";
import { Dialog as DialogPrimitive } from "radix-ui";
import {
  type ComponentProps,
  type CSSProperties,
  createContext,
  type PointerEvent,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { FocusOrigin, useFocusReturn } from "../lib/focus-return";
import { FormLayoutContext } from "../lib/form-layout";
import { useFormState } from "../lib/form-state";
import { usePortalContainer } from "../lib/fullscreen";
import { keepOpenOnToast, stopSubmitAtEdge } from "../lib/layers";
import { useScrollbarWidth } from "../lib/scrollbar";
import { type SheetDragHandlers, useSheetDrag } from "../lib/sheet-drag";
import { focusSheetOnTouch, followVisualViewport } from "../lib/sheet-viewport";
import { type SavedSize, useSavedSize } from "../lib/size-memory";
import { useIsMobile, useIsNarrow } from "../lib/use-mobile";
import { cn } from "../lib/utils";
import {
  fitFrame,
  moveFrame,
  resizeFrame,
  type WindowDialogSize,
  type WindowEdge,
  type WindowFrame,
  type WindowLimits,
} from "../lib/window-frame";
import { useKitWords } from "../lib/words";
import { Button } from "../ui/button";
import { Dialog, DialogClose, DialogDescription, DialogTitle } from "../ui/dialog";

/*
 * A dialog that behaves like a window, for work inside it: a form with many
 * fields, a table to pick from. On desktop its header moves it, its edges and
 * corners resize it, and a button or a double click on the header fills the
 * screen, with a narrow gap to its edges. It never leaves the screen. With
 * `sizeStorageKey` it opens at the size its user gave it. On phones it is a
 * bottom sheet from edge to edge, as high as its content: its handle and its
 * header pull it down to close it. The header is one low row, coloured by
 * `variant`.
 *
 *   <WindowDialog open={open} onOpenChange={setOpen} size="lg" variant="brand" busy={saving}>
 *     <WindowDialogForm onSubmit={save}>
 *       <WindowDialogHeader icon={PlusIcon} title="Parsel ekle" />
 *       <WindowDialogBody>…fields…</WindowDialogBody>
 *       <WindowDialogFooter>
 *         <Button type="button" variant="outline" onClick={close}>Vazgeç</Button>
 *         <Button type="submit" loading={saving}>Kaydet</Button>
 *       </WindowDialogFooter>
 *     </WindowDialogForm>
 *   </WindowDialog>
 *
 * Work that goes one way, such as an import, leads through steps. The header
 * names them, and the window keeps one frame in all of them: a column at the
 * left with what the work is about, the body with what somebody does now, and
 * the footer.
 *
 *   <WindowDialogHeader title="Noktalardan yol çiz" steps={["Noktalar", "Birleştirme", "Bilgiler"]} step={1} onStepChange={goBack} />
 *   <WindowDialogMain>
 *     <WindowDialogAside aria-label="Yol" controls={<Button>Sırayla birleştir</Button>}>…</WindowDialogAside>
 *     <WindowDialogBody>…</WindowDialogBody>
 *   </WindowDialogMain>
 */

/** The colour of the header of a `WindowDialog`. */
export type WindowDialogVariant = "neutral" | "brand" | "info" | "success" | "warning" | "danger";

export type { WindowDialogSize };

// The widths of `windowWidths`, as classes.
const sizes: Record<WindowDialogSize, string> = {
  sm: "max-w-md",
  md: "max-w-2xl",
  lg: "max-w-4xl",
  xl: "max-w-6xl",
};

const headers: Record<WindowDialogVariant, string> = {
  neutral: "text-strong",
  brand: "border-transparent text-(--brand-fg)",
  info: "border-(--status-info-border) text-(--status-info-fg)",
  success: "border-(--status-success-border) text-(--status-success-fg)",
  warning: "border-(--status-warning-border) text-(--status-warning-fg)",
  danger: "border-(--status-danger-border) text-(--status-danger-fg)",
};

// The surface of the header. Dark mode tints let what is below them through, so they alone get the card under them: every
// opaque layer more hardens the edge of the round corners, until its steps show.
const tint = "dark:[--window-under:var(--card)]";
const headerSurfaces: Record<WindowDialogVariant, string> = {
  neutral: "[--window-header:var(--surface-muted)]",
  brand: "[--window-header:var(--brand-bg)]",
  info: cn("[--window-header:var(--status-info-bg)]", tint),
  success: cn("[--window-header:var(--status-success-bg)]", tint),
  warning: cn("[--window-header:var(--status-warning-bg)]", tint),
  danger: cn("[--window-header:var(--status-danger-bg)]", tint),
};

/** The gap between the window and the edges of the screen, in pixels; full screen keeps it too. */
const gap = 8;

/** The width of a window in rem from which on a column has room beside its body: `@4xl/window`. */
const asideFrom = 56;

type WindowContext = {
  variant: WindowDialogVariant;
  full: boolean;
  movable: boolean;
  expandable: boolean;
  busy: boolean;
  toggleFull: () => void;
  startMove: (e: PointerEvent<HTMLElement>) => void;
  /** Pulls the sheet of a phone down; nothing on desktop. */
  pull: SheetDragHandlers | null;
  setDescribed: (described: boolean) => void;
};

const WindowState = createContext<WindowContext | null>(null);

/** The window itself, for what goes by its width. */
const WindowPanel = createContext<HTMLElement | null>(null);

function useWindow(part: string): WindowContext {
  const state = useContext(WindowState);
  if (!state) throw new Error(`${part} must be inside WindowDialog`);
  return state;
}

/**
 * Whether the window around has no room for a column beside its body, on a phone and where somebody made it small: `rem` is the
 * least width for it, that of `WindowDialogAside` without another one. What stands in the column then goes into the body, or is
 * left out. Only a component inside the `WindowDialog` has a window around it: call it in one that the window shows, and not in
 * the one that draws the window.
 */
export function useWindowIsNarrow(rem = asideFrom): boolean {
  const panel = useContext(WindowPanel);
  // Another object for another window, or the width of the first one would stay.
  const box = useMemo(() => ({ current: panel }), [panel]);
  return useIsNarrow(box, rem);
}

/** Presses on these do their own work; a press on the rest of the header moves the window. */
const controls = "a,button,input,select,textarea,label,[role=button],[data-no-drag]";

/**
 * Whether the header itself was pressed. React also sends it what happens in a menu that one of its buttons opened, though
 * the menu stands elsewhere on the page: a drag that started there would take the press from the item.
 */
const isBare = ({ currentTarget, target }: { currentTarget: Element; target: EventTarget }) =>
  currentTarget.contains(target as Element) && !(target as Element).closest(controls);

// The tabs of a form stand before its fields: neither a tab, their row, nor an open part is a field, and neither is the
// line between two panes that is pulled, nor the chip of a law beside a label.
const fields =
  "input:not([type=hidden]):not(:disabled),textarea:not(:disabled),select:not(:disabled),button:not(:disabled):not([role^=tab],[data-slot=legal-chip]),[role=combobox],[tabindex='0']:not([role^=tab],[role=separator])";

type Placed = {
  frame: WindowFrame;
  /** Whether the user chose the height; until then the content does. */
  tall: boolean;
};

/** Where a window stands, to the part of a pixel, or its own size would move it by one. */
function frameOf(el: HTMLElement): WindowFrame {
  const box = el.getBoundingClientRect();
  const { offsetWidth: width, offsetHeight: height } = el;
  // While the opening animation still scales it, only the middle of the box is right.
  const scaled = Math.abs(box.width - width) >= 1;
  return {
    x: scaled ? box.left + (box.width - width) / 2 : box.left,
    y: scaled ? box.top + (box.height - height) / 2 : box.top,
    width,
    height,
  };
}

/**
 * The window: a modal dialog that moves, resizes and fills the screen on desktop. A click beside it does not close it. It
 * stands in the middle while its content comes, and stays where it is once the mouse has pressed something in it: a tab
 * whose part is longer makes it grow downwards and does not take the tabs away from under the pointer.
 */
export function WindowDialog({
  open,
  onOpenChange,
  size = "md",
  variant = "neutral",
  movable = true,
  resizable = true,
  expandable = true,
  defaultFullScreen = false,
  dismissOnOutside = false,
  busy = false,
  minWidth = 320,
  minHeight = 200,
  sizeStorageKey,
  mobile,
  className,
  style,
  onOpenAutoFocus,
  onCloseAutoFocus,
  onSubmit,
  onInteractOutside,
  children,
  ...props
}: Omit<ComponentProps<typeof DialogPrimitive.Content>, "ref"> & {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  size?: WindowDialogSize;
  variant?: WindowDialogVariant;
  /** Desktop: the header moves the window. */
  movable?: boolean;
  /** Desktop: the edges and corners resize the window. */
  resizable?: boolean;
  /** Desktop: a button in the header and a double click on it fill the screen. */
  expandable?: boolean;
  /** Opens filling the screen (desktop). */
  defaultFullScreen?: boolean;
  /** Closes on a click beside it (default false: a stray click never throws away what was typed). */
  dismissOnOutside?: boolean;
  /** Work is running, such as a save: Escape and the close button wait for it. */
  busy?: boolean;
  /** The least width and height in pixels while resizing. */
  minWidth?: number;
  minHeight?: number;
  /** Desktop: remembers under this key the size the user gave the window and whether it filled the screen. */
  sizeStorageKey?: string;
  /** Forces the phone (true) or desktop (false) presentation. */
  mobile?: boolean;
}) {
  const focus = useFocusReturn();
  const phone = useIsMobile(mobile);
  const container = usePortalContainer();
  useScrollbarWidth();
  const saved = useSavedSize(sizeStorageKey);
  const [full, setFull] = useState(() => (expandable ? saved.read().full : undefined) ?? defaultFullScreen);
  // The size its user gave it at an earlier opening; empty where the window has its own.
  const [sized, setSized] = useState<SavedSize>(() => (resizable ? saved.read() : {}));
  const [placed, setPlaced] = useState<Placed | null>(null);
  const [described, setDescribed] = useState(false);
  // Each opening starts in the middle, at the remembered size or its own.
  const [wasOpen, setWasOpen] = useState(open);
  if (wasOpen !== open) {
    setWasOpen(open);
    if (open) {
      const last = saved.read();
      setFull((expandable ? last.full : undefined) ?? defaultFullScreen);
      setSized(resizable ? last : {});
      setPlaced(null);
    }
  }

  const root = useRef<HTMLDivElement | null>(null);
  const backdrop = useRef<HTMLDivElement | null>(null);
  const closer = useRef<HTMLButtonElement | null>(null);
  const endDrag = useRef<(() => void) | null>(null);
  const stopFollowing = useRef<(() => void) | null>(null);
  const [panel, setPanel] = useState<HTMLElement | null>(null);
  const setRoot = useCallback((el: HTMLDivElement | null) => {
    root.current = el;
    // Above the on-screen keyboard (lib/sheet-viewport).
    stopFollowing.current?.();
    stopFollowing.current = el ? followVisualViewport(el) : null;
    // Closed in the middle of a drag: the page gets its cursor back.
    if (!el) endDrag.current?.();
    setPanel(el);
  }, []);
  const pull = useSheetDrag({ panel: root, backdrop, onDismiss: () => closer.current?.click() });

  const limits = useCallback(
    (): WindowLimits => ({
      area: { width: document.documentElement.clientWidth, height: document.documentElement.clientHeight },
      minWidth,
      minHeight,
      margin: gap,
    }),
    [minWidth, minHeight],
  );

  const floating = !phone && !full;
  const isPlaced = placed !== null;
  // A window that was moved stays whole when the screen shrinks or its content grows, such as by messages at the fields.
  useEffect(() => {
    if (!panel || !floating || !isPlaced) return;
    const fit = () =>
      setPlaced((now) => {
        if (!now) return now;
        const height = now.tall ? now.frame.height : panel.offsetHeight;
        const next = fitFrame({ ...now.frame, height }, { ...limits(), minHeight: now.tall ? minHeight : 0 });
        const same =
          next.x === now.frame.x &&
          next.y === now.frame.y &&
          next.width === now.frame.width &&
          next.height === now.frame.height;
        return same ? now : { ...now, frame: next };
      });
    window.addEventListener("resize", fit);
    const watcher = new ResizeObserver(fit);
    watcher.observe(panel);
    return () => {
      window.removeEventListener("resize", fit);
      watcher.disconnect();
    };
  }, [panel, floating, isPlaced, limits, minHeight]);

  /**
   * Follows the pointer until it is released; `step` gets the window as it stood and the distance, and `done` the
   * window as it was left, unless it stood still.
   */
  const drag = useCallback(
    (
      e: PointerEvent<HTMLElement>,
      cursor: string,
      step: (start: WindowFrame, dx: number, dy: number) => Placed,
      done?: (frame: WindowFrame) => void,
    ) => {
      const el = root.current;
      if (!el || e.button !== 0 || !e.isPrimary) return;
      // No text selection, and the field that has the focus keeps it.
      e.preventDefault();
      endDrag.current?.();
      const handle = e.currentTarget;
      const pointer = e.pointerId;
      handle.setPointerCapture(pointer);
      const start = frameOf(el);
      const fromX = e.clientX;
      const fromY = e.clientY;
      let last: Placed | null = null;
      const move = (ev: globalThis.PointerEvent) => {
        if (ev.pointerId !== pointer) return;
        last = step(start, ev.clientX - fromX, ev.clientY - fromY);
        setPlaced(last);
      };
      const end = () => {
        endDrag.current = null;
        handle.removeEventListener("pointermove", move);
        handle.removeEventListener("pointerup", end);
        handle.removeEventListener("pointercancel", end);
        handle.removeEventListener("lostpointercapture", end);
        document.body.style.removeProperty("cursor");
        if (last) done?.(last.frame);
      };
      endDrag.current = end;
      handle.addEventListener("pointermove", move);
      handle.addEventListener("pointerup", end);
      handle.addEventListener("pointercancel", end);
      handle.addEventListener("lostpointercapture", end);
      document.body.style.cursor = cursor;
    },
    [],
  );

  const canMove = movable && floating;
  const canExpand = expandable && !phone;
  const tall = placed?.tall ?? sized.height !== undefined;
  const startMove = useCallback(
    (e: PointerEvent<HTMLElement>) => {
      if (!canMove || !isBare(e)) return;
      drag(e, "move", (start, dx, dy) => ({ frame: moveFrame(start, dx, dy, limits()), tall }));
    },
    [canMove, drag, limits, tall],
  );
  const startResize = (edge: WindowEdge, cursor: string) => (e: PointerEvent<HTMLElement>) => {
    const wide = edge.includes("w") || edge.includes("e");
    const high = edge.includes("n") || edge.includes("s");
    drag(
      e,
      cursor,
      (start, dx, dy) => ({ frame: resizeFrame(start, edge, dx, dy, limits()), tall: tall || high }),
      // Only the side the user pulled: a height they did not choose stays that of the content.
      ({ width, height }) =>
        saved.save({
          ...(wide ? { width: Math.round(width) } : {}),
          ...(high ? { height: Math.round(height) } : {}),
        }),
    );
  };
  /** Back to its own size, in the middle. */
  const resetSize = () => {
    setPlaced(null);
    setSized({});
    saved.save({ width: undefined, height: undefined });
  };
  const toggleFull = useCallback(() => {
    const next = !full;
    setFull(next);
    saved.save({ full: next === defaultFullScreen ? undefined : next });
  }, [full, defaultFullScreen, saved]);

  const state = useMemo<WindowContext>(
    () => ({
      variant,
      full: full && !phone,
      movable: canMove,
      expandable: canExpand,
      busy,
      toggleFull,
      startMove,
      pull: phone ? pull : null,
      setDescribed,
    }),
    [variant, full, phone, canMove, canExpand, busy, toggleFull, startMove, pull],
  );

  // No larger than the screen it opens on now, which may be another one than the size was chosen on.
  const own: CSSProperties | undefined =
    floating && !placed
      ? {
          ...(sized.width
            ? {
                width: `min(${Math.max(sized.width, minWidth)}px, calc(100% - ${2 * gap}px))`,
                maxWidth: "none",
              }
            : {}),
          ...(sized.height
            ? { height: Math.max(sized.height, minHeight), maxHeight: `calc(100dvh - ${2 * gap}px)` }
            : {}),
        }
      : undefined;
  const place: CSSProperties | undefined =
    floating && placed
      ? {
          left: placed.frame.x,
          top: placed.frame.y,
          right: "auto",
          bottom: "auto",
          margin: 0,
          width: placed.frame.width,
          height: placed.tall ? placed.frame.height : undefined,
          maxWidth: "none",
          maxHeight: `calc(100dvh - ${2 * gap}px)`,
          // The dialog eases its place for the on-screen keyboard; under the pointer it must not lag.
          transition: "none",
        }
      : undefined;

  return (
    <Dialog open={open} onOpenChange={(next) => (next || !busy ? onOpenChange(next) : undefined)}>
      <DialogPrimitive.Portal container={container}>
        <DialogPrimitive.Overlay
          ref={backdrop}
          data-slot="window-dialog-overlay"
          className={cn(
            "fixed inset-0 z-50 bg-(--surface-overlay)",
            // As long as the window: the page gets its scrollbar back when it ends, which would move a window that still fades.
            phone
              ? "kentos-backdrop"
              : "duration-200 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0",
          )}
        />
        <DialogPrimitive.Content
          ref={setRoot}
          data-slot="window-dialog"
          data-variant={variant}
          data-full-screen={full && !phone ? "" : undefined}
          // It has a height of its own, which its content fills.
          data-tall={!phone && (full || tall) ? "" : undefined}
          style={{ ...style, ...own, ...place }}
          className={cn(
            // No border of its own: a light one would draw a line around a dark header. A thin shade parts it from the page.
            "fixed z-50 flex flex-col shadow-(--shadow-xl) outline-none ring-1 ring-black/10 dark:ring-white/10",
            phone &&
              "kentos-sheet inset-x-0 bottom-0 max-h-[92svh] rounded-t-2xl [--window-safe:env(safe-area-inset-bottom)] data-[keyboard]:bottom-(--kb-inset) data-[keyboard]:max-h-[calc(var(--vv-h)_-_0.75rem)] data-[keyboard]:[--window-safe:0px]",
            // Centred by its margins: half a pixel, which a transform leaves behind, blurs the edges.
            !phone &&
              // As near to the edges as when it is held in its place: one as tall as the screen would grow at the first press.
              "inset-0 m-auto h-fit max-h-[calc(100dvh-1rem)] w-[calc(100%-1rem)] rounded-xl transition-[top,max-height] duration-200 data-[keyboard]:max-h-[calc(var(--vv-h)_-_1rem)] data-[state=closed]:animate-out data-[state=open]:animate-in data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95",
            // Centred above the on-screen keyboard of a tablet.
            !phone && !full && "data-[keyboard]:top-(--vv-top) data-[keyboard]:bottom-(--kb-inset)",
            !phone && !full && sizes[size],
            // Above the on-screen keyboard of a tablet, whatever its size and wherever it was moved to.
            floating && (placed || sized.height) && "data-[keyboard]:max-h-[calc(var(--vv-h)-1rem)]!",
            floating && placed && "data-[keyboard]:top-[calc(var(--vv-top)+0.5rem)]!",
            className,
            !phone &&
              full &&
              "inset-2 h-auto max-h-none w-auto max-w-none transition-none data-[keyboard]:top-2 data-[keyboard]:bottom-[calc(var(--kb-inset)+0.5rem)] data-[keyboard]:max-h-none",
          )}
          {...(described ? {} : { "aria-describedby": undefined })}
          {...props}
          onPointerDownCapture={(e) => {
            props.onPointerDownCapture?.(e);
            // A finger may bring the on-screen keyboard, above which a window finds its own place.
            if (floating && !placed && e.pointerType === "mouse")
              setPlaced({ frame: frameOf(e.currentTarget), tall });
          }}
          onCloseAutoFocus={(e) => {
            onCloseAutoFocus?.(e);
            focus.giveBack(e);
          }}
          onOpenAutoFocus={(e) => {
            onOpenAutoFocus?.(e);
            // Touch screens: the window itself takes the focus, so the keyboard stays closed.
            focusSheetOnTouch(e, root.current);
            if (e.defaultPrevented) return;
            // The first field, not the buttons of the header before it.
            const first = root.current?.querySelector<HTMLElement>(
              `:is([data-slot=window-dialog-aside],[data-slot=window-dialog-body]) :is(${fields})`,
            );
            e.preventDefault();
            // A window that only shows something takes the focus itself: a ring around a button of its header would say
            // that this one is meant.
            (first ?? root.current)?.focus({ preventScroll: true });
          }}
          onSubmit={stopSubmitAtEdge(onSubmit)}
          onInteractOutside={keepOpenOnToast((e) => {
            onInteractOutside?.(e);
            if (!dismissOnOutside) e.preventDefault();
          })}
        >
          <FocusOrigin remember={focus.remember} />
          <WindowState.Provider value={state}>
            <WindowPanel.Provider value={panel}>
              <div
                className={cn(
                  "@container/window flex min-h-0 flex-1 flex-col overflow-hidden",
                  // The sheet of a phone cuts its corners itself (`contain: paint`). A second cut would thin their edge.
                  !phone && "rounded-[inherit]",
                  // The card ends behind the header and the footer, which paint the round corners alone: two layers there
                  // would harden the edge, and a light card would show around a dark header.
                  "bg-[linear-gradient(var(--card),var(--card))] bg-no-repeat [--window-foot:0px] [--window-head:0px] [background-position:0_var(--window-head)] [background-size:100%_calc(100%-var(--window-head)-var(--window-foot))]",
                  "has-[[data-slot=window-dialog-footer]]:[--window-foot:2rem] has-[[data-slot=window-dialog-header]]:[--window-head:2rem]",
                  // Without a footer the body keeps clear of the home bar of the phone.
                  "not-has-[[data-slot=window-dialog-footer]]:pb-(--window-safe,0px)",
                  headerSurfaces[variant],
                )}
              >
                {phone ? (
                  <div
                    data-slot="window-dialog-grab"
                    {...pull}
                    className={cn(
                      "relative z-10 flex shrink-0 cursor-grab touch-none select-none justify-center pt-2 pb-0.5 active:cursor-grabbing",
                      headers[variant],
                    )}
                  >
                    <div aria-hidden className="h-1 w-9 rounded-full bg-current opacity-30" />
                  </div>
                ) : null}
                {children}
              </div>
            </WindowPanel.Provider>
            {resizable && floating
              ? edges.map(({ edge, cursor, place }) => (
                  <div
                    key={edge}
                    aria-hidden
                    data-slot="window-dialog-edge"
                    data-edge={edge}
                    onPointerDown={startResize(edge, `${cursor}-resize`)}
                    onDoubleClick={resetSize}
                    // Outside the window by most of their width, so they never cover a scrollbar.
                    className={cn("absolute z-10 touch-none", place)}
                    style={{ cursor: `${cursor}-resize` }}
                  />
                ))
              : null}
          </WindowState.Provider>
          <DialogPrimitive.Close ref={closer} tabIndex={-1} aria-hidden className="hidden" />
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </Dialog>
  );
}

const edges: { edge: WindowEdge; cursor: string; place: string }[] = [
  { edge: "n", cursor: "ns", place: "inset-x-3 -top-1.5 h-2 pointer-coarse:-top-3 pointer-coarse:h-4" },
  { edge: "s", cursor: "ns", place: "inset-x-3 -bottom-1.5 h-2 pointer-coarse:-bottom-3 pointer-coarse:h-4" },
  { edge: "w", cursor: "ew", place: "inset-y-3 -left-1.5 w-2 pointer-coarse:-left-3 pointer-coarse:w-4" },
  { edge: "e", cursor: "ew", place: "inset-y-3 -right-1.5 w-2 pointer-coarse:-right-3 pointer-coarse:w-4" },
  {
    edge: "nw",
    cursor: "nwse",
    place: "-top-1.5 -left-1.5 size-4 pointer-coarse:-top-3 pointer-coarse:-left-3 pointer-coarse:size-6",
  },
  {
    edge: "ne",
    cursor: "nesw",
    place: "-top-1.5 -right-1.5 size-4 pointer-coarse:-top-3 pointer-coarse:-right-3 pointer-coarse:size-6",
  },
  {
    edge: "sw",
    cursor: "nesw",
    place:
      "-bottom-1.5 -left-1.5 size-4 pointer-coarse:-bottom-3 pointer-coarse:-left-3 pointer-coarse:size-6",
  },
  {
    edge: "se",
    cursor: "nwse",
    place:
      "-right-1.5 -bottom-1.5 size-4 pointer-coarse:-right-3 pointer-coarse:-bottom-3 pointer-coarse:size-6",
  },
];

/** The number of the step where somebody is, on a disc of the colour of the text around it. */
const stepNumber: Readonly<Record<WindowDialogVariant, string>> = {
  neutral: "text-(--surface-card)",
  brand: "text-(--brand-bg)",
  info: "text-(--surface-card)",
  success: "text-(--surface-card)",
  warning: "text-(--surface-card)",
  danger: "text-(--surface-card)",
};

const headerStep = "flex h-(--control-h-sm) items-center gap-1.5 rounded-md px-1.5 text-sm";

/** The steps in the header: those that are done with a check mark, the present one on a full disc, and those that come. */
function HeaderSteps({
  steps,
  step,
  onStepChange,
  busy,
  variant,
}: {
  steps: readonly string[];
  step: number;
  onStepChange?: (step: number) => void;
  busy: boolean;
  variant: WindowDialogVariant;
}) {
  const say = useKitWords();
  return (
    <ol
      data-slot="window-dialog-steps"
      aria-label={say("Adımlar")}
      className="hidden shrink-0 items-center @3xl/window:flex"
    >
      {steps.map((name, at) => {
        const done = at < step;
        const present = at === step;
        const words = (
          <>
            <span
              aria-hidden
              className={cn(
                "grid size-5 shrink-0 place-items-center rounded-full border font-semibold text-2xs leading-none tabular",
                done && "border-transparent bg-current/20",
                // A high contrast theme fills nothing by itself, and only this disc is full.
                present
                  ? "border-current bg-current forced-color-adjust-none forced-colors:border-[CanvasText] forced-colors:bg-[CanvasText]"
                  : !done && "border-current/60",
              )}
            >
              {done ? (
                <CheckIcon className="size-3" strokeWidth={3} />
              ) : (
                <span
                  className={present ? cn(stepNumber[variant], "forced-colors:text-[Canvas]") : undefined}
                >
                  {at + 1}
                </span>
              )}
            </span>
            {name}
            {done ? <span className="sr-only"> ({say("tamamlandı")})</span> : null}
          </>
        );
        return (
          <li key={name} aria-current={present ? "step" : undefined} className="flex items-center">
            {at > 0 ? (
              <span
                aria-hidden
                className={cn("mx-1 h-px w-5", at <= step ? "bg-current/70" : "bg-current/35")}
              />
            ) : null}
            {done && onStepChange ? (
              <button
                type="button"
                disabled={busy}
                title={say("Bu adıma dön")}
                onClick={() => onStepChange(at)}
                className={cn(
                  headerStep,
                  "touch-area relative cursor-pointer font-medium outline-none transition-colors duration-(--duration-fast) hover:bg-current/12 focus-visible:shadow-(--focus-shadow) active:bg-current/20 disabled:cursor-default",
                )}
              >
                {words}
              </button>
            ) : (
              <span
                className={cn(headerStep, present ? "font-semibold" : done ? "font-medium" : "opacity-80")}
              >
                {words}
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}

const EveryWindow = createContext<ReactNode>(null);

/**
 * Gives every window inside it a few small buttons before those of its own, such as one that sends a message about what
 * stands in the window: `value` is one `WindowDialogAction` or several.
 */
export const WindowDialogActions = EveryWindow.Provider;

/** A small button in the header of a window, in the colours of the header: for its `actions` and for `WindowDialogActions`. */
export function WindowDialogAction({
  icon: Icon,
  label,
  className,
  ...props
}: Omit<ComponentProps<typeof Button>, "children" | "variant" | "size" | "title"> & {
  icon: LucideIcon;
  /** What it does, also in the tooltip. */
  label: string;
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      aria-label={label}
      title={label}
      className={cn("text-current hover:bg-current/12 hover:text-current active:bg-current/20", className)}
      {...props}
    >
      <Icon aria-hidden />
    </Button>
  );
}

/** The header of the window: one low row with its icon, its title, the full screen button and the close button. */
export function WindowDialogHeader({
  icon: Icon,
  title,
  description,
  steps,
  step = 0,
  onStepChange,
  actions,
  fullScreenLabel: ownFullScreenLabel,
  exitFullScreenLabel: ownExitFullScreenLabel,
  closeLabel: ownCloseLabel,
  className,
  ...props
}: Omit<ComponentProps<"div">, "title" | "children"> & {
  icon?: LucideIcon;
  title: ReactNode;
  /** A few words after the title on the same line, such as the name of the record. */
  description?: ReactNode;
  /** What the steps are called through which the window leads: one or two words each. A narrow one has only "2/3" after its title. */
  steps?: readonly string[];
  /** Which of them it is now, from 0 on. */
  step?: number;
  /** Makes those that are done buttons, which lead back to them. */
  onStepChange?: (step: number) => void;
  /** Small buttons before the full screen button. */
  actions?: ReactNode;
  fullScreenLabel?: string;
  exitFullScreenLabel?: string;
  closeLabel?: string;
}) {
  const say = useKitWords();
  const fullScreenLabel = ownFullScreenLabel ?? say("Tam ekran");
  const exitFullScreenLabel = ownExitFullScreenLabel ?? say("Tam ekrandan çık");
  const closeLabel = ownCloseLabel ?? say("Kapat");
  const state = useWindow("WindowDialogHeader");
  const { setDescribed, full } = state;
  const described = Boolean(description) || steps !== undefined;
  useLayoutEffect(() => {
    setDescribed(described);
    return () => setDescribed(false);
  }, [described, setDescribed]);
  const { pull } = state;
  const everywhere = useContext(EveryWindow);
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: a pointer shortcut; the full screen button does the same.
    <div
      data-slot="window-dialog-header"
      {...(pull
        ? {
            ...pull,
            onPointerDown: (e) => (isBare(e) ? pull.onPointerDown(e) : undefined),
          }
        : { onPointerDown: state.startMove })}
      onDoubleClick={(e) => {
        if (state.expandable && isBare(e)) state.toggleFull();
      }}
      className={cn(
        // The icon and the title begin where the fields below them do.
        "flex min-h-11 shrink-0 select-none items-center gap-2.5 border-b bg-(--window-under,transparent) py-0.5 pr-2 pl-4 [background-image:linear-gradient(var(--window-header),var(--window-header))] sm:pl-5",
        state.movable && "cursor-move touch-none",
        // One surface with the handle, which lies on its top: where two parts of one colour meet between two pixels, the
        // light card behind them shows as a thin line.
        pull && "-mt-3.5 min-h-14.5 touch-none pt-4",
        headers[state.variant],
        className,
      )}
      {...props}
    >
      {Icon ? <Icon aria-hidden className="size-4.5 shrink-0 opacity-80" /> : null}
      {/* One line: the title first, 2px larger than the text of the fields, on a phone too, then as much of the
          description as fits. A description of which only a letter or two would show ("P…") wraps to a line of no
          height, which is cut off, so it is only read out. The ellipsis, which a flex box never draws, says that this
          cut is meant. A phone gives both of them two lines where they need them, because the end of a name often tells
          two records apart: there a description that does not fit beside the title stands below it. */}
      <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2.5 overflow-clip text-ellipsis">
        <DialogTitle className="max-w-full shrink-0 font-semibold text-current text-lg leading-snug tracking-tight max-md:line-clamp-2 max-md:break-words md:truncate md:text-base">
          {title}
        </DialogTitle>
        {described ? (
          <DialogDescription
            className={cn(
              "min-w-0 text-sm leading-snug",
              // The number of the step needs less room than words do.
              steps ? "h-0 flex-1 basis-8" : "max-md:max-w-full max-md:pb-1 md:h-0 md:flex-1 md:basis-12",
              state.variant === "neutral" ? "text-muted-foreground" : "text-current opacity-85",
            )}
          >
            <span
              className={cn(
                "relative block",
                steps ? "truncate" : "max-md:line-clamp-2 max-md:break-words md:truncate",
              )}
            >
              {steps ? (
                <>
                  <span className="sr-only">
                    {say("Adım {0}/{1}: {2}", step + 1, steps.length, steps[step] ?? "")}
                  </span>
                  <span aria-hidden className="tabular @3xl/window:hidden">
                    {`${step + 1}/${steps.length}`}
                  </span>
                </>
              ) : null}
              {steps && description ? (
                // Beside the number of the step a phone has no room for it.
                <span className="@max-lg/window:sr-only">
                  <span aria-hidden className="@3xl/window:hidden">
                    {" · "}
                  </span>
                  {description}
                </span>
              ) : (
                description
              )}
            </span>
          </DialogDescription>
        ) : null}
      </div>
      {steps ? (
        <HeaderSteps
          steps={steps}
          step={step}
          onStepChange={onStepChange}
          busy={state.busy}
          variant={state.variant}
        />
      ) : null}
      <div className="flex shrink-0 items-center gap-0.5">
        {actions}
        {everywhere}
        {state.expandable ? (
          <WindowDialogAction
            icon={full ? Minimize2Icon : Maximize2Icon}
            label={full ? exitFullScreenLabel : fullScreenLabel}
            aria-pressed={full}
            onClick={state.toggleFull}
          />
        ) : null}
        <DialogClose asChild>
          <WindowDialogAction icon={XIcon} label={closeLabel} disabled={state.busy} />
        </DialogClose>
      </div>
    </div>
  );
}

/**
 * A form around the header, the body and the footer of the window, so a button of the footer submits it. After a submit
 * it goes to the first field with an error, also in a closed tab of `FormTabs`.
 */
export function WindowDialogForm({
  focusErrors = true,
  className,
  onSubmit,
  onInput,
  ref,
  ...props
}: ComponentProps<"form"> & {
  /** Goes to the first error after a submit (default true). */
  focusErrors?: boolean;
}) {
  const root = useRef<HTMLFormElement | null>(null);
  const { id, state, submitted, typed } = useFormState(root, { focusErrors });
  return (
    <FormLayoutContext.Provider value={state}>
      <form
        ref={(form) => {
          root.current = form;
          if (typeof ref === "function") return ref(form);
          if (ref) ref.current = form;
        }}
        data-slot="window-dialog-form"
        data-form={id}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit?.(event);
          submitted();
        }}
        onInput={(event) => {
          typed();
          onInput?.(event);
        }}
        className={cn("flex min-h-0 flex-1 flex-col", className)}
        {...props}
      />
    </FormLayoutContext.Provider>
  );
}

/** The space at the edges of what scrolls in the window, with the room of its scroll bar in that at the right. */
const bleed =
  "[--form-bleed-end:max(0px,var(--form-bleed)-var(--scrollbar-w,0px))] [--form-bleed-top:1rem] [--form-bleed:1rem] sm:[--form-bleed:1.25rem]";

/**
 * The middle of a window that has a `WindowDialogAside` beside its body, in this order. Both are as high as it is, and each
 * scrolls by itself.
 */
export function WindowDialogMain({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="window-dialog-main"
      className={cn("flex min-h-0 flex-1 flex-col @4xl/window:flex-row", className)}
      {...props}
    />
  );
}

/**
 * The column at the start of the middle of a window: what the work is about, and the tools for what the body beside it shows.
 * It stays while the body goes on from step to step. In a window with too little room for both it lies above the body, and
 * `useWindowIsNarrow` tells the application, which can put its content elsewhere.
 */
export function WindowDialogAside({
  controls,
  className,
  children,
  ...props
}: ComponentProps<"aside"> & {
  /** What stays at its top while the rest scrolls, such as buttons. */
  controls?: ReactNode;
}) {
  return (
    <aside
      data-slot="window-dialog-aside"
      className={cn(
        bleed,
        // One frame with the footer, around the body where the work is.
        "flex min-h-0 shrink-0 flex-col border-b bg-(--surface-muted) [--form-surface:var(--surface-muted)] @max-4xl/window:max-h-1/2 @4xl/window:w-88 @4xl/window:border-r @4xl/window:border-b-0",
        className,
      )}
      {...props}
    >
      {controls ? (
        <div
          data-slot="window-dialog-aside-controls"
          className="shrink-0 px-(--form-bleed) pt-(--form-bleed-top)"
        >
          {controls}
        </div>
      ) : null}
      <div className="relative flex min-h-0 flex-1 flex-col gap-(--section-gap) overflow-y-auto overscroll-contain py-(--form-bleed-top) pr-(--form-bleed-end) pl-(--form-bleed) [scrollbar-gutter:stable]">
        {children}
      </div>
    </aside>
  );
}

/** The scrolling middle of the window. Its fields follow the width of the window with `@md/window:` classes. */
export function WindowDialogBody({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="window-dialog-body"
      className={cn(
        bleed,
        // A frame that scrolls by itself: what sticks to the bars of the page sticks to its own edges.
        "relative min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain py-(--form-bleed-top) pr-(--form-bleed-end) pl-(--form-bleed) [--form-surface:var(--card)] [--inspector-h:var(--control-h-md)] [--inspector-r:var(--radius-md)] [--shell-top:0px]",
        // The lower edge lies below the space at the end, or the rows of a table would show under the bar of those that
        // are checked. A body without that space ends where its content does, and the window keeps clear of the home bar.
        "[--page-safe-bottom:0px] [--shell-bottom:calc(var(--form-bleed-top)*-1)] [&.p-0]:[--shell-bottom:0px]",
        // The scroll bar stands in the space at the right, which is there without one too: no field moves when an error
        // or another part makes the content longer.
        "[scrollbar-gutter:stable]",
        // Its tabs stand still, and each of their parts scrolls by itself (FormTabs).
        "has-[>[data-slot=form-tabs]]:flex has-[>[data-slot=form-tabs]]:flex-col has-[>[data-slot=form-tabs]]:overflow-hidden has-[>[data-slot=form-tabs]:last-child]:pb-0 has-[>[data-slot=form-tabs]]:[--form-bleed-end:var(--form-bleed)] has-[>[data-slot=form-tabs]]:[scrollbar-gutter:auto]",
        className,
      )}
      {...props}
    />
  );
}

/**
 * The buttons of the window, which stay at its bottom; `status`, a few words such as a count, stands at the start, and
 * on a phone above the buttons.
 */
export function WindowDialogFooter({
  status,
  className,
  children,
  ...props
}: ComponentProps<"div"> & { status?: ReactNode }) {
  return (
    <div
      data-slot="window-dialog-footer"
      className={cn(
        // Down to the edge of a phone's screen, with its buttons above the home bar. They share it from a basis that is
        // wider than the padding of a button, which the box of a `DisabledReason` has not: equal parts for both.
        "flex shrink-0 items-center gap-2 border-t bg-(--surface-muted) px-4 pt-3 pb-[max(0.75rem,var(--window-safe,0px))] max-sm:flex-wrap sm:px-5 max-sm:[&>:is(button,[data-slot=disabled-reason])]:flex-[1_1_3rem]",
        className,
      )}
      {...props}
    >
      {status ? (
        <div className="min-w-0 flex-1 text-muted-foreground text-sm max-sm:basis-full">{status}</div>
      ) : null}
      {status ? null : <span aria-hidden className="flex-1 max-sm:hidden" />}
      {children}
    </div>
  );
}
