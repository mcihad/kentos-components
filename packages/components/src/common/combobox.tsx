import { CheckIcon, ChevronDownIcon, ChevronsUpDownIcon, PlusIcon, XIcon } from "lucide-react";
import { Popover as PopoverPrimitive, Slot } from "radix-ui";
import {
  type ComponentType,
  type ReactElement,
  type ReactNode,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { usePortalContainer } from "../lib/fullscreen";
import { foldText, matchesQuery } from "../lib/search";
import { useIsMobile } from "../lib/use-mobile";
import { ariaOn, cn, idRefs } from "../lib/utils";
import { useKitWords } from "../lib/words";
import { Badge } from "../ui/badge";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "../ui/command";
import { ActionSheet, ActionSheetContent } from "./action-sheet";
import { Spinner } from "./spinner";

/*
 * Pickers with a search box: Combobox chooses one value, MultiSelect several.
 * On desktop the list drops down under the field; on phones it opens as a
 * bottom sheet with a large touch target per row. Matching is Turkish-aware
 * ("istanbul" finds "İstanbul", "cankaya" finds "Çankaya") and also looks at
 * each option's keywords. For server-side search pass onSearchChange (the
 * list is then shown as given) and loading.
 *
 *   <Combobox options={districts} value={district} onValueChange={setDistrict} placeholder="İlçe seçin" />
 *   <MultiSelect options={tags} value={tags} onValueChange={setTags} placeholder="Etiket ekleyin" />
 *
 * MultiSelectButton is MultiSelect for a toolbar or a page's filters: one
 * line beside Selects, the choice in words instead of badges.
 *
 *   <MultiSelectButton label="Proje" allLabel="Tüm projeler" countLabel={(n) => `${n} proje`}
 *     options={projects} value={slugs} onValueChange={setSlugs} />
 */

export type ComboboxOption = {
  value: string;
  label: string;
  description?: ReactNode;
  icon?: ComponentType<{ className?: string }>;
  /** Drawn before the label in place of `icon`: an avatar, a flag. */
  media?: ReactNode;
  /** Options with the same group are listed under that heading, in order of first appearance. */
  group?: string;
  /** Extra words the search matches (codes, old names). */
  keywords?: readonly string[];
  disabled?: boolean;
};

type PickerText = {
  /** Shown in the field while nothing is chosen. */
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: ReactNode;
  /** Title of the phone sheet; defaults to the placeholder. */
  title?: string;
};

type PickerBase = PickerText & {
  options: readonly ComboboxOption[];
  /** Server-side search: called with the query; the options are shown unfiltered. */
  onSearchChange?: (query: string) => void;
  loading?: boolean;
  disabled?: boolean;
  id?: string;
  className?: string;
  "aria-label"?: string;
  "aria-invalid"?: boolean | "true" | "false";
  "aria-describedby"?: string;
  /** Forces the phone (true) or desktop (false) presentation. */
  mobile?: boolean;
};

const triggerClass = cn(
  "flex w-full min-w-0 items-center gap-2 rounded-md border border-(--input-border) bg-(--input-bg) px-2.5 text-left text-base text-foreground outline-none md:text-sm transition-[color,box-shadow,border-color] duration-(--duration-fast)",
  "hover:border-(--input-border-hover) focus-visible:border-(--input-border-focus) focus-visible:shadow-(--focus-shadow-bordered)",
  "data-[state=open]:border-(--input-border-focus)",
  "disabled:cursor-not-allowed disabled:bg-(--surface-muted) disabled:opacity-70",
  "aria-invalid:border-(--input-border-invalid) aria-invalid:bg-(--input-bg-invalid) aria-invalid:focus-visible:border-destructive aria-invalid:focus-visible:shadow-(--shadow-focus-danger-bordered)",
  "[&_svg]:pointer-events-none [&_svg]:shrink-0",
);

function useFiltered(options: readonly ComboboxOption[], query: string, server: boolean) {
  return useMemo(() => {
    const shown = server ? options : options.filter((o) => matchesQuery(query, o.label, o.keywords));
    const groups = new Map<string, ComboboxOption[]>();
    for (const o of shown) {
      const key = o.group ?? "";
      const list = groups.get(key);
      if (list) list.push(o);
      else groups.set(key, [o]);
    }
    return [...groups.entries()];
  }, [options, query, server]);
}

/** Props of `ComboboxList`. */
export type ComboboxListProps = {
  options: readonly ComboboxOption[];
  isSelected: (value: string) => boolean;
  onPick: (option: ComboboxOption) => void;
  /** Draws a check box before every option (the list stays open while picking). */
  multiple: boolean;
  /** Shows the search box above the list (default true); short lists read better without it. */
  searchable?: boolean;
  searchPlaceholder?: string;
  emptyText?: ReactNode;
  onSearchChange?: (query: string) => void;
  loading?: boolean;
  /** Phone sheet presentation: taller rows, the list fills the sheet. */
  sheet: boolean;
  /**
   * Offers to add what was typed when no option reads the same: a last row
   * "“Koli” ekle" calls this with the trimmed query.
   */
  onCreate?: (query: string) => void;
  /** Text of the add row; `“{query}” ekle` by default. Null offers no row, for a text that cannot be added. */
  createLabel?: (query: string) => ReactNode;
};

// A phone sheet row: taller, and on touch the keyboard's highlight (which a touch never moves on
// purpose) gives way to a press, so no row looks picked that is not.
const sheetRow =
  "min-h-11 rounded-lg px-3 text-md pointer-coarse:data-[selected=true]:bg-transparent pointer-coarse:active:bg-(--surface-hover)";

/**
 * The search box and option list of `Combobox` and `MultiSelect`, for pickers
 * with their own trigger and frame (a filter chip, a toolbar button).
 */
export function ComboboxList({
  options,
  isSelected,
  onPick,
  multiple,
  searchable = true,
  searchPlaceholder: ownSearchPlaceholder,
  emptyText: ownEmptyText,
  onSearchChange,
  loading,
  sheet,
  onCreate,
  createLabel: ownCreateLabel,
}: ComboboxListProps) {
  const say = useKitWords();
  const searchPlaceholder = ownSearchPlaceholder ?? say("Ara");
  const emptyText = ownEmptyText ?? say("Eşleşen seçenek yok.");
  const createLabel = ownCreateLabel ?? ((q: string) => say("“{0}” ekle", q));
  const [query, setQuery] = useState("");
  const groups = useFiltered(options, query, !!onSearchChange);
  const typed = query.trim();
  const addText =
    onCreate && typed && !loading && !options.some((o) => foldText(o.label) === foldText(typed))
      ? createLabel(typed)
      : null;
  const canCreate = addText !== null && addText !== undefined && addText !== false;
  const createValue = `__create__${typed}`;
  // The highlighted row. cmdk loses it when rows arrive after typing (a server search) or
  // change under it; keep it on a row that exists: the picked one while nothing is typed (so
  // the list opens on it), else the first.
  const [active, setActive] = useState("");
  const rowValues = groups
    .flatMap(([, items]) => items.filter((o) => !o.disabled).map((o) => o.value))
    .concat(canCreate ? [createValue] : []);
  const rowsKey = rowValues.join("\u0001");
  const list = useRef<HTMLDivElement>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: rowsKey stands for rowValues; the query and the pick are read when rows change.
  useLayoutEffect(() => {
    if (rowValues.includes(active)) return;
    const picked = typed ? undefined : rowValues.find(isSelected);
    setActive(picked ?? rowValues[0] ?? "");
    // cmdk scrolls to the row that the keys reach, not to one that it is given: a long list opened at its top.
    const box = list.current;
    const row = picked === undefined ? null : box?.querySelector<HTMLElement>("[data-checked]");
    if (box && row) box.scrollTop = row.offsetTop - (box.clientHeight - row.offsetHeight) / 2;
  }, [rowsKey, active]);
  // Without a search box nothing in the list takes focus, and the arrow keys
  // are handled on the list's root: focus it so the keyboard works at once.
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!searchable && !sheet) root.current?.focus();
  }, [searchable, sheet]);
  return (
    <Command
      ref={root}
      label={searchPlaceholder}
      tabIndex={searchable ? undefined : -1}
      shouldFilter={false}
      loop
      value={active}
      onValueChange={setActive}
      className={cn("bg-transparent outline-none", sheet && "min-h-0 flex-1")}
    >
      {searchable ? (
        <CommandInput
          value={query}
          onValueChange={(q) => {
            setQuery(q);
            onSearchChange?.(q);
          }}
          placeholder={searchPlaceholder}
          // A phone keyboard would cover half of a short list; desktop types at once.
          autoFocus={!sheet}
          className={cn(sheet && "text-base")}
        />
      ) : null}
      <CommandList
        ref={list}
        className={cn("relative", sheet ? "max-h-none min-h-0 flex-1" : "max-h-72", !searchable && "p-1")}
      >
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-6 text-muted-foreground text-sm">
            <Spinner />
            {say("Yükleniyor…")}
          </div>
        ) : canCreate ? null : (
          <CommandEmpty className="py-6 text-center text-muted-foreground text-sm">{emptyText}</CommandEmpty>
        )}
        {loading
          ? null
          : groups.map(([group, items]) => (
              <CommandGroup key={group} heading={group || undefined}>
                {items.map((o) => {
                  const selected = isSelected(o.value);
                  const Icon = o.icon;
                  return (
                    <CommandItem
                      key={o.value}
                      value={o.value}
                      disabled={o.disabled}
                      onSelect={() => onPick(o)}
                      aria-selected={undefined}
                      data-checked={selected || undefined}
                      className={cn(
                        "gap-2.5 data-[selected=true]:bg-(--surface-hover) data-[selected=true]:text-foreground",
                        sheet && sheetRow,
                      )}
                    >
                      {multiple ? (
                        <span
                          aria-hidden
                          className={cn(
                            "grid size-4 shrink-0 place-items-center rounded-[4px] border border-input",
                            selected && "border-primary bg-primary text-primary-foreground",
                          )}
                        >
                          {selected ? <CheckIcon className="size-3 text-current" /> : null}
                        </span>
                      ) : null}
                      {o.media ?? (Icon ? <Icon /> : null)}
                      <span className="grid min-w-0 flex-1">
                        <span className={cn("truncate", selected && !multiple && "font-medium")}>
                          {o.label}
                        </span>
                        {o.description ? (
                          <span className="truncate text-muted-foreground text-xs">{o.description}</span>
                        ) : null}
                      </span>
                      {!multiple && selected ? <CheckIcon className="text-(--text-brand)" /> : null}
                    </CommandItem>
                  );
                })}
              </CommandGroup>
            ))}
        {canCreate ? (
          <CommandGroup className="border-t first:border-t-0">
            <CommandItem
              value={createValue}
              onSelect={() => onCreate?.(typed)}
              className={cn(
                "gap-2.5 text-(--text-brand) data-[selected=true]:bg-(--surface-hover) data-[selected=true]:text-(--text-brand)",
                sheet && sheetRow,
              )}
            >
              <PlusIcon className="text-current" />
              <span className="min-w-0 flex-1 truncate">{addText}</span>
            </CommandItem>
          </CommandGroup>
        ) : null}
      </CommandList>
    </Command>
  );
}

