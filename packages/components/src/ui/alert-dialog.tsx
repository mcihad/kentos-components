import * as React from "react"
import { AlertDialog as AlertDialogPrimitive } from "radix-ui"
import { FocusOrigin, useFocusReturn } from "../lib/focus-return"
import { usePortalContainer } from "../lib/fullscreen"
import { stopSubmitAtEdge } from "../lib/layers"
import { followVisualViewport } from "../lib/sheet-viewport"
import { cn } from "../lib/utils"
import { buttonVariants } from "./button"

// Alert dialogs ask for a decision: they trap focus, close only through
// their buttons or Escape, never through a click outside.

function AlertDialog({ ...props }: React.ComponentProps<typeof AlertDialogPrimitive.Root>) {
  return <AlertDialogPrimitive.Root data-slot="alert-dialog" {...props} />
}

function AlertDialogTrigger({ ...props }: React.ComponentProps<typeof AlertDialogPrimitive.Trigger>) {
  return <AlertDialogPrimitive.Trigger data-slot="alert-dialog-trigger" {...props} />
}

function AlertDialogPortal({ ...props }: React.ComponentProps<typeof AlertDialogPrimitive.Portal>) {
  const container = usePortalContainer()
  return <AlertDialogPrimitive.Portal container={container} data-slot="alert-dialog-portal" {...props} />
}

function AlertDialogOverlay({
  className,
  ...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Overlay>) {
  return (
    <AlertDialogPrimitive.Overlay
      data-slot="alert-dialog-overlay"
      className={cn(
        // Same duration as the content: the scroll lock is released when
        // the overlay unmounts, and releasing it while the content is still
        // fading shifts the centred content by the scrollbar width.
        "fixed inset-0 z-50 bg-(--surface-overlay) duration-200 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0",
        className
      )}
      {...props}
    />
  )
}

/**
 * The panel of an alert dialog. The focus goes to its cancel button; in one
 * that has none, to the panel, where a key that was meant for the page does
 * nothing: give `autoFocus` to a button that such a key may press. The focus
 * goes back to where it was when the dialog closes, also when no trigger
 * opened it.
 */
function AlertDialogContent({
  className,
  children,
  ref,
  onOpenAutoFocus,
  onCloseAutoFocus,
  onSubmit,
  ...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Content>) {
  const focus = useFocusReturn()
  const panel = React.useRef<HTMLDivElement | null>(null)
  const stopFollowing = React.useRef<(() => void) | null>(null)
  const setPanel = React.useCallback(
    (el: HTMLDivElement | null) => {
      stopFollowing.current?.()
      stopFollowing.current = null
      panel.current = el
      if (el) stopFollowing.current = followVisualViewport(el)
      if (typeof ref === "function") ref(el)
      else if (ref) ref.current = el
    },
    [ref]
  )
  return (
    <AlertDialogPortal>
      <AlertDialogOverlay />
      <AlertDialogPrimitive.Content
        ref={setPanel}
        data-slot="alert-dialog-content"
        onOpenAutoFocus={(e) => {
          onOpenAutoFocus?.(e)
          const el = panel.current
          // Radix looks for the cancel button alone, and left the focus on the page behind a dialog without one.
          if (e.defaultPrevented || !el || el.querySelector("[data-slot=alert-dialog-cancel]")) return
          e.preventDefault()
          el.focus({ preventScroll: true })
        }}
        onCloseAutoFocus={(e) => {
          onCloseAutoFocus?.(e)
          focus.giveBack(e)
        }}
        onSubmit={stopSubmitAtEdge(onSubmit)}
        className={cn(
          "fixed top-[50%] left-[50%] z-50 grid max-h-[calc(100dvh-2rem)] w-full max-w-[calc(100%-2rem)] translate-x-[-50%] translate-y-[-50%] gap-(--section-gap) overflow-y-auto overscroll-contain rounded-xl border bg-card p-(--panel-p) shadow-(--shadow-xl) transition-[top,max-height] duration-200 outline-none data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 sm:max-w-md",
          // Centred in, and no taller than, what the keyboard leaves visible
          // (a confirm dialog may ask the user to type).
          "data-[keyboard]:top-[calc(var(--vv-top,0px)_+_var(--vv-h)/2)] data-[keyboard]:max-h-[calc(var(--vv-h)_-_1rem)]",
          className
        )}
        {...props}
      >
        <FocusOrigin remember={focus.remember} />
        {children}
      </AlertDialogPrimitive.Content>
    </AlertDialogPortal>
  )
}

function AlertDialogHeader({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="alert-dialog-header" className={cn("flex flex-col gap-1.5", className)} {...props} />
}

function AlertDialogFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-dialog-footer"
      className={cn("flex flex-col-reverse gap-2 sm:flex-row sm:justify-end", className)}
      {...props}
    />
  )
}

function AlertDialogTitle({ className, ...props }: React.ComponentProps<typeof AlertDialogPrimitive.Title>) {
  return (
    <AlertDialogPrimitive.Title
      data-slot="alert-dialog-title"
      className={cn("font-semibold text-lg text-strong leading-snug", className)}
      {...props}
    />
  )
}

function AlertDialogDescription({
  className,
  ...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Description>) {
  return (
    <AlertDialogPrimitive.Description
      data-slot="alert-dialog-description"
      className={cn("text-muted-foreground text-sm leading-relaxed", className)}
      {...props}
    />
  )
}

function AlertDialogAction({
  className,
  variant = "default",
  ...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Action> & {
  variant?: "default" | "destructive"
}) {
  return (
    <AlertDialogPrimitive.Action
      data-slot="alert-dialog-action"
      className={cn(buttonVariants({ variant }), className)}
      {...props}
    />
  )
}

function AlertDialogCancel({ className, ...props }: React.ComponentProps<typeof AlertDialogPrimitive.Cancel>) {
  return (
    <AlertDialogPrimitive.Cancel
      data-slot="alert-dialog-cancel"
      className={cn(buttonVariants({ variant: "outline" }), className)}
      {...props}
    />
  )
}

export {
  AlertDialog,
  AlertDialogPortal,
  AlertDialogOverlay,
  AlertDialogTrigger,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogFooter,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogAction,
  AlertDialogCancel,
}
