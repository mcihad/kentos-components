import { type ComponentProps, type ReactNode, useContext, useId, useMemo } from "react";
import {
  defaultFilterLimits,
  type FilterCondition,
  type FilterField,
  type FilterGroup,
  type FilterLimits,
  type FilterMatch,
  type FilterOperator,
  isFilterGroup,
  operatorLabel,
  updateNode,
  valueShape,
} from "../lib/filter";
import { defaultFormView, FormDefaultsContext } from "../lib/form-layout";
import { cn } from "../lib/utils";
import { Field } from "./field";
import { FilterValueEditor, type FilterValueEditorProps } from "./filter-builder";
import { FormGroup } from "./form-layout";
import { Segmented } from "./segmented";

/*
 * An advanced filter as a form to fill in: every condition is a field with its
 * name and its value, without the choice of a field or a comparison. For a
 * filter that a person made once with `FilterBuilder` and fills in every day.
 * A field left empty is no condition. It has the look of the application's
 * forms (`FormViewProvider`): the labels, the columns, the density.
 *
 *   <FilterForm fields={fields} value={draft} onValueChange={setDraft} renderValue={renderValue} />
 */

/** Texts of `FilterForm`, in Turkish by default. */
export type FilterFormLabels = {
  /** Above fields of which one is enough. */
  any: string;
  /** Above fields that belong together inside such a group. */
  all: string;
  /** Yes or no: neither of them. */
  either: string;
  yes: string;
  no: string;
  /** Without any field. */
  empty: string;
};

const defaultLabels: FilterFormLabels = {
  any: "Bunlardan herhangi biri yeterli",
  all: "Bunların tümü gerekli",
  either: "Tümü",
  yes: "Evet",
  no: "Hayır",
  empty: "Bu formda alan yok.",
};

/** Whether a person expects this comparison of such a field, so its form need not name it. */
function isUsual(operator: FilterOperator, field: FilterField): boolean {
  return (
    operator === "between" || operator === "in" || operator === (field.type === "text" ? "contains" : "equal")
  );
}

type Shared = {
  fields: readonly FilterField[];
  limits: FilterLimits;
  labels: FilterFormLabels;
  errors?: Readonly<Record<string, string>>;
  renderValue?: (props: FilterValueEditorProps) => ReactNode | undefined;
  mobile?: boolean;
};

function ConditionField({
  condition,
  onChange,
  shared,
}: {
  condition: FilterCondition;
  onChange: (condition: FilterCondition) => void;
  shared: Shared;
}) {
  const { fields, limits, labels, errors, renderValue, mobile } = shared;
  const id = useId();
  const field = fields.find((f) => f.name === condition.field);
  if (!field) return null;
  const shape = valueShape(condition.operator);
  const comparison = operatorLabel(condition.operator, field.type);
  if (shape === "none") {
    return (
      <Field label={field.label} group>
        <p className="flex min-h-(--control-h-md) items-center text-muted-foreground text-sm">{comparison}</p>
      </Field>
    );
  }

  const usual = isUsual(condition.operator, field);
  const error = errors?.[condition.id];
  const name = usual ? field.label : `${field.label}: ${comparison}`;
  const change = (value: unknown) => onChange({ ...condition, value });
  const editor: FilterValueEditorProps = {
    field,
    operator: condition.operator,
    value: condition.value,
    onValueChange: change,
    label: name,
    id: `${id}-value`,
    invalid: !!error,
    maxValues: limits.maxValues,
    maxTextLength: limits.maxTextLength,
    labelled: true,
    mobile,
  };
  const choice = field.type === "boolean" && shape === "one";
  // Two values or a row of choices under one label: the label names the group.
  const several = choice || (shape === "range" && field.type !== "date");
  const control: ReactNode = choice ? (
    <Segmented
      label={name}
      value={condition.value === true ? "yes" : condition.value === false ? "no" : "either"}
      onValueChange={(next) => change(next === "either" ? undefined : next === "yes")}
      options={[
        { value: "either", label: labels.either },
        { value: "yes", label: labels.yes },
        { value: "no", label: labels.no },
      ]}
    />
  ) : (
    (renderValue?.(editor) ?? <FilterValueEditor {...editor} />)
  );
  return (
    <Field
      label={field.label}
      group={several}
      htmlFor={several ? undefined : editor.id}
      error={error}
      action={
        usual ? undefined : (
          <span data-slot="filter-form-comparison" className="truncate text-muted-foreground text-xs">
            {comparison}
          </span>
        )
      }
    >
      {control}
    </Field>
  );
}

