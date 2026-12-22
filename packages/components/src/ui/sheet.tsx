import { FocusOrigin, useFocusReturn } from "../lib/focus-return";
import { useKitWords } from "../lib/words";
import * as React from "react"
import { usePortalContainer } from "../lib/fullscreen"
import { keepOpenOnToast, stopSubmitAtEdge } from "../lib/layers"
import { followVisualViewport } from "../lib/sheet-viewport"
import { attachSwipeDismiss } from "../lib/swipe-dismiss"
import { cn } from "../lib/utils"
import { XIcon } from "lucide-react"
import { Dialog as SheetPrimitive } from "radix-ui"

function Sheet({ ...props }: React.ComponentProps<typeof SheetPrimitive.Root>) {
  return <SheetPrimitive.Root data-slot="sheet" {...props} />
}

function SheetTrigger({
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Trigger>) {
  return <SheetPrimitive.Trigger data-slot="sheet-trigger" {...props} />
}

function SheetClose({
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Close>) {
  return <SheetPrimitive.Close data-slot="sheet-close" {...props} />
}

function SheetPortal({
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Portal>) {
  const container = usePortalContainer()
  return <SheetPrimitive.Portal container={container} data-slot="sheet-portal" {...props} />
}

function SheetOverlay({
  className,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Overlay>) {
  return (
    <SheetPrimitive.Overlay
      data-slot="sheet-overlay"
      className={cn(
        // Fades on the same curve and duration as the panel, so the dimming
        // and the slide read as one movement.
        "fixed inset-0 z-50 bg-(--surface-overlay) will-change-[opacity] data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0",
        "data-[state=open]:duration-(--duration-sheet) data-[state=open]:ease-(--ease-sheet) data-[state=closed]:duration-[calc(var(--duration-sheet)*0.65)] data-[state=closed]:ease-(--ease-out)",
        className
      )}
      {...props}
    />
  )
}

function SheetContent({
  className,
  children,
  side = "right",
  showCloseButton = true,
  swipeToClose = true,
  ref,
  onSubmit,
  onInteractOutside,
  onCloseAutoFocus,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Content> & {
  side?: "top" | "right" | "bottom" | "left"
  showCloseButton?: boolean
  /** Side sheets close with a swipe towards their edge on touch screens. */
  swipeToClose?: boolean
}) {
  const focus = useFocusReturn();
  const say = useKitWords();
  const overlay = React.useRef<HTMLDivElement | null>(null)
  const closer = React.useRef<HTMLButtonElement | null>(null)
  const detachPanel = React.useRef<(() => void) | null>(null)
  const swipeSide = swipeToClose && (side === "left" || side === "right") ? side : null

  const setPanel = React.useCallback(
    (el: HTMLDivElement | null) => {
      detachPanel.current?.()
      detachPanel.current = null
      if (typeof ref === "function") ref(el)
      else if (ref) ref.current = el
      if (el && swipeSide)
        detachPanel.current = attachSwipeDismiss(el, {
          side: swipeSide,
          overlay: () => overlay.current,
          onDismiss: () => closer.current?.click(),
        })
      // A bottom sheet stays above the on-screen keyboard (lib/sheet-viewport).
      else if (el && side === "bottom") detachPanel.current = followVisualViewport(el)
    },
    [ref, swipeSide, side]
  )

  return (
    <SheetPortal>
      <SheetOverlay ref={overlay} />
      <SheetPrimitive.Content
        ref={setPanel}
        data-slot="sheet-content"
        onCloseAutoFocus={(e) => {
          onCloseAutoFocus?.(e)
          focus.giveBack(e)
        }}
        onSubmit={stopSubmitAtEdge(onSubmit)}
        onInteractOutside={keepOpenOnToast(onInteractOutside)}
        className={cn(
          // Opens with the long decelerating glide of native sheets (fast
          // start, soft landing) and closes quicker. Only transform animates,
          // which gives it a compositor layer meanwhile, so heavy content does
          // not stutter. The layer is kept (will-change) only for fingers, which
          // drag it: Chrome draws text without sharp edges in such a layer on
          // a screen at 100 %.
          "fixed z-50 flex flex-col gap-(--section-gap) bg-card shadow-(--shadow-xl) pointer-coarse:will-change-transform data-[state=closed]:animate-out data-[state=open]:animate-in",
          "data-[state=open]:duration-(--duration-sheet) data-[state=open]:ease-(--ease-sheet) data-[state=closed]:duration-[calc(var(--duration-sheet)*0.65)] data-[state=closed]:ease-(--ease-out)",
          side === "right" &&
            "inset-y-0 right-0 h-full w-3/4 touch-pan-y border-l data-[state=closed]:slide-out-to-right data-[state=open]:slide-in-from-right sm:max-w-sm",
          side === "left" &&
            "inset-y-0 left-0 h-full w-3/4 touch-pan-y border-r data-[state=closed]:slide-out-to-left data-[state=open]:slide-in-from-left sm:max-w-sm",
          side === "top" &&
            "inset-x-0 top-0 h-auto max-h-[92svh] overflow-y-auto overscroll-contain border-b pt-[env(safe-area-inset-top)] data-[state=closed]:slide-out-to-top data-[state=open]:slide-in-from-top",
          side === "bottom" &&
            "inset-x-0 bottom-0 h-auto max-h-[92svh] overflow-y-auto overscroll-contain border-t pb-[env(safe-area-inset-bottom)] data-[keyboard]:bottom-(--kb-inset) data-[keyboard]:max-h-[calc(var(--vv-h)_-_0.75rem)] data-[keyboard]:pb-0 data-[state=closed]:slide-out-to-bottom data-[state=open]:slide-in-from-bottom",
          className
        )}
        {...props}
      >
        <FocusOrigin remember={focus.remember} />
        {children}
        {swipeSide ? (
          <SheetPrimitive.Close ref={closer} tabIndex={-1} aria-hidden className="hidden" />
        ) : null}
        {showCloseButton && (
          <SheetPrimitive.Close className="absolute top-4 right-4 rounded-xs opacity-70 after:absolute after:-inset-3 ring-offset-background transition-opacity hover:opacity-100 focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:outline-hidden disabled:pointer-events-none data-[state=open]:bg-secondary">
            <XIcon className="size-4" />
            <span className="sr-only">{say("Kapat")}</span>
          </SheetPrimitive.Close>
        )}
      </SheetPrimitive.Content>
    </SheetPortal>
  )
}

function SheetHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sheet-header"
      className={cn("flex flex-col gap-1.5 p-(--panel-p)", className)}
      {...props}
    />
  )
}

function SheetFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sheet-footer"
      className={cn("mt-auto flex flex-col gap-2 p-(--panel-p)", className)}
      {...props}
    />
  )
}

function SheetTitle({
  className,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Title>) {
  return (
    <SheetPrimitive.Title
      data-slot="sheet-title"
      className={cn("font-semibold text-foreground", className)}
      {...props}
    />
  )
}

function SheetDescription({
  className,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Description>) {
  return (
    <SheetPrimitive.Description
      data-slot="sheet-description"
      className={cn("text-sm text-muted-foreground", className)}
      {...props}
    />
  )
}

export {
  Sheet,
  SheetTrigger,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetFooter,
  SheetTitle,
  SheetDescription,
}
