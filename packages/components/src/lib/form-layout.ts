import { createContext, useContext, useMemo, useSyncExternalStore } from "react";
import { type WindowDialogSize, windowWidths } from "./window-frame";

/*
 * The framework of the form layout (common/form-layout): the choices a form is
 * laid out with, how wide a field is in each number of columns, and the index
 * of a form's sections and fields, which the section menu, the field search,
 * the error summary and "next error" read.
 *
 * The index fills itself: a FormSection and every Field inside a FormLayout
 * report themselves when they mount, so a form with hundreds of fields needs
 * no second list of them.
 */

/** Most columns of fields side by side; fewer where the form is narrow, one on phones. */
export type FormColumns = 1 | 2 | 3 | 4 | 6;

/** Where labels sit: above the control, before it, or before it and aligned to it. */
export type FormLabels = "top" | "start" | "end";

/** How closely fields are packed, on top of the user's own density. */
export type FormDensity = "compact" | "standard" | "roomy";

/** The form's surface: headings on the page, a card per section, or the hairline cells of a printed form. */
export type FormVariant = "plain" | "card" | "ruled";

/** Columns a field takes; `"full"` is the whole row. */
export type FormSpan = 1 | 2 | 3 | 4 | 5 | 6 | "full";

/** How a form is laid out, as one value: what FormViewMenu changes and an application saves. */
export type FormView = {
  columns: FormColumns;
  labels: FormLabels;
  density: FormDensity;
  variant: FormVariant;
};

/** The layout a form has unless it says otherwise. */
export const defaultFormView: FormView = {
  columns: 2,
  labels: "top",
  density: "standard",
  variant: "plain",
};

const allowed: { [K in keyof FormView]: readonly FormView[K][] } = {
  columns: [1, 2, 3, 4, 6],
  labels: ["top", "start", "end"],
  density: ["compact", "standard", "roomy"],
  variant: ["plain", "card", "ruled"],
};

/** Reads a saved view (from storage, a user's settings): unknown or missing parts come from `fallback`. */
export function parseFormView(saved: unknown, fallback: FormView = defaultFormView): FormView {
  const from = (typeof saved === "object" && saved !== null ? saved : {}) as Record<string, unknown>;
  const pick = <K extends keyof FormView>(key: K): FormView[K] =>
    (allowed[key] as readonly unknown[]).includes(from[key]) ? (from[key] as FormView[K]) : fallback[key];
  return {
    columns: pick("columns"),
    labels: pick("labels"),
    density: pick("density"),
    variant: pick("variant"),
  };
}

// The width a form needs before it shows each number of columns, in rem: the container queries of styles/form.css.
// Beside their labels, fields never stand in more than four columns, and six are drawn as three.
const roomFor = {
  packed: { 1: 0, 2: 24, 3: 36, 4: 48, 6: 60 },
  top: { 1: 0, 2: 28, 3: 42, 4: 56, 6: 72 },
  beside: { 1: 28, 2: 46, 3: 68, 4: 90, 6: 68 },
} satisfies Record<string, Record<FormColumns, number>>;

// What a WindowDialog keeps for itself: the space beside its fields, its lines and a scroll bar.
const windowSides = 3.5;

function windowRoom(view: FormView, columns: FormColumns): number {
  const rooms =
    view.labels !== "top" ? roomFor.beside : view.density === "compact" ? roomFor.packed : roomFor.top;
  return rooms[columns] + windowSides;
}

/** The narrowest window, in rem, that still shows a form as this view says: all its columns, and its labels beside them. */
export function formWindowRoom(view: FormView): number {
  return windowRoom(view, view.columns);
}

/**
 * The size of the `WindowDialog` that a form in this view needs: `size`, which suits its fields, or the next one that
 * has room for the labels beside them and for every column. `"sm"` is for a few short fields one under another, whose
 * window makes room for the labels alone. The widest window is the most: a form wants more only on a full screen.
 */
export function formWindowSize(view: FormView, size: WindowDialogSize = "md"): WindowDialogSize {
  const room = windowRoom(view, size === "sm" ? 1 : view.columns);
  const wide: readonly WindowDialogSize[] = ["sm", "md", "lg", "xl"];
  return wide.slice(wide.indexOf(size)).find((s) => windowWidths[s] >= room) ?? "xl";
}

/**
 * How many of `tracks` columns a field takes when the form, designed for
 * `columns`, has room for fewer: its share of the row, at least one.
 */
export function trackSpan(span: FormSpan, columns: FormColumns, tracks: number): number {
  if (span === "full") return tracks;
  const share = columns <= tracks ? span : (span * tracks) / columns;
  return Math.min(tracks, columns, Math.max(1, Math.round(share)));
}

/** A field's width in every number of columns the form can have, for styles/form.css. */
export function spanVariables(span: FormSpan, columns: FormColumns): Record<string, number> {
  const out: Record<string, number> = {};
  for (const tracks of [2, 3, 4, 6]) {
    const n = trackSpan(span, columns, tracks);
    if (n > 1) out[`--form-span-${tracks}`] = n;
  }
  return out;
}