function GroupFields({
  group,
  around,
  onChange,
  shared,
}: {
  group: FilterGroup;
  /** How the group around it joins its parts: only another way needs a title. */
  around: FilterMatch;
  onChange: (group: FilterGroup) => void;
  shared: Shared;
}) {
  const view = useContext(FormDefaultsContext) ?? defaultFormView;
  const { labels } = shared;
  // Fields that follow each other stand in one grid; a group inside takes its own place between them.
  const parts = useMemo(() => {
    const runs: (FilterCondition[] | FilterGroup)[] = [];
    for (const node of group.conditions) {
      const last = runs.at(-1);
      if (isFilterGroup(node)) runs.push(node);
      else if (Array.isArray(last)) last.push(node);
      else runs.push([node]);
    }
    return runs;
  }, [group.conditions]);
  const change = (id: string, next: FilterCondition | FilterGroup) =>
    onChange(updateNode(group, id, () => next));
  const title = group.match === around ? undefined : group.match === "or" ? labels.any : labels.all;
  const content = parts.map((part, i) =>
    Array.isArray(part) ? (
      <FormGroup key={part[0]?.id} title={i === 0 ? title : undefined} {...view}>
        {part.map((condition) => (
          <ConditionField
            key={condition.id}
            condition={condition}
            onChange={(next) => change(condition.id, next)}
            shared={shared}
          />
        ))}
      </FormGroup>
    ) : (
      <div key={part.id} className="rounded-lg border border-dashed bg-(--surface-muted) p-3">
        <GroupFields
          group={part}
          around={group.match}
          onChange={(next) => change(part.id, next)}
          shared={shared}
        />
      </div>
    ),
  );
  return (
    <div data-slot="filter-form-group" className="grid min-w-0 gap-4">
      {/* The title of a group that starts with another group stands above both. */}
      {title && !Array.isArray(parts[0]) ? (
        <p className="font-semibold text-sm text-strong">{title}</p>
      ) : null}
      {content}
    </div>
  );
}

/** An advanced filter as a form: the names of its fields with their values, for a filter that is filled in again and again. */
export function FilterForm({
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
  /** The conditions whose values the form asks for; it changes nothing else of them. */
  value: FilterGroup;
  onValueChange: (value: FilterGroup) => void;
  limits?: Partial<FilterLimits>;
  /** Messages by the `id` of a condition, shown under its field. */
  errors?: Readonly<Record<string, string>>;
  /** Draws the value of a condition; undefined leaves it to `FilterValueEditor`. */
  renderValue?: (props: FilterValueEditorProps) => ReactNode | undefined;
  labels?: Partial<FilterFormLabels>;
  /** Forces the phone (true) or desktop (false) presentation of pickers. */
  mobile?: boolean;
}) {
  const texts = { ...defaultLabels, ...labels };
  const shared: Shared = {
    fields,
    limits: { ...defaultFilterLimits, ...limits },
    labels: texts,
    errors,
    renderValue,
    mobile,
  };
  return (
    <div data-slot="filter-form" className={cn("min-w-0", className)} {...props}>
      {value.conditions.length > 0 ? (
        <GroupFields group={value} around="and" onChange={onValueChange} shared={shared} />
      ) : (
        <p className="rounded-lg border border-dashed px-3 py-6 text-center text-muted-foreground text-sm">
          {texts.empty}
        </p>
      )}
    </div>
  );
}
