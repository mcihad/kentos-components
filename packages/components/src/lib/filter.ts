/**
 * The advanced filter of a list as data: the fields a list offers, the
 * conditions a person builds in groups of AND and OR, and the JSON the list
 * receives. `FilterBuilder` edits a `FilterGroup`; `toWire` turns it into the
 * JSON, leaving out what is not complete; `fromWire` reads it back;
 * `filterStructure` keeps the fields and operators without the values, for a
 * template, and `fillFilter` puts the values of a filter back into one.
 *
 *   const [draft, setDraft] = useState(() => parseFilter(search.filter));
 *   const applied = serializeFilter(draft); // undefined when nothing is complete
 */

/** How a condition compares its field: the names the server reads. */
export type FilterOperator =
  | "equal"
  | "notEqual"
  | "contains"
  | "notContains"
  | "startsWith"
  | "endsWith"
  | "greaterThan"
  | "greaterThanOrEqual"
  | "lessThan"
  | "lessThanOrEqual"
  | "between"
  | "in"
  | "notIn"
  | "isEmpty"
  | "isNotEmpty";

/** The kind of value a field holds, which decides its operators and its editor. */
export type FilterFieldType = "text" | "number" | "date" | "boolean" | "valueList" | "choice" | "records";

/** One choice of a fixed list: its code in the JSON and its name on the screen. */
export type FilterChoice = { code: string; name: string };

/** A field a list can be filtered by, as the server describes it. */
export type FilterField = {
  /** The name in the JSON, like the key of the rows ("lastName"). */
  name: string;
  /** The name on the screen ("Soyad"). */
  label: string;
  type: FilterFieldType;
  /** The operators the field takes, in the order the builder offers them. */
  operators: readonly FilterOperator[];
  /** A number without a fraction. */
  integer?: boolean;
  /** The code of the value list the values come from (`valueList`). */
  valueList?: string;
  /** The choices of a fixed list (`choice`). */
  choices?: readonly FilterChoice[];
  /** The list of records the values are picked from (`records`), such as "identity.users". */
  records?: string;
};

/** How large a filter may grow. */
export type FilterLimits = {
  /** Levels of groups, the outer group included. */
  maxDepth: number;
  maxConditions: number;
  /** Values of one condition with `in` or `notIn`. */
  maxValues: number;
  maxTextLength: number;
  /** Characters of the JSON. */
  maxJsonLength: number;
};

/** The limits of KentOS lists. */
export const defaultFilterLimits: FilterLimits = {
  maxDepth: 3,
  maxConditions: 20,
  maxValues: 50,
  maxTextLength: 200,
  maxJsonLength: 8000,
};

/** All conditions of a group (`and`) or any of them (`or`). */
export type FilterMatch = "and" | "or";

/** A condition being edited; `id` only keys it on the screen. `field` is "" until one is chosen. */
export type FilterCondition = { id: string; field: string; operator: FilterOperator; value?: unknown };

/** A group being edited: its conditions and the groups inside it. */
export type FilterGroup = { id: string; match: FilterMatch; conditions: FilterNode[] };

/** A part of a group. */
export type FilterNode = FilterCondition | FilterGroup;

/** A condition in the JSON. */
export type WireCondition = { field: string; operator: FilterOperator; value?: unknown };

/** A group in the JSON. */
export type WireGroup = { match: FilterMatch; conditions: (WireCondition | WireGroup)[] };

/** How many values an operator takes: none, one, two (`between`) or a list (`in`, `notIn`). */
export type FilterValueShape = "none" | "one" | "range" | "list";

const operators: readonly FilterOperator[] = [
  "equal",
  "notEqual",
  "contains",
  "notContains",
  "startsWith",
  "endsWith",
  "greaterThan",
  "greaterThanOrEqual",
  "lessThan",
  "lessThanOrEqual",
  "between",
  "in",
  "notIn",
  "isEmpty",
  "isNotEmpty",
];

/** Whether a text is the name of an operator. */
export function isFilterOperator(value: unknown): value is FilterOperator {
  return typeof value === "string" && (operators as readonly string[]).includes(value);
}