/** Whether a field's value counts as filled in: not empty text, an empty list, null or false. Zero counts. */
export function isFilled(value: unknown): boolean {
  if (value === null || value === undefined || value === false) return false;
  if (typeof value === "string") return value.trim() !== "";
  if (typeof value === "number") return !Number.isNaN(value);
  if (Array.isArray(value)) return value.length > 0;
  return true;
}

/** A field as the form's index knows it. */
export type FormIndexField = {
  id: string;
  /** The label as plain text. */
  label: string;
  /** Only screen readers hear the label: the title of the tab around the field stands in for it. */
  labelHidden?: boolean;
  /** The section it is in; null outside any. */
  section: string | null;
  /** The title of the FormGroup or the FormRows record it is in, which tells apart fields of the same name. */
  group?: string;
  required: boolean;
  /** Whether it has a value; undefined when the form does not say (`Field filled`). */
  filled?: boolean;
  error?: string;
  element: HTMLElement | null;
};

/** A section as the form's index knows it. */
export type FormIndexSection = { id: string; title: string; element: HTMLElement | null };

/** A section with what is in it, counted. */
export type FormSectionSummary = FormIndexSection & {
  fields: readonly FormIndexField[];
  /** Fields with an error. */
  errors: number;
  /** Required fields whose `filled` is known, and how many of them are filled. */
  required: number;
  filled: number;
  /** Every required field is filled and none has an error. */
  complete: boolean;
};

/** A whole form, counted: sections and fields in the order they stand on the page. */
export type FormSummary = {
  sections: readonly FormSectionSummary[];
  fields: readonly FormIndexField[];
  errors: readonly FormIndexField[];
  required: number;
  filled: number;
};

const emptySummary: FormSummary = { sections: [], fields: [], errors: [], required: 0, filled: 0 };

function count(fields: readonly FormIndexField[]) {
  const tracked = fields.filter((f) => f.required && f.filled !== undefined);
  return {
    errors: fields.filter((f) => f.error).length,
    required: tracked.length,
    filled: tracked.filter((f) => f.filled).length,
  };
}

/** Counts a form's sections and fields (already in page order). */
export function summarizeForm(
  sections: readonly FormIndexSection[],
  fields: readonly FormIndexField[],
): FormSummary {
  const bySection = new Map<string, FormIndexField[]>();
  for (const f of fields) {
    if (f.section === null) continue;
    const list = bySection.get(f.section);
    if (list) list.push(f);
    else bySection.set(f.section, [f]);
  }
  const { required, filled } = count(fields);
  return {
    sections: sections.map((s) => {
      const own = bySection.get(s.id) ?? [];
      const n = count(own);
      return {
        ...s,
        ...n,
        fields: own,
        complete: n.required > 0 && n.filled === n.required && n.errors === 0,
      };
    }),
    fields,
    errors: fields.filter((f) => f.error),
    required,
    filled,
  };
}

/** Where a field is, in words: "Proje müellifleri, Statik proje". */
export function fieldPlace(summary: Pick<FormSummary, "sections">, field: FormIndexField): string {
  const section = summary.sections.find((s) => s.id === field.section)?.title;
  return [section, field.group].filter(Boolean).join(", ");
}

/** The error after the field `current` in page order, starting over at the end; the first one without `current`. */
export function nextError(summary: FormSummary, current: string | null): FormIndexField | null {
  const { errors, fields } = summary;
  if (!errors.length) return null;
  const at = current === null ? -1 : fields.findIndex((f) => f.id === current);
  return errors.find((e) => fields.findIndex((f) => f.id === e.id) > at) ?? errors[0] ?? null;
}

/** Where a section menu stands: the section on screen and its neighbours. */
export function sectionNeighbours(
  sections: readonly { id: string }[],
  active: string | null,
): { index: number; previous: string | null; next: string | null } {
  const index = sections.findIndex((s) => s.id === active);
  if (index < 0) return { index: -1, previous: null, next: sections[0]?.id ?? null };
  return { index, previous: sections[index - 1]?.id ?? null, next: sections[index + 1]?.id ?? null };
}

/** A message about the whole form (`FormError`), and the section it stands in. */
export type FormIndexMessage = { section: string | null; element: HTMLElement };

/** The live index of a form: FormLayout makes one, sections and fields report to it. */
export type FormIndex = {
  putField: (field: FormIndexField) => void;
  dropField: (id: string) => void;
  putSection: (section: FormIndexSection) => void;
  dropSection: (id: string) => void;
  /** Reports a message about the whole form; the function it returns takes it back. */
  putMessage: (message: FormIndexMessage) => () => void;
  /** The first message about the whole form; null without one. */
  readMessage: () => FormIndexMessage | null;
  /** The section on screen (or, page by page, the one shown). */
  setActive: (id: string | null) => void;
  subscribe: (listener: () => void) => () => void;
  /** The current counts; the same object until something changes. */
  read: () => FormSummary;
  readActive: () => string | null;
  /** Counts now instead of at the end of the current task. */
  flush: () => void;
};

