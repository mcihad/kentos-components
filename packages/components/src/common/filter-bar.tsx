import { XIcon } from "lucide-react";
import { Popover as PopoverPrimitive } from "radix-ui";
import { type ComponentProps, type ComponentType, type ReactNode, useEffect, useRef, useState } from "react";
import { usePortalContainer } from "../lib/fullscreen";
import { useIsMobile } from "../lib/use-mobile";
import { cn } from "../lib/utils";
import { ActionSheet, ActionSheetContent } from "./action-sheet";
import { ComboboxList, type ComboboxOption } from "./combobox";
import { FilterChip } from "./filter-chip";
import { SearchInput } from "./input-group";

/*
 * The filter row above a list: a search field and one chip per facet
 * ("Durum", "Uygulama", "Rol"). An idle chip names its facet; a chip that
 * filters names its value too ("Uygulama: Belediye portalı") and carries an
 * × that removes it, so the row itself is the summary of what is applied.
 * Facet chips open a picker: a dropdown on desktop, a bottom sheet on phones.
 * Long option lists get a search box. On phones the chips scroll sideways in
 * one row under the search field instead of wrapping into a wall of controls.
 *
 *   <FilterBar
 *     search={query} onSearchChange={setQuery} searchDelay={300} searchPlaceholder="Ad veya e-posta ara"
 *     facets={[
 *       { id: "status", label: "Durum", options: [{ value: "active", label: "Aktif" }, …] },
 *       { id: "app", label: "Uygulama", options: apps },
 *       { id: "locked", label: "Kilitli", type: "toggle" },
 *     ]}
 *     values={filters} onValuesChange={setFilters}
 *     summary="248 kullanıcı"
 *   />
 */

type Icon = ComponentType<{ className?: string }>;

/** One dimension a list can be narrowed by. */
export type FilterFacet = {
  id: string;
  /** The facet's name, a noun: "Durum", "Uygulama". */
  label: string;
  icon?: Icon;
  /** `single` (default) one option, `multiple` several, `toggle` on/off with no options. */
  type?: "single" | "multiple" | "toggle";
  options?: readonly ComboboxOption[];
  /** Search box over the options; on by default above seven options. */
  searchable?: boolean;
  /** Leaves the chip out (a filter this user may not use). */
  hidden?: boolean;
};

/** A facet's value: an option value, several, `true` for a toggle, or nothing. */
export type FilterValue = string | readonly string[] | boolean | null | undefined;

/** Facet values by facet id. */
export type FilterValues = Readonly<Record<string, FilterValue>>;

/** Whether a value narrows the list (empty strings and lists do not). */
export function isFilterActive(value: FilterValue): boolean {
  if (Array.isArray(value)) return value.length > 0;
  return value !== undefined && value !== null && value !== false && value !== "";
}

/** How many of the visible facets filter the list. */
export function activeFilterCount(facets: readonly FilterFacet[], values: FilterValues): number {
  return facets.filter((f) => !f.hidden && isFilterActive(values[f.id])).length;
}

/** The chip's text for an applied facet: the option's label, or "3 seçili". */
export function filterValueLabel(
  facet: FilterFacet,
  value: FilterValue,
  manyLabel = (n: number) => `${n} seçili`,
) {
  if (!isFilterActive(value) || typeof value === "boolean") return null;
  const values = Array.isArray(value) ? value : [value as string];
  if (values.length > 1) return manyLabel(values.length);
  return facet.options?.find((o) => o.value === values[0])?.label ?? values[0];
}

/**
 * One facet as a chip: a toggle, or a menu chip that opens its options
 * (dropdown on desktop, sheet on phones) and shows the applied value with a
 * remove button.
 */
