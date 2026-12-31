import { XIcon } from "lucide-react";
import { Popover as PopoverPrimitive } from "radix-ui";
import {
  type ComponentProps,
  type ComponentType,
  type MouseEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";
import { focusPlace } from "../lib/focus-return";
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
 * Long option lists get a search box. A facet of the type "text" ("Şehir") is
 * a small field in the row itself, for what people type faster than they pick.
 * On phones the chips scroll sideways in one row under the search field
 * instead of wrapping into a wall of controls.
 * `joined` draws the search field and the chips as one control: one frame,
 * square chips divided by hairlines, the chips beside the field on desktop
 * and under it on phones. "Filtreleri temizle" shows while anything filters;
 * the application says so (`filtered`, `onClear`) for what the bar does not
 * hold itself, such as an advanced filter.
 *
 *   <FilterBar
 *     search={query} onSearchChange={setQuery} searchDelay={300} searchPlaceholder="Ad veya e-posta ara"
 *     facets={[
 *       { id: "status", label: "Durum", options: [{ value: "active", label: "Aktif" }, …] },
 *       { id: "app", label: "Uygulama", options: apps },
 *       { id: "locked", label: "Kilitli", type: "toggle" },
 *       { id: "city", label: "Şehir", type: "text" },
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
  /** `single` (default) one option, `multiple` several, `toggle` on/off with no options, `text` typed into the bar. */
  type?: "single" | "multiple" | "toggle" | "text";
  options?: readonly ComboboxOption[];
  /** The most characters a `text` takes, e.g. the server's limit. */
  maxLength?: number;
  /** Search box over the options; on by default above seven options. */
  searchable?: boolean;
  /** Leaves the chip out (a filter this user may not use). */
  hidden?: boolean;
  /**
   * The option the list starts with, such as "Açık": its chip shows it, but it does not count as a filter, and
   * "Filtreleri temizle" comes back to it. The application gives it as the value until somebody chooses otherwise.
   */
  initial?: string;
};

/** A facet's value: an option value, several, `true` for a toggle, the words of a `text`, or nothing. */
export type FilterValue = string | readonly string[] | boolean | null | undefined;

/** Facet values by facet id. */
export type FilterValues = Readonly<Record<string, FilterValue>>;

/** Whether a value narrows the list (empty strings and lists do not). */
export function isFilterActive(value: FilterValue): boolean {
  if (Array.isArray(value)) return value.length > 0;
  return value !== undefined && value !== null && value !== false && value !== "";
}

/** How many of the visible facets filter the list. One at its `initial` option does not. */
export function activeFilterCount(facets: readonly FilterFacet[], values: FilterValues): number {
  return facets.filter(
    (f) =>
      !f.hidden && isFilterActive(values[f.id]) && (f.initial === undefined || values[f.id] !== f.initial),
  ).length;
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
 * What somebody types, handed on once they pause for `delay` milliseconds. The
 * application holds the value: the field follows it when it changes from
 * outside (cleared by "Filtreleri temizle", restored from the address bar). An
 * application that keeps the text trimmed has not changed it: the space just
 * typed stays.
 */
function useTypedText(value: string, onChange: ((text: string) => void) | undefined, delay: number) {
  const [text, setText] = useState(value);
  const emitted = useRef(value);
  // A new function on every drawing must not start the pause again.
  const emit = useRef(onChange);
  useEffect(() => {
    emit.current = onChange;
  });

  useEffect(() => {
    if (value !== emitted.current && value !== emitted.current.trim()) {
      emitted.current = value;
      setText(value);
    }
  }, [value]);

  useEffect(() => {
    if (text === emitted.current) return;
    const send = () => {
      emitted.current = text;
      emit.current?.(text);
    };
    if (delay <= 0) {
      send();
      return;
    }
    const timer = setTimeout(send, delay);
    return () => clearTimeout(timer);
  }, [text, delay]);

  /** Empties the field without telling the application, which clears its value itself. */
  const forget = () => {
    setText("");
    emitted.current = "";
  };

  return { text, setText, forget };
}

/** The × at the end of an applied facet, over the room that the facet leaves for it. */
function RemoveFacet({ label, ...props }: { label: string; onClick: () => void; tabIndex?: -1 }) {
  return (
    <button
      type="button"
      aria-label={label}
      {...props}
      className="absolute top-1/2 right-1 grid size-8 -translate-y-1/2 place-items-center rounded-full text-(--text-brand) outline-none after:absolute after:content-[''] hover:bg-(--surface-brand-subtle) focus-visible:shadow-(--focus-shadow) max-md:after:-inset-1 md:size-6 md:pointer-coarse:after:-inset-2 [&>svg]:size-3.5"
    >
      <XIcon aria-hidden />
    </button>
  );
}

/**
 * A facet of the type `text`: its name with room to type behind it, "Şehir:
 * ankara". Its width stays the same while somebody types, so nothing beside it
 * moves; in a narrow bar it gives room before the row scrolls.
 */
function TextFacet({
  facet,
  value,
  onValueChange,
  removeLabel,
  delay,
  joined,
  className,
}: {
  facet: FilterFacet;
  value: string;
  onValueChange: (value: FilterValue) => void;
  removeLabel: string;
  delay: number;
  joined: boolean;
  className?: string;
}) {
  const field = useRef<HTMLInputElement>(null);
  const { text, setText } = useTypedText(
    value,
    (typed) => onValueChange(typed.trim() === "" ? null : typed),
    delay,
  );
  const FacetIcon = facet.icon;
  return (
    <span
      data-slot="filter-facet-chip"
      className={cn("relative inline-flex w-50 min-w-36 shrink-0 md:w-44 md:shrink 2xl:w-52", className)}
    >
      <label
        data-slot="filter-facet"
        data-selected={text ? "" : undefined}
        className={cn(
          "flex w-full min-w-0 cursor-text select-none items-center gap-1.5 whitespace-nowrap px-3 font-medium text-foreground text-sm",
          "data-selected:bg-(--surface-brand-subtle) data-selected:pr-10 data-selected:text-(--text-brand) md:data-selected:pr-8",
          "[&>svg]:size-3.5 [&>svg]:shrink-0",
          joined
            ? "transition-[color,background-color] duration-(--duration-fast) hover:bg-(--input-hover) has-[input:focus-visible]:shadow-(--focus-shadow-inset)"
            : "h-10 rounded-full border border-(--border-default) bg-(--surface-card) transition-[color,background-color,border-color,box-shadow] duration-(--duration-fast) hover:border-(--border-strong) has-[input:focus-visible]:shadow-(--focus-shadow) data-selected:border-(--border-brand) md:h-[max(var(--control-h-sm),2rem)]",
        )}
      >
        {FacetIcon ? <FacetIcon aria-hidden className={cn(!text && "text-muted-foreground")} /> : null}
        {/* The colon keeps its room while nothing is typed, so the first letter moves nothing. */}
        <span aria-hidden className={cn("min-w-0 truncate", !text && "text-muted-foreground")}>
          {facet.label}
          <span className={cn(!text && "invisible")}>:</span>
        </span>
        <input
          ref={field}
          type="text"
          inputMode="search"
          enterKeyHint="search"
          aria-label={facet.label}
          value={text}
          maxLength={facet.maxLength}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape" && text) {
              e.preventDefault();
              setText("");
            }
          }}
          autoComplete="off"
          spellCheck={false}
          className={cn(
            "flex-1 self-stretch bg-transparent font-medium text-base outline-none md:text-sm",
            // What is typed needs its room. Until somebody types, a tight bar gives it to the name.
            text ? "min-w-16" : "min-w-4 focus:min-w-16",
          )}
        />
      </label>
      {text ? (
        <RemoveFacet
          // Escape does the same, so Tab goes straight to the next field.
          tabIndex={-1}
          label={removeLabel}
          onClick={() => {
            setText("");
            field.current?.focus();
          }}
        />
      ) : null}
    </span>
  );
}

