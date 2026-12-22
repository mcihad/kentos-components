import { ListPlusIcon, PlusIcon, XIcon } from "lucide-react";
import { type ComponentProps, type ReactNode, useEffect, useId, useState } from "react";
import {
  appendNode,
  changeField,
  changeOperator,
  defaultFilterLimits,
  type FilterCondition,
  type FilterField,
  type FilterGroup,
  type FilterLimits,
  type FilterMatch,
  type FilterNode,
  type FilterOperator,
  fromIsoDay,
  isFilterGroup,
  newCondition,
  newGroup,
  operatorLabel,
  toIsoDay,
  totalConditions,
  updateNode,
  valueShape,
} from "../lib/filter";
import { cn } from "../lib/utils";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";
import { MultiSelect } from "./combobox";
import { DatePicker, DateRangePicker } from "./date-picker";
import { NumberInput } from "./input-group";
import { Segmented } from "./segmented";

/**
 * Builds the advanced filter of a list: conditions of a field, an operator
 * and a value, joined in groups by "Tümü" (AND) or "Herhangi biri" (OR),
 * groups inside groups. The value of each field is drawn by `renderValue`,
 * so a form's own component fills it (a value list, the picker of records);
 * `FilterValueEditor` draws the rest. The layout follows its own width: one
 * row per condition when wide, stacked in a phone sheet. The data and its
 * JSON are in `lib/filter`.
 *
 *   <FilterBuilder fields={fields} value={draft} onValueChange={setDraft}
 *     renderValue={(p) => (p.field.type === "records" ? <Records {...p} /> : undefined)} />
 */

/** What the editor of one value gets. */
export type FilterValueEditorProps = {
  field: FilterField;
  operator: FilterOperator;
  /** One value, `[from, to]` for `between`, a list for `in` and `notIn`. */
  value: unknown;
  onValueChange: (value: unknown) => void;
  /** Accessible name of the editor ("Soyad: değer"). */
  label: string;
  id: string;
  invalid: boolean;
  /** Values one condition may hold (`in`, `notIn`). */
  maxValues: number;
  maxTextLength: number;
  /** A label above the editor names its field, as in `FilterForm`: no placeholder that only says "Değer". */
  labelled?: boolean;
  /** The id of the message about the value. */
  "aria-describedby"?: string;
  /** Forces the phone (true) or desktop (false) presentation of pickers. */
  mobile?: boolean;
};

/** Texts of `FilterBuilder`, in Turkish by default. */
export type FilterBuilderLabels = {
  /** Before and after the choice of a group: "Koşulların [Tümü] sağlansın". */
  matchBefore: string;
  matchAfter: string;
  all: string;
  any: string;
  /** Between two parts of a group. */
  and: string;
  or: string;
  condition: (n: number) => string;
  group: (n: number) => string;
  field: string;
  fieldPlaceholder: string;
  operator: string;
  value: string;
  addCondition: string;
  addGroup: string;
  removeCondition: string;
  removeGroup: string;
  empty: string;
};

const defaultLabels: FilterBuilderLabels = {
  matchBefore: "Koşulların",
  matchAfter: "sağlansın",
  all: "Tümü",
  any: "Herhangi biri",
  and: "ve",
  or: "veya",
  condition: (n) => `Koşul ${n}`,
  group: (n) => `Grup ${n}`,
  field: "Alan",
  fieldPlaceholder: "Alan seçin",
  operator: "Karşılaştırma",
  value: "Değer",
  addCondition: "Koşul ekle",
  addGroup: "Grup ekle",
  removeCondition: "Koşulu kaldır",
  removeGroup: "Grubu kaldır",
  empty: "Henüz koşul yok. Bir koşul ekleyip alanını seçin.",
};

const strings = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];

const pair = (value: unknown): [unknown, unknown] =>
  Array.isArray(value) ? [value[0] ?? null, value[1] ?? null] : [null, null];

/** Codes typed apart by commas, for a list whose values only the app knows. */
function CodesInput({
  value,
  onValueChange,
  ...props
}: Omit<ComponentProps<"input">, "value" | "onChange"> & {
  value: readonly string[];
  onValueChange: (value: string[]) => void;
}) {
  const [text, setText] = useState(value.join(", "));
  const joined = value.join(", ");
  // Follow a value changed from outside (an operator, a template), not the one being typed.
  useEffect(() => {
    setText((current) => {
      const typed = current
        .split(",")
        .map((part) => part.trim())
        .filter(Boolean)
        .join(", ");
      return typed === joined ? current : joined;
    });
  }, [joined]);
  return (
    <Input
      value={text}
      onChange={(e) => {
        setText(e.target.value);
        onValueChange(
          e.target.value
            .split(",")
            .map((part) => part.trim())
            .filter(Boolean),
        );
      }}
      {...props}
    />
  );
}

