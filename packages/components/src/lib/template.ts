/*
 * A text with places in it that are filled in later: a letter that says
 * "Sayın", then a name. A place is known by its id; what it is called is the
 * application's.
 */

/** A piece of the text, or a place in it. */
export type TemplatePart = string | { id: string };

export type TemplateValue = readonly TemplatePart[];

/** Keeps a caret beside a place that has no text next to it. Never part of a value. */
export const CARET_ROOM = "\u200B";

/** Joins neighbouring texts and leaves out what is empty, so that two values that read the same are the same. */
export function normalizeTemplate(parts: TemplateValue): TemplatePart[] {
  const next: TemplatePart[] = [];
  for (const part of parts) {
    const piece = typeof part === "string" ? part.replaceAll(CARET_ROOM, "") : part;
    const last = next[next.length - 1];
    if (typeof piece !== "string") next.push(piece);
    else if (piece === "") continue;
    else if (typeof last === "string") next[next.length - 1] = last + piece;
    else next.push(piece);
  }
  return next;
}

export function sameTemplate(a: TemplateValue, b: TemplateValue): boolean {
  const [one, other] = [normalizeTemplate(a), normalizeTemplate(b)];
  return (
    one.length === other.length &&
    one.every((part, index) => {
      const against = other[index];
      return typeof part === "string" || typeof against === "string" || against === undefined
        ? part === against
        : part.id === against.id;
    })
  );
}

/** The text with every place read out by its name. */
export function templateText(parts: TemplateValue, nameOf: (id: string) => string): string {
  return parts.map((part) => (typeof part === "string" ? part : nameOf(part.id))).join("");
}