/**
 * One facet as a chip: a toggle, a small field to type into, or a menu chip
 * that opens its options (dropdown on desktop, sheet on phones) and shows the
 * applied value with a remove button.
 */
export function FilterFacetChip({
  facet,
  value,
  onValueChange,
  removeLabel = (label: string) => `${label} filtresini kaldır`,
  clearLabel = "Filtreyi kaldır",
  delay = 0,
  mobile,
  joined = false,
  className,
}: {
  facet: FilterFacet;
  value: FilterValue;
  onValueChange: (value: FilterValue) => void;
  removeLabel?: (label: string) => string;
  /** The button at the end of an open picker that removes the filter. */
  clearLabel?: string;
  /** Milliseconds to wait after typing into a `text` before `onValueChange` (server searches). */
  delay?: number;
  /** Forces the phone (true) or desktop (false) presentation. */
  mobile?: boolean;
  /** A square segment of a joined `FilterBar` instead of a rounded chip. */
  joined?: boolean;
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
        joined={joined}
        icon={facet.icon}
        onClick={() => onValueChange(active ? null : true)}
        className={className}
      >
        {facet.label}
      </FilterChip>
    );
  }

  if (facet.type === "text") {
    return (
      <TextFacet
        facet={facet}
        value={typeof value === "string" ? value : ""}
        onValueChange={onValueChange}
        removeLabel={removeLabel(facet.label)}
        delay={delay}
        joined={joined}
        className={className}
      />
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
      joined={joined}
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
      {active ? <RemoveFacet label={removeLabel(facet.label)} onClick={clear} /> : null}
    </span>
  );
}

