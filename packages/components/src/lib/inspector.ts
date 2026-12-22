import { evaluate } from "./calculator";
import { foldText } from "./search";

/*
 * The object inspector without its looks: which properties stand under which
 * heading, what a search leaves of them, and how a number is read and written
 * in a narrow cell. Framework-free.
 */

/** What of a property decides where it stands and whether a search finds it. */
export type InspectorEntry = {
  id: string;
  label: string;
  /** The heading it stands under. */
  group?: string;
  /** Extra words the search matches: its name in the file, an old name. */
  keywords?: readonly string[];
  /** Offered first, under a heading of its own. */
  favorite?: boolean;
  /** The parts of a property that is made of several. */
  children?: readonly InspectorEntry[];
};

export type InspectorGroup = { id: string; label: string };

export type InspectorView = "grouped" | "alphabetical";

/** A heading and what stands under it; one list without a heading in the alphabetical view. */
export type InspectorSection<T extends InspectorEntry> = InspectorGroup & { properties: T[] };

/** The heading of the properties that are offered first. */
export const FAVORITES = "__favorites__";

const wordsOf = (query: string) => foldText(query.trim()).split(/\s+/).filter(Boolean);

function finds(entry: InspectorEntry, words: readonly string[]): boolean {
  const own = foldText([entry.label, ...(entry.keywords ?? [])].join("\n"));
  return words.every((word) => own.includes(word));
}

/** The properties a search leaves: those that match, and those with a part that does, holding only that part. */
export function searchProperties<T extends InspectorEntry>(properties: readonly T[], query: string): T[] {
  const words = wordsOf(query);
  if (words.length === 0) return [...properties];
  return properties.flatMap((property) => {
    if (finds(property, words)) return [property];
    const parts = searchProperties(property.children ?? [], query);
    return parts.length > 0 ? [{ ...property, children: parts }] : [];
  });
}

/**
 * The properties under their headings. Favourites come first and are not
 * repeated below; a heading with nothing under it is left out; a property whose
 * group is not in the list stands under its own name at the end.
 */
export function inspectorSections<T extends InspectorEntry>(
  properties: readonly T[],
  groups: readonly InspectorGroup[],
  {
    view = "grouped",
    favoritesLabel = "Sık kullanılanlar",
  }: { view?: InspectorView; favoritesLabel?: string } = {},
): InspectorSection<T>[] {
  if (view === "alphabetical") {
    const sorted = [...properties].sort((a, b) => a.label.localeCompare(b.label, "tr"));
    return sorted.length > 0 ? [{ id: "", label: "", properties: sorted }] : [];
  }
  const sections: InspectorSection<T>[] = [
    { id: FAVORITES, label: favoritesLabel, properties: properties.filter((property) => property.favorite) },
    ...groups.map((group) => ({ ...group, properties: [] as T[] })),
  ];
  for (const property of properties) {
    if (property.favorite) continue;
    const id = property.group ?? "";
    let section = sections.find((one) => one.id === id);
    if (!section) {
      section = { id, label: id, properties: [] };
      sections.push(section);
    }
    section.properties.push(property);
  }
  return sections.filter((section) => section.properties.length > 0);
}

/** A number as a cell shows it: a comma, no zeros at the end, no thousands separator. */
export function writeCellNumber(value: number, decimals = 4, point = ","): string {
  return String(Number(value.toFixed(decimals))).replace(".", point);
}

/**
 * Reads what somebody typed into a cell for a number: "12,5", "12.5", a sum
 * ("210 / 2 - 5"), and with `units` a length in another unit ("2 cm" in a cell
 * of millimetres). Null when it is none of them.
 */
export function readCellNumber(text: string, units: Readonly<Record<string, number>> = {}): number | null {
  const typed = text.trim().toLowerCase();
  if (!typed) return null;
  const unit = /^(.*?)\s*([a-z%"']+)$/.exec(typed);
  const factor = unit?.[2] === undefined ? 1 : units[unit[2]];
  if (factor === undefined) return null;
  const body = (unit?.[1] ?? typed).replace(/,/g, ".").trim();
  const plain = /^[+-]?(\d+\.?\d*|\.\d+)$/.test(body) ? Number(body) : null;
  if (plain !== null) return plain * factor;
  if (!/^[\d\s.+\-*/()]+$/.test(body)) return null;
  const result = evaluate(body.replace(/\s/g, ""));
  return result && "value" in result ? result.value * factor : null;
}
