import { Building2Icon } from "lucide-react";
import { useMemo } from "react";
import {
  type AssigneeRef,
  assigneeKey,
  flattenOrg,
  type OrgUnit,
  orgPeople,
  parseAssigneeKey,
} from "../lib/org";
import { Combobox, type ComboboxOption, MultiSelect } from "./combobox";
import { UserAvatar } from "./user-avatar";

/*
 * Picks people or units from the organisation tree, to assign or forward
 * (havale) a record. The tree comes from the application; the list groups
 * everyone under their unit's path ("Fen İşleri › Yol Bakım Şefliği"), and
 * the search matches names, unvan and unit names, Turkish-aware. On phones
 * the list is a bottom sheet with a fixed search box.
 *
 *   <AssigneePicker units={org} value={assignees} onValueChange={setAssignees} select="both" />
 */

/** Props of `AssigneePicker`. */
export type AssigneePickerProps = {
  /** The organisation: top units with their people and sub-units. */
  units: readonly OrgUnit[];
  value: readonly AssigneeRef[];
  onValueChange: (value: AssigneeRef[]) => void;
  /** Several picks (default) or one. */
  multiple?: boolean;
  /** What can be picked: people (default), whole units, or both. */
  select?: "people" | "units" | "both";
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  /** Title of the phone sheet; the placeholder by default. */
  title?: string;
  /** Badges in the field before "+n" (several picks). */
  maxBadges?: number;
  /** After a unit's name in the list: how many people it has ("12 kişi"). */
  unitMeta?: (unit: OrgUnit, people: number) => string;
  disabled?: boolean;
  id?: string;
  className?: string;
  "aria-label"?: string;
  "aria-invalid"?: boolean | "true" | "false";
  "aria-describedby"?: string;
  /** Forces the phone (true) or desktop (false) presentation. */
  mobile?: boolean;
};

/** The picker's options: units and people in tree order, grouped by unit path. */
export function assigneeOptions(
  units: readonly OrgUnit[],
  {
    select = "people",
    unitMeta = (_unit: OrgUnit, people: number) => `Birimin tamamı · ${people} kişi`,
  }: { select?: "people" | "units" | "both"; unitMeta?: (unit: OrgUnit, people: number) => string } = {},
): ComboboxOption[] {
  return flattenOrg(units, { select }).map((entry): ComboboxOption => {
    const group = entry.path.join(" › ");
    if (entry.kind === "unit") {
      return {
        value: entry.key,
        label: entry.unit.name,
        description: unitMeta(entry.unit, orgPeople(entry.unit).length),
        icon: Building2Icon,
        group,
        keywords: entry.path,
        disabled: entry.unit.disabled,
      };
    }
    return {
      value: entry.key,
      label: entry.person.name,
      description: entry.person.title,
      media: <UserAvatar name={entry.person.name} src={entry.person.src} size="xs" />,
      group,
      keywords: [...(entry.person.title ? [entry.person.title] : []), ...entry.path],
      disabled: entry.person.disabled,
    };
  });
}

/**
 * People or units from an organisation tree, searchable, grouped by unit.
 * The value is a list of `AssigneeRef` (`{ kind: "person" | "unit", id }`);
 * with `multiple={false}` it holds at most one.
 */
export function AssigneePicker({
  units,
  value,
  onValueChange,
  multiple = true,
  select = "people",
  placeholder = select === "units"
    ? "Birim seçin"
    : select === "both"
      ? "Kişi ya da birim seçin"
      : "Kişi seçin",
  searchPlaceholder = "Ad, unvan ya da birim ara",
  emptyText = "Eşleşen kişi ya da birim yok.",
  title,
  maxBadges,
  unitMeta,
  ...rest
}: AssigneePickerProps) {
  const options = useMemo(() => assigneeOptions(units, { select, unitMeta }), [units, select, unitMeta]);
  const keys = value.map(assigneeKey);
  const toRefs = (list: readonly string[]) =>
    list.map(parseAssigneeKey).filter((ref): ref is AssigneeRef => ref !== null);
  const common = { options, placeholder, searchPlaceholder, emptyText, title, ...rest };
  return multiple ? (
    <MultiSelect
      {...common}
      maxBadges={maxBadges}
      value={keys}
      onValueChange={(next) => onValueChange(toRefs(next))}
    />
  ) : (
    <Combobox
      {...common}
      clearable
      value={keys[0] ?? null}
      onValueChange={(next) => onValueChange(next ? toRefs([next]) : [])}
    />
  );
}
