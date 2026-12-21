import { type ComponentProps, useId } from "react";
import { type IbanProblem, ibanDigits, ibanMask, ibanProblem } from "../lib/iban";
import { useMaskedInput } from "../lib/input-mask";
import { cn } from "../lib/utils";
import { InputGroup, InputGroupAddon, InputGroupInput } from "./input-group";

/*
 * A Turkish IBAN field. "TR" stands fixed before the text; the value is the
 * whole IBAN without spaces ("TR330006100519786457841326"). The digits are
 * written in groups of four while typing, the caret stays put, and an IBAN
 * pasted with or without "TR" and spaces is read; another country's is not
 * taken. The check digits (mod 97) are verified when the field is left.
 *
 *   <Field label="IBAN" htmlFor="iban" error={problem ? ibanMessages[problem] : undefined}>
 *     <IbanInput id="iban" value={iban} onValueChange={setIban} onValidityChange={setProblem} />
 *   </Field>
 */

/** Turkish texts for what can be wrong with an IBAN, to pass to `Field`'s `error`. */
export const ibanMessages: Record<IbanProblem, string> = {
  length: "IBAN eksik: TR ile birlikte 26 karakter olmalı.",
  country: "Yalnızca TR ile başlayan IBAN girilebilir.",
  format: "IBAN hatalı: TR'den sonra yalnızca rakam olmalı.",
  checksum: "IBAN hatalı: kontrol hanesi tutmuyor.",
};

/**
 * A Turkish IBAN as "TR" plus 24 digits. After the field is left, a
 * non-empty IBAN that is not valid sets `aria-invalid` (the border turns
 * red); `onValidityChange` tells the application which problem, for the
 * message in `Field`.
 */
export function IbanInput({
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
  "aria-describedby": describedBy,
  ...props
}: Omit<ComponentProps<"input">, "value" | "defaultValue" | "onChange" | "type"> & {
  /** "TR" and 24 digits without spaces; other ways of writing an IBAN are read. */
  value?: string;
  /** Called with "TR…" without spaces, or "" when no digit is left. */
  onValueChange?: (value: string) => void;
  defaultValue?: string;
  /** When a problem shows: after the field is left ("blur", default) or from the first render ("mount", for a stored IBAN). */
  validateOn?: "blur" | "mount";
  /** Called with the problem being shown, and null when there is none; also as the user edits. */
  onValidityChange?: (problem: IbanProblem | null) => void;
  /** A form posts the IBAN without spaces through a hidden input. */
  name?: string;
  /** Classes of the inner input; `className` styles the whole control. */
  inputClassName?: string;
}) {
  const prefixId = useId();
  const full = (digits: string) => (digits ? `TR${digits}` : "");
  const field = useMaskedInput({
    mask: ibanMask,
    value: value === undefined ? undefined : ibanDigits(value),
    defaultValue: defaultValue === undefined ? undefined : ibanDigits(defaultValue),
    onValueChange: onValueChange && ((digits) => onValueChange(full(digits))),
    problem: (digits) => ibanProblem(full(digits)),
    validateOn,
    onValidityChange,
    locked: Boolean(disabled || readOnly),
    onPaste,
    onBlur,
  });
  return (
    <>
      <InputGroup data-slot="iban-input" className={className}>
        {/* "TR" is part of the number: it reads like the text it precedes and is announced with the field.
            Tight paddings keep the 24 digits inside a 360px phone. */}
        <InputGroupAddon id={prefixId} className="pr-0 pl-2 text-base text-foreground md:pl-2.5 md:text-sm">
          TR
        </InputGroupAddon>
        <InputGroupInput
          type="text"
          inputMode="numeric"
          autoComplete="off"
          spellCheck={false}
          disabled={disabled}
          readOnly={readOnly}
          aria-describedby={[describedBy, prefixId].filter(Boolean).join(" ")}
          {...field.inputProps}
          aria-invalid={invalid ?? field.inputProps["aria-invalid"]}
          className={cn("tabular pr-2 [[data-align=start]+&]:pl-0.5", inputClassName)}
          {...props}
        />
      </InputGroup>
      {name ? (
        <input type="hidden" name={name} form={props.form} value={full(field.value)} disabled={disabled} />
      ) : null}
    </>
  );
}