// Page order; elements not on a page keep the order they reported in.
function inPageOrder<T extends { element: HTMLElement | null }>(items: Iterable<T>): T[] {
  return [...items].sort((a, b) => {
    if (!a.element || !b.element || a.element === b.element) return 0;
    const position = a.element.compareDocumentPosition(b.element);
    return position & 4 ? -1 : position & 2 ? 1 : 0;
  });
}

/** Creates a form's index. Reports are counted together, once per task: a page of 300 fields is sorted once. */
export function createFormIndex(): FormIndex {
  const fields = new Map<string, FormIndexField>();
  const sections = new Map<string, FormIndexSection>();
  const messages = new Set<FormIndexMessage>();
  const listeners = new Set<() => void>();
  let summary = emptySummary;
  let active: string | null = null;
  let stale = false;

  const notify = () => {
    for (const listener of listeners) listener();
  };
  const flush = () => {
    if (!stale) return;
    stale = false;
    summary = summarizeForm(inPageOrder(sections.values()), inPageOrder(fields.values()));
    notify();
  };
  const touch = () => {
    if (stale) return;
    stale = true;
    queueMicrotask(flush);
  };

  return {
    putField: (field) => {
      fields.set(field.id, field);
      touch();
    },
    dropField: (id) => {
      if (fields.delete(id)) touch();
    },
    putSection: (section) => {
      sections.set(section.id, section);
      touch();
    },
    dropSection: (id) => {
      if (sections.delete(id)) touch();
    },
    putMessage: (message) => {
      messages.add(message);
      touch();
      return () => {
        if (messages.delete(message)) touch();
      };
    },
    readMessage: () => inPageOrder(messages)[0] ?? null,
    setActive: (id) => {
      if (id === active) return;
      active = id;
      notify();
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    read: () => summary,
    readActive: () => active,
    flush,
  };
}

/** What a FormLayout gives the parts inside it. */
export type FormLayoutState = {
  index: FormIndex;
  /** `"scroll"`: every section on one page; `"paged"`: one section at a time. */
  flow: "scroll" | "paged";
  /** Whether an element is part of this form (a dialog opened from it is not). */
  contains: (element: HTMLElement) => boolean;
  /** Opens the field's section, scrolls to the field, focuses it and lights it up. */
  goToField: (id: string) => void;
  /** The field that last had the focus: pressing a button of the bar takes the focus away from it. */
  lastField: () => Element | null;
  /** Scrolls to a section (or shows it, page by page). */
  goToSection: (id: string) => void;
  /** Called when a closed section must open because something inside is the target. */
  onReveal: (section: string, listener: () => void) => () => void;
};

/** The FormLayout around a component; null outside one. */
export const FormLayoutContext = createContext<FormLayoutState | null>(null);

/** The id of the FormSection around a component; null outside one. */
export const FormSectionContext = createContext<string | null>(null);

/** The layout of the form grid around a component; null outside one. */
export const FormViewContext = createContext<FormView | null>(null);

/** The layout that a `FormViewProvider` gives the forms inside it; null without one. */
export const FormDefaultsContext = createContext<FormView | null>(null);

/**
 * The layout a form has here when it chooses none: that of the form around it, of the `FormViewProvider` of the
 * application, or `defaultFormView`. For the window of a form, whose size follows it (`formWindowSize`).
 */
export function useFormView(): FormView {
  const around = useContext(FormViewContext);
  const application = useContext(FormDefaultsContext);
  return around ?? application ?? defaultFormView;
}

const nothing = () => () => {};

/**
 * The form around this component: its sections, fields and errors, live, and
 * the ways to move in it. For a bar or a summary of your own inside a
 * FormLayout; null outside one.
 */
export function useFormLayout() {
  const form = useContext(FormLayoutContext);
  const summary = useSyncExternalStore(
    form?.index.subscribe ?? nothing,
    () => form?.index.read() ?? emptySummary,
    () => emptySummary,
  );
  const active = useSyncExternalStore(
    form?.index.subscribe ?? nothing,
    () => form?.index.readActive() ?? null,
    () => null,
  );
  return useMemo(
    () =>
      form
        ? {
            ...summary,
            active,
            flow: form.flow,
            goToField: form.goToField,
            goToSection: form.goToSection,
            /** Goes to the first error after the field that last had the focus; over again at the end. */
            goToNextError: () => {
              const last = form.lastField();
              const at = last ? summary.fields.find((f) => f.element === last) : undefined;
              const next = nextError(summary, at?.id ?? null);
              if (next) form.goToField(next.id);
            },
          }
        : null,
    [form, summary, active],
  );
}
