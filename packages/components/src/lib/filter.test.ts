import { describe, expect, it } from "vitest";
import {
  appendNode,
  changeField,
  changeOperator,
  countConditions,
  emptyFilter,
  type FilterField,
  type FilterGroup,
  fillFilter,
  filterStructure,
  fromIsoDay,
  fromWire,
  isConditionComplete,
  newCondition,
  operatorLabel,
  parseFilter,
  serializeFilter,
  toIsoDay,
  totalConditions,
  toWire,
  updateNode,
  withKnownFields,
  withoutValues,
} from "./filter";

const lastName: FilterField = {
  name: "lastName",
  label: "Soyad",
  type: "text",
  operators: [
    "equal",
    "notEqual",
    "contains",
    "notContains",
    "startsWith",
    "endsWith",
    "isEmpty",
    "isNotEmpty",
  ],
};
const title: FilterField = { ...lastName, name: "title", label: "Unvan" };
const isActive: FilterField = { name: "isActive", label: "Etkin", type: "boolean", operators: ["equal"] };
const createdAt: FilterField = {
  name: "createdAt",
  label: "Oluşturulma tarihi",
  type: "date",
  operators: [
    "equal",
    "notEqual",
    "greaterThan",
    "greaterThanOrEqual",
    "lessThan",
    "lessThanOrEqual",
    "between",
  ],
};
const role: FilterField = {
  name: "role",
  label: "Rol",
  type: "records",
  operators: ["in", "notIn"],
  records: "identity.roles",
};

const group = (match: "and" | "or", ...conditions: FilterGroup["conditions"]): FilterGroup => ({
  id: `g-${match}-${conditions.length}`,
  match,
  conditions,
});

