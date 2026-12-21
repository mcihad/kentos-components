import { CheckIcon, ChevronDownIcon } from "lucide-react";
import { ToggleGroup as ToggleGroupPrimitive } from "radix-ui";
import type { ComponentProps, ComponentType, ReactNode } from "react";
import { cn } from "../lib/utils";

/*
 * Filter chips: rounded toggles above a list ("Açık", "Bana atanan",
 * "Son 24 saat"). A selected chip is tinted with the accent and leads with a
 * check; a count can follow the label.
 *
 * FilterChipGroup is a Radix ToggleGroup (one tab stop, arrow keys between
 * chips): type="multiple" for independent filters, type="single" for one of
 * several. A lone FilterChip is a toggle button (aria-pressed); with
 * `menu` it shows a caret and is meant as the trigger of a dropdown; with
 * `toggle={false}` it opens something else, such as a panel, and `selected`
 * only tints it. With
 * `joined` it is a square segment of a joined FilterBar, which draws the
 * frame and the lines between segments. With `iconOnlyOnMobile` a phone
 * shows only its icon and count, so a chip pinned beside scrolling facets,
 * such as the advanced filter, leaves them the row.
 *
 *   <FilterChipGroup type="multiple" value={filters} onValueChange={setFilters} aria-label="Süzgeçler">
 *     <FilterChipItem value="open" count={42}>Açık</FilterChipItem>
 *     <FilterChipItem value="mine">Bana atanan</FilterChipItem>
 *   </FilterChipGroup>
 */

type Icon = ComponentType<{ className?: string }>;

const chipClass = cn(
  "group/chip inline-flex h-10 shrink-0 select-none items-center gap-1.5 whitespace-nowrap rounded-full border px-3 font-medium text-sm outline-none md:h-[max(var(--control-h-sm),2rem)]",
  "border-(--border-default) bg-(--surface-card) text-foreground transition-[color,background-color,border-color,box-shadow] duration-(--duration-fast)",
  "hover:border-(--border-strong) hover:bg-(--surface-hover) focus-visible:shadow-(--focus-shadow) active:bg-(--surface-active)",
  "disabled:pointer-events-none disabled:opacity-50",
  "data-[state=on]:border-(--border-brand) data-[state=on]:bg-(--surface-brand-subtle) data-[state=on]:text-(--text-brand)",
  "aria-pressed:border-(--border-brand) aria-pressed:bg-(--surface-brand-subtle) aria-pressed:text-(--text-brand)",
  // A menu chip marks its selection with its own attribute: as a Radix trigger
  // (Popover, DropdownMenu with asChild) it receives data-state="open|closed".
  "data-selected:border-(--border-brand) data-selected:bg-(--surface-brand-subtle) data-selected:text-(--text-brand)",
  "[&_svg]:size-3.5 [&_svg]:shrink-0",
);

// A segment of a joined filter bar: no border, corners or height of its own.
// It stretches to the bar's row, the bar draws the frame and the lines
// between segments, and the focus ring is drawn inside, where a scrolling
// row cannot cut it off.
const segmentClass = cn(
  "group/chip inline-flex shrink-0 select-none items-center gap-1.5 whitespace-nowrap px-3 font-medium text-sm outline-none",
  "text-foreground transition-[color,background-color] duration-(--duration-fast)",
  "hover:bg-(--input-hover) focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-solid focus-visible:-outline-offset-2 active:bg-(--surface-active)",
  "disabled:pointer-events-none disabled:opacity-50",
  "data-[state=on]:bg-(--surface-brand-subtle) data-[state=on]:text-(--text-brand)",
  "aria-pressed:bg-(--surface-brand-subtle) aria-pressed:text-(--text-brand)",
  "data-selected:bg-(--surface-brand-subtle) data-selected:text-(--text-brand)",
  "[&_svg]:size-3.5 [&_svg]:shrink-0",
);

