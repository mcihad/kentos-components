import type { ComponentProps } from "react";
import { useMaskedInput } from "../lib/input-mask";
import { type TcknProblem, tcknMask, tcknProblem } from "../lib/tckn";
import { cn } from "../lib/utils";
import { InputGroup, InputGroupInput } from "./input-group";

/*
 * A TC kimlik numarası field. The value is the 11 digits; letters and
 * separators are dropped as they are typed, and a number pasted in groups
 * ("100 000 001 46") is read. The checksum is verified when the field is left.
 *
 *   <Field label="TC kimlik no" htmlFor="tckn" error={problem ? tcknMessages[problem] : undefined}>
 *     <TcknInput id="tckn" value={tckn} onValueChange={setTckn} onValidityChange={setProblem} />
 *   </Field>
 */

/** Turkish texts for what can be wrong with a TC kimlik no, to pass to `Field`'s `error`. */
export const tcknMessages: Record<TcknProblem, string> = {
  length: "TC kimlik numarası 11 haneli olmalı.",
  leadingZero: "TC kimlik numarası 0 ile başlayamaz.",
  checksum: "TC kimlik numarası hatalı. Numarayı kontrol edin.",
};

/**
 * A TC kimlik no as its 11 digits. After the field is left, a non-empty
 * number that is not valid sets `aria-invalid` (the border turns red);
 * `onValidityChange` tells the application which problem, for the message in
 * `Field`. Shown in full: mask stored numbers with `maskTckn`.
 */
export function TcknInput({
  value,
  onValueChange,
  defaultValue,
  validateOn,
  onValidityChange,
  name,
  disabled,
  readOnly,
  className,
  inputClassName,
  onPaste,
  onBlur,
  "aria-invalid": invalid,
  ...props
}: Omit<ComponentProps<"input">, "value" | "defaultValue" | "onChange" | "type"> & {
  /** The 11 digits; other ways of writing a number ("100 000 001 46") are read. */
  value?: string;
  onValueChange?: (value: string) => void;
  defaultValue?: string;
  /** When a problem shows: after the field is left ("blur", default) or from the first render ("mount", for a stored number). */
  validateOn?: "blur" | "mount";
  /** Called with the problem being shown, and null when there is none; also as the user edits. */
  onValidityChange?: (problem: TcknProblem | null) => void;
  /** A form posts the plain digits through a hidden input. */
  name?: string;
  /** Classes of the inner input; `className` styles the whole control. */
  inputClassName?: string;
}) {
  const field = useMaskedInput({
    mask: tcknMask,
    value,
    defaultValue,
    onValueChange,
    problem: tcknProblem,
    validateOn,
    onValidityChange,
    locked: Boolean(disabled || readOnly),
    onPaste,
    onBlur,
  });
  return (
    <>
      <InputGroup data-slot="tckn-input" className={className}>
        <InputGroupInput
          type="text"
          inputMode="numeric"
          autoComplete="off"
          spellCheck={false}
          disabled={disabled}
          readOnly={readOnly}
          {...field.inputProps}
          aria-invalid={invalid ?? field.inputProps["aria-invalid"]}
          className={cn("tabular", inputClassName)}
          {...props}
        />
      </InputGroup>
      {name ? (
        <input type="hidden" name={name} form={props.form} value={field.value} disabled={disabled} />
      ) : null}
    </>
  );
}
