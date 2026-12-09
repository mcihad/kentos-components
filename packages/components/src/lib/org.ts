/*
 * An organisation as a tree of units (müdürlük, şeflik) with their people,
 * for pickers that assign or forward work (havale). The tree is plain data
 * from the application; these helpers flatten it into a searchable list and
 * turn picks into references.
 */

/** A person in a unit. */
export type OrgPerson = {
  id: string;
  name: string;
  /** Unvan ("Mühendis", "Şef"). */
  title?: string;
  /** Picture URL. */
  src?: string;
  /** Listed but not pickable (on leave, no authority). */
  disabled?: boolean;
};

/** A unit with its people and sub-units. */
export type OrgUnit = {
  id: string;
  name: string;
  people?: readonly OrgPerson[];
  units?: readonly OrgUnit[];
  disabled?: boolean;
};

/** What was picked: a person or a whole unit. */
export type AssigneeRef = { kind: "person" | "unit"; id: string };

/** One row of the flattened tree. */
export type OrgEntry =
  | { kind: "unit"; key: string; unit: OrgUnit; path: readonly string[] }
  | { kind: "person"; key: string; person: OrgPerson; unit: OrgUnit; path: readonly string[] };

/** The string key of a reference ("person:42", "unit:fen"). */
export function assigneeKey(ref: AssigneeRef): string {
  return `${ref.kind}:${ref.id}`;
}

/** The reference of a key, or null when it is not one. */
export function parseAssigneeKey(key: string): AssigneeRef | null {
  const at = key.indexOf(":");
  const kind = key.slice(0, at);
  return (kind === "person" || kind === "unit") && at > 0 ? { kind, id: key.slice(at + 1) } : null;
}

/**
 * The tree in reading order: each unit, then its people, then its
 * sub-units. `path` is the names of the unit and the units above it.
 * `select` leaves out the kind that cannot be picked.
 */
export function flattenOrg(
  units: readonly OrgUnit[],
  { select = "people" }: { select?: "people" | "units" | "both" } = {},
): OrgEntry[] {
  const out: OrgEntry[] = [];
  const walk = (list: readonly OrgUnit[], above: readonly string[]) => {
    for (const unit of list) {
      const path = [...above, unit.name];
      if (select !== "people")
        out.push({ kind: "unit", key: assigneeKey({ kind: "unit", id: unit.id }), unit, path });
      if (select !== "units") {
        for (const person of unit.people ?? []) {
          out.push({
            kind: "person",
            key: assigneeKey({ kind: "person", id: person.id }),
            person,
            unit,
            path,
          });
        }
      }
      walk(unit.units ?? [], path);
    }
  };
  walk(units, []);
  return out;
}

/** The entry of a reference, if the tree has it. */
export function findOrgEntry(units: readonly OrgUnit[], ref: AssigneeRef): OrgEntry | undefined {
  const key = assigneeKey(ref);
  return flattenOrg(units, { select: "both" }).find((e) => e.key === key);
}

/** Everyone in a unit and its sub-units (for a unit pick that reaches people). */
export function orgPeople(unit: OrgUnit): OrgPerson[] {
  return [...(unit.people ?? []), ...(unit.units ?? []).flatMap(orgPeople)];
}
