import {
  type ChangeEvent,
  type FocusEvent,
  type KeyboardEvent,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { flushSync } from "react-dom";
import { FormLayoutContext } from "./form-layout";

/*
 * The text of a field whose value can also be typed: a day, a time.
 * DatePicker and TimePicker are built on it.
 *
 * A text becomes the value once it is complete, otherwise on Enter or as the
 * field is left. One that says no value stays there with the reason, and the
 * value stays what it was: the application is not told of an empty field that
 * nobody emptied.
 *
 * Then a form could store a value that its field no longer shows: "2:5" is
 * typed over 03:00, and a press on "Kaydet" stores 03:00. So the field holds
 * its form back, as a browser does with its own fields. Before anybody hears of
 * a submit, the typed texts of the form are read, also the one that still has
 * the focus because a key sends the form. When one of them says no value,
 * `onSubmit` is not called, and the focus goes to that text and its message. No
 * form has to know of it.
 */

/** Why a typed text is not the value of its field: it says none, or one that cannot be chosen. */
export type TypedProblem = "format" | "unavailable";

/** What stands in a field in place of the text of its value. */
type Draft = {
  text: string;
  /** Why it says no value; unset until it was read. */
  problem?: TypedProblem;
  /** The field has just been left with it, and does not say so yet. */
  quiet?: boolean;
  /** Its value was told to the application, which may take a moment to take it. */
  told?: boolean;
};

/** A field with a draft, for the form around it. */
type Held = {
  input: () => HTMLInputElement | null;
  /** Reads the draft; false when it says no value. */
  finish: () => boolean;
  goTo: () => void;
};

const held = new Set<Held>();

/**
 * Reads the typed texts of a form as its submit does, for a button in it that does something else with its values: one
 * that saves them under a name. False when a text says no value; the focus is there then, and the field says why.
 */
export function finishTyped(form: HTMLFormElement | null): boolean {
  if (!form) return true;
  // In the order of the page; what is disabled has no part in the form.
  const own = [...form.elements].flatMap((element) =>
    element.matches(":disabled") ? [] : [...held].filter((field) => field.input() === element),
  );
  // One after the other, and at once: the application has each value before the next one comes, and all of them before
  // the form or the button goes on.
  const [wrong] = own.filter((field) => !flushSync(() => field.finish()));
  wrong?.goTo();
  return !wrong;
}

function beforeSubmit(event: SubmitEvent) {
  const form = event.target;
  if (!(form instanceof HTMLFormElement)) return;
  // A button that says so sends the form as it is, as with the browser's own fields.
  if ((event.submitter as HTMLButtonElement | null)?.formNoValidate || finishTyped(form)) return;
  event.preventDefault();
  event.stopImmediatePropagation();
}

/** Lets a field be asked before its form is sent; the function it returns ends that. */
function hold(field: Held) {
  // On the window, before the handlers of React and of the form.
  if (!held.size) window.addEventListener("submit", beforeSubmit, true);
  held.add(field);
  return () => {
    held.delete(field);
    if (!held.size) window.removeEventListener("submit", beforeSubmit, true);
  };
}

/**
 * The state of a text input that shows a value and takes it typed: what stands
 * there, when it is read, why it is no value, and that no form is sent with
 * such a text (see above). For a picker of your own with an `input` in its
 * `PickerField`; a value of plain characters needs `useMaskedInput` instead.
 */
export function useTypedValue<T>({
  value,
  parse,
  format,
  allowed = () => true,
  shape,
  length,
  locked = false,
  onValueChange,
  onValidityChange,
}: {
  /** The value of the application; null for none. */
  value: T | null;
  /** The value that a finished text says; null when it says none. */
  parse: (text: string) => T | null;
  /** The text of a value. */
  format: (value: T) => string;
  /** Whether a value can be chosen. */
  allowed?: (value: T) => boolean;
  /** Shapes the text after an edit, which was at its end or in the middle, where the caret has to stay. */
  shape: (text: string, atEnd: boolean) => string;
  /** The length of a complete text, which is read at once. */
  length: number;
  /** Disabled, or not typed at all: the field shows its value. */
  locked?: boolean;
  onValueChange: (value: T | null) => void;
  /** Told why the text is no value, as the field says so, and null once nothing is wrong any more or the field goes. */
  onValidityChange?: (problem: TypedProblem | null) => void;
}) {
  const own = value == null ? "" : format(value);
  const [state, setDraft] = useState<Draft | null>(null);
  const draft = locked ? null : state;
  const text = draft?.text ?? own;
  const problem = draft?.problem ?? null;
  /** Typed, and not read yet or without a value. */
  const unread = draft !== null && !draft.told;
  const input = useRef<HTMLInputElement>(null);
  const form = useContext(FormLayoutContext);

  // A new value of the application stands above a draft, unless somebody is typing it.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the new value is what this waits for.
  useEffect(() => {
    setDraft((now) => (now && !now.told && document.activeElement === input.current ? now : null));
  }, [own]);

  /** Shows a value that was chosen until the application has it. */
  const show = (next: T | null) => {
    const chosen = next === null ? "" : format(next);
    setDraft(chosen === own ? null : { text: chosen, told: true });
  };

  /** Takes a finished text; false when it says no value. */
  const read = (typed: string, quiet = false): boolean => {
    const next = typed === "" ? null : parse(typed);
    if (typed !== "" && (next === null || !allowed(next))) {
      setDraft({ text: typed, problem: next === null ? "format" : "unavailable", quiet });
      return false;
    }
    show(next);
    if ((next === null ? "" : format(next)) !== own) onValueChange(next);
    return true;
  };

  /** Ends the draft: from now on the field shows what the application has. */
  const finish = (): boolean => {
    if (unread && !read(text)) return false;
    setDraft(null);
    return true;
  };

  const goTo = () => {
    const field = form?.index.read().fields.find((f) => f.element?.contains(input.current));
    // In a form of the kit it can stand in a closed section or on another tab.
    if (form && field) form.goToField(field.id);
    else input.current?.focus();
  };

  /** Reads the text of a field that is left. */
  const leave = () => {
    // Emptied where the application needs a value and keeps its own: that comes back.
    if (text === "") finish();
    else if (unread) read(text, !problem);
  };

  const latest = useRef({ finish, goTo, onValidityChange });
  latest.current = { finish, goTo, onValidityChange };
  const waits = draft !== null;
  useEffect(() => {
    if (!waits) return;
    return hold({
      input: () => input.current,
      finish: () => latest.current.finish(),
      goTo: () => latest.current.goTo(),
    });
  }, [waits]);

  // The message of a field that is left comes a moment later. At once, it would move the button that took the focus away
  // from under the pointer, and no click would come of the press.
  const quiet = draft?.quiet ?? false;
  useEffect(() => {
    if (!quiet) return;
    const timer = setTimeout(() => setDraft((now) => now && { ...now, quiet: false }), 300);
    return () => clearTimeout(timer);
  }, [quiet]);

  // Escape brings the value back, before a dialog around the field hears of the key and closes (Radix listens on the
  // document while capturing).
  useEffect(() => {
    if (!unread) return;
    const undo = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "Escape" || e.isComposing || e.target !== input.current) return;
      e.preventDefault();
      setDraft(null);
    };
    window.addEventListener("keydown", undo, true);
    return () => window.removeEventListener("keydown", undo, true);
  }, [unread]);

  // Before the browser goes on: a tap brings the blur and the click in one go, and an `onClick` has to know of it.
  const reported = useRef<TypedProblem | null>(null);
  useLayoutEffect(() => {
    if (reported.current === problem) return;
    reported.current = problem;
    onValidityChange?.(problem);
  });
  // A field that goes, or is drawn anew with another key, takes its problem with it.
  useLayoutEffect(
    () => () => {
      if (reported.current === null) return;
      reported.current = null;
      latest.current.onValidityChange?.(null);
    },
    [],
  );

  // Keeps the caret where it was when a character is removed mid-text.
  const caret = useRef<number | null>(null);
  useLayoutEffect(() => {
    if (caret.current === null) return;
    input.current?.setSelectionRange(caret.current, caret.current);
    caret.current = null;
  });

  return {
    /** The text in the field. */
    text,
    /** Why it is no value, once the field says so; else null. */
    problem: quiet ? null : problem,
    /** Shows a value that was chosen in another way (a list, a calendar, the ×) until the application has it. */
    show,
    inputRef: input,
    /** For the `<input>`. A key handler of your own calls this one first. */
    inputProps: {
      ref: input,
      value: text,
      onChange: (e: ChangeEvent<HTMLInputElement>) => {
        const raw = e.target.value;
        const at = e.target.selectionStart ?? raw.length;
        const next = shape(raw, at >= raw.length);
        if (at < raw.length && next !== raw) caret.current = Math.max(0, at - (raw.length - next.length));
        if (next.length === length) read(next);
        else setDraft(next === own ? null : { text: next });
      },
      onKeyDown: (e: KeyboardEvent<HTMLInputElement>) => {
        if (e.key !== "Enter" || !unread) return;
        e.preventDefault();
        read(text);
      },
      // For a panel around it that closes on Escape too and may hear of it first (common/side-panel).
      "data-own-escape": unread ? "" : undefined,
    },
    /** For the root of the field: reads the text once the focus has left it with all its buttons. */
    onBlur: (e: FocusEvent<HTMLElement>) => {
      if (!e.currentTarget.contains(e.relatedTarget)) leave();
    },
    /** For `onLeave` of the `PickerField`: the focus went on from the list or the calendar, so the root had no blur. */
    leave,
  };
}