/**
 * The button that opens the list: the popover's own trigger on desktop (so a
 * second click closes it), a plain button that opens the sheet on phones.
 */
function TriggerSlot({
  sheet,
  onOpen,
  children,
}: {
  sheet: boolean;
  onOpen: () => void;
  children: ReactElement;
}) {
  if (sheet) return <Slot.Root onClick={onOpen}>{children}</Slot.Root>;
  return <PopoverPrimitive.Trigger asChild>{children}</PopoverPrimitive.Trigger>;
}

/** Dropdown on desktop, bottom sheet on phones, around the given trigger. */
function PickerFrame({
  open,
  onOpenChange,
  trigger,
  title,
  sheet,
  tall,
  boxed = false,
  doneLabel,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  trigger: ReactNode;
  title: string;
  sheet: boolean;
  /** Keeps a long list's sheet the same height while the search narrows it. */
  tall: boolean;
  /** The button is only a part of the field: the list stands under the whole of it, and is as wide. */
  boxed?: boolean;
  doneLabel: string;
  children: (sheet: boolean) => ReactNode;
}) {
  const container = usePortalContainer();
  const content = useRef<HTMLDivElement>(null);
  if (sheet) {
    return (
      <>
        {trigger}
        <ActionSheet open={open} onOpenChange={onOpenChange}>
          <ActionSheetContent
            title={title}
            cancelLabel={doneLabel}
            className={cn(tall && "h-[min(80svh,40rem)]")}
            // The list scrolls under a fixed search box.
            bodyClassName="overflow-hidden"
          >
            {children(true)}
          </ActionSheetContent>
        </ActionSheet>
      </>
    );
  }
  return (
    <PopoverPrimitive.Root open={open} onOpenChange={onOpenChange}>
      {/* Nothing around the trigger: the class of the caller goes on the outermost element, so a width counts in a row. */}
      {boxed ? <PopoverPrimitive.Anchor asChild>{trigger}</PopoverPrimitive.Anchor> : trigger}
      <PopoverPrimitive.Portal container={container}>
        <PopoverPrimitive.Content
          ref={content}
          align="start"
          sideOffset={4}
          collisionPadding={8}
          // A field that took the focus while this list closed, such as the next one that opened, keeps it.
          onCloseAutoFocus={(event) => {
            const active = document.activeElement;
            if (active && active !== document.body && !content.current?.contains(active))
              event.preventDefault();
          }}
          className="z-50 w-(--radix-popover-trigger-width) min-w-60 max-w-[calc(100vw-1rem)] origin-(--radix-popover-content-transform-origin) overflow-hidden rounded-lg border bg-popover text-popover-foreground shadow-(--shadow-lg) outline-none data-[state=closed]:animate-out data-[state=open]:animate-in data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95"
        >
          {children(false)}
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}

/**
 * What the field of a `Combobox` shows: the label of the chosen option, else `valueText` while a value is set that no
 * option stands for (a server search that has moved on), else nothing, which shows the placeholder.
 */
export function comboboxText(
  options: readonly ComboboxOption[],
  value: string | null,
  valueText?: string,
): string | null {
  const selected = options.find((o) => o.value === value);
  if (selected) return selected.label;
  return value !== null && valueText !== undefined ? valueText : null;
}

/** Chooses one option from a searchable list. */
export function Combobox({
  options,
  value,
  onValueChange,
  placeholder: ownPlaceholder,
  title,
  clearable = false,
  clearLabel: ownClearLabel,
  disabled,
  id,
  className,
  mobile,
  searchPlaceholder,
  emptyText,
  onSearchChange,
  loading,
  onCreate,
  createLabel,
  valueText,
  open: ownOpen,
  onOpenChange,
  ...aria
}: PickerBase & {
  value: string | null;
  onValueChange: (value: string | null) => void;
  /** Shows an × that empties the field. */
  clearable?: boolean;
  clearLabel?: string;
  /**
   * Offers to take what was typed when no option reads the same: a last row "“Koli” ekle" calls this with the trimmed
   * query, and the list closes. Set `value` to something that no option has, and its text as `valueText`.
   */
  onCreate?: (query: string) => void;
  /** Text of the last row of `onCreate`; `“{query}” ekle` by default. Null offers no row, for a text that cannot be taken. */
  createLabel?: (query: string) => ReactNode;
  /**
   * What the field shows while `value` is set but no option stands for it: a place that a server search no longer
   * lists, or a text that was typed. Without it the field shows its placeholder then.
   */
  valueText?: string;
  /** Whether the list is open, to open it from outside: the next field after a choice. */
  open?: boolean;
  /** Hears the list open and close, from the field and from the keyboard. */
  onOpenChange?: (open: boolean) => void;
}) {
  const say = useKitWords();
  const placeholder = ownPlaceholder ?? say("Seçin");
  const clearLabel = ownClearLabel ?? say("Seçimi temizle");
  const [ownState, setOwnState] = useState(false);
  const open = ownOpen ?? ownState;
  const setOpen = (next: boolean) => {
    setOwnState(next);
    onOpenChange?.(next);
  };
  const sheet = useIsMobile(mobile);
  const button = useRef<HTMLButtonElement>(null);
  const selected = options.find((o) => o.value === value);
  const text = comboboxText(options, value, valueText);
  const Icon = selected?.icon;
  // A <label> names the button and hides its text from screen readers: the value describes it.
  const valueId = useId();
  const showClear = clearable && value !== null && !disabled;

  const trigger = (
    // As high as its button, also in a row with something taller: the × stands on it.
    <div className={cn("relative h-fit w-full min-w-0", className)}>
      <TriggerSlot sheet={sheet} onOpen={() => setOpen(true)}>
        <button
          ref={button}
          id={id}
          type="button"
          role="combobox"
          aria-expanded={open}
          aria-haspopup="listbox"
          aria-label={aria["aria-label"]}
          aria-describedby={idRefs(valueId, aria["aria-describedby"])}
          aria-invalid={aria["aria-invalid"]}
          disabled={disabled}
          data-placeholder={text === null ? "" : undefined}
          className={cn(
            triggerClass,
            "relative h-[max(var(--control-h-md),2.5rem)] pr-9 md:h-(--control-h-md)",
            showClear && "pr-16 md:pr-14",
          )}
        >
          {Icon ? <Icon className="size-4 text-muted-foreground" /> : null}
          <span id={valueId} className={cn("min-w-0 flex-1 truncate", text === null && "text-subtle")}>
            {text ?? placeholder}
          </span>
          {/* Pinned to the edge so the clear button sits beside it, as in MultiSelect. */}
          <ChevronsUpDownIcon className="absolute top-1/2 right-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
        </button>
      </TriggerSlot>
      {showClear ? (
        <button
          type="button"
          aria-label={clearLabel}
          onClick={() => {
            onValueChange(null);
            button.current?.focus();
          }}
          className="absolute top-1/2 right-7 grid size-9 -translate-y-1/2 place-items-center rounded-sm text-muted-foreground outline-none after:absolute after:content-[''] hover:bg-(--surface-hover) hover:text-foreground focus-visible:shadow-(--focus-shadow) max-md:after:-inset-0.5 md:size-7 md:pointer-coarse:after:-inset-1.5 [&>svg]:size-3.5"
        >
          <XIcon />
        </button>
      ) : null}
    </div>
  );

  return (
    <PickerFrame
      open={open}
      onOpenChange={setOpen}
      trigger={trigger}
      title={title ?? placeholder}
      sheet={sheet}
      tall={options.length > 6 || !!onSearchChange}
      doneLabel={say("Vazgeç")}
    >
      {(sheet) => (
        <ComboboxList
          searchPlaceholder={searchPlaceholder}
          emptyText={emptyText}
          onSearchChange={onSearchChange}
          loading={loading}
          options={options}
          multiple={false}
          sheet={sheet}
          isSelected={(v) => v === value}
          onPick={(o) => {
            onValueChange(o.value);
            setOpen(false);
          }}
          onCreate={
            onCreate &&
            ((query) => {
              onCreate(query);
              setOpen(false);
            })
          }
          createLabel={createLabel}
        />
      )}
    </PickerFrame>
  );
}

/**
 * Chooses several options. The field shows the choices as badges (the first
 * maxBadges, then "+n"); each badge has its own remove button. The list stays
 * open while picking.
 */
export function MultiSelect({
  options,
  value,
  onValueChange,
  placeholder: ownPlaceholder,
  title,
  maxBadges = 3,
  removeLabel: ownRemoveLabel,
  clearLabel: ownClearLabel,
  disabled,
  id,
  className,
  mobile,
  searchPlaceholder,
  emptyText,
  onSearchChange,
  loading,
  ...aria
}: PickerBase & {
  value: readonly string[];
  onValueChange: (value: string[]) => void;
  /** Badges shown before collapsing the rest into "+n". */
  maxBadges?: number;
  removeLabel?: (label: string) => string;
  clearLabel?: string;
}) {
  const say = useKitWords();
  const placeholder = ownPlaceholder ?? say("Seçin");
  const clearLabel = ownClearLabel ?? say("Tümünü temizle");
  const removeLabel = ownRemoveLabel ?? ((label: string) => say("{0} seçimini kaldır", label));
  const [open, setOpen] = useState(false);
  const sheet = useIsMobile(mobile);
  const button = useRef<HTMLButtonElement>(null);
  const byValue = useMemo(() => new Map(options.map((o) => [o.value, o])), [options]);
  const chosen = value.map((v) => byValue.get(v) ?? { value: v, label: v });
  const shown = chosen.slice(0, maxBadges);
  const hidden = chosen.length - shown.length;
  const names = chosen.map((o) => o.label).join(", ");
  const valueId = useId();
  // A <label> names the field by its id: then what is chosen describes it, as in a Combobox. An id that no label points
  // at leaves it the name of its own.
  const [hasLabel, setHasLabel] = useState(true);
  useEffect(() => {
    if (id) setHasLabel(!!button.current?.labels?.length);
  }, [id]);
  const ownName = aria["aria-label"] === undefined && !(id && hasLabel);
  const toggle = (v: string) =>
    onValueChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v]);

  const trigger = (
    <div
      data-slot="multi-select"
      className={cn(
        triggerClass,
        "relative h-fit min-h-[max(var(--control-h-md),2.5rem)] flex-wrap gap-1 py-[3px] pr-16 md:min-h-(--control-h-md) md:pr-14",
        "has-[[data-trigger]:focus-visible]:border-(--input-border-focus) has-[[data-trigger]:focus-visible]:shadow-(--focus-shadow-bordered)",
        open && "border-(--input-border-focus)",
        disabled && "cursor-not-allowed bg-(--surface-muted) opacity-70",
        ariaOn(aria["aria-invalid"]) &&
          "border-(--input-border-invalid) bg-(--input-bg-invalid) has-[[data-trigger]:focus-visible]:border-destructive has-[[data-trigger]:focus-visible]:shadow-(--shadow-focus-danger-bordered)",
        className,
      )}
    >
      {/* The trigger covers the field; badges and the clear button sit above it. It comes before them, so that whatever goes
          into the field, such as a window that opens, starts at the field and not at the × of its first badge. */}
      <TriggerSlot sheet={sheet} onOpen={() => setOpen(true)}>
        <button
          ref={button}
          id={id}
          type="button"
          role="combobox"
          data-trigger
          aria-expanded={open}
          aria-haspopup="listbox"
          aria-label={ownName ? (names ? `${placeholder}: ${names}` : placeholder) : aria["aria-label"]}
          aria-describedby={idRefs(!ownName && valueId, aria["aria-describedby"])}
          aria-invalid={aria["aria-invalid"]}
          disabled={disabled}
          data-placeholder={chosen.length ? undefined : ""}
          className={cn(
            "text-left outline-none disabled:cursor-not-allowed",
            // Out of the row of chips, where it would wrap and open an empty line under them.
            chosen.length
              ? "absolute inset-0"
              : "min-w-16 flex-1 self-stretch before:absolute before:inset-0 before:content-['']",
          )}
        >
          <span id={valueId} className={names ? "sr-only" : "text-subtle"}>
            {names || placeholder}
          </span>
        </button>
      </TriggerSlot>
      {shown.map((o) => (
        <Badge
          key={o.value}
          variant="secondary"
          // One row of chips makes the field as high as an Input: 3px above and below them, and the border.
          className="h-[calc(max(var(--control-h-md),2.5rem)-8px)] max-w-40 gap-0.5 overflow-visible bg-(--input-chip-bg) pr-0.5 md:h-[calc(var(--control-h-md)-8px)]"
        >
          <span className="truncate">{o.label}</span>
          <button
            type="button"
            aria-label={removeLabel(o.label)}
            disabled={disabled}
            onClick={() => {
              toggle(o.value);
              // It goes with its badge.
              button.current?.focus();
            }}
            className="relative z-10 grid size-8 place-items-center rounded-sm opacity-60 outline-none after:absolute after:content-[''] hover:bg-(--surface-active) hover:opacity-100 focus-visible:shadow-(--focus-shadow) after:-inset-1 md:size-4 md:pointer-coarse:size-8 md:pointer-fine:after:hidden [&>svg]:size-3"
          >
            <XIcon />
          </button>
        </Badge>
      ))}
      {hidden > 0 ? (
        <Badge variant="outline" className="tabular">
          +{hidden}
        </Badge>
      ) : null}
      {chosen.length > 0 && !disabled ? (
        <button
          type="button"
          aria-label={clearLabel}
          onClick={() => {
            onValueChange([]);
            button.current?.focus();
          }}
          className="absolute top-1/2 right-7 z-10 grid size-9 -translate-y-1/2 place-items-center rounded-sm text-muted-foreground outline-none after:absolute after:content-[''] hover:bg-(--surface-hover) hover:text-foreground focus-visible:shadow-(--focus-shadow) max-md:after:-inset-0.5 md:size-7 md:pointer-coarse:after:-inset-1.5 [&>svg]:size-3.5"
        >
          <XIcon />
        </button>
      ) : null}
      <ChevronsUpDownIcon className="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
    </div>
  );

  return (
    <PickerFrame
      open={open}
      onOpenChange={setOpen}
      trigger={trigger}
      title={title ?? placeholder}
      sheet={sheet}
      tall={options.length > 6 || !!onSearchChange}
      boxed
      doneLabel={value.length ? say("Bitti ({0})", value.length) : say("Bitti")}
    >
      {(sheet) => (
        <ComboboxList
          searchPlaceholder={searchPlaceholder}
          emptyText={emptyText}
          onSearchChange={onSearchChange}
          loading={loading}
          options={options}
          multiple
          sheet={sheet}
          isSelected={(v) => value.includes(v)}
          onPick={(o) => toggle(o.value)}
        />
      )}
    </PickerFrame>
  );
}