/** Whether a part of a group is a group. */
export function isFilterGroup(node: FilterNode): node is FilterGroup {
  return "conditions" in node;
}

/** How many values `op` takes. */
export function valueShape(op: FilterOperator): FilterValueShape {
  if (op === "isEmpty" || op === "isNotEmpty") return "none";
  if (op === "between") return "range";
  if (op === "in" || op === "notIn") return "list";
  return "one";
}

const operatorNames: Record<FilterOperator, string> = {
  equal: "eşittir",
  notEqual: "eşit değildir",
  contains: "içerir",
  notContains: "içermez",
  startsWith: "ile başlar",
  endsWith: "ile biter",
  greaterThan: "büyüktür",
  greaterThanOrEqual: "büyük veya eşittir",
  lessThan: "küçüktür",
  lessThanOrEqual: "küçük veya eşittir",
  between: "arasında",
  in: "şunlardan biri",
  notIn: "şunlardan biri değil",
  isEmpty: "boş",
  isNotEmpty: "boş değil",
};

const dayNames: Partial<Record<FilterOperator, string>> = {
  equal: "şu gün",
  notEqual: "şu gün dışında",
  greaterThan: "şu günden sonra",
  greaterThanOrEqual: "şu gün veya sonra",
  lessThan: "şu günden önce",
  lessThanOrEqual: "şu gün veya önce",
};

/** The Turkish name of an operator for a field of `type` ("içerir", "şu günden önce"). */
export function operatorLabel(op: FilterOperator, type?: FilterFieldType): string {
  return (type === "date" ? dayNames[op] : undefined) ?? operatorNames[op];
}

let sequence = 0;
const nextId = () => `f${(++sequence).toString(36)}`;

/** A group without conditions: no filter. */
export function emptyFilter(match: FilterMatch = "and"): FilterGroup {
  return { id: nextId(), match, conditions: [] };
}

const preferred: Record<FilterFieldType, readonly FilterOperator[]> = {
  text: ["contains", "equal"],
  number: ["equal", "between"],
  date: ["equal", "between"],
  boolean: ["equal"],
  valueList: ["in"],
  choice: ["in"],
  records: ["in"],
};

/** The operator a new condition of `field` starts with. */
export function defaultOperator(field: FilterField): FilterOperator {
  return preferred[field.type].find((op) => field.operators.includes(op)) ?? field.operators[0] ?? "equal";
}

/** A condition of `field` without a value; without a field, one that waits for its field. */
export function newCondition(field?: FilterField): FilterCondition {
  return { id: nextId(), field: field?.name ?? "", operator: field ? defaultOperator(field) : "equal" };
}

/** An inner group with one condition that waits for its field. */
export function newGroup(match: FilterMatch = "and"): FilterGroup {
  return { id: nextId(), match, conditions: [newCondition()] };
}

const present = (value: unknown) =>
  value !== undefined && value !== null && !(typeof value === "string" && value.trim() === "");

/** `value` reshaped for another operator: one value becomes a list of one, a list its first value, and so on. */
export function reshapeValue(value: unknown, from: FilterOperator, to: FilterOperator): unknown {
  const before = valueShape(from);
  const after = valueShape(to);
  if (before === after) return value;
  const first = Array.isArray(value) ? value[0] : value;
  switch (after) {
    case "none":
      return undefined;
    case "one":
      return present(first) ? first : undefined;
    case "range":
      return [present(first) ? first : null, null];
    case "list":
      if (Array.isArray(value)) return value.filter(present);
      return present(value) ? [value] : [];
  }
}

/** `condition` with another operator, its value reshaped. */
export function changeOperator(condition: FilterCondition, op: FilterOperator): FilterCondition {
  return { ...condition, operator: op, value: reshapeValue(condition.value, condition.operator, op) };
}

/**
 * `condition` on another field: it keeps its operator and value while the
 * new field has the same type and takes the operator, else it starts again.
 */