function ChipBody({
  icon: ChipIcon,
  count,
  countLabel,
  menu,
  iconOnlyOnMobile,
  children,
}: {
  icon?: Icon;
  count?: ReactNode;
  countLabel?: string;
  menu?: boolean;
  iconOnlyOnMobile?: boolean;
  children: ReactNode;
}) {
  return (
    <>
      {/* The check replaces the icon while selected, so the width barely moves. A chip that shows only its icon on a
          phone keeps the icon there, tinted, because a check alone would not say what the chip is. */}
      <CheckIcon
        aria-hidden
        className={cn(
          "hidden",
          iconOnlyOnMobile
            ? "md:group-data-[state=on]/chip:block md:group-data-selected/chip:block md:group-aria-pressed/chip:block"
            : "group-data-[state=on]/chip:block group-data-selected/chip:block group-aria-pressed/chip:block",
        )}
      />
      {ChipIcon ? (
        <ChipIcon
          aria-hidden
          className={cn(
            "text-muted-foreground",
            iconOnlyOnMobile
              ? "group-data-[state=on]/chip:text-current group-data-selected/chip:text-current group-aria-pressed/chip:text-current md:group-data-[state=on]/chip:hidden md:group-data-selected/chip:hidden md:group-aria-pressed/chip:hidden"
              : "group-data-[state=on]/chip:hidden group-data-selected/chip:hidden group-aria-pressed/chip:hidden",
          )}
        />
      ) : null}
      {/* Screen readers read the label on every screen. A row of FilterBar without facets has room for it on a phone. */}
      <span className={iconOnlyOnMobile ? "max-md:sr-only max-md:in-data-alone:not-sr-only" : undefined}>
        {children}
      </span>
      {count !== undefined && count !== null ? (
        <span
          // With countLabel screen readers read that instead of the bare number. Chrome sets the hidden text apart with a
          // space, so it starts with one for the other browsers, and has no comma that would stand alone.
          aria-hidden={countLabel ? true : undefined}
          className="tabular rounded-full bg-(--surface-muted) px-1.5 text-muted-foreground text-xs leading-5 group-data-[state=on]/chip:bg-(--brand-bg) group-data-[state=on]/chip:text-(--brand-fg) group-data-selected/chip:bg-(--brand-bg) group-data-selected/chip:text-(--brand-fg) group-aria-pressed/chip:bg-(--brand-bg) group-aria-pressed/chip:text-(--brand-fg)"
        >
          {count}
        </span>
      ) : null}
      {count !== undefined && count !== null && countLabel ? (
        <span className="sr-only">{` ${countLabel}`}</span>
      ) : null}
      {menu ? <ChevronDownIcon aria-hidden className="-mr-1 text-muted-foreground" /> : null}
    </>
  );
}

/** A standalone toggle chip, or a dropdown trigger with `menu`. */
export function FilterChip({
  selected = false,
  icon,
  count,
  countLabel,
  menu = false,
  toggle = true,
  joined = false,
  iconOnlyOnMobile = false,
  className,
  children,
  ...props
}: ComponentProps<"button"> & {
  selected?: boolean;
  icon?: Icon;
  count?: ReactNode;
  /** What screen readers read for `count`, such as "2 koşul", in place of the bare number. */
  countLabel?: string;
  /** Shows a caret: the chip opens a menu of options. */
  menu?: boolean;
  /** false: the chip opens something, such as a panel, instead of switching a filter: no `aria-pressed`, `selected` tints it. */
  toggle?: boolean;
  /** A square segment of a joined `FilterBar`, which draws the frame and the lines between segments. */
  joined?: boolean;
  /**
   * Phones show only the icon, kept while selected, and the count; the label stays for screen readers. A row of a joined
   * `FilterBar` without facets, which marks its trailing chips `data-alone`, has room for the label. Needs `icon`.
   */
  iconOnlyOnMobile?: boolean;
}) {
  return (
    <button
      type="button"
      data-slot="filter-chip"
      aria-pressed={menu || !toggle ? undefined : selected}
      data-state={menu && selected ? "on" : undefined}
      data-selected={(menu || !toggle) && selected ? "" : undefined}
      className={cn(joined ? segmentClass : chipClass, className)}
      {...props}
    >
      <ChipBody
        icon={icon}
        count={count}
        countLabel={countLabel}
        menu={menu}
        iconOnlyOnMobile={iconOnlyOnMobile && !!icon}
      >
        {children}
      </ChipBody>
    </button>
  );
}

/** A row of chips that wraps; arrow keys move between them. */
export function FilterChipGroup({ className, ...props }: ComponentProps<typeof ToggleGroupPrimitive.Root>) {
  return (
    <ToggleGroupPrimitive.Root
      data-slot="filter-chip-group"
      className={cn("flex flex-wrap items-center gap-2", className)}
      {...props}
    />
  );
}

/** One chip in a FilterChipGroup. */
export function FilterChipItem({
  icon,
  count,
  countLabel,
  className,
  children,
  ...props
}: ComponentProps<typeof ToggleGroupPrimitive.Item> & {
  icon?: Icon;
  count?: ReactNode;
  /** What screen readers read for `count`, such as "42 kayıt", in place of the bare number. */
  countLabel?: string;
}) {
  return (
    <ToggleGroupPrimitive.Item data-slot="filter-chip" className={cn(chipClass, className)} {...props}>
      <ChipBody icon={icon} count={count} countLabel={countLabel}>
        {children}
      </ChipBody>
    </ToggleGroupPrimitive.Item>
  );
}
