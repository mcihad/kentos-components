import type { ComponentProps } from "react";
import { useMaskedInput } from "../lib/input-mask";
import { anyPhoneMask, type PhoneProblem, type PhoneScope, phoneMask, phoneProblem } from "../lib/phone";
import { cn } from "../lib/utils";
import { InputGroup, InputGroupInput } from "./input-group";

/*
 * A Turkish phone number field. The value is the 10 national digits
 * ("5321234567"); the text is written "0532 123 45 67" while typing, the
 * caret stays put, and a number pasted or autofilled in any common form
 * ("+90 532 123 45 67", "(0532) 123-45-67") is read.
 *
 *   <Field label="Cep telefonu" htmlFor="gsm" error={problem ? phoneMessages[problem] : undefined}>
 *     <PhoneInput id="gsm" value={phone} onValueChange={setPhone} onValidityChange={setProblem} />
 *   </Field>
 *
 * With `scope="any"` it takes every number that somebody can call: "0850 123 45 67",
 * "444 1 234", and one of another country, "+49 151 …", whose value keeps its code.
 */

/** Turkish texts for what can be wrong with a phone number, to pass to `Field`'s `error`. */
export const phoneMessages: Record<PhoneProblem, string> = {
  length: "Telefon numarası 10 haneli olmalı.",
  prefix: "Telefon numarası 2 ile 5 arasındaki bir rakamla başlamalı.",
};

/** The same for a field with `scope="any"`. */
export const anyPhoneMessages: Record<PhoneProblem, string> = {
  length: "Numaranın hanesi eksik ya da fazla.",
  prefix: "Hiçbir telefon numarası böyle başlamaz.",
};

/**
 * A phone number as its 10 national digits. After the field is left, a
 * non-empty number that is not valid sets `aria-invalid` (the border turns
 * red); `onValidityChange` tells the application which problem, for the
 * message in `Field`.
 */
export function PhoneInput({
  scope = "personal",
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
  /**
   * `personal` (default): the mobiles and landlines of Turkey. `any`: every number that somebody can call, for the phone
   * of a company or of somebody who lives abroad.
   */
  scope?: PhoneScope;
  /** The national digits, "5321234567" (no leading 0), or "+4915112345678"; other ways of writing a number are read. */
  value?: string;
  onValueChange?: (value: string) => void;
  defaultValue?: string;
  /** When a problem shows: after the field is left ("blur", default) or from the first render ("mount", for a stored number). */
  validateOn?: "blur" | "mount";
  /** Called with the problem being shown, and null when there is none; also as the user edits. */
  onValidityChange?: (problem: PhoneProblem | null) => void;
  /** A form posts the plain digits through a hidden input. */
  name?: string;
  /** Classes of the inner input; `className` styles the whole control. */
  inputClassName?: string;
}) {
  const field = useMaskedInput({
    mask: scope === "any" ? anyPhoneMask : phoneMask,
    value,
    defaultValue,
    onValueChange,
    problem: (number) => phoneProblem(number, scope),
    validateOn,
    onValidityChange,
    locked: Boolean(disabled || readOnly),
    onPaste,
    onBlur,
  });
  return (
    <>
      <InputGroup data-slot="phone-input" className={className}>
        <InputGroupInput
          type="tel"
          autoComplete="tel-national"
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
