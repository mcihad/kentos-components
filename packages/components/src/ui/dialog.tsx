import { FocusOrigin, useFocusReturn } from "../lib/focus-return";
import { useKitWords } from "../lib/words";
import * as React from "react"
import { usePortalContainer } from "../lib/fullscreen"
import { keepOpenOnToast, stopSubmitAtEdge } from "../lib/layers"
import { focusSheetOnTouch, followVisualViewport } from "../lib/sheet-viewport"
import { cn } from "../lib/utils"
import { XIcon } from "lucide-react"
import { Dialog as DialogPrimitive } from "radix-ui"

import { Button } from "./button"

function Dialog({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Root>) {
  return <DialogPrimitive.Root data-slot="dialog" {...props} />
}

function DialogTrigger({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Trigger>) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />
}

function DialogPortal({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Portal>) {
  const container = usePortalContainer()
  return <DialogPrimitive.Portal container={container} data-slot="dialog-portal" {...props} />
}

function DialogClose({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Close>) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />
}

function DialogOverlay({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Overlay>) {
  return (
    <DialogPrimitive.Overlay
      data-slot="dialog-overlay"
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
 * A centred modal. It never grows past the screen: taller content scrolls
 * inside it (put the fields in a DialogBody to keep the header and footer in
 * place). While the on-screen keyboard is open it shrinks to the visible
 * area and stays centred in it (lib/sheet-viewport). On touch screens it
 * takes the focus itself instead of the first field, so the keyboard opens
 * when the user taps a field, not during the opening animation.
 */
function DialogContent({
  className,
  children,
  showCloseButton = true,
  ref,
  onOpenAutoFocus,
  onCloseAutoFocus,
  onSubmit,
  onInteractOutside,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Content> & {
  showCloseButton?: boolean
}) {
  const focus = useFocusReturn();
  const say = useKitWords();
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
    <DialogPortal data-slot="dialog-portal">
      <DialogOverlay />
      <DialogPrimitive.Content
        ref={setPanel}
        data-slot="dialog-content"
        onCloseAutoFocus={(e) => {
          onCloseAutoFocus?.(e)
          focus.giveBack(e)
        }}
        onOpenAutoFocus={(e) => {
          onOpenAutoFocus?.(e)
          focusSheetOnTouch(e, panel.current)
        }}
        onSubmit={stopSubmitAtEdge(onSubmit)}
        onInteractOutside={keepOpenOnToast(onInteractOutside)}
        className={cn(
          "fixed top-[50%] left-[50%] z-50 flex max-h-[calc(100dvh-2rem)] w-full max-w-[calc(100%-2rem)] translate-x-[-50%] translate-y-[-50%] flex-col gap-(--section-gap) overflow-y-auto overscroll-contain rounded-xl border bg-card p-(--panel-p) shadow-(--shadow-xl) transition-[top,max-height] duration-200 outline-none data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 sm:max-w-lg",
          // Centred in, and no taller than, what the keyboard leaves visible.
          "data-[keyboard]:top-[calc(var(--vv-top,0px)_+_var(--vv-h)/2)] data-[keyboard]:max-h-[calc(var(--vv-h)_-_1rem)]",
          className
        )}
        {...props}
      >
        <FocusOrigin remember={focus.remember} />
        {children}
        {showCloseButton && (
          <DialogPrimitive.Close
            data-slot="dialog-close"
            className="absolute top-4 right-4 rounded-xs opacity-70 after:absolute after:-inset-3 ring-offset-background transition-opacity hover:opacity-100 focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:outline-hidden disabled:pointer-events-none data-[state=open]:bg-accent data-[state=open]:text-muted-foreground [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4"
          >
            <XIcon />
            <span className="sr-only">{say("Kapat")}</span>
          </DialogPrimitive.Close>
        )}
      </DialogPrimitive.Content>
    </DialogPortal>
  )
}

function DialogHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-header"
      className={cn("flex shrink-0 flex-col gap-2 text-center sm:text-left", className)}
      {...props}
    />
  )
}

/**
 * The scrolling middle of a dialog (form fields, long text) between a header
 * and footer that stay in place. Without it the whole dialog scrolls.
 */
function DialogBody({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-body"
      // The negative margins move the scrollbar to the dialog's edge and
      // leave room for the fields' focus rings.
      className={cn("-mx-(--panel-p) -my-1 min-h-0 flex-1 overflow-y-auto overscroll-contain px-(--panel-p) py-1", className)}
      {...props}
    />
  )
}

function DialogFooter({
  className,
  showCloseButton = false,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  showCloseButton?: boolean
}) {
  const say = useKitWords();
  return (
    <div
      data-slot="dialog-footer"
      className={cn(
        "flex shrink-0 flex-col-reverse gap-2 sm:flex-row sm:justify-end",
        className
      )}
      {...props}
    >
      {children}
      {showCloseButton && (
        <DialogPrimitive.Close asChild>
          <Button variant="outline">{say("Kapat")}</Button>
        </DialogPrimitive.Close>
      )}
    </div>
  )
}

function DialogTitle({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Title>) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={cn("text-lg leading-snug font-semibold", className)}
      {...props}
    />
  )
}

function DialogDescription({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Description>) {
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={cn("text-sm text-muted-foreground", className)}
      {...props}
    />
  )
}

export {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
}