export function FilterFacetChip({
  facet,
  value,
  onValueChange,
  removeLabel = (label: string) => `${label} filtresini kaldır`,
  clearLabel = "Filtreyi kaldır",
  mobile,
  className,
}: {
  facet: FilterFacet;
  value: FilterValue;
  onValueChange: (value: FilterValue) => void;
  removeLabel?: (label: string) => string;
  /** The button at the end of an open picker that removes the filter. */
  clearLabel?: string;
  /** Forces the phone (true) or desktop (false) presentation. */
  mobile?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const sheet = useIsMobile(mobile);
  const chip = useRef<HTMLButtonElement>(null);
  const container = usePortalContainer();
  const active = isFilterActive(value);

  if (facet.hidden) return null;

  if (facet.type === "toggle") {
    return (
      <FilterChip
        data-slot="filter-facet"
        selected={active}
        icon={facet.icon}
        onClick={() => onValueChange(active ? null : true)}
        className={className}
      >
        {facet.label}
      </FilterChip>
    );
  }

  const multiple = facet.type === "multiple";
  const options = facet.options ?? [];
  const chosen: readonly string[] = Array.isArray(value) ? value : active ? [value as string] : [];
  const shown = filterValueLabel(facet, value);
  const searchable = facet.searchable ?? options.length > 7;

  const pick = (o: ComboboxOption) => {
    if (multiple) {
      const next = chosen.includes(o.value) ? chosen.filter((v) => v !== o.value) : [...chosen, o.value];
      onValueChange(next.length ? next : null);
      return;
    }
    // Picking the applied option again removes it, like a toggle.
    onValueChange(chosen[0] === o.value ? null : o.value);
    setOpen(false);
  };

  const clear = () => {
    onValueChange(null);
    setOpen(false);
    chip.current?.focus();
  };

  const list = (inSheet: boolean) => (
    <>
      <ComboboxList
        options={options}
        multiple={multiple}
        searchable={searchable}
        sheet={inSheet}
        isSelected={(v) => chosen.includes(v)}
        onPick={pick}
      />
      {active && !inSheet ? (
        <div className="border-t p-1">
          <button
            type="button"
            onClick={clear}
            className="flex h-(--control-h-sm) w-full items-center gap-2 rounded-sm px-2 text-left text-muted-foreground text-sm outline-none hover:bg-(--surface-hover) hover:text-foreground focus-visible:shadow-(--focus-shadow) [&_svg]:size-4"
          >
            <XIcon aria-hidden />
            {clearLabel}
          </button>
        </div>
      ) : null}
    </>
  );

  const trigger = (
    <FilterChip
      ref={chip}
      data-slot="filter-facet"
      menu
      selected={active}
      icon={facet.icon}
      aria-haspopup="listbox"
      aria-expanded={open}
      onClick={sheet ? () => setOpen(true) : undefined}
      // Applied: the × below takes the caret's place.
      className={cn(active && "pr-10 md:pr-8 [&>svg:last-child]:hidden")}
    >
      {facet.label}
      {shown ? (
        <>
          <span aria-hidden>:</span>{" "}
          <span className="inline-block max-w-40 truncate align-bottom">{shown}</span>
        </>
      ) : null}
    </FilterChip>
  );

  return (
    <span data-slot="filter-facet-chip" className={cn("relative inline-flex shrink-0", className)}>
      {sheet ? (
        <>
          {trigger}
          <ActionSheet open={open} onOpenChange={setOpen}>
            <ActionSheetContent
              title={facet.label}
              cancelLabel={multiple && chosen.length ? `Bitti (${chosen.length})` : "Kapat"}
              className={cn(searchable && "h-[min(80svh,40rem)]")}
              bodyClassName={cn(searchable && "overflow-hidden")}
            >
              {list(true)}
              {active ? (
                <button
                  type="button"
                  onClick={clear}
                  className="mt-1 flex h-11 w-full items-center gap-2 rounded-lg px-3 text-left text-md text-muted-foreground outline-none active:bg-(--surface-active) [&_svg]:size-4"
                >
                  <XIcon aria-hidden />
                  {clearLabel}
                </button>
              ) : null}
            </ActionSheetContent>
          </ActionSheet>
        </>
      ) : (
        <PopoverPrimitive.Root open={open} onOpenChange={setOpen}>
          <PopoverPrimitive.Trigger asChild>{trigger}</PopoverPrimitive.Trigger>
          <PopoverPrimitive.Portal container={container}>
            <PopoverPrimitive.Content
              align="start"
              sideOffset={6}
              collisionPadding={8}
              aria-label={facet.label}
              className="z-50 w-72 max-w-[calc(100vw-1rem)] origin-(--radix-popover-content-transform-origin) overflow-hidden rounded-lg border bg-popover text-popover-foreground shadow-(--shadow-lg) outline-none data-[state=closed]:animate-out data-[state=open]:animate-in data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95"
            >
              {list(false)}
            </PopoverPrimitive.Content>
          </PopoverPrimitive.Portal>
        </PopoverPrimitive.Root>
      )}
      {active ? (
        <button
          type="button"
          aria-label={removeLabel(facet.label)}
          onClick={clear}
          className="absolute top-1/2 right-1 grid size-8 -translate-y-1/2 place-items-center rounded-full text-(--text-brand) outline-none after:absolute after:content-[''] hover:bg-(--surface-brand-subtle) focus-visible:shadow-(--focus-shadow) max-md:after:-inset-1 md:size-6 md:pointer-coarse:after:-inset-2 [&>svg]:size-3.5"
        >
          <XIcon aria-hidden />
        </button>
      ) : null}
    </span>
  );
}

/**
 * The filter row above a list: an optional search field, a chip per facet,
 * a "clear" action once anything applies and a live result summary.
 */
export function FilterBar({
  facets,
  values,
  onValuesChange,
  search,
  onSearchChange,
  searchDelay = 0,
  searchPlaceholder = "Ara",
  searchLabel,
  summary,
  label = "Filtreler",
  clearLabel = "Filtreleri temizle",
  mobile,
  children,
  className,
  ...props
}: Omit<ComponentProps<"div">, "children"> & {
  facets: readonly FilterFacet[];
  values: FilterValues;
  onValuesChange: (values: FilterValues) => void;
  /** The search text; the field shows only with `onSearchChange`. */
  search?: string;
  onSearchChange?: (search: string) => void;
  /** Milliseconds to wait after typing before `onSearchChange` (server searches). */
  searchDelay?: number;
  searchPlaceholder?: string;
  /** The field's accessible name; defaults to the placeholder. */
  searchLabel?: string;
  /** Result text read out as it changes, e.g. "248 kullanıcı". */
  summary?: ReactNode;
  /** Accessible name of the chip group. */
  label?: string;
  clearLabel?: string;
  /** Forces the phone (true) or desktop (false) presentation. */
  mobile?: boolean;
  /** Extra controls after the chips (a date range, a view switch). */
  children?: ReactNode;
}) {
  const [text, setText] = useState(search ?? "");
  const emitted = useRef(search ?? "");

  // The search is the app's state: follow it when it changes from outside
  // (cleared by "Filtreleri temizle", restored from the address bar).
  useEffect(() => {
    if ((search ?? "") !== emitted.current) {
      emitted.current = search ?? "";
      setText(search ?? "");
    }
  }, [search]);

  useEffect(() => {
    if (!onSearchChange || text === emitted.current) return;
    const send = () => {
      emitted.current = text;
      onSearchChange(text);
    };
    if (searchDelay <= 0) {
      send();
      return;
    }
    const timer = setTimeout(send, searchDelay);
    return () => clearTimeout(timer);
  }, [text, searchDelay, onSearchChange]);

  const visible = facets.filter((f) => !f.hidden);
  const anyActive = activeFilterCount(visible, values) > 0 || text.trim() !== "";

  const clearAll = () => {
    const next: Record<string, FilterValue> = { ...values };
    for (const f of visible) next[f.id] = null;
    onValuesChange(next);
    if (onSearchChange) {
      setText("");
      emitted.current = "";
      onSearchChange("");
    }
  };

  return (
    <div
      data-slot="filter-bar"
      className={cn(
        "grid min-w-0 gap-2 md:flex md:flex-wrap md:items-center md:gap-x-2 md:gap-y-2",
        className,
      )}
      {...props}
    >
      {onSearchChange ? (
        <SearchInput
          value={text}
          onValueChange={setText}
          placeholder={searchPlaceholder}
          aria-label={searchLabel ?? searchPlaceholder}
          className="w-full md:w-72 lg:w-80"
        />
      ) : null}
      {visible.length > 0 || children || anyActive ? (
        <fieldset
          // Phones: one row that scrolls sideways; the padding keeps focus rings unclipped.
          className="-m-0.5 flex min-w-0 items-center gap-2 overflow-x-auto p-0.5 scrollbar-none fade-end md:m-0 md:flex-wrap md:overflow-visible md:p-0 md:[mask-image:none]!"
        >
          <legend className="sr-only">{label}</legend>
          {visible.map((f) => (
            <FilterFacetChip
              key={f.id}
              facet={f}
              value={values[f.id]}
              mobile={mobile}
              onValueChange={(v) => onValuesChange({ ...values, [f.id]: v })}
            />
          ))}
          {children}
          {anyActive ? (
            <button
              type="button"
              onClick={clearAll}
              className="inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 font-medium text-muted-foreground text-sm outline-none hover:bg-(--surface-hover) hover:text-foreground focus-visible:shadow-(--focus-shadow) md:h-8 [&_svg]:size-3.5"
            >
              <XIcon aria-hidden />
              {clearLabel}
            </button>
          ) : null}
        </fieldset>
      ) : null}
      {summary !== undefined && summary !== null ? (
        <p aria-live="polite" className="tabular text-muted-foreground text-sm md:ml-auto">
          {summary}
        </p>
      ) : null}
    </div>
  );
}
