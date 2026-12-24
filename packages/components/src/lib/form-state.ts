import { type RefObject, useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { createFormIndex, type FormIndexMessage, type FormLayoutState } from "./form-layout";

/*
 * What makes a `<form>` a form of the kit (FormLayout, WindowDialogForm,
 * Wizard): the live index that its fields and sections report to, the ways to
 * move in it, and the step to the first error after a submit, or to the
 * message about the whole form, whether it is there at once or comes back from
 * the server.
 */

const calm = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The element that scrolls this one; null when the page does. */
export function scrollerOf(element: HTMLElement): HTMLElement | null {
  for (let at = element.parentElement; at; at = at.parentElement) {
    const { overflowY } = getComputedStyle(at);
    if ((overflowY === "auto" || overflowY === "scroll") && at.scrollHeight > at.clientHeight) return at;
  }
  return null;
}

/** Scrolls to an element: gliding when it is near, at once when it is a long way off. */
function scrollTo(element: HTMLElement, block: ScrollLogicalPosition) {
  const { top, bottom } = element.getBoundingClientRect();
  const far = Math.max(-bottom, top - innerHeight) > innerHeight * 1.5;
  element.scrollIntoView({ block, behavior: far || calm() ? "auto" : "smooth" });
}

/** Whether an element shows from top to bottom: nothing that scrolls cuts it off, and no bar stands over it. */
function isInView(element: HTMLElement): boolean {
  const { left, top, right, bottom } = element.getBoundingClientRect();
  const middle = (left + right) / 2;
  return [top + 1, bottom - 1].every((y) => element.contains(document.elementFromPoint(middle, y)));
}

const focusable =
  'input:not([type="hidden"]), textarea, select, button, [tabindex]:not([tabindex="-1"]), [contenteditable="true"]';

function usable(element: HTMLElement): boolean {
  if ((element as HTMLInputElement).disabled || element.tabIndex < 0) return false;
  return typeof element.checkVisibility === "function"
    ? element.checkVisibility({ visibilityProperty: true })
    : element.getClientRects().length > 0;
}

/** The controls of one field that are filled in: its inputs, or its one button (a picker, a check box). */
export function controlsOf(field: HTMLElement): HTMLElement[] {
  const all = [...field.querySelectorAll<HTMLElement>(focusable)].filter(usable);
  let radio = false;
  const typed = all.filter((el) => {
    if (!el.matches("input, textarea, select")) return false;
    if ((el as HTMLInputElement).type !== "radio") return true;
    // A radio group is one stop.
    if (radio) return false;
    radio = true;
    return true;
  });
  if (typed.length) return typed;
  const chosen = all.find((el) => el.getAttribute("aria-checked") === "true");
  return chosen ? [chosen] : all.slice(0, 1);
}

/** Goes on once the element shows: a section or a tab that was just asked to open is drawn a moment later. */
function onceShown(element: HTMLElement, go: () => void, frames = 20) {
  const shows =
    typeof element.checkVisibility !== "function" || element.checkVisibility({ visibilityProperty: true });
  if (shows || frames === 0) go();
  else requestAnimationFrame(() => onceShown(element, go, frames - 1));
}

/**
 * How long a message about the whole form waits, in ms: a field with an error goes first, and a message of the last time
 * is often taken back as the form is sent again.
 */
const messageWait = 100;

/**
 * The state of the form in `root`, for its `FormLayoutContext`. The `<form>` carries `id` as its `data-form`, and calls
 * `submitted` after the application's own `onSubmit` and `typed` on every input.
 */
export function useFormState(
  root: RefObject<HTMLElement | null>,
  {
    flow = "scroll",
    onSectionChange,
    focusErrors = true,
  }: {
    flow?: FormLayoutState["flow"];
    onSectionChange?: (section: string) => void;
    /** Goes to the first error after a submit, or to the message about the whole form. */
    focusErrors?: boolean;
  } = {},
) {
  const id = useId();
  const [index] = useState(createFormIndex);
  const listeners = useRef(new Map<string, Set<() => void>>());
  /** A section chosen from the menu holds the mark until the person scrolls. */
  const pinned = useRef(false);
  const checking = useRef(false);
  /** The message that the last submit has shown already: whoever scrolls on is not fetched back. */
  const shown = useRef<FormIndexMessage | null>(null);
  const lastField = useRef<Element | null>(null);
  const changed = useRef(onSectionChange);
  changed.current = onSectionChange;

  const { state, goToMessage } = useMemo(() => {
    const reveal = (section: string) => {
      for (const listener of listeners.current.get(section) ?? []) listener();
    };
    const show = (section: string) => {
      if (flow !== "paged") return;
      index.setActive(section);
      changed.current?.(section);
    };
    /** Opens the section around an element and goes on once the element shows. */
    const open = (section: string | null, element: HTMLElement, go: () => void) => {
      if (section !== null) {
        show(section);
        reveal(section);
        pinned.current = true;
        index.setActive(section);
      }
      setTimeout(() => onceShown(element, go));
    };
    const state: FormLayoutState = {
      index,
      flow,
      // Asked while the page is being built, before the form's own ref is set.
      contains: (element) => element.closest<HTMLElement>("[data-form]")?.dataset.form === id,
      lastField: () => lastField.current,
      goToField: (wanted) => {
        const field = index.read().fields.find((f) => f.id === wanted);
        const element = field?.element;
        if (!field || !element) return;
        lastField.current = element;
        open(field.section, element, () => {
          scrollTo(element, "center");
          controlsOf(element)[0]?.focus({ preventScroll: true });
          // A wrong field is red already and has the focus.
          if (field.error) return;
          element.removeAttribute("data-flash");
          requestAnimationFrame(() => element.setAttribute("data-flash", ""));
          setTimeout(() => element.removeAttribute("data-flash"), 1700);
        });
      },
      goToSection: (wanted) => {
        show(wanted);
        reveal(wanted);
        pinned.current = true;
        index.setActive(wanted);
        setTimeout(() => {
          const element = index.read().sections.find((s) => s.id === wanted)?.element;
          if (!element) return;
          onceShown(element, () => {
            scrollTo(element, "start");
            element.querySelector<HTMLElement>("[data-form-section-title]")?.focus({ preventScroll: true });
          });
        });
      },
      onReveal: (section, listener) => {
        const set = listeners.current.get(section) ?? new Set();
        listeners.current.set(section, set);
        set.add(listener);
        return () => {
          set.delete(listener);
        };
      },
    };
    // The focus stays where it is: the message is an alert, which a screen reader reads out by itself.
    const goToMessage = ({ section, element }: FormIndexMessage) =>
      open(section, element, () => {
        if (!isInView(element)) scrollTo(element, "center");
      });
    return { state, goToMessage };
  }, [index, flow, id]);

  useEffect(() => {
    const form = root.current;
    if (!form) return;
    const onFocus = ({ target }: FocusEvent) => {
      const field = target instanceof Element ? target.closest('[data-slot="field"]') : null;
      if (!field) return;
      lastField.current = field;
      // Already typing elsewhere: an error that comes late must not take the focus.
      checking.current = false;
    };
    form.addEventListener("focusin", onFocus);
    return () => form.removeEventListener("focusin", onFocus);
  }, [root]);

  const goToFirstError = useCallback(() => {
    if (!focusErrors || !checking.current) return;
    const first = index.read().errors[0];
    if (first) {
      checking.current = false;
      state.goToField(first.id);
      return;
    }
    const message = index.readMessage();
    if (!message || message === shown.current) return;
    shown.current = message;
    setTimeout(() => {
      if (checking.current && index.readMessage() === message) goToMessage(message);
    }, messageWait);
  }, [focusErrors, index, state, goToMessage]);
  // The errors of the server come later than the submit.
  useEffect(() => index.subscribe(goToFirstError), [index, goToFirstError]);

  const submitted = useCallback(() => {
    checking.current = true;
    shown.current = null;
    // Errors that were already there bring no news.
    setTimeout(goToFirstError);
  }, [goToFirstError]);
  const typed = useCallback(() => {
    checking.current = false;
  }, []);

  return { id, state, pinned, submitted, typed };
}