/** What the button of `MultiSelectButton` says: everything, the one choice, or how many. */
export function multiSelectText(
  options: readonly ComboboxOption[],
  value: readonly string[],
  allLabel: string,
  countLabel: (count: number) => string,
): string {
  if (value.length > 1) return countLabel(value.length);
  const [only] = value;
  if (only === undefined) return allLabel;
  return options.find((o) => o.value === only)?.label ?? only;
}

/**
 * Several choices in one line, sized and drawn like `Select`: for toolbars
 * and page filters, where badges would push the row about. Choosing nothing
 * means everything (`allLabel`); one choice shows its name, more their
 * number. A dropdown on desktop, a bottom sheet on phones.
 */
export function MultiSelectButton({
  options,
  value,
  onValueChange,
  label,
  allLabel: ownAllLabel,
  countLabel: ownCountLabel,
  clearLabel: ownClearLabel,
  icon: Icon,
  size = "sm",
  searchable = options.length > 7,
  searchPlaceholder,
  emptyText,
  loading,
  disabled,
  id,
  className,
  mobile,
}: {
  options: readonly ComboboxOption[];
  value: readonly string[];
  onValueChange: (value: string[]) => void;
  /** What is chosen, a noun: "Proje". Names the button and titles the phone sheet. */
  label: string;
  /** Shown while nothing is chosen: "Tüm projeler". */
  allLabel?: string;
  countLabel?: (count: number) => string;
  /** The row that empties the choice; reads `allLabel` by default. */
  clearLabel?: string;
  icon?: ComponentType<{ className?: string }>;
  /** Heights of `Select` (default `sm`). */
  size?: "sm" | "default";
  /** Search box above the options; on by default above seven. */
  searchable?: boolean;
  searchPlaceholder?: string;
  emptyText?: ReactNode;
  loading?: boolean;
  disabled?: boolean;
  id?: string;
  className?: string;
  /** Forces the phone (true) or desktop (false) presentation. */
  mobile?: boolean;
}) {
  const say = useKitWords();
  const allLabel = ownAllLabel ?? say("Tümü");
  const clearLabel = ownClearLabel ?? allLabel;
  const countLabel = ownCountLabel ?? ((count: number) => say("{0} seçili", count));
  const [open, setOpen] = useState(false);
  const sheet = useIsMobile(mobile);
  const text = multiSelectText(options, value, allLabel, countLabel);
  const all = value.length === 0;

  const trigger = (
    <TriggerSlot sheet={sheet} onOpen={() => setOpen(true)}>
      <button
        id={id}
        type="button"
        data-slot="multi-select-button"
        data-size={size}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label={`${label}: ${text}`}
        disabled={disabled}
        className={cn(
          triggerClass,
          "w-fit whitespace-nowrap md:min-w-auto data-[size=default]:h-[max(var(--control-h-md),2.5rem)] data-[size=sm]:h-[max(var(--control-h-sm),2.25rem)] md:data-[size=default]:h-(--control-h-md) md:data-[size=sm]:h-(--control-h-sm) md:data-[size=sm]:text-xs",
          className,
        )}
      >
        {Icon ? <Icon aria-hidden className="size-3.5 text-muted-foreground" /> : null}
        <span className="max-w-40 truncate">{text}</span>
        <ChevronDownIcon aria-hidden className="size-4 text-muted-foreground opacity-50" />
      </button>
    </TriggerSlot>
  );

  return (
    <PickerFrame
      open={open}
      onOpenChange={setOpen}
      trigger={trigger}
      title={label}
      sheet={sheet}
      tall={options.length > 6}
      doneLabel={all ? say("Kapat") : say("Bitti ({0})", value.length)}
    >
      {(sheet) => (
        <>
          <button
            type="button"
            aria-pressed={all}
            onClick={() => onValueChange([])}
            className={cn(
              "flex w-full shrink-0 items-center gap-2 text-left outline-none hover:bg-(--surface-hover) focus-visible:shadow-(--focus-shadow-inset) aria-pressed:font-semibold [&_svg]:size-4 [&_svg]:text-(--text-brand)",
              sheet
                ? "mb-1 min-h-11 rounded-lg px-3 text-md"
                : "min-h-[max(var(--control-h-md),2.25rem)] border-b px-3 text-sm",
            )}
          >
            <span className="min-w-0 flex-1 truncate">{clearLabel}</span>
            {all ? <CheckIcon aria-hidden /> : null}
          </button>
          <ComboboxList
            options={options}
            multiple
            searchable={searchable}
            searchPlaceholder={searchPlaceholder}
            emptyText={emptyText}
            loading={loading}
            sheet={sheet}
            isSelected={(v) => value.includes(v)}
            onPick={(o) =>
              onValueChange(
                value.includes(o.value) ? value.filter((v) => v !== o.value) : [...value, o.value],
              )
            }
          />
        </>
      )}
    </PickerFrame>
  );
}
