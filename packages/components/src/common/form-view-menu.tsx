import { SlidersHorizontalIcon } from "lucide-react";
import { useId, useState } from "react";
import type { FormColumns, FormDensity, FormLabels, FormVariant, FormView } from "../lib/form-layout";
import { useIsMobile } from "../lib/use-mobile";
import { cn } from "../lib/utils";
import { Button } from "../ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover";
import { ActionSheet, ActionSheetContent } from "./action-sheet";
import { Segmented } from "./segmented";

/*
 * Lets the person filling in a form choose how it looks: columns, where the
 * labels are, spacing, surface. A clerk who types the same form all day wants
 * it packed; someone filling it in once a year does not. Keep the value in
 * the user's settings and read it back with parseFormView (lib/form-layout).
 *
 *   const [view, setView] = useState(() => parseFormView(saved));
 *   <FormViewMenu value={view} onValueChange={setView} />
 *   <FormLayout {...view}>…</FormLayout>
 */

const columnOptions: readonly FormColumns[] = [1, 2, 3, 4];

/** The choices themselves, for a settings page; `FormViewMenu` puts them behind a button. */
export function FormViewOptions({
  value,
  onValueChange,
  columns = columnOptions,
  mobile,
  texts,
  className,
}: {
  value: FormView;
  onValueChange: (value: FormView) => void;
  /** Column counts to choose from (default 1–4). */
  columns?: readonly FormColumns[];
  /** Forces the phone (true: no columns and label places, which a phone does not have) or desktop choices. */
  mobile?: boolean;
  texts?: Partial<FormViewTexts>;
  className?: string;
}) {
  const t = { ...formViewTexts, ...texts };
  const phone = useIsMobile(mobile);
  const set = (part: Partial<FormView>) => onValueChange({ ...value, ...part });
  return (
    <div data-slot="form-view-options" className={cn("grid gap-3.5", className)}>
      {phone ? null : (
        <>
          <Choice
            label={t.columns}
            value={String(value.columns)}
            options={columns.map((n) => ({ value: String(n), label: String(n) }))}
            onChange={(n) => set({ columns: Number(n) as FormColumns })}
          />
          <Choice<FormLabels>
            label={t.labels}
            value={value.labels}
            options={[
              { value: "top", label: t.labelsTop },
              { value: "start", label: t.labelsStart },
              { value: "end", label: t.labelsEnd },
            ]}
            onChange={(labels) => set({ labels })}
          />
        </>
      )}
      <Choice<FormDensity>
        label={t.density}
        value={value.density}
        options={[
          { value: "compact", label: t.densityCompact },
          { value: "standard", label: t.densityStandard },
          { value: "roomy", label: t.densityRoomy },
        ]}
        onChange={(density) => set({ density })}
      />
      <Choice<FormVariant>
        label={t.variant}
        value={value.variant}
        options={[
          { value: "plain", label: t.variantPlain },
          { value: "card", label: t.variantCard },
          { value: "ruled", label: t.variantRuled },
        ]}
        onChange={(variant) => set({ variant })}
      />
    </div>
  );
}

const formViewTexts = {
  columns: "Kolon sayısı",
  labels: "Etiketler",
  labelsTop: "Üstte",
  labelsStart: "Solda",
  labelsEnd: "Sağa yaslı",
  density: "Aralık",
  densityCompact: "Sıkı",
  densityStandard: "Standart",
  densityRoomy: "Rahat",
  variant: "Görünüm",
  variantPlain: "Sade",
  variantCard: "Kart",
  variantRuled: "Çizgili",
};

/** The Turkish texts of `FormViewOptions`. */
export type FormViewTexts = typeof formViewTexts;

function Choice<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  const id = useId();
  return (
    <div className="grid gap-1.5">
      <span id={id} aria-hidden className="font-medium text-muted-foreground text-xs">
        {label}
      </span>
      <Segmented size="sm" label={label} value={value} options={options} onValueChange={onChange} />
    </div>
  );
}

/** A button that opens the form's look: a popover on desktop, a sheet on phones. */
export function FormViewMenu({
  label = "Form görünümü",
  closeLabel = "Kapat",
  mobile,
  className,
  ...options
}: {
  value: FormView;
  onValueChange: (value: FormView) => void;
  columns?: readonly FormColumns[];
  texts?: Partial<FormViewTexts>;
  /** The button's text and the title of the panel. */
  label?: string;
  /** The button that closes the sheet on phones. */
  closeLabel?: string;
  /** Forces the phone (true) or desktop (false) presentation. */
  mobile?: boolean;
  /** Classes of the button. */
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const sheet = useIsMobile(mobile);
  const button = (
    <Button
      type="button"
      variant="outline"
      aria-haspopup="dialog"
      aria-expanded={open}
      onClick={sheet ? () => setOpen(true) : undefined}
      className={className}
    >
      <SlidersHorizontalIcon aria-hidden />
      {label}
    </Button>
  );
  if (sheet) {
    return (
      <>
        {button}
        <ActionSheet open={open} onOpenChange={setOpen}>
          <ActionSheetContent title={label} cancelLabel={closeLabel}>
            <FormViewOptions {...options} mobile className="px-1 pb-2" />
          </ActionSheetContent>
        </ActionSheet>
      </>
    );
  }
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{button}</PopoverTrigger>
      <PopoverContent align="end" aria-label={label} className="w-80">
        <FormViewOptions {...options} mobile={false} />
      </PopoverContent>
    </Popover>
  );
}
