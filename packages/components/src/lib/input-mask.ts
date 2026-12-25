import { type ChangeEvent, type ClipboardEvent, type FocusEvent, useEffect, useRef, useState } from "react";

/*
 * Fields whose value is plain characters ("5321234567") and whose text is
 * written with separators ("0532 123 45 67"): the mask turns what was typed
 * or pasted into the value and the text, and puts the caret back where it
 * belongs. PhoneInput, TcknInput and IbanInput are built on it.
 *
 *   const mask: InputMask = { parse: parsePhone, format: formatPhone, max: 10 };
 *   const field = useMaskedInput({ mask, value, onValueChange, problem: phoneProblem });
 *   <input {...field.inputProps} />
 */

/** How a field's value is read from text and written as text. */
export type InputMask = {
  /** The value a text says: only the characters that belong to it, at most `max`. Must give the same result for its own output. */
  parse: (text: string) => string;
  /** The text a value is shown as. Also called for a value still being typed: it never ends in a separator. */
  format: (value: string) => string;
  /** Most characters a value holds. */
  max: number;
  /** Whether a pasted value is complete, so that it replaces everything; default: it has `max` characters. */
  whole?: (value: string) => boolean;
  /** The text to show while the value is empty, e.g. a lone "0" or a "+90" typed before the number. */
  blank?: (text: string) => string;
};

/** What the browser reported about an edit. */
export type MaskEdit = {
  /** The text before the edit. */
  previous: string;
  /** `InputEvent.inputType`. */
  inputType?: string;
};

/** The result of an edit: what to show, where the caret goes and the value. */
export type MaskedText = { text: string; caret: number; value: string };

/**
 * Shapes the text of a field after an edit. The caret stays after the same
 * characters it followed (or at the insertion), however many separators the
 * new text has. Deleting only a separator would bring it straight back, so
 * the character beside it goes instead.
 */
export function maskInput(raw: string, caret: number, mask: InputMask, edit?: MaskEdit): MaskedText {
  const at = Math.min(Math.max(caret, 0), raw.length);
  let value = mask.parse(raw);
  // How many characters of the value stand before the caret.
  let before = mask.parse(raw.slice(0, at)).length;
  // Shorter text with the same value: only separators were deleted. (Some keyboards
  // report no input type, so the lengths decide.)
  if (
    edit &&
    !edit.inputType?.startsWith("insert") &&
    raw.length < edit.previous.length &&
    value === mask.parse(edit.previous)
  ) {
    if (edit.inputType === "deleteContentForward") {
      value = value.slice(0, before) + value.slice(before + 1);
    } else if (before > 0) {
      value = value.slice(0, before - 1) + value.slice(before);
      before -= 1;
    }
  }
  before = Math.min(before, value.length);
  if (!value) {
    const text = mask.blank?.(raw) ?? "";
    return { text, caret: text.length, value };
  }
  return { text: mask.format(value), caret: mask.format(value.slice(0, before)).length, value };
}

/**
 * Puts pasted text into a field's text, over the selection from `start` to
 * `end`. A whole value (as many characters as the field holds) replaces
 * everything, so a number pasted over a half-typed one does not overflow.
 * null when nothing of the pasted text belongs to the value.
 */
export function maskPaste(
  text: string,
  start: number,
  end: number,
  pasted: string,
  mask: InputMask,
): MaskedText | null {
  const piece = mask.parse(pasted);
  if (!piece) return null;
  const current = mask.parse(text);
  const from = mask.parse(text.slice(0, start)).length;
  const to = mask.parse(text.slice(0, end)).length;
  const whole = mask.whole?.(piece) ?? piece.length >= mask.max;
  const value = (whole ? piece : current.slice(0, from) + piece + current.slice(to)).slice(0, mask.max);
  const place = whole ? value.length : Math.min(from + piece.length, value.length);
  return { text: mask.format(value), caret: mask.format(value.slice(0, place)).length, value };
}

