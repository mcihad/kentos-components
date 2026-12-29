import { CheckIcon, MinusIcon } from "lucide-react";
import { type ComponentProps, type ComponentType, type ReactNode, useId, useRef } from "react";
import { inOptionOrder, optionRun, selectionState, selectMany } from "../lib/selection";
import { cn } from "../lib/utils";
import { Checkbox } from "../ui/checkbox";

/*
 * Several choices that are all in sight: the papers handed in with an
 * application, the services a person asks for. A row is one big target; Shift
 * and a click take every row in between. With `group` on the options each
 * group gets a heading that ticks all of it.
 *
 *   <Field label="Verilen belgeler" group>
 *     <CheckboxGroup options={papers} value={given} onValueChange={setGiven} selectAll />
 *   </Field>
 */

type Icon = ComponentType<{ className?: string }>;

/** One choice of a `CheckboxGroup`. */
export type CheckboxOption = {
  value: string;
  label: ReactNode;
  description?: ReactNode;
  icon?: Icon;
  /** At the end of the row: a count, a fee. */
  aside?: ReactNode;
  /** The choice stands for several things, and only some of them are chosen: a dash instead of a check mark. */
  partial?: boolean;
  /** Heading the option stands under. */
  group?: string;
  disabled?: boolean;
};

const columnClass = {
  1: "",
  2: "@md/checks:grid-cols-2",
  3: "@md/checks:grid-cols-2 @2xl/checks:grid-cols-3",
  4: "@md/checks:grid-cols-2 @2xl/checks:grid-cols-3 @4xl/checks:grid-cols-4",
} as const;

/** A list of check boxes: plain rows, a bordered list, or chips. */
export function CheckboxGroup({
  options,
  value,
  onValueChange,
  variant = "plain",
  columns = 1,
  selectAll = false,
  selectAllLabel = "Tümünü seç",
  max,
  disabled = false,
  className,
  ...props
}: Omit<ComponentProps<"div">, "children" | "onChange"> & {
  options: readonly CheckboxOption[];
  value: readonly string[];
  /** The chosen values, in the order of the options. */
  onValueChange: (value: string[]) => void;
  /** `"list"`: bordered rows, good under a thumb; `"chips"`: short labels side by side. */
  variant?: "plain" | "list" | "chips";
  /** Side by side where there is room. */
  columns?: 1 | 2 | 3 | 4;
  /** A first row that ticks everything. */
  selectAll?: boolean;
  selectAllLabel?: string;
  /** No more than this many; the rest wait until one is unticked. */
  max?: number;
  disabled?: boolean;
}) {
  const id = useId();
  const last = useRef<string | null>(null);
  const shift = useRef(false);
  const chosen = new Set(value);
  const full = max !== undefined && chosen.size >= max;
  const choices = options.map((o) => ({
    ...o,
    disabled: disabled || o.disabled || (full && !chosen.has(o.value)),
  }));

  const groups: { name: string | undefined; items: typeof choices }[] = [];
  for (const o of choices) {
    const group = groups.find((g) => g.name === o.group);
    if (group) group.items.push(o);
    else groups.push({ name: o.group, items: [o] });
  }
  // As they stand on the screen, which is not the options' order when groups mix.
  const shown = groups.flatMap((g) => g.items);

  function toggle(option: string, on: boolean) {
    const run = shift.current && last.current !== null ? optionRun(shown, last.current, option) : [option];
    last.current = option;
    const next = selectMany(choices, value, run, on);
    // A run may ask for more than there is room for.
    onValueChange(
      max === undefined || next.length <= max ? next : inOptionOrder(options, [...value, option]),
    );
  }

  const idOf = (o: CheckboxOption) => `${id}-${shown.findIndex((x) => x.value === o.value)}`;
  const list = (items: typeof choices) => (
    <div
      data-slot="checkbox-list"
      className={cn(
        variant === "chips" ? "flex flex-wrap gap-2" : "grid",
        variant === "plain" && cn("gap-x-6", columnClass[columns]),
        variant === "list" && cn("overflow-clip rounded-lg border bg-border gap-px", columnClass[columns]),
      )}
    >
      {items.map((o) => (
        <CheckRow
          key={o.value}
          id={idOf(o)}
          option={o}
          variant={variant}
          checked={chosen.has(o.value)}
          onCheckedChange={(on) => toggle(o.value, on)}
        />
      ))}
    </div>
  );

  const all = (items: typeof choices, label: ReactNode, key: string) => {
    const state = selectionState(items, value);
    return (
      <label
        htmlFor={`${id}-all-${key}`}
        className="flex min-h-10 w-fit cursor-pointer items-center gap-2.5 font-medium text-sm text-strong has-[:disabled]:cursor-not-allowed md:pointer-fine:min-h-8"
      >
        <Checkbox
          id={`${id}-all-${key}`}
          checked={state}
          disabled={disabled || (max !== undefined && state === false)}
          onCheckedChange={(on) =>
            onValueChange(
              selectMany(
                choices,
                value,
                items.map((o) => o.value),
                on === true && state !== true,
              ).slice(0, max),
            )
          }
        />
        <span>{label}</span>
        <span aria-hidden className="font-normal text-muted-foreground tabular">
          {items.filter((o) => chosen.has(o.value)).length}/{items.length}
        </span>
      </label>
    );
  };

  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset cannot be a query container everywhere.
    <div
      role="group"
      data-slot="checkbox-group"
      data-variant={variant}
      // Whether Shift is down when a row is pressed; a label's own click does not say.
      onClickCapture={(event) => {
        if (event.detail > 0 || event.shiftKey) shift.current = event.shiftKey;
      }}
      onMouseDownCapture={(event) => {
        shift.current = event.shiftKey;
        // Shift and a click would select text.
        if (event.shiftKey) event.preventDefault();
      }}
      onKeyDownCapture={(event) => {
        shift.current = event.shiftKey;
      }}
      className={cn("@container/checks grid w-full min-w-0 gap-2", className)}
      {...props}
    >
      {selectAll ? all(shown, selectAllLabel, "every") : null}
      {groups.map(({ name, items }, index) =>
        name === undefined ? (
          <div key="">{list(items)}</div>
        ) : (
          // biome-ignore lint/a11y/useSemanticElements: the same row of check boxes as without a heading.
          <div key={name} role="group" aria-label={name} className="grid gap-1">
            {all(items, name, String(index))}
            <div className={cn(variant === "plain" && "pl-[calc(1.375rem+0.625rem)] md:pl-7")}>
              {list(items)}
            </div>
          </div>
        ),
      )}
    </div>
  );
}