describe("lib/filter", () => {
  it("starts a condition with the operator its type needs most", () => {
    expect(newCondition(lastName)).toMatchObject({ field: "lastName", operator: "contains" });
    expect(newCondition(role)).toMatchObject({ field: "role", operator: "in" });
    expect(newCondition(createdAt)).toMatchObject({ field: "createdAt", operator: "equal" });
    expect(newCondition()).toMatchObject({ field: "", operator: "equal" });
  });

  it("reshapes the value when the operator takes another number of values", () => {
    const one = { ...newCondition(createdAt), value: "2026-12-21" };
    expect(changeOperator(one, "between").value).toEqual(["2026-12-21", null]);
    expect(
      changeOperator({ ...one, operator: "between", value: ["2026-12-01", "2026-12-21"] }, "lessThan").value,
    ).toBe("2026-12-01");
    expect(changeOperator({ ...newCondition(role), value: ["a", "b"] }, "notIn").value).toEqual(["a", "b"]);
    expect(changeOperator({ ...newCondition(lastName), value: "Yıl" }, "isEmpty").value).toBeUndefined();
  });

  it("keeps the operator and the value on a field of the same type only", () => {
    const condition = { ...newCondition(lastName), operator: "startsWith" as const, value: "Yıl" };
    expect(changeField(condition, title, lastName)).toMatchObject({
      field: "title",
      operator: "startsWith",
      value: "Yıl",
    });
    const moved = changeField(condition, createdAt, lastName);
    expect(moved).toMatchObject({ field: "createdAt", operator: "equal" });
    expect(moved.value).toBeUndefined();
  });

  it("knows a condition complete by the values its operator needs", () => {
    expect(isConditionComplete({ field: "lastName", operator: "contains", value: " " })).toBe(false);
    expect(isConditionComplete({ field: "lastName", operator: "isEmpty" })).toBe(true);
    expect(isConditionComplete({ field: "", operator: "isEmpty" })).toBe(false);
    expect(
      isConditionComplete({ field: "createdAt", operator: "between", value: ["2026-01-01", null] }),
    ).toBe(false);
    expect(isConditionComplete({ field: "role", operator: "in", value: [] })).toBe(false);
    expect(isConditionComplete({ field: "isActive", operator: "equal", value: false })).toBe(true);
  });

  it("writes only the complete conditions and leaves an emptied group out", () => {
    const filter = group(
      "and",
      { id: "1", field: "lastName", operator: "startsWith", value: "Yıl" },
      { id: "2", field: "title", operator: "contains" },
      group("or", { id: "3", field: "", operator: "equal" }),
      group(
        "or",
        { id: "4", field: "isActive", operator: "equal", value: true },
        { id: "5", field: "title", operator: "isEmpty", value: "x" },
      ),
    );

    expect(toWire(filter)).toEqual({
      match: "and",
      conditions: [
        { field: "lastName", operator: "startsWith", value: "Yıl" },
        {
          match: "or",
          conditions: [
            { field: "isActive", operator: "equal", value: true },
            { field: "title", operator: "isEmpty" },
          ],
        },
      ],
    });
    expect(countConditions(filter)).toBe(3);
    expect(totalConditions(filter)).toBe(5);
    expect(toWire(group("and", { id: "1", field: "title", operator: "contains" }))).toBeNull();
    expect(serializeFilter(emptyFilter())).toBeUndefined();
  });

  it("reads its own JSON back and leaves out what is not a filter", () => {
    const json = serializeFilter(
      group(
        "or",
        { id: "1", field: "lastName", operator: "equal", value: "Kaya" },
        group("and", { id: "2", field: "role", operator: "in", value: ["r1"] }),
      ),
    );
    expect(toWire(parseFilter(json))).toEqual(JSON.parse(json ?? ""));
    expect(parseFilter("{").conditions).toEqual([]);
    expect(parseFilter(undefined).conditions).toEqual([]);
    expect(
      toWire(
        fromWire({
          match: "xor",
          conditions: [
            { field: "lastName", operator: "like", value: "a" },
            3,
            { field: "title", operator: "isEmpty" },
          ],
        }),
      ),
    ).toEqual({ match: "and", conditions: [{ field: "title", operator: "isEmpty" }] });
  });

  it("keeps the structure of a template without its values", () => {
    const filter = group(
      "and",
      { id: "1", field: "lastName", operator: "contains", value: "Yıl" },
      { id: "2", field: "", operator: "equal" },
      group("or", { id: "3", field: "createdAt", operator: "between" }),
      group("or"),
    );

    expect(filterStructure(filter)).toEqual({
      match: "and",
      conditions: [
        { field: "lastName", operator: "contains" },
        { match: "or", conditions: [{ field: "createdAt", operator: "between" }] },
      ],
    });
    expect(filterStructure(group("and", { id: "1", field: "", operator: "equal" }))).toBeNull();
  });

  it("drops the fields a list no longer has from a template", () => {
    const template = fromWire({
      match: "and",
      conditions: [
        { field: "lastName", operator: "contains" },
        { field: "color", operator: "equal" },
        { field: "isActive", operator: "between" },
        { match: "or", conditions: [{ field: "color", operator: "in" }] },
      ],
    });

    expect(filterStructure(withKnownFields(template, [lastName, isActive]))).toEqual({
      match: "and",
      conditions: [{ field: "lastName", operator: "contains" }],
    });
  });

  describe("the form of a template", () => {
    const structure = {
      match: "and" as const,
      conditions: [
        { field: "lastName", operator: "contains" as const },
        { field: "createdAt", operator: "between" as const },
        {
          match: "or" as const,
          conditions: [
            { field: "title", operator: "equal" as const },
            { field: "isActive", operator: "equal" as const },
          ],
        },
      ],
    };
    const values = (...conditions: unknown[]) => fromWire({ match: "and", conditions });

    it("takes the values of a filter that it made, and leaves the rest empty", () => {
      const applied = values(
        { field: "createdAt", operator: "between", value: ["2026-01-01", "2026-02-01"] },
        { match: "or", conditions: [{ field: "isActive", operator: "equal", value: false }] },
      );

      const filled = fillFilter(fromWire(structure), applied);

      expect(filled && toWire(filled)).toEqual(toWire(applied));
      expect(filled && filterStructure(filled)).toEqual(structure);
    });

    it("is empty without a filter in force, whatever it held before", () => {
      const form = fromWire({
        match: "and",
        conditions: [{ field: "lastName", operator: "contains", value: "Kaya" }],
      });

      const filled = fillFilter(form, emptyFilter());

      expect(filled && toWire(filled)).toBeNull();
      expect(filled && totalConditions(filled)).toBe(1);
    });

    it("fills the same field twice in order", () => {
      const twice = fromWire({
        match: "or",
        conditions: [
          { field: "lastName", operator: "contains" },
          { field: "lastName", operator: "contains" },
        ],
      });
      const applied = fromWire({
        match: "or",
        conditions: [
          { field: "lastName", operator: "contains", value: "Kaya" },
          { field: "lastName", operator: "contains", value: "Demir" },
        ],
      });

      const filled = fillFilter(twice, applied);

      expect(filled && toWire(filled)).toEqual(toWire(applied));
    });

    it("does not take a filter that it cannot show whole", () => {
      const form = () => fromWire(structure);
      const name = { field: "lastName", operator: "contains", value: "Kaya" };

      // Another field, another comparison, one too many, another order of the groups, and another way to join them.
      expect(fillFilter(form(), values({ field: "title", operator: "contains", value: "Şef" }))).toBeNull();
      expect(fillFilter(form(), values({ ...name, operator: "equal" }))).toBeNull();
      expect(fillFilter(form(), values(name, name))).toBeNull();
      expect(fillFilter(form(), values({ match: "and", conditions: [name] }))).toBeNull();
      expect(fillFilter(form(), fromWire({ match: "or", conditions: [name] }))).toBeNull();
    });

    it("needs its conditions without a value in the filter, since they are always in force", () => {
      const form = fromWire({
        match: "and",
        conditions: [
          { field: "lastName", operator: "contains" },
          { field: "title", operator: "isEmpty" },
        ],
      });
      const name = { field: "lastName", operator: "contains", value: "Kaya" };

      expect(fillFilter(form, values(name))).toBeNull();
      expect(fillFilter(form, values(name, { field: "title", operator: "isEmpty" }))).not.toBeNull();
    });

    it("loses its values and keeps its conditions, also in its groups", () => {
      const filled = fillFilter(
        fromWire(structure),
        values({ match: "or", conditions: [{ field: "title", operator: "equal", value: "Şef" }] }),
      );
      const emptied = withoutValues(filled ?? emptyFilter());

      expect(toWire(emptied)).toBeNull();
      expect(filterStructure(emptied)).toEqual(structure);
    });
  });

  it("changes, removes, and adds a part anywhere in the tree", () => {
    const inner = group("or", { id: "2", field: "title", operator: "contains", value: "Şef" });
    const filter = group("and", { id: "1", field: "lastName", operator: "contains", value: "Kaya" }, inner);

    const changed = updateNode(filter, "2", (node) => ({ ...node, value: "Müdür" }) as typeof node);
    const removed = updateNode(filter, "1", () => null);
    const added = appendNode(filter, inner.id, {
      id: "3",
      field: "isActive",
      operator: "equal",
      value: true,
    });

    expect(toWire(changed)?.conditions[1]).toEqual({
      match: "or",
      conditions: [{ field: "title", operator: "contains", value: "Müdür" }],
    });
    expect(removed.conditions).toHaveLength(1);
    expect(totalConditions(added)).toBe(3);
  });

  it("names the operators in Turkish, days by their place in time", () => {
    expect(operatorLabel("contains", "text")).toBe("içerir");
    expect(operatorLabel("lessThan", "date")).toBe("şu günden önce");
    expect(operatorLabel("lessThan", "number")).toBe("küçüktür");
    expect(operatorLabel("notIn")).toBe("şunlardan biri değil");
  });

  it("writes and reads a day as the JSON does", () => {
    expect(toIsoDay(new Date(2026, 11, 1))).toBe("2026-12-01");
    expect(fromIsoDay("2026-02-29")).toBeNull();
    expect(fromIsoDay("2028-02-29")?.getDate()).toBe(29);
    expect(fromIsoDay("21.12.2026")).toBeNull();
  });
});