/** The editor the kit draws for a value: a text, a number, a day, yes or no, the choices of a fixed list, or codes. */
export function FilterValueEditor({
  field,
  operator,
  value,
  onValueChange,
  label,
  id,
  invalid,
  maxValues,
  maxTextLength,
  labelled = false,
  mobile,
  "aria-describedby": describedBy,
}: FilterValueEditorProps) {
  const shape = valueShape(operator);
  const invalidProps = { "aria-invalid": invalid || undefined, "aria-describedby": describedBy };
  if (shape === "none") return null;

  if (field.type === "number") {
    const step = field.integer ? 1 : 0.01;
    const number = (v: unknown) => (typeof v === "number" ? v : null);
    if (shape === "range") {
      const [from, to] = pair(value);
      return (
        <div data-slot="filter-range" className="grid grid-cols-2 gap-2">
          <NumberInput
            id={id}
            aria-label={`${label}: en az`}
            placeholder="En az"
            value={number(from)}
            step={step}
            steppers={false}
            onValueChange={(n) => onValueChange([n, to])}
            {...invalidProps}
          />
          <NumberInput
            aria-label={`${label}: en çok`}
            placeholder="En çok"
            value={number(to)}
            step={step}
            steppers={false}
            onValueChange={(n) => onValueChange([from, n])}
            {...invalidProps}
          />
        </div>
      );
    }
    if (shape === "one") {
      return (
        <NumberInput
          id={id}
          aria-label={label}
          placeholder={labelled ? undefined : "Sayı"}
          value={number(value)}
          step={step}
          onValueChange={(n) => onValueChange(n ?? undefined)}
          {...invalidProps}
        />
      );
    }
  }

  if (field.type === "date") {
    if (shape === "range") {
      const [from, to] = pair(value);
      return (
        <DateRangePicker
          id={id}
          aria-label={label}
          value={{ from: fromIsoDay(from), to: fromIsoDay(to) }}
          onValueChange={(range) =>
            onValueChange([range.from ? toIsoDay(range.from) : null, range.to ? toIsoDay(range.to) : null])
          }
          mobile={mobile}
          className="w-full"
          {...invalidProps}
        />
      );
    }
    if (shape === "one") {
      return (
        <DatePicker
          id={id}
          aria-label={label}
          value={fromIsoDay(value)}
          onValueChange={(day) => onValueChange(day ? toIsoDay(day) : undefined)}
          clearable
          mobile={mobile}
          className="w-full"
          {...invalidProps}
        />
      );
    }
  }

  if (field.type === "boolean" && shape === "one") {
    return (
      <Segmented
        label={label}
        value={value === true ? "yes" : value === false ? "no" : null}
        onValueChange={(choice) => onValueChange(choice === "yes")}
        options={[
          { value: "yes", label: "Evet" },
          { value: "no", label: "Hayır" },
        ]}
      />
    );
  }

  if (field.type === "choice") {
    const options = (field.choices ?? []).map((choice) => ({ value: choice.code, label: choice.name }));
    if (shape === "list") {
      return (
        <MultiSelect
          id={id}
          aria-label={label}
          options={options}
          value={strings(value)}
          onValueChange={(codes) => onValueChange(codes.slice(0, maxValues))}
          mobile={mobile}
          {...invalidProps}
        />
      );
    }
    return (
      <Select value={typeof value === "string" ? value : ""} onValueChange={onValueChange}>
        <SelectTrigger id={id} aria-label={label} className="w-full min-w-0" {...invalidProps}>
          <SelectValue placeholder="Seçin" />
        </SelectTrigger>
        <SelectContent sheet={mobile}>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    );
  }

  if (shape === "list") {
    return (
      <CodesInput
        id={id}
        aria-label={label}
        placeholder="Virgülle ayırarak yazın"
        value={strings(value)}
        onValueChange={(codes) => onValueChange(codes.slice(0, maxValues))}
        {...invalidProps}
      />
    );
  }

  if (shape === "range") {
    const [from, to] = pair(value);
    const text = (v: unknown) => (typeof v === "string" ? v : "");
    return (
      <div data-slot="filter-range" className="grid grid-cols-2 gap-2">
        <Input
          id={id}
          aria-label={`${label}: başlangıç`}
          value={text(from)}
          maxLength={maxTextLength}
          onChange={(e) => onValueChange([e.target.value, to])}
          {...invalidProps}
        />
        <Input
          aria-label={`${label}: bitiş`}
          value={text(to)}
          maxLength={maxTextLength}
          onChange={(e) => onValueChange([from, e.target.value])}
          {...invalidProps}
        />
      </div>
    );
  }

  return (
    <Input
      id={id}
      aria-label={label}
      placeholder={labelled ? undefined : "Değer"}
      value={typeof value === "string" ? value : value == null ? "" : String(value)}
      maxLength={maxTextLength}
      onChange={(e) => onValueChange(e.target.value)}
      {...invalidProps}
    />
  );
}