export function changeField(
  condition: FilterCondition,
  field: FilterField,
  previous?: FilterField,
): FilterCondition {
  if (previous && previous.type === field.type && field.operators.includes(condition.operator)) {
    return { ...condition, field: field.name };
  }
  return { id: condition.id, field: field.name, operator: defaultOperator(field) };
}

/** Whether a condition has its field and every value its operator needs. */
export function isConditionComplete(
  condition: Pick<FilterCondition, "field" | "operator" | "value">,
): boolean {
  if (!condition.field) return false;
  const value = condition.value;
  switch (valueShape(condition.operator)) {
    case "none":
      return true;
    case "one":
      return present(value);
    case "range":
      return Array.isArray(value) && value.length === 2 && present(value[0]) && present(value[1]);
    case "list":
      return Array.isArray(value) && value.length > 0 && value.every(present);
  }
}

/**
 * The JSON of a filter: conditions without a field or a value are left
 * out, and so is a group left empty. Null when nothing is complete.
 */
export function toWire(group: FilterGroup): WireGroup | null {
  const conditions = group.conditions.flatMap((node): (WireCondition | WireGroup)[] => {
    if (isFilterGroup(node)) {
      const inner = toWire(node);
      return inner ? [inner] : [];
    }
    if (!isConditionComplete(node)) return [];
    return valueShape(node.operator) === "none"
      ? [{ field: node.field, operator: node.operator }]
      : [{ field: node.field, operator: node.operator, value: node.value }];
  });
  return conditions.length ? { match: group.match, conditions } : null;
}

/**
 * The structure of a filter for a template: every condition with a field,
 * without its value; groups left empty are left out. Null without a condition.
 */
export function filterStructure(group: FilterGroup): WireGroup | null {
  const conditions = group.conditions.flatMap((node): (WireCondition | WireGroup)[] => {
    if (isFilterGroup(node)) {
      const inner = filterStructure(node);
      return inner ? [inner] : [];
    }
    return node.field ? [{ field: node.field, operator: node.operator }] : [];
  });
  return conditions.length ? { match: group.match, conditions } : null;
}

/** `group` with all its conditions and none of their values: a form emptied to be filled in again. */
export function withoutValues(group: FilterGroup): FilterGroup {
  return {
    ...group,
    conditions: group.conditions.map((node) =>
      isFilterGroup(node) ? withoutValues(node) : { ...node, value: undefined },
    ),
  };
}

const sameFilter = (one: WireGroup | null, other: WireGroup | null) =>
  JSON.stringify(one) === JSON.stringify(other);

/** Each part of `values` in its place of `structure`, in order; null when one has none. */
function place(structure: FilterGroup, values: WireGroup): FilterGroup | null {
  if (structure.match !== values.match) return null;
  let next = 0;
  const conditions = structure.conditions.map((node): FilterNode => {
    const given = values.conditions[next];
    if (!given) return node;
    if (isFilterGroup(node)) {
      const inner = "conditions" in given ? place(node, given) : null;
      if (inner) next += 1;
      return inner ?? node;
    }
    if ("conditions" in given || given.field !== node.field || given.operator !== node.operator) return node;
    next += 1;
    return { ...node, value: given.value };
  });
  return next === values.conditions.length ? { ...structure, conditions } : null;
}

/**
 * `structure`, such as that of a template, with the values of a filter in force, so its form shows them; null when the
 * filter is not one that the structure can make. What `values` leaves out stays empty.
 */