/** Whether a sideways row has content past its visible end, kept current as it scrolls, resizes or changes. */
function useHiddenEnd() {
  const [el, setEl] = useState<HTMLElement | null>(null);
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    if (!el) return;
    const check = () => setHidden(el.scrollLeft + el.clientWidth < el.scrollWidth - 1);
    const resize = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(check);
    const watch = () => {
      resize?.disconnect();
      resize?.observe(el);
      for (const child of Array.from(el.children)) resize?.observe(child);
      check();
    };
    const mutation = typeof MutationObserver === "undefined" ? null : new MutationObserver(watch);
    mutation?.observe(el, { childList: true });
    el.addEventListener("scroll", check, { passive: true });
    watch();
    return () => {
      resize?.disconnect();
      mutation?.disconnect();
      el.removeEventListener("scroll", check);
    };
  }, [el]);
  return { ref: setEl, hidden };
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
  searchMaxLength,
  searchAutoFocus = false,
  filtered = false,
  onClear,
  summary,
  label = "Filtreler",
  clearLabel = "Filtreleri temizle",
  clearShortLabel = "Temizle",
  mobile,
  joined = false,
  trailing,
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
  /** Milliseconds to wait after typing before `onSearchChange`, or `onValuesChange` for a `text` (server searches). */
  searchDelay?: number;
  searchPlaceholder?: string;
  /** The field's accessible name; defaults to the placeholder. */
  searchLabel?: string;
  /** The most characters the field takes, e.g. the server's limit. */
  searchMaxLength?: number;
  /** The page starts in the search field, for a list whose first step is always a search. A phone waits for a tap, or its keyboard would cover the page. */
  searchAutoFocus?: boolean;
  /** Something else filters the list too, such as an advanced filter in `trailing` or a control in `children`. */
  filtered?: boolean;
  /** Clears every filter at once, in place of `onValuesChange` and `onSearchChange`: goes with `filtered`. */
  onClear?: () => void;
  /** Result text read out as it changes, e.g. "248 kullanıcı". */
  summary?: ReactNode;
  /** Accessible name of the chip group. */
  label?: string;
  clearLabel?: string;
  /** What the button shows at the end of a joined row of chips on a phone; it is still called `clearLabel`. */
  clearShortLabel?: string;
  /** Forces the phone (true) or desktop (false) presentation. */
  mobile?: boolean;
  /** Draws the search field and the chips as one control instead of apart. */
  joined?: boolean;
  /** Chips after the facets, such as `AdvancedFilterButton`: with `joined`, segments of the same frame. */
  trailing?: ReactNode;
  /** Extra controls after the chips (a date range, a view switch). */
  children?: ReactNode;
}) {
  const { text, setText, forget } = useTypedText(search ?? "", onSearchChange, searchDelay);
  // Counts what "Filtreleri temizle" did: a field with words that are not handed on yet starts again without them.
  const [cleared, setCleared] = useState(0);
  // Whether the joined chip row hides chips past its end: only then does it fade.
  const strip = useHiddenEnd();
  const phone = useIsMobile(mobile);

  const visible = facets.filter((f) => !f.hidden);
  const anyActive = filtered || activeFilterCount(visible, values) > 0 || text.trim() !== "";

  const clearAll = (event: MouseEvent<HTMLButtonElement>) => {
    if (onClear) {
      onClear();
    } else {
      const next: Record<string, FilterValue> = { ...values };
      for (const f of visible) next[f.id] = f.initial ?? null;
      onValuesChange(next);
      onSearchChange?.("");
    }
    forget();
    setCleared((times) => times + 1);
    // The button goes with the last filter: the keyboard stays at its place.
    const bar = event.currentTarget.closest<HTMLElement>('[data-slot="filter-bar"]');
    if (bar) focusPlace(bar);
  };

  const field = onSearchChange ? (
    <SearchInput
      value={text}
      onValueChange={setText}
      placeholder={searchPlaceholder}
      aria-label={searchLabel ?? searchPlaceholder}
      maxLength={searchMaxLength}
      // Only for a page whose first step is the search, and never on a phone, whose keyboard would cover the page.
      autoFocus={searchAutoFocus && !phone}
      className={cn(
        "w-full",
        !joined && "md:w-72 lg:w-80",
        // Joined: the frame around it draws the border and the focus ring;
        // a hairline divides the field from the chips under or beside it.
        joined && "rounded-none border-0 bg-transparent has-[input:focus-visible]:shadow-none md:h-auto",
        joined &&
          (visible.length > 0 || trailing) &&
          "border-b hover:border-(--input-border) has-[input:focus-visible]:border-(--input-border) md:border-r md:border-b-0",
      )}
    />
  ) : null;

  const chips = visible.map((f) => (
    <FilterFacetChip
      key={f.type === "text" ? `${f.id}-${cleared}` : f.id}
      facet={f}
      value={values[f.id]}
      delay={searchDelay}
      mobile={mobile}
      joined={joined}
      onValueChange={(v) => onValuesChange({ ...values, [f.id]: v })}
    />
  ));

  // A phone has the button at the end of the joined row of chips, where it takes no row of its own.
  const clearsInRow = joined && (visible.length > 0 || Boolean(trailing));
  const clear = anyActive ? (
    <button
      type="button"
      onClick={clearAll}
      className={cn(
        "inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 font-medium text-muted-foreground text-sm outline-none hover:bg-(--surface-hover) hover:text-foreground focus-visible:shadow-(--focus-shadow) md:h-(--control-h-md) [&_svg]:size-3.5",
        clearsInRow && "max-md:hidden",
      )}
    >
      <XIcon aria-hidden />
      {clearLabel}
    </button>
  ) : null;

  return (
    <div
      data-slot="filter-bar"
      data-joined={joined ? "" : undefined}
      className={cn(
        "grid min-w-0 gap-2 md:flex md:flex-1 md:flex-wrap md:items-center md:gap-x-2 md:gap-y-2",
        // The smallest width of the field, with the frame around it. In a row what stands beside the bar narrows then,
        // or the bar goes under it; with less room the field would leave the bar, and the page.
        joined && "md:min-w-[calc(10rem+2px)]",
        className,
      )}
      {...props}
    >
      {!joined ? field : null}
      {!joined && (visible.length > 0 || trailing || children || anyActive) ? (
        <fieldset
          ref={strip.ref}
          // Phones: one row that scrolls sideways, and fades at its end while more stands there; the padding keeps focus
          // rings unclipped.
          className={cn(
            "relative -m-(--ring-w) flex min-w-0 items-center gap-2 overflow-x-auto p-(--ring-w) scrollbar-none md:m-0 md:flex-wrap md:overflow-visible md:p-0",
            strip.hidden && "fade-end md:[mask-image:none]!",
          )}
        >
          <legend className="sr-only">{label}</legend>
          {chips}
          {trailing}
          {children}
          {clear}
        </fieldset>
      ) : null}
      {joined && (field || visible.length > 0 || trailing) ? (
        <div
          data-slot="filter-bar-group"
          // One frame like a field's: the chips under the field on phones, beside it from md. From md it takes
          // the room of the row up to its own width, so the field narrows and the chips scroll before
          // "Filtreleri temizle" and the controls beside it leave the row; only below 20rem do they wrap.
          className={cn(
            "flex min-w-0 flex-col rounded-md border border-(--input-border) bg-(--input-bg) transition-[box-shadow,border-color] duration-(--duration-fast) md:h-(--control-h-md) md:max-w-max md:flex-[1_1_20rem] md:flex-row",
            // The search field has the ring of the frame; a facet has its own, inside.
            "hover:border-(--input-border-hover) has-[input[type=search]:focus-visible]:border-(--input-border-focus) has-[input[type=search]:focus-visible]:shadow-(--focus-shadow-bordered)",
          )}
        >
          {field ? (
            // A track between two widths, so that the smallest width of the bar has 10rem for the field, and its own
            // width all of it: a page keeps the bar beside its title as long as the smallest one fits.
            <div className="md:grid md:grid-cols-[minmax(10rem,18rem)] lg:grid-cols-[minmax(10rem,20rem)]">
              {field}
            </div>
          ) : null}
          {visible.length > 0 || trailing ? (
            // biome-ignore lint/a11y/useSemanticElements: a fieldset around the row does not stretch its chips.
            <div
              role="group"
              aria-label={label}
              data-slot="filter-bar-row"
              // Chrome leaves a partly hidden facet where it is when it takes
              // focus from the keyboard; this brings it, and the × inside it,
              // fully into view, clear of the edge and of the fade by the
              // scroll padding. A press focuses on pointer down, and a scroll
              // then would move the chip from under the pointer before the
              // click. Focus in a chip's picker bubbles here through its
              // portal: not that.
              onFocus={(e) => {
                if (!e.currentTarget.contains(e.target) || !e.target.matches(":focus-visible")) return;
                // The whole facet, with the name before the field that has the focus.
                const facet = e.target.closest('[data-slot="filter-facet-chip"]') ?? e.target;
                if (facet.closest('[data-slot="filter-bar-chips"]'))
                  facet.scrollIntoView({ block: "nearest", inline: "nearest" });
              }}
              // Phones: a full-width row under the field. From md the row keeps its width while the field
              // narrows to 10rem. The outer corners follow the frame's, inside its 1px border, and clip a
              // tinted chip there.
              className={cn(
                "flex h-[max(var(--control-h-md),2.5rem)] min-w-0 items-stretch overflow-hidden md:h-auto",
                field
                  ? "rounded-b-[calc(var(--radius-md)-1px)] md:max-w-[calc(100%-var(--spacing)*40)] md:shrink-0 md:rounded-l-none md:rounded-r-[calc(var(--radius-md)-1px)]"
                  : "rounded-[calc(var(--radius-md)-1px)]",
              )}
            >
              {visible.length > 0 ? (
                <div
                  ref={strip.ref}
                  data-slot="filter-bar-chips"
                  // The facets scroll once the row has no more room. They fade
                  // at their end while chips are hidden there, so the last one
                  // is clear once scrolled to.
                  className={cn(
                    "relative flex min-w-0 scroll-ps-1 scroll-pe-8 items-stretch divide-x divide-(--input-border) overflow-x-auto overflow-y-hidden scrollbar-none",
                    strip.hidden && "fade-end",
                  )}
                >
                  {chips}
                </div>
              ) : null}
              {trailing ? (
                // After the facets and never scrolled away with them, such as the advanced filter.
                <div
                  data-slot="filter-bar-trailing"
                  // Without facets the row has room, so a chip that shows only its icon on a phone shows its label here.
                  data-alone={visible.length === 0 ? "" : undefined}
                  className={cn(
                    "flex shrink-0 items-stretch divide-x divide-(--input-border)",
                    visible.length > 0 && "border-(--input-border) border-l",
                  )}
                >
                  {trailing}
                </div>
              ) : null}
              {anyActive ? (
                <button
                  type="button"
                  aria-label={clearLabel}
                  onClick={clearAll}
                  className="ml-auto inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap border-(--input-border) border-l px-3 font-medium text-muted-foreground text-sm outline-none hover:bg-(--input-hover) hover:text-foreground focus-visible:shadow-(--focus-shadow-inset) active:bg-(--surface-active) md:hidden [&_svg]:size-3.5"
                >
                  <XIcon aria-hidden />
                  {clearShortLabel}
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}
      {joined && (children || clear) ? (
        <div
          className={cn(
            "flex min-w-0 flex-wrap items-center gap-2 md:shrink-0 md:flex-nowrap",
            clearsInRow && !children && "max-md:hidden",
          )}
        >
          {children}
          {clear}
        </div>
      ) : null}
      {summary !== undefined && summary !== null ? (
        <p aria-live="polite" className="tabular text-muted-foreground text-sm md:ml-auto">
          {summary}
        </p>
      ) : null}
    </div>
  );
}
