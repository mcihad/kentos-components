import {
  type ChangeEvent,
  type ClipboardEvent,
  type ComponentProps,
  type FocusEvent,
  type KeyboardEvent,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import {
  emptyParcel,
  normalizeParcelNumber,
  type ParcelProblem,
  type ParcelValue,
  parcelDigits,
  parcelProblem,
  parseParcel,
  parseParcelNumber,
} from "../lib/parcel";
import { ariaOn, cn } from "../lib/utils";

/*
 * Ada and parsel in one control: "Ada [1234] / Parsel [5]". Digits only;
 * "/" or a space in the ada field moves on to parsel, and a pasted
 * "1234/5" or "1234 ada 5 parsel" fills both. Put an `AddressPicker`
 * (il, ilçe, mahalle) beside it for the place.
 *
 *   <Field label="Ada / parsel" error={problem ? parcelMessages[problem] : undefined}>
 *     <ParcelInput value={parcel} onValueChange={setParcel} onValidityChange={setProblem} />
 *   </Field>
 */

/** Turkish texts for what can be wrong, to pass to `Field`'s `error`. */
export const parcelMessages: Record<ParcelProblem, string> = {
  ada: "Ada numarasını yazın (ada yoksa 0).",
  parsel: "Parsel numarasını yazın.",
  parselZero: "Parsel numarası 0 olamaz.",
};

const inputClass =
  "h-full min-w-0 flex-1 bg-transparent px-2 text-base tabular outline-none placeholder:text-subtle disabled:cursor-not-allowed md:text-sm";
const labelClass = "shrink-0 select-none text-muted-foreground text-sm";

/**
 * An ada and parsel as digit strings. When focus leaves the control, the
 * numbers lose leading zeros and a missing or 0 parsel sets `aria-invalid`
 * on the field at fault; `onValidityChange` tells which problem. An empty
 * control is not flagged: mark it required in the form.
 */
export function ParcelInput({
  value: valueProp,
  defaultValue = emptyParcel,
  onValueChange,
  validateOn = "blur",
  onValidityChange,
  adaLabel = "Ada",
  parselLabel = "Parsel",
  name,
  id,
  disabled,
  readOnly,
  required,
  invalid,
  "aria-invalid": ariaInvalid,
  className,
  ...props
}: Omit<ComponentProps<"fieldset">, "defaultValue" | "onChange"> & {
  value?: ParcelValue;
  defaultValue?: ParcelValue;
  onValueChange?: (value: ParcelValue) => void;
  /** When a problem shows: after focus leaves ("blur", default) or from the first render ("mount"). */
  validateOn?: "blur" | "mount";
  /** Called with the problem being shown, and null when there is none. */
  onValidityChange?: (problem: ParcelProblem | null) => void;
  adaLabel?: string;
  parselLabel?: string;
  /** A form posts `<name>.ada` and `<name>.parsel` through hidden inputs. */
  name?: string;
  /** The id of the ada input (for a `Field`'s `htmlFor`); parsel gets `<id>-parsel`. */
  id?: string;
  disabled?: boolean;
  readOnly?: boolean;
  required?: boolean;
  /** Marks the whole control invalid, whatever its own check says; `aria-invalid`, as a `Field` gives it, does the same. */
  invalid?: boolean;
}) {
  const [own, setOwn] = useState<ParcelValue>(defaultValue);
  const value = valueProp ?? own;
  const auto = useId();
  const adaId = id ?? `${auto}-ada`;
  const parselId = `${id ?? auto}-parsel`;
  const parselRef = useRef<HTMLInputElement>(null);

  const [flagged, setFlagged] = useState(validateOn === "mount");
  const empty = !value.ada && !value.parsel;
  const problem = flagged && !empty ? parcelProblem(value) : null;
  const reported = useRef<ParcelProblem | null>(null);
  useEffect(() => {
    if (reported.current === problem) return;
    reported.current = problem;
    onValidityChange?.(problem);
  });

  const emit = (next: ParcelValue) => {
    if (next.ada === value.ada && next.parsel === value.parsel) return;
    if (valueProp === undefined) setOwn(next);
    onValueChange?.(next);
  };
  const edit = (part: keyof ParcelValue, text: string) => {
    setFlagged(false);
    emit({ ...value, [part]: parseParcelNumber(text) });
  };
  const locked = Boolean(disabled || readOnly);

  const onAdaKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "/" || e.key === " " || e.key === "-") {
      e.preventDefault();
      parselRef.current?.focus();
      parselRef.current?.select();
    }
  };
  const onParselKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    // Backspace at the start of an empty parsel goes back to ada.
    if (e.key === "Backspace" && !e.currentTarget.value) {
      e.preventDefault();
      document.getElementById(adaId)?.focus();
    }
  };
  const onPaste = (e: ClipboardEvent<HTMLInputElement>) => {
    if (locked) return;
    const both = parseParcel(e.clipboardData.getData("text"));
    if (!both) return;
    e.preventDefault();
    setFlagged(false);
    emit(both);
    parselRef.current?.focus();
  };
  const onBlur = (e: FocusEvent<HTMLFieldSetElement>) => {
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    emit({ ada: normalizeParcelNumber(value.ada), parsel: normalizeParcelNumber(value.parsel) });
    setFlagged(true);
  };

  const wrong = invalid || ariaOn(ariaInvalid);
  const adaBad = wrong || problem === "ada";
  const parselBad = wrong || problem === "parsel" || problem === "parselZero";
  const field = (part: keyof ParcelValue, bad: boolean) => ({
    type: "text",
    inputMode: "numeric" as const,
    autoComplete: "off",
    spellCheck: false,
    maxLength: parcelDigits + 2,
    disabled,
    readOnly,
    required,
    value: value[part],
    onChange: (e: ChangeEvent<HTMLInputElement>) => edit(part, e.currentTarget.value),
    onPaste,
    "aria-invalid": bad || undefined,
    className: inputClass,
  });

  return (
    <fieldset
      data-slot="parcel-input"
      disabled={disabled}
      onBlur={onBlur}
      className={cn(
        "flex h-[max(var(--control-h-md),2.5rem)] w-full min-w-0 items-center rounded-md border border-(--input-border) bg-(--input-bg) ps-2.5 text-foreground transition-[box-shadow,border-color] duration-(--duration-fast) md:h-(--control-h-md)",
        "hover:border-(--input-border-hover) has-[input:focus-visible]:border-(--input-border-focus) has-[input:focus-visible]:shadow-(--focus-shadow-bordered)",
        "has-[[aria-invalid=true]]:border-(--input-border-invalid) has-[[aria-invalid=true]]:bg-(--input-bg-invalid) has-[[aria-invalid=true]]:has-[input:focus-visible]:border-destructive has-[[aria-invalid=true]]:has-[input:focus-visible]:shadow-(--shadow-focus-danger-bordered)",
        "has-[input:disabled]:cursor-not-allowed has-[input:disabled]:bg-(--surface-muted) has-[input:disabled]:opacity-70",
        className,
      )}
      {...props}
    >
      <label htmlFor={adaId} className={labelClass}>
        {adaLabel}
      </label>
      <input id={adaId} {...field("ada", adaBad)} onKeyDown={onAdaKeyDown} />
      <span aria-hidden className="h-1/2 w-px shrink-0 bg-(--border-default)" />
      <label htmlFor={parselId} className={cn(labelClass, "ps-2.5")}>
        {parselLabel}
      </label>
      <input id={parselId} ref={parselRef} {...field("parsel", parselBad)} onKeyDown={onParselKeyDown} />
      {name ? (
        <>
          <input type="hidden" name={`${name}.ada`} value={value.ada} disabled={disabled} />
          <input type="hidden" name={`${name}.parsel`} value={value.parsel} disabled={disabled} />
        </>
      ) : null}
    </fieldset>
  );
}