export function fillFilter(structure: FilterGroup, values: FilterGroup): FilterGroup | null {
  const empty = withoutValues(structure);
  const wire = toWire(values);
  const filled = wire ? place(empty, wire) : empty;
  // A condition without a value, such as "boş", is always in force: the filter must have it too.
  return filled && sameFilter(toWire(filled), wire) ? filled : null;
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

function readGroup(value: unknown): FilterGroup | null {
  if (!isObject(value) || !Array.isArray(value.conditions)) return null;
  const conditions = value.conditions.flatMap((child): FilterNode[] => {
    if (!isObject(child)) return [];
    if ("field" in child) {
      if (typeof child.field !== "string" || !isFilterOperator(child.operator)) return [];
      return [{ id: nextId(), field: child.field, operator: child.operator, value: child.value }];
    }
    const inner = readGroup(child);
    return inner ? [inner] : [];
  });
  return { id: nextId(), match: value.match === "or" ? "or" : "and", conditions };
}

/** A filter to edit from its JSON as an object; parts that are not a filter are left out. */
export function fromWire(value: unknown): FilterGroup {
  return readGroup(value) ?? emptyFilter();
}

/** A filter to edit from its JSON text, such as the `filter` of an address; an empty filter when it is not one. */
export function parseFilter(json: string | null | undefined): FilterGroup {
  if (!json?.trim()) return emptyFilter();
  try {
    return fromWire(JSON.parse(json));
  } catch {
    return emptyFilter();
  }
}

/** The JSON text of a filter, or undefined when no condition is complete. */
export function serializeFilter(group: FilterGroup): string | undefined {
  const wire = toWire(group);
  return wire ? JSON.stringify(wire) : undefined;
}

/**
 * `group` without the conditions whose field the list does not have, or
 * whose field does not take their operator; inner groups left empty go too.
 * For a template saved when the list had other fields.
 */
export function withKnownFields(group: FilterGroup, fields: readonly FilterField[]): FilterGroup {
  const byName = new Map(fields.map((field) => [field.name, field]));
  const keep = (inner: FilterGroup): FilterGroup => ({
    ...inner,
    conditions: inner.conditions.flatMap((node): FilterNode[] => {
      if (isFilterGroup(node)) {
        const kept = keep(node);
        return kept.conditions.length ? [kept] : [];
      }
      const field = byName.get(node.field);
      return field?.operators.includes(node.operator) ? [node] : [];
    }),
  });
  return keep(group);
}

/** The complete conditions of a filter, being edited or as JSON: those it applies. */
export function countConditions(group: FilterGroup | WireGroup): number {
  return (group.conditions as readonly (FilterNode | WireCondition | WireGroup)[]).reduce(
    (count, node) =>
      count + ("conditions" in node ? countConditions(node) : isConditionComplete(node) ? 1 : 0),
    0,
  );
}

/** Every condition of a filter, complete or not: what its limit counts. */
export function totalConditions(group: FilterGroup): number {
  return group.conditions.reduce(
    (count, node) => count + (isFilterGroup(node) ? totalConditions(node) : 1),
    0,
  );
}

/** `group` with the part `id` replaced by what `change` returns, or removed when it returns null. */
export function updateNode(
  group: FilterGroup,
  id: string,
  change: (node: FilterNode) => FilterNode | null,
): FilterGroup {
  if (group.id === id) {
    const changed = change(group);
    return changed && isFilterGroup(changed) ? changed : { ...group, conditions: [] };
  }
  return {
    ...group,
    conditions: group.conditions.flatMap((node) => {
      if (node.id === id) {
        const changed = change(node);
        return changed ? [changed] : [];
      }
      return isFilterGroup(node) ? [updateNode(node, id, change)] : [node];
    }),
  };
}

/** `group` with `node` added at the end of the group `groupId`. */
export function appendNode(group: FilterGroup, groupId: string, node: FilterNode): FilterGroup {
  return updateNode(group, groupId, (target) =>
    isFilterGroup(target) ? { ...target, conditions: [...target.conditions, node] } : target,
  );
}

/** A day as the JSON writes it, "2026-12-21", from a local day. */
export function toIsoDay(day: Date): string {
  const pad = (n: number, width = 2) => String(n).padStart(width, "0");
  return `${pad(day.getFullYear(), 4)}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`;
}

/** The local day of "2026-12-21"; null for anything else or a day that does not exist. */
export function fromIsoDay(text: unknown): Date | null {
  if (typeof text !== "string") return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!match) return null;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(year, month - 1, day);
  date.setFullYear(year);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day ? date : null;
}