function CheckRow({
  id,
  option: { label, description, icon: RowIcon, aside, partial, disabled },
  variant,
  checked,
  onCheckedChange,
}: {
  id: string;
  option: CheckboxOption;
  variant: "plain" | "list" | "chips";
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  const box = (
    <Checkbox
      id={id}
      checked={partial ? "indeterminate" : checked}
      disabled={disabled}
      onCheckedChange={(on) => onCheckedChange(on === true)}
      aria-labelledby={`${id}-label`}
      aria-describedby={description ? `${id}-description` : undefined}
      className={cn(variant === "chips" ? "sr-only" : "mt-px")}
    />
  );
  if (variant === "chips") {
    return (
      <label
        htmlFor={id}
        data-checked={checked || undefined}
        className="relative inline-flex h-[max(var(--control-h-sm),2.25rem)] cursor-pointer select-none items-center gap-1.5 rounded-full border bg-(--surface-card) px-3.5 font-medium text-muted-foreground text-sm transition-colors duration-(--duration-fast) hover:border-(--border-strong) hover:text-foreground has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50 has-[:focus-visible]:shadow-(--focus-shadow) data-checked:border-(--border-brand) data-checked:bg-(--surface-brand-subtle) data-checked:text-(--text-brand) md:h-(--control-h-sm)"
      >
        {box}
        {partial ? (
          <MinusIcon aria-hidden className="size-4" />
        ) : checked ? (
          <CheckIcon aria-hidden className="size-4" />
        ) : RowIcon ? (
          <RowIcon aria-hidden className="size-4" />
        ) : null}
        <span id={`${id}-label`}>{label}</span>
        {aside ? <span className="text-xs tabular opacity-80">{aside}</span> : null}
      </label>
    );
  }
  return (
    <label
      htmlFor={id}
      className={cn(
        "flex cursor-pointer select-none items-start gap-2.5 text-sm has-[:disabled]:cursor-not-allowed",
        variant === "plain"
          ? "min-h-10 py-2.5 md:pointer-fine:min-h-8 md:pointer-fine:py-1.5"
          : "min-h-12 bg-card px-3.5 py-3 transition-colors duration-(--duration-fast) hover:bg-(--surface-hover) has-[[data-state=checked]]:bg-(--surface-brand-subtle) has-[:focus-visible]:shadow-(--focus-shadow-inset) md:pointer-fine:min-h-10 md:pointer-fine:py-2.5",
      )}
    >
      {box}
      {RowIcon ? <RowIcon aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" /> : null}
      <span
        className={cn(
          "grid min-w-0 flex-1 gap-0.5 pt-0.5 leading-snug md:pointer-fine:pt-0",
          disabled && "opacity-60",
        )}
      >
        <span id={`${id}-label`}>{label}</span>
        {description ? (
          <span id={`${id}-description`} className="text-muted-foreground text-xs leading-snug">
            {description}
          </span>
        ) : null}
      </span>
      {aside ? (
        <span className="shrink-0 pt-0.5 text-muted-foreground tabular md:pointer-fine:pt-0">{aside}</span>
      ) : null}
    </label>
  );
}
