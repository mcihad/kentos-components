import * as React from "react"
import { ChevronDownIcon } from "lucide-react"
import { NavigationMenu as NavigationMenuPrimitive } from "radix-ui"
import { cn } from "../lib/utils"

// The menu of a website: links, and buttons that open a panel of links. Ready
// from data, with a sheet on phones: common/site-menu.
function NavigationMenu({
  className,
  children,
  viewport = true,
  ...props
}: React.ComponentProps<typeof NavigationMenuPrimitive.Root> & {
  /** One panel that grows from menu to menu; false gives each menu its own. */
  viewport?: boolean
}) {
  return (
    <NavigationMenuPrimitive.Root
      data-slot="navigation-menu"
      data-viewport={viewport}
      className={cn(
        "group/navigation-menu relative flex max-w-max flex-1 items-center justify-center",
        className
      )}
      {...props}
    >
      {children}
      {viewport ? <NavigationMenuViewport /> : null}
    </NavigationMenuPrimitive.Root>
  )
}

function NavigationMenuList({
  className,
  ...props
}: React.ComponentProps<typeof NavigationMenuPrimitive.List>) {
  return (
    <NavigationMenuPrimitive.List
      data-slot="navigation-menu-list"
      className={cn("group flex flex-1 list-none items-center justify-center gap-1", className)}
      {...props}
    />
  )
}

function NavigationMenuItem({
  className,
  ...props
}: React.ComponentProps<typeof NavigationMenuPrimitive.Item>) {
  return (
    <NavigationMenuPrimitive.Item
      data-slot="navigation-menu-item"
      className={cn("relative", className)}
      {...props}
    />
  )
}

/** The look of a link or button in the bar: `<NavigationMenuLink className={navigationMenuItemClass}>`. */
const navigationMenuItemClass =
  "group inline-flex h-[max(var(--control-h-md),2.5rem)] w-max items-center justify-center gap-1 rounded-md px-3 font-medium text-sm outline-none transition-colors duration-(--duration-fast) hover:bg-(--surface-hover) focus-visible:shadow-(--focus-shadow) disabled:pointer-events-none disabled:opacity-50 data-[active]:text-(--text-brand) data-[state=open]:bg-(--surface-hover) md:h-(--control-h-md)"

function NavigationMenuTrigger({
  className,
  children,
  onPointerEnter,
  onClick,
  ...props
}: React.ComponentProps<typeof NavigationMenuPrimitive.Trigger>) {
  const entered = React.useRef(false)
  return (
    <NavigationMenuPrimitive.Trigger
      data-slot="navigation-menu-trigger"
      className={cn(navigationMenuItemClass, className)}
      onPointerEnter={(event) => {
        onPointerEnter?.(event)
        entered.current = event.pointerType === "mouse"
      }}
      onClick={(event) => {
        onClick?.(event)
        // The mouse opened it on its way in: the press that follows must not close it.
        if (entered.current && event.currentTarget.dataset.state === "open") event.preventDefault()
        entered.current = false
      }}
      {...props}
    >
      {children}
      <ChevronDownIcon
        aria-hidden
        className="size-3.5 text-muted-foreground transition-transform duration-(--duration-base) group-data-[state=open]:rotate-180"
      />
    </NavigationMenuPrimitive.Trigger>
  )
}

const panelClass = "rounded-lg border bg-popover text-popover-foreground shadow-(--shadow-lg)"

function NavigationMenuContent({
  className,
  ...props
}: React.ComponentProps<typeof NavigationMenuPrimitive.Content>) {
  return (
    <NavigationMenuPrimitive.Content
      data-slot="navigation-menu-content"
      className={cn(
        "absolute top-0 left-0 w-max max-w-[calc(100vw-2rem)] p-2 data-[motion^=from-]:animate-in data-[motion^=from-]:fade-in data-[motion^=to-]:animate-out data-[motion^=to-]:fade-out data-[motion=from-end]:slide-in-from-right-24 data-[motion=from-start]:slide-in-from-left-24 data-[motion=to-end]:slide-out-to-right-24 data-[motion=to-start]:slide-out-to-left-24",
        "group-data-[viewport=false]/navigation-menu:top-full group-data-[viewport=false]/navigation-menu:z-50 group-data-[viewport=false]/navigation-menu:mt-1.5 group-data-[viewport=false]/navigation-menu:rounded-lg group-data-[viewport=false]/navigation-menu:border group-data-[viewport=false]/navigation-menu:bg-popover group-data-[viewport=false]/navigation-menu:shadow-(--shadow-lg)",
        className
      )}
      {...props}
    />
  )
}

function NavigationMenuViewport({
  className,
  ...props
}: React.ComponentProps<typeof NavigationMenuPrimitive.Viewport>) {
  return (
    <div className="absolute top-full left-0 isolate z-50 flex justify-center group-data-[align=end]/navigation-menu:right-0 group-data-[align=end]/navigation-menu:left-auto">
      <NavigationMenuPrimitive.Viewport
        data-slot="navigation-menu-viewport"
        className={cn(
          panelClass,
          "relative mt-1.5 h-(--radix-navigation-menu-viewport-height) w-(--radix-navigation-menu-viewport-width) origin-top overflow-hidden transition-[width,height] duration-(--duration-base) data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95",
          className
        )}
        {...props}
      />
    </div>
  )
}

function NavigationMenuLink({
  className,
  ...props
}: React.ComponentProps<typeof NavigationMenuPrimitive.Link>) {
  return (
    <NavigationMenuPrimitive.Link
      data-slot="navigation-menu-link"
      className={cn(
        "flex flex-col gap-0.5 rounded-md p-2.5 text-sm outline-none transition-colors duration-(--duration-fast) hover:bg-(--surface-hover) focus-visible:shadow-(--focus-shadow) data-[active]:bg-(--surface-selected)",
        className
      )}
      {...props}
    />
  )
}

export {
  NavigationMenu,
  NavigationMenuList,
  NavigationMenuItem,
  NavigationMenuContent,
  NavigationMenuTrigger,
  NavigationMenuLink,
  NavigationMenuViewport,
  navigationMenuItemClass,
}
