import * as React from "react"
import { usePortalContainer } from "../lib/fullscreen"
import { cn } from "../lib/utils"
import { Tooltip as TooltipPrimitive } from "radix-ui"

function TooltipProvider({
  delayDuration = 0,
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Provider>) {
  return (
    <TooltipPrimitive.Provider
      data-slot="tooltip-provider"
      delayDuration={delayDuration}
      {...props}
    />
  )
}

// Set by a Tooltip with openOnTap: how its trigger opens it on touch screens.
const TapContext = React.createContext<{
  isOpen: () => boolean
  open: () => void
} | null>(null)

/**
 * Radix tooltip. Tooltips open on hover and keyboard focus only, so they
 * never reach touch screens; with `openOnTap` a tap on the trigger opens it
 * and a tap elsewhere closes it. Use that for text that labels something
 * that is not a control (an avatar's name, a time's exact date); never on
 * buttons, whose tap is their action.
 */
function Tooltip({
  openOnTap = false,
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Root> & {
  /** On touch screens a tap on the trigger opens the tooltip. */
  openOnTap?: boolean
}) {
  const [uncontrolled, setUncontrolled] = React.useState(defaultOpen)
  const open = openProp ?? uncontrolled
  const openRef = React.useRef(open)
  openRef.current = open
  const setOpen = React.useCallback(
    (next: boolean) => {
      if (openProp === undefined) setUncontrolled(next)
      onOpenChange?.(next)
    },
    [openProp, onOpenChange]
  )
  const tap = React.useMemo(
    () => (openOnTap ? { isOpen: () => openRef.current, open: () => setOpen(true) } : null),
    [openOnTap, setOpen]
  )
  return (
    <TapContext.Provider value={tap}>
      <TooltipPrimitive.Root data-slot="tooltip" open={open} onOpenChange={setOpen} {...props} />
    </TapContext.Provider>
  )
}

function TooltipTrigger({
  onPointerDown,
  onFocus,
  onClick,
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Trigger>) {
  const tap = React.useContext(TapContext)
  // A touch tap that found the tooltip closed opens it; one that found it
  // open lets Radix close it (on pointer down) as usual.
  const opensOnTap = React.useRef(false)
  return (
    <TooltipPrimitive.Trigger
      data-slot="tooltip-trigger"
      onPointerDown={(e) => {
        opensOnTap.current = tap !== null && e.pointerType !== "mouse" && !tap.isOpen()
        onPointerDown?.(e)
      }}
      onFocus={(e) => {
        onFocus?.(e)
        // A window that opens puts the focus on its first control. Whoever came
        // with the mouse has not asked what that one is called.
        if (!e.currentTarget.matches(":focus-visible")) e.preventDefault()
      }}
      onClick={(e) => {
        onClick?.(e)
        if (opensOnTap.current && !e.defaultPrevented) {
          // Skips Radix's close-on-click.
          e.preventDefault()
          tap?.open()
        }
        opensOnTap.current = false
      }}
      {...props}
    />
  )
}

function TooltipContent({
  className,
  sideOffset = 0,
  children,
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Content>) {
  const container = usePortalContainer()
  return (
    <TooltipPrimitive.Portal container={container}>
      <TooltipPrimitive.Content
        data-slot="tooltip-content"
        sideOffset={sideOffset}
        // It grows where it stands and does not slide in from its trigger: for a moment it would lie over what is under
        // the pointer, and take the press that is let go right then. One that is leaving takes none either.
        className={cn(
          "z-50 w-fit origin-(--radix-tooltip-content-transform-origin) animate-in rounded-sm bg-(--tooltip-bg) px-2.5 py-1.5 font-medium text-(--tooltip-fg) text-xs text-balance shadow-(--shadow-md) fade-in-0 zoom-in-95 data-[state=closed]:pointer-events-none data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95",
          className
        )}
        {...props}
      >
        {children}
        <TooltipPrimitive.Arrow className="z-50 size-2.5 translate-y-[calc(-50%_-_2px)] rotate-45 rounded-[2px] bg-(--tooltip-bg) fill-(--tooltip-bg)" />
      </TooltipPrimitive.Content>
    </TooltipPrimitive.Portal>
  )
}

export { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider }
