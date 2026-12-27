import * as React from "react"
import { usePortalContainer } from "../lib/fullscreen"
import { useIsMobile } from "../lib/use-mobile"
import { cn } from "../lib/utils"
import { CheckIcon, ChevronDownIcon, ChevronUpIcon } from "lucide-react"
import { Select as SelectPrimitive } from "radix-ui"

function Select({
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Root>) {
  return <SelectPrimitive.Root data-slot="select" {...props} />
}

function SelectGroup({
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Group>) {
  return <SelectPrimitive.Group data-slot="select-group" {...props} />
}

function SelectValue({
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Value>) {
  return <SelectPrimitive.Value data-slot="select-value" {...props} />
}

function SelectTrigger({
  className,
  size = "default",
  children,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Trigger> & {
  size?: "sm" | "default"
}) {
  return (
    <SelectPrimitive.Trigger
      data-slot="select-trigger"
      data-size={size}
      className={cn(
        "flex w-fit items-center justify-between gap-2 px-2.5 text-base md:text-sm whitespace-nowrap data-[placeholder]:text-subtle data-[size=default]:h-[max(var(--control-h-md),2.5rem)] data-[size=sm]:h-[max(var(--control-h-sm),2.25rem)] md:data-[size=default]:h-(--control-h-md) md:data-[size=sm]:h-(--control-h-sm) data-[size=sm]:text-base md:data-[size=sm]:text-xs *:data-[slot=select-value]:line-clamp-1 *:data-[slot=select-value]:flex *:data-[slot=select-value]:items-center *:data-[slot=select-value]:gap-2 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 [&_svg:not([class*='text-'])]:text-muted-foreground rounded-md border border-(--input-border) bg-(--input-bg) text-foreground transition-[color,box-shadow,border-color] duration-(--duration-fast) outline-none placeholder:text-subtle hover:border-(--input-border-hover) focus-visible:border-(--input-border-focus) focus-visible:shadow-(--focus-shadow-bordered) focus-visible:outline-none disabled:cursor-not-allowed disabled:bg-(--surface-muted) disabled:opacity-70 aria-invalid:border-(--input-border-invalid) aria-invalid:bg-(--input-bg-invalid) aria-invalid:focus-visible:border-destructive aria-invalid:focus-visible:shadow-(--shadow-focus-danger-bordered)",
        className
      )}
      {...props}
    >
      {children}
      <SelectPrimitive.Icon asChild>
        <ChevronDownIcon className="size-4 opacity-50" />
      </SelectPrimitive.Icon>
    </SelectPrimitive.Trigger>
  )
}

/**
 * The option list: a list beside the trigger on desktop, a bottom sheet on
 * phones (below md), like Combobox and DatePicker. `sheet` forces either.
 */
function SelectContent({
  className,
  children,
  position = "item-aligned",
  align = "center",
  sheet,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Content> & {
  /** true: always a bottom sheet; false: never. Default: below md. */
  sheet?: boolean
}) {
  const asSheet = useIsMobile(sheet)
  const container = usePortalContainer()
  if (asSheet) {
    // The popper wrapper is pinned to the bottom edge by a rule in
    // styles/tokens.css ([data-select-sheet]). The portal takes one child, and
    // a closed list leaves it, so the backdrop shows only while the sheet is
    // in the wrapper; a tap on it is outside the list and closes it.
    // The portal is in the page as long as the select, so it can stand before
    // the window that holds the trigger: one step higher keeps it above that.
    return (
      <SelectPrimitive.Portal container={container}>
        <div className="group/select-sheet contents">
          <div
            aria-hidden
            className="fixed inset-0 z-60 hidden animate-in bg-(--surface-overlay) duration-200 fade-in-0 group-has-[[data-select-sheet]]/select-sheet:block"
          />
          <SelectPrimitive.Content
          data-slot="select-content"
          data-select-sheet=""
          className={cn(
            "relative z-60 flex max-h-[min(70svh,32rem)] w-full flex-col overflow-hidden rounded-t-2xl border border-b-0 bg-(--surface-card) pb-[env(safe-area-inset-bottom)] text-popover-foreground shadow-(--shadow-xl) duration-(--duration-sheet) ease-(--ease-sheet) data-[state=open]:animate-in data-[state=open]:slide-in-from-bottom",
            className
          )}
          position="popper"
          {...props}
        >
          <div aria-hidden className="mx-auto mt-2.5 mb-1 h-1.5 w-10 shrink-0 rounded-full bg-(--border-strong)" />
          {/* Without scroll buttons, as in the sheet of a Combobox: a finger scrolls the rows themselves. */}
          <SelectPrimitive.Viewport className="overscroll-contain p-2">
            {children}
          </SelectPrimitive.Viewport>
          </SelectPrimitive.Content>
        </div>
      </SelectPrimitive.Portal>
    )
  }
  return (
    <SelectPrimitive.Portal container={container}>
      <SelectPrimitive.Content
        data-slot="select-content"
        className={cn(
          "relative z-50 max-h-(--radix-select-content-available-height) min-w-[8rem] origin-(--radix-select-content-transform-origin) overflow-x-hidden overflow-y-auto rounded-lg border bg-popover text-popover-foreground shadow-(--shadow-lg) data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95",
          position === "popper" &&
            "data-[side=bottom]:translate-y-1 data-[side=left]:-translate-x-1 data-[side=right]:translate-x-1 data-[side=top]:-translate-y-1",
          className
        )}
        position={position}
        align={align}
        {...props}
      >
        <SelectScrollUpButton />
        <SelectPrimitive.Viewport
          className={cn(
            // The keyboard brings a row out from under a scroll button. The first and the last row, also of a group, lie
            // under none, and with this room Radix would keep the list at its end, because it shows the row with the focus whole.
            "p-1 [&_[data-slot=select-item]]:scroll-my-6",
            "[&>:first-child,&>:first-child>:first-child]:scroll-mt-0! [&>:last-child,&>:last-child>:last-child]:scroll-mb-0!",
            position === "popper" &&
              "h-[var(--radix-select-trigger-height)] w-full min-w-[var(--radix-select-trigger-width)]"
          )}
        >
          {children}
        </SelectPrimitive.Viewport>
        <SelectScrollDownButton />
      </SelectPrimitive.Content>
    </SelectPrimitive.Portal>
  )
}

function SelectLabel({
  className,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Label>) {
  return (
    <SelectPrimitive.Label
      data-slot="select-label"
      className={cn("px-2 py-1.5 text-xs text-muted-foreground", className)}
      {...props}
    />
  )
}

function SelectItem({
  className,
  children,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Item>) {
  return (
    <SelectPrimitive.Item
      data-slot="select-item"
      className={cn(
        "relative flex w-full cursor-default items-center gap-2 rounded-sm py-2.5 pr-8 pl-2 text-sm md:min-h-[max(var(--control-h-sm),2rem)] md:py-1.5 outline-hidden select-none focus:bg-(--surface-hover) focus:text-foreground data-[state=checked]:font-semibold data-[disabled]:pointer-events-none data-[disabled]:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 [&_svg:not([class*='text-'])]:text-muted-foreground *:[span]:last:flex *:[span]:last:items-center *:[span]:last:gap-2",
        className
      )}
      {...props}
    >
      <span
        data-slot="select-item-indicator"
        className="absolute right-2 flex size-3.5 items-center justify-center"
      >
        <SelectPrimitive.ItemIndicator>
          <CheckIcon className="size-4" />
        </SelectPrimitive.ItemIndicator>
      </span>
      <SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
    </SelectPrimitive.Item>
  )
}

function SelectSeparator({
  className,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Separator>) {
  return (
    <SelectPrimitive.Separator
      data-slot="select-separator"
      className={cn("pointer-events-none -mx-1 my-1 h-px bg-border", className)}
      {...props}
    />
  )
}

// The scroll buttons lie on the rows and take no room from them. In the flow
// they would push every row down when the list begins to scroll, and a press that
// began on one row would end on its neighbour and choose nothing.
const scrollButton = "absolute inset-x-0 z-10 flex cursor-default items-center justify-center bg-popover py-1"

function SelectScrollUpButton({
  className,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.ScrollUpButton>) {
  return (
    <SelectPrimitive.ScrollUpButton
      data-slot="select-scroll-up-button"
      className={cn(scrollButton, "top-0", className)}
      {...props}
    >
      <ChevronUpIcon className="size-4" />
    </SelectPrimitive.ScrollUpButton>
  )
}

function SelectScrollDownButton({
  className,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.ScrollDownButton>) {
  return (
    <SelectPrimitive.ScrollDownButton
      data-slot="select-scroll-down-button"
      className={cn(scrollButton, "bottom-0", className)}
      {...props}
    >
      <ChevronDownIcon className="size-4" />
    </SelectPrimitive.ScrollDownButton>
  )
}

export {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectScrollDownButton,
  SelectScrollUpButton,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
}
