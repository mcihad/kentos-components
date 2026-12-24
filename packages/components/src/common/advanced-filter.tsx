import { SlidersHorizontalIcon } from "lucide-react";
import { type ComponentProps, type ReactNode, useId } from "react";
import type { FilterField, FilterGroup, FilterLimits } from "../lib/filter";
import { isTypingTarget } from "../lib/shortcut";
import { useIsMobile } from "../lib/use-mobile";
import { Button } from "../ui/button";
import {
  Drawer,
  DrawerBody,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "./drawer";
import { FilterBuilder, type FilterBuilderLabels, type FilterValueEditorProps } from "./filter-builder";
import { FilterChip } from "./filter-chip";
import { FilterForm, type FilterFormLabels } from "./filter-form";
import { SidePanel, useInSidePanelArea } from "./side-panel";

/**
 * The advanced filter of a list: `AdvancedFilterButton`, a chip for
 * `FilterBar` with the number of conditions in force, opens
 * `AdvancedFilterPanel`, a `FilterBuilder` with "Uygula" and "Temizle". On
 * desktop the panel slides in from the right without a backdrop and leaves
 * the page usable: clicks on the page keep it open, "Uygula" changes the
 * list, and the chip, × or Escape closes it. On phones it is a sheet from the
 * bottom that closes on "Uygula". Inside a `SidePanelArea`, such as the
 * dialog of `EntityPicker`, it opens on desktop at the right of the table,
 * inside the dialog, with a splitter between them; it works the same.
 * `templates` holds the saved structures of the list above the builder.
 * `view="form"` shows the conditions as a form to fill in (`FilterForm`), for
 * a filter that someone made once and uses every day; its panel is narrower
 * and leaves more of the list in sight. Enter in a field is "Uygula".
 *
 *   <FilterBar joined … trailing={
 *     <AdvancedFilterButton joined count={countConditions(applied)} aria-expanded={open} onClick={() => setOpen(!open)} />
 *   } />
 *   <AdvancedFilterPanel open={open} onOpenChange={setOpen} fields={fields}
 *     value={draft} onValueChange={setDraft} onApply={apply} onClear={clear} />
 */

/**
 * The chip that opens the advanced filter; `count` is the number of its conditions in force. A phone shows only its
 * icon and the count, so the facets beside it keep the row; screen readers read the label on every screen.
 */
export function AdvancedFilterButton({
  count = 0,
  label = "Gelişmiş filtre",
  joined,
  className,
  ...props
}: Omit<ComponentProps<"button">, "children"> & {
  count?: number;
  label?: string;
  /** A square segment of a joined `FilterBar`. */
  joined?: boolean;
}) {
  return (
    <FilterChip
      data-slot="advanced-filter-button"
      icon={SlidersHorizontalIcon}
      selected={count > 0}
      count={count > 0 ? count : undefined}
      // Screen readers read "Gelişmiş filtre 2 koşul", not a bare number.
      countLabel={count > 0 ? `${count} koşul` : undefined}
      joined={joined}
      aria-haspopup="dialog"
      // It opens a panel; it does not switch a filter. Conditions in force tint it.
      toggle={false}
      // It stands after the facets, which scroll beside it: a phone shows its icon and the count only.
      iconOnlyOnMobile
      className={className}
      {...props}
    >
      {label}
    </FilterChip>
  );
}

/**
 * The panel of the advanced filter: a drawer from the right without a backdrop on desktop, or the right side of the
 * `SidePanelArea` around it, such as in a dialog; a sheet on phones.
 */
export function AdvancedFilterPanel({
  open,
  onOpenChange,
  fields,
  value,
  onValueChange,
  view = "builder",
  limits,
  errors,
  renderValue,
  labels,
  formLabels,
  onApply,
  onClear,
  applied = true,
  found,
  error,
  templates,
  title = "Gelişmiş filtre",
  description = "Koşulları seçin, sonra “Uygula” ile listeyi filtreleyin.",
  applyLabel = "Uygula",
  clearLabel = "Temizle",
  pendingLabel = "Uygulanmamış değişiklikler var.",
  closeOnApply,
  sizeStorageKey = "kentos-advanced-filter-size",
  mobile,
  className,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  fields: readonly FilterField[];
  /** The conditions being edited. */
  value: FilterGroup;
  onValueChange: (value: FilterGroup) => void;
  /** `"form"`: only the names of the fields and their values, to fill in; `"builder"` chooses the fields and comparisons too. */
  view?: "builder" | "form";
  limits?: Partial<FilterLimits>;
  /** Messages by the `id` of a condition. */
  errors?: Readonly<Record<string, string>>;
  renderValue?: (props: FilterValueEditorProps) => ReactNode | undefined;
  labels?: Partial<FilterBuilderLabels>;
  /** Texts of the form. */
  formLabels?: Partial<FilterFormLabels>;
  /** "Uygula", or Enter in a field: the list takes the conditions. Returning false keeps the panel open, such as while a condition lacks its value. */
  onApply: () => unknown;
  /** "Temizle": no condition, or a form without values, and the list without the advanced filter. */
  onClear: () => void;
  /** Whether the list shows these conditions; false notes the changes not applied yet. */
  applied?: boolean;
  /**
   * What the list shows now, such as "20 başvuru", at the left of the buttons once no change waits for "Uygula": the foot of
   * a long table is out of sight. A phone, where "Uygula" closes the panel, leaves it out.
   */
  found?: ReactNode;
  /** A message about the whole filter, such as one that is too long, above the buttons. */
  error?: ReactNode;
  /** Above the builder: the saved templates of the list and saving one. */
  templates?: ReactNode;
  title?: string;
  description?: ReactNode;
  applyLabel?: string;
  clearLabel?: string;
  pendingLabel?: string;
  /** Closes the panel on "Uygula"; by default on phones only, where it covers the list. */
  closeOnApply?: boolean;
  /** Remembers under this key the width the user gave the panel (`lib/size-memory`), and that of a form under `<key>-form`. */
  sizeStorageKey?: string;
  /** Forces the phone (true) or desktop (false) presentation. */
  mobile?: boolean;
  className?: string;
}) {
  const phone = useIsMobile(mobile);
  const inArea = useInSidePanelArea();
  const formId = useId();
  /** A form is for typing: its first field gets the focus, not the choice of a template above it. */
  const firstField = () =>
    view === "form"
      ? document
          .getElementById(formId)
          ?.querySelector<HTMLElement>(":is(input:not([type=hidden]), button):not(:disabled)")
      : null;
  const shared = { fields, value, onValueChange, limits, errors, renderValue, mobile };
  const content = (
    <>
      {templates}
      {/* A form of its own, whose button stands in the footer: Enter in a field applies the filter. */}
      <form
        id={formId}
        noValidate
        className="min-w-0"
        onSubmit={(e) => {
          e.preventDefault();
          if (onApply() === false) return;
          if (closeOnApply ?? phone) onOpenChange(false);
        }}
      >
        {view === "form" ? (
          <FilterForm {...shared} labels={formLabels} />
        ) : (
          <FilterBuilder {...shared} labels={labels} />
        )}
      </form>
    </>
  );
  const footer = (
    <>
      {error ? (
        <p role="alert" className="basis-full text-destructive text-sm">
          {error}
        </p>
      ) : null}
      {/* On desktop it stays while it is empty, so screen readers notice what comes into it. */}
      {applied && phone ? null : (
        <p role="status" className="basis-full text-muted-foreground text-xs sm:mr-auto sm:basis-auto">
          {applied ? found : pendingLabel}
        </p>
      )}
      <Button type="button" variant="ghost" className="max-sm:flex-1" onClick={onClear}>
        {clearLabel}
      </Button>
      <Button type="submit" form={formId} className="max-sm:flex-1">
        {applyLabel}
      </Button>
    </>
  );
  if (inArea && !phone) {
    return (
      <SidePanel
        open={open}
        onOpenChange={onOpenChange}
        title={title}
        description={description}
        footer={footer}
        firstField={firstField}
        className={className}
      >
        {content}
      </SidePanel>
    );
  }
  return (
    <Drawer open={open} onOpenChange={onOpenChange} modal={phone}>
      <DrawerContent
        data-slot="advanced-filter"
        side="right"
        // Wide enough for each condition to stand on one row: the field, the comparison, and the value. A form has values only.
        size={view === "form" ? "md" : "lg"}
        mobileSize="auto"
        resizable
        minSize={360}
        sizeStorageKey={view === "form" ? `${sizeStorageKey}-form` : sizeStorageKey}
        mobile={mobile}
        // Desktop: the page stays usable beside the panel, so a click on it keeps the panel open.
        onInteractOutside={(e) => {
          if (!phone) e.preventDefault();
        }}
        onOpenAutoFocus={(e) => {
          if (phone) return;
          // One that opens by itself leaves a person who types where they are, such as in the search of the list.
          const typing = isTypingTarget(document.activeElement);
          const field = typing ? null : firstField();
          if (!typing && !field) return;
          e.preventDefault();
          field?.focus({ preventScroll: true });
        }}
        className={className}
      >
        {/* Desktop: as high as the top bar beside it. The description is for screen readers on every screen. */}
        <DrawerHeader bar={!phone}>
          <DrawerTitle>{title}</DrawerTitle>
          {description ? <DrawerDescription className="sr-only">{description}</DrawerDescription> : null}
        </DrawerHeader>
        <DrawerBody className="grid content-start gap-3">{content}</DrawerBody>
        <DrawerFooter className="flex-row flex-wrap items-center sm:flex-row">{footer}</DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}
