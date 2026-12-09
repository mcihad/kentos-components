import { type ComponentProps, useId, useMemo } from "react";
import { useMaskedInput } from "../lib/input-mask";
import { cn } from "../lib/utils";
import { taxIdKind, type VknProblem, vknMask, vknProblem } from "../lib/vkn";
import { InputGroup, InputGroupAddon, InputGroupInput } from "./input-group";

/*
 * A vergi kimlik numarası field: 10 digits, the check digit verified when
 * the field is left. With `allowTckn` it is a "VKN / TCKN" field that also
 * takes a sole trader's 11-digit TC kimlik no, and says which one was typed.
 *
 *   <Field label="Vergi kimlik no" htmlFor="vkn" error={problem ? vknMessages[problem] : undefined}>
 *     <VknInput id="vkn" value={vkn} onValueChange={setVkn} onValidityChange={setProblem} />
 *   </Field>
 */

/** Turkish texts for what can be wrong with a tax number, to pass to `Field`'s `error`. */
export const vknMessages: Record<VknProblem, string> = {
  length: "Vergi kimlik numarası 10 haneli olmalı.",
  leadingZero: "TC kimlik numarası 0 ile başlayamaz.",
  checksum: "Numara hatalı. Kontrol edip yeniden yazın.",
};

/** The length message of a field that takes a TCKN too. */
export const taxIdLengthMessage = "VKN 10, TC kimlik numarası 11 haneli olmalı.";

/**
 * A VKN as its digits. After the field is left, a number that is not valid
 * sets `aria-invalid`; `onValidityChange` tells which problem (with
 * `allowTckn`, show `taxIdLengthMessage` for "length"). With `allowTckn` a
 * whole number is labelled "VKN" or "TCKN" after the text.
 */
export function VknInput({
  value,
  onValueChange,
  defaultValue,
  allowTckn = false,
  validateOn,
  onValidityChange,
  vknLabel = "VKN",
  tcknLabel = "TCKN",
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
  /** The digits; spaces and separators are read. */
  value?: string;
  onValueChange?: (value: string) => void;
  defaultValue?: string;
  /** Also takes an 11-digit TC kimlik no (sole traders). */
  allowTckn?: boolean;
  /** When a problem shows: after the field is left ("blur", default) or from the first render ("mount"). */
  validateOn?: "blur" | "mount";
  /** Called with the problem being shown, and null when there is none. */
  onValidityChange?: (problem: VknProblem | null) => void;
  /** The kind shown after a whole number when `allowTckn` is on. */
  vknLabel?: string;
  tcknLabel?: string;
  /** A form posts the digits through a hidden input. */
  name?: string;
  /** Classes of the inner input; `className` styles the whole control. */
  inputClassName?: string;
}) {
  const mask = useMemo(() => vknMask(allowTckn ? 11 : 10), [allowTckn]);
  const field = useMaskedInput({
    mask,
    value,
    defaultValue,
    onValueChange,
    problem: (v: string) => vknProblem(v, { allowTckn }),
    validateOn,
    onValidityChange,
    locked: Boolean(disabled || readOnly),
    onPaste,
    onBlur,
  });
  const kindId = useId();
  const kind = allowTckn ? taxIdKind(field.value) : null;
  return (
    <>
      <InputGroup data-slot="vkn-input" className={className}>
        <InputGroupInput
          type="text"
          inputMode="numeric"
          autoComplete="off"
          spellCheck={false}
          disabled={disabled}
          readOnly={readOnly}
          {...field.inputProps}
          aria-invalid={invalid ?? field.inputProps["aria-invalid"]}
          aria-describedby={cn(describedBy, kind && kindId) || undefined}
          className={cn("tabular", inputClassName)}
          {...props}
        />
        {kind ? (
          <InputGroupAddon id={kindId} align="end" className="pe-2.5 font-medium text-xs">
            {kind === "vkn" ? vknLabel : tcknLabel}
          </InputGroupAddon>
        ) : null}
      </InputGroup>
      {name ? (
        <input type="hidden" name={name} form={props.form} value={field.value} disabled={disabled} />
      ) : null}
    </>
  );
}