type Shared = {
  fields: readonly FilterField[];
  limits: FilterLimits;
  labels: FilterBuilderLabels;
  errors?: Readonly<Record<string, string>>;
  renderValue?: (props: FilterValueEditorProps) => ReactNode | undefined;
  mobile?: boolean;
  full: boolean;
};

function ConditionRow({
  condition,
  index,
  onChange,
  onRemove,
  shared,
}: {
  condition: FilterCondition;
  index: number;
  onChange: (condition: FilterCondition) => void;
  onRemove: () => void;
  shared: Shared;
}) {
  const { fields, labels, limits, errors, renderValue, mobile } = shared;
  const id = useId();
  const field = fields.find((f) => f.name === condition.field);
  const error = errors?.[condition.id];
  const shape = valueShape(condition.operator);
  const editor: FilterValueEditorProps | null = field
    ? {
        field,
        operator: condition.operator,
        value: condition.value,
        onValueChange: (value) => onChange({ ...condition, value }),
        label: `${field.label}: ${labels.value.toLocaleLowerCase("tr-TR")}`,
        id: `${id}-value`,
        invalid: !!error,
        maxValues: limits.maxValues,
        maxTextLength: limits.maxTextLength,
        mobile,
      }
    : null;

  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset would not lay its parts out in the grid.
    <div
      role="group"
      aria-label={labels.condition(index + 1)}
      aria-describedby={error ? `${id}-error` : undefined}
      data-slot="filter-condition"
      data-invalid={error ? "" : undefined}
      className={cn(
        // Phone: the field and ×, then the operator, then the value. Wider: the field and
        // the operator side by side, the value under them. From 36rem one row, except a range,
        // whose two values keep the room under the field and the operator.
        "grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2 rounded-lg border bg-(--surface-card) p-2",
        "@sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] @xl:grid-cols-[minmax(0,10rem)_minmax(0,9rem)_minmax(0,1fr)_auto]",
        error && "border-(--input-border-invalid)",
      )}
    >
      <Select
        value={condition.field}
        onValueChange={(name) => {
          const next = fields.find((f) => f.name === name);
          if (next) onChange(changeField(condition, next, field));
        }}
      >
        <SelectTrigger aria-label={labels.field} className="col-start-1 row-start-1 w-full min-w-0">
          <SelectValue placeholder={labels.fieldPlaceholder} />
        </SelectTrigger>
        <SelectContent sheet={mobile}>
          {fields.map((f) => (
            <SelectItem key={f.name} value={f.name}>
              {f.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select
        value={field ? condition.operator : ""}
        disabled={!field}
        onValueChange={(op) => onChange(changeOperator(condition, op as FilterOperator))}
      >
        <SelectTrigger
          aria-label={labels.operator}
          className="col-span-2 row-start-2 w-full min-w-0 @sm:col-span-1 @sm:col-start-2 @sm:row-start-1"
        >
          <SelectValue placeholder={labels.operator} />
        </SelectTrigger>
        <SelectContent sheet={mobile}>
          {(field?.operators ?? []).map((op) => (
            <SelectItem key={op} value={op}>
              {operatorLabel(op, field?.type)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {shape === "none" && field ? null : (
        <div
          className={cn(
            "col-span-2 row-start-3 min-w-0 @sm:col-span-3 @sm:row-start-2",
            shape !== "range" && "@xl:col-span-1 @xl:col-start-3 @xl:row-start-1",
          )}
        >
          {editor ? (
            (renderValue?.(editor) ?? <FilterValueEditor {...editor} />)
          ) : (
            <Input disabled aria-label={labels.value} placeholder={labels.value} />
          )}
        </div>
      )}
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={labels.removeCondition}
        onClick={onRemove}
        className="col-start-2 row-start-1 @sm:col-start-3 @xl:col-start-4"
      >
        <XIcon />
      </Button>
      {error ? (
        <p id={`${id}-error`} className="col-span-full text-destructive text-xs">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function GroupView({
  group,
  depth,
  index,
  onChange,
  onRemove,
  shared,
}: {
  group: FilterGroup;
  depth: number;
  index: number;
  onChange: (group: FilterGroup) => void;
  onRemove?: () => void;
  shared: Shared;
}) {
  const { labels, limits, full } = shared;
  const root = depth === 1;
  const change = (id: string, next: FilterNode | null) => onChange(updateNode(group, id, () => next));
  let groups = 0;
  let conditions = 0;

  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset would not stretch the rows of its conditions.
    <div
      role="group"
      aria-label={root ? undefined : labels.group(index + 1)}
      data-slot="filter-group"
      data-depth={depth}
      className={cn(
        "grid min-w-0 gap-2",
        !root && "rounded-lg border border-dashed bg-(--surface-muted) p-2",
      )}
    >
      <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1.5 text-muted-foreground text-sm">
        <span>{labels.matchBefore}</span>
        <Segmented<FilterMatch>
          size="sm"
          label={
            root
              ? `${labels.matchBefore} ${labels.matchAfter}`
              : `${labels.group(index + 1)}: ${labels.matchAfter}`
          }
          value={group.match}
          onValueChange={(match) => onChange({ ...group, match })}
          options={[
            { value: "and", label: labels.all },
            { value: "or", label: labels.any },
          ]}
        />
        <span>{labels.matchAfter}</span>
        {onRemove ? (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`${labels.group(index + 1)}: ${labels.removeGroup.toLocaleLowerCase("tr-TR")}`}
            onClick={onRemove}
            className="ml-auto"
          >
            <XIcon />
          </Button>
        ) : null}
      </div>
      {group.conditions.length ? (
        <ol className="grid min-w-0 gap-1.5">
          {group.conditions.map((node, i) => {
            const position = isFilterGroup(node) ? groups++ : conditions++;
            return (
              <li key={node.id} className="grid min-w-0 gap-1.5">
                {i > 0 ? (
                  <span aria-hidden className="pl-3 text-muted-foreground text-xs">
                    {group.match === "and" ? labels.and : labels.or}
                  </span>
                ) : null}
                {isFilterGroup(node) ? (
                  <GroupView
                    group={node}
                    depth={depth + 1}
                    index={position}
                    onChange={(next) => change(node.id, next)}
                    onRemove={() => change(node.id, null)}
                    shared={shared}
                  />
                ) : (
                  <ConditionRow
                    condition={node}
                    index={position}
                    onChange={(next) => change(node.id, next)}
                    onRemove={() => change(node.id, null)}
                    shared={shared}
                  />
                )}
              </li>
            );
          })}
        </ol>
      ) : root ? (
        <p className="rounded-lg border border-dashed px-3 py-6 text-center text-muted-foreground text-sm">
          {labels.empty}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-1">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={full}
          onClick={() => onChange(appendNode(group, group.id, newCondition()))}
        >
          <PlusIcon aria-hidden />
          {labels.addCondition}
        </Button>
        {depth < limits.maxDepth ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={full}
            onClick={() =>
              onChange(appendNode(group, group.id, newGroup(group.match === "and" ? "or" : "and")))
            }
          >
            <ListPlusIcon aria-hidden />
            {labels.addGroup}
          </Button>
        ) : null}
      </div>
    </div>
  );
}

/** The builder of an advanced filter: conditions in groups of "Tümü" and "Herhangi biri", groups inside groups. */
export function FilterBuilder({
  fields,
  value,
  onValueChange,
  limits,
  errors,
  renderValue,
  labels,
  mobile,
  className,
  ...props
}: Omit<ComponentProps<"div">, "onChange"> & {
  /** The fields of the list, as the server describes them. */
  fields: readonly FilterField[];
  value: FilterGroup;
  onValueChange: (value: FilterGroup) => void;
  /** The limits of the list; adding stops at `maxConditions`, groups at `maxDepth`. */
  limits?: Partial<FilterLimits>;
  /** Messages by the `id` of a condition, shown under it. */
  errors?: Readonly<Record<string, string>>;
  /** Draws the value of a condition; undefined leaves it to `FilterValueEditor`. */
  renderValue?: (props: FilterValueEditorProps) => ReactNode | undefined;
  labels?: Partial<FilterBuilderLabels>;
  /** Forces the phone (true) or desktop (false) presentation of pickers. */
  mobile?: boolean;
}) {
  const all = { ...defaultFilterLimits, ...limits };
  const shared: Shared = {
    fields,
    limits: all,
    labels: { ...defaultLabels, ...labels },
    errors,
    renderValue,
    mobile,
    full: totalConditions(value) >= all.maxConditions,
  };
  return (
    <div data-slot="filter-builder" className={cn("@container min-w-0", className)} {...props}>
      <GroupView group={value} depth={1} index={0} onChange={onValueChange} shared={shared} />
    </div>
  );
}
