import { type ComponentProps, useId } from "react";
import { useMaskedInput } from "../lib/input-mask";
import { type PlateProblem, plateMask, plateProblem, plateProvince } from "../lib/plate";
import { cn, idRefs } from "../lib/utils";
import { InputGroup, InputGroupAddon, InputGroupInput } from "./input-group";

/*
 * A Turkish vehicle plate field. The value is the plate without spaces
 * ("34ABC123"); the text is grouped as it is typed ("34 ABC 123"), lower
 * case and i/ı become plate letters, and characters that do not fit the
 * shape are dropped. A "TR" band stands before it, the il of the kodu after
 * it.
 *
 *   <Field label="Plaka" htmlFor="plaka" error={problem ? plateMessages[problem] : undefined}>
 *     <PlateInput id="plaka" value={plate} onValueChange={setPlate} onValidityChange={setProblem} />
 *   </Field>
 */

/** Turkish texts for what can be wrong with a plate, to pass to `Field`'s `error`. */
export const plateMessages: Record<PlateProblem, string> = {
  incomplete: "Plakayı il kodu, harf ve rakamlarla eksiksiz yazın (34 ABC 123).",
  province: "Plakanın il kodu 01 ile 81 arasında olmalı.",
};

/**
 * A plate as its compact value. After the field is left, a non-empty plate
 * that is not valid sets `aria-invalid`; `onValidityChange` tells the
 * application which problem. The il name after the text can be hidden with
 * `showProvince={false}`.
 */
export function PlateInput({
  value,
  onValueChange,
  defaultValue,
  validateOn,
  onValidityChange,
  showProvince = true,
  name,
  disabled,
  readOnly,
  className,
  inputClassName,
  onPaste,
  onBlur,
  placeholder = "34 ABC 123",
  "aria-invalid": invalid,
  "aria-describedby": describedBy,
  ...props
}: Omit<ComponentProps<"input">, "value" | "defaultValue" | "onChange" | "type"> & {
  /** The plate without spaces ("34ABC123"); other ways of writing it are read. */
  value?: string;
  onValueChange?: (value: string) => void;
  defaultValue?: string;
  /** When a problem shows: after the field is left ("blur", default) or from the first render ("mount"). */
  validateOn?: "blur" | "mount";
  /** Called with the problem being shown, and null when there is none. */
  onValidityChange?: (problem: PlateProblem | null) => void;
  /** Shows the il of the kodu after the text ("İstanbul"). */
  showProvince?: boolean;
  /** A form posts the compact plate through a hidden input. */
  name?: string;
  /** Classes of the inner input; `className` styles the whole control. */
  inputClassName?: string;
}) {
  const field = useMaskedInput({
    mask: plateMask,
    value,
    defaultValue,
    onValueChange,
    problem: plateProblem,
    validateOn,
    onValidityChange,
    locked: Boolean(disabled || readOnly),
    onPaste,
    onBlur,
  });
  const provinceId = useId();
  const province = showProvince ? plateProvince(field.value) : undefined;
  return (
    <>
      <InputGroup data-slot="plate-input" className={className}>
        <InputGroupAddon
          aria-hidden
          className="my-1 ms-1 rounded-sm bg-primary px-1.5 font-semibold text-2xs text-primary-foreground tracking-(--tracking-caps) group-has-[input:disabled]/input-group:bg-transparent group-has-[input:disabled]/input-group:text-foreground"
        >
          TR
        </InputGroupAddon>
        <InputGroupInput
          type="text"
          inputMode="text"
          autoCapitalize="characters"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          disabled={disabled}
          readOnly={readOnly}
          placeholder={placeholder}
          {...field.inputProps}
          aria-invalid={invalid ?? field.inputProps["aria-invalid"]}
          aria-describedby={idRefs(describedBy, province && provinceId)}
          className={cn(
            "font-medium tabular uppercase tracking-wide placeholder:normal-case",
            inputClassName,
          )}
          {...props}
        />
        {province ? (
          <InputGroupAddon
            id={provinceId}
            align="end"
            className="max-w-[40%] pe-2.5 text-xs group-has-[input:disabled]/input-group:text-foreground"
          >
            <span className="truncate">{province}</span>
          </InputGroupAddon>
        ) : null}
      </InputGroup>
      {name ? (
        <input type="hidden" name={name} form={props.form} value={field.value} disabled={disabled} />
      ) : null}
    </>
  );
}