/**
 * The state of a masked field: its text, edits and pastes shaped by the mask,
 * and its validity. The problem of a non-empty value is shown (`invalid`,
 * `aria-invalid`) once the field is left (`validateOn: "blur"`) or from the
 * first render (`"mount"`, for a stored value that is already wrong), and
 * goes when the user edits again. `value` is controlled; `defaultValue`
 * leaves it to the field.
 */
export function useMaskedInput<Problem extends string>({
  mask,
  value,
  defaultValue = "",
  onValueChange,
  problem,
  validateOn = "blur",
  onValidityChange,
  locked = false,
  onPaste,
  onBlur,
}: {
  mask: InputMask;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /** Why a (non-empty) value is wrong, or null. */
  problem: (value: string) => Problem | null;
  validateOn?: "blur" | "mount";
  /** Told when the shown problem changes: after the field is left, and null as the user edits or fixes it. */
  onValidityChange?: (problem: Problem | null) => void;
  /** Disabled or read-only: a paste is left to the browser. */
  locked?: boolean;
  onPaste?: (e: ClipboardEvent<HTMLInputElement>) => void;
  onBlur?: (e: FocusEvent<HTMLInputElement>) => void;
}) {
  const [own, setOwn] = useState(() => mask.parse(defaultValue));
  const current = value === undefined ? own : mask.parse(value);
  const written = (v: string) => (v ? mask.format(v) : "");

  const [text, setText] = useState(() => written(current));
  // Text that already says the value stays as typed; otherwise the application
  // changed (or refused) the value and the text follows it.
  const shown = mask.parse(text) === current ? text : written(current);

  const [flagged, setFlagged] = useState(validateOn === "mount");
  const found = current ? problem(current) : null;
  const shownProblem = flagged ? found : null;
  const reported = useRef<Problem | null>(null);
  useEffect(() => {
    if (reported.current === shownProblem) return;
    reported.current = shownProblem;
    onValidityChange?.(shownProblem);
  });

  const emit = (next: string) => {
    if (value === undefined) setOwn(next);
    if (next !== current) onValueChange?.(next);
  };
  /** Puts a masked edit into the input, keeping the caret where it belongs. */
  const apply = (input: HTMLInputElement, next: MaskedText) => {
    input.value = next.text;
    if (document.activeElement === input) input.setSelectionRange(next.caret, next.caret);
    setText(next.text);
    setFlagged(false);
    emit(next.value);
  };

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const native = e.nativeEvent as InputEvent;
    apply(
      input,
      maskInput(input.value, input.selectionStart ?? input.value.length, mask, {
        previous: shown,
        inputType: native.inputType,
      }),
    );
  };
  const handlePaste = (e: ClipboardEvent<HTMLInputElement>) => {
    onPaste?.(e);
    if (e.defaultPrevented || locked) return;
    e.preventDefault();
    const input = e.currentTarget;
    const next = maskPaste(
      shown,
      input.selectionStart ?? shown.length,
      input.selectionEnd ?? shown.length,
      e.clipboardData.getData("text"),
      mask,
    );
    if (next) apply(input, next);
  };
  const handleBlur = (e: FocusEvent<HTMLInputElement>) => {
    onBlur?.(e);
    setText(written(current));
    setFlagged(true);
  };

  return {
    /** The value now: normalised characters, "" when empty. */
    value: current,
    /** The text the field shows. */
    text: shown,
    /** The problem being shown (after the field is left), else null. */
    problem: shownProblem,
    invalid: shownProblem !== null,
    /** For the `<input>`: `value`, `onChange`, `onPaste`, `onBlur` and `aria-invalid`. */
    inputProps: {
      value: shown,
      onChange: handleChange,
      onPaste: handlePaste,
      onBlur: handleBlur,
      "aria-invalid": shownProblem !== null ? (true as const) : undefined,
    },
  };
}
