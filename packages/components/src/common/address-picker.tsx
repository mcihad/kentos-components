import { type ComponentProps, type ReactNode, useEffect, useId, useMemo, useRef, useState } from "react";
import {
  type AddressNames,
  type AddressPart,
  type AddressValue,
  changeAddress,
  createOptionLoader,
  emptyAddress,
  type OptionLoaderState,
} from "../lib/address";
import { cn } from "../lib/utils";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Combobox, type ComboboxOption } from "./combobox";
import { Field } from "./field";
import { Spinner } from "./spinner";

/*
 * Turkish address entry: il → ilçe → mahalle as searchable pickers (bottom
 * sheets on phones), then sokak, bina no, daire and an optional posta kodu as
 * text. The kit ships no address data: the application passes the options as
 * plain values, and the ilçe and mahalle lists as arrays or as loaders that
 * fetch them for the chosen parent. A loader that is slow shows "yükleniyor";
 * one that fails shows the error with "Yeniden dene".
 *
 *   const [address, setAddress] = useState(emptyAddress);
 *   <AddressPicker
 *     value={address}
 *     onValueChange={(next, names) => { setAddress(next); setLine(formatAddress(next, names)); }}
 *     ilOptions={iller}
 *     ilceOptions={(ilId) => api.ilceler(ilId)}
 *     mahalleOptions={(ilceId) => api.mahalleler(ilceId)}
 *     required
 *     errors={{ mahalle: "Mahalle seçin." }}
 *   />
 */

/** One il, ilçe or mahalle: the id the value keeps and the name the user reads. */
export type AddressOption = {
  id: string;
  name: string;
  /** Extra words the search matches (old names, plate codes). */
  keywords?: readonly string[];
};

/** Fetches the options under a parent: the ilçeler of an il, the mahalleler of an ilçe. */
export type AddressLoader = (parentId: string) => Promise<readonly AddressOption[]>;

type Options = readonly AddressOption[] | AddressLoader;

/** The parts that `required` marks when it is `true`: all but daire and posta kodu. */
const requiredByDefault: readonly AddressPart[] = ["il", "ilce", "mahalle", "sokak", "binaNo"];

const defaultLabels: Record<AddressPart, string> = {
  il: "İl",
  ilce: "İlçe",
  mahalle: "Mahalle",
  sokak: "Sokak / cadde",
  binaNo: "Bina no",
  daire: "Daire no",
  postaKodu: "Posta kodu",
};

const defaultPlaceholders: Record<AddressPart, string> = {
  il: "İl seçin",
  ilce: "İlçe seçin",
  mahalle: "Mahalle seçin",
  sokak: "Örn. Gül Sokak",
  binaNo: "Örn. 12/A",
  daire: "Örn. 3",
  postaKodu: "Örn. 16110",
};

type LoadStatus = OptionLoaderState<AddressOption>["status"];

/**
 * The options under a parent, from an array or a loader (`createOptionLoader`
 * does the loading). `nameOf` also knows the names of options that were
 * loaded for this parent earlier, so a value keeps its name while the list is
 * loading again or failed. The status is "idle" while there is no parent.
 */
function useOptions(source: Options, parent: string | null) {
  const loader = typeof source === "function" ? source : null;
  const latest = useRef(loader);
  latest.current = loader;
  const known = useRef(new Map<string, string>());
  const [loaded, setLoaded] = useState<OptionLoaderState<AddressOption> | null>(null);
  const [instance] = useState(() =>
    createOptionLoader<AddressOption>(
      (id) => latest.current?.(id) ?? [],
      (state) => {
        for (const o of state.options) known.current.set(`${state.parent}\u0000${o.id}`, o.name);
        setLoaded(state);
      },
    ),
  );
  const isLoader = loader !== null;

  useEffect(() => {
    if (isLoader) instance.show(parent);
  }, [instance, isLoader, parent]);
  useEffect(() => () => instance.dispose(), [instance]);

  let options: readonly AddressOption[];
  let status: LoadStatus;
  if (typeof source !== "function") {
    options = source;
    status = parent === null ? "idle" : "ready";
  } else if (parent === null) {
    options = [];
    status = "idle";
  } else {
    const kept = instance.peek(parent);
    const current =
      loaded?.parent === parent ? loaded : kept ? { options: kept, status: "ready" as const } : null;
    options = current?.options ?? [];
    // Until the effect has started the load, the list is already "loading".
    status = current?.status ?? "loading";
  }
  const nameOf = (id: string | null) =>
    id === null
      ? null
      : (options.find((o) => o.id === id)?.name ?? known.current.get(`${parent}\u0000${id}`) ?? null);
  return { options, status, retry: instance.retry, nameOf };
}

const toComboboxOptions = (options: readonly AddressOption[]): ComboboxOption[] =>
  options.map((o) => ({ value: o.id, label: o.name, keywords: o.keywords }));

/** The Turkish texts around the pickers, as functions of the part's label. */
export type AddressMessages = {
  /** Under the field while its list loads: "İlçe listesi yükleniyor…". */
  loading: (label: string) => string;
  /** In the error row when its list could not be loaded. */
  failed: (label: string) => string;
  /** Placeholder of a picker whose parent is not chosen; gets the parent's label in lower case: "Önce il seçin". */
  chooseParentFirst: (parentLabel: string) => string;
  /** Placeholder of the search box in the list. */
  search: (label: string) => string;
  /** Shown when the search matches nothing. */
  empty: (label: string) => string;
};

const defaultMessages: AddressMessages = {
  loading: (label) => `${label} listesi yükleniyor…`,
  failed: (label) => `${label} listesi yüklenemedi.`,
  chooseParentFirst: (parent) => `Önce ${parent} seçin`,
  search: (label) => `${label} ara`,
  empty: (label) => `Eşleşen ${label.toLocaleLowerCase("tr")} yok.`,
};

/** Props of `AddressPicker`. */
export type AddressPickerProps = Omit<ComponentProps<"div">, "defaultValue" | "onChange"> & {
  value?: AddressValue;
  /** The starting address of an uncontrolled picker (empty by default). */
  defaultValue?: AddressValue;
  /**
   * Called with the new address and the names behind its ids, so a line can
   * be written with `formatAddress` without looking the names up again. A
   * name is `null` when nothing is chosen, or when the chosen id was never in
   * a list that loaded (an edit form whose lists are still loading or failed).
   */
  onValueChange?: (value: AddressValue, names: AddressNames) => void;
  ilOptions: readonly AddressOption[];
  /** The ilçeler of the chosen il: the array for that il, or a loader called with its id. */
  ilceOptions: Options;
  /** The mahalleler of the chosen ilçe: the array for that ilçe, or a loader called with its id. */
  mahalleOptions: Options;
  /** Marks parts as required: `true` is il, ilçe, mahalle, sokak and bina no; or list the parts. */
  required?: boolean | readonly AddressPart[];
  /** A message per part, shown under it like any `Field` error. */
  errors?: Partial<Record<AddressPart, string>>;
  disabled?: boolean;
  /** Labels per part (the Turkish defaults for the ones left out). */
  labels?: Partial<Record<AddressPart, string>>;
  /** Placeholders per part. */
  placeholders?: Partial<Record<AddressPart, string>>;
  /** The texts around the pickers (loading, failure, empty search); the Turkish defaults for the ones left out. */
  messages?: Partial<AddressMessages>;
  /** Text of the retry button after a list failed to load. */
  retryLabel?: string;
  /** Read by screen readers after the label of a required part. */
  requiredLabel?: string;
  /** Forces the phone (true) or desktop (false) presentation of the pickers. */
  mobile?: boolean;
};

/**
 * A Turkish address as a cascade: il → ilçe → mahalle (searchable, each
 * disabled until its parent is chosen; changing a parent empties its
 * children), then sokak, bina no, daire and posta kodu. One column on
 * phones; the layout follows the width of the picker itself (a container
 * query), so a dialog on a wide screen stays one column too: three columns
 * from 36rem, one row of the three pickers from 42rem.
 */
export function AddressPicker({
  value: valueProp,
  defaultValue = emptyAddress,
  onValueChange,
  ilOptions,
  ilceOptions,
  mahalleOptions,
  required = false,
  errors,
  disabled = false,
  labels: labelProp,
  placeholders: placeholderProp,
  messages: messageProp,
  retryLabel = "Yeniden dene",
  requiredLabel = "zorunlu",
  mobile,
  className,
  ...props
}: AddressPickerProps) {
  const uid = useId();
  const [inner, setInner] = useState(defaultValue);
  const value = valueProp ?? inner;
  const labels = { ...defaultLabels, ...labelProp };
  const placeholders = { ...defaultPlaceholders, ...placeholderProp };
  const messages = { ...defaultMessages, ...messageProp };
  const requiredParts = required === true ? requiredByDefault : required === false ? [] : required;

  const ilce = useOptions(ilceOptions, value.il);
  const mahalle = useOptions(mahalleOptions, value.ilce);
  const ilItems = useMemo(() => toComboboxOptions(ilOptions), [ilOptions]);
  const ilceItems = useMemo(() => toComboboxOptions(ilce.options), [ilce.options]);
  const mahalleItems = useMemo(() => toComboboxOptions(mahalle.options), [mahalle.options]);

  const change = (part: AddressPart, input: string | null) => {
    const next = changeAddress(value, part, input);
    if (next === value) return;
    if (valueProp === undefined) setInner(next);
    onValueChange?.(next, {
      il: ilOptions.find((o) => o.id === next.il)?.name ?? null,
      ilce: ilce.nameOf(next.ilce),
      mahalle: mahalle.nameOf(next.mahalle),
    });
  };

  const idOf = (part: AddressPart) => `${uid}-${part}`;

  // "Yeniden dene" unmounts the error row that has the focus: the picker takes it.
  const refocus = useRef<AddressPart | null>(null);
  useEffect(() => {
    const part = refocus.current;
    if (!part || (part === "ilce" ? ilce.status : mahalle.status) === "error") return;
    refocus.current = null;
    document.getElementById(`${uid}-${part}`)?.focus();
  }, [ilce.status, mahalle.status, uid]);
  const labelOf = (part: AddressPart): ReactNode => (
    <>
      {labels[part]}
      {requiredParts.includes(part) ? (
        <>
          <span aria-hidden className="ml-0.5 text-(--status-danger-fg)">
            *
          </span>
          <span className="sr-only"> ({requiredLabel})</span>
        </>
      ) : null}
    </>
  );
  const invalid = (part: AddressPart) => (errors?.[part] ? true : undefined);

  const picker = (
    part: "il" | "ilce" | "mahalle",
    list: {
      options: readonly AddressOption[];
      status: LoadStatus;
      retry?: () => void;
      nameOf?: (id: string | null) => string | null;
    },
    items: ComboboxOption[],
  ) => {
    const { status, retry } = list;
    const text = labels[part];
    const chosen = value[part];
    const parentMissing = status === "idle" && part !== "il";
    // A value whose list is loading again (or failed) still shows its name, once it has been seen.
    const lacking = chosen !== null && !items.some((o) => o.value === chosen);
    const known = lacking ? list.nameOf?.(chosen) : null;
    const shown = lacking && known ? [...items, { value: chosen, label: known }] : items;
    const unresolved = lacking && !known;
    const placeholder = parentMissing
      ? messages.chooseParentFirst(labels[part === "ilce" ? "il" : "ilce"].toLocaleLowerCase("tr"))
      : unresolved && status === "loading"
        ? messages.loading(text)
        : unresolved && status === "error"
          ? messages.failed(text)
          : placeholders[part];
    return (
      <Field
        className="col-span-2 @xl:col-span-1 @2xl:col-span-4"
        label={labelOf(part)}
        htmlFor={idOf(part)}
        error={errors?.[part]}
        hint={
          status === "loading" ? (
            <span role="status" className="inline-flex items-center gap-1.5">
              <Spinner aria-hidden className="size-3.5" />
              {messages.loading(text)}
            </span>
          ) : undefined
        }
      >
        <Combobox
          id={idOf(part)}
          options={shown}
          value={chosen}
          onValueChange={(next) => change(part, next)}
          clearable
          placeholder={placeholder}
          title={placeholders[part]}
          searchPlaceholder={messages.search(text)}
          emptyText={messages.empty(text)}
          loading={status === "loading"}
          disabled={disabled || parentMissing || status === "error"}
          mobile={mobile}
          aria-invalid={invalid(part)}
        />
        {status === "error" ? (
          <div
            role="alert"
            data-slot="address-picker-error"
            className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-md border border-(--status-danger-border) bg-(--status-danger-bg) px-3 py-2 text-(--status-danger-fg) text-sm"
          >
            <span className="min-w-0 flex-[1_1_9rem]">{messages.failed(text)}</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                refocus.current = part;
                retry?.();
              }}
              disabled={disabled}
            >
              {retryLabel}
            </Button>
          </div>
        ) : null}
      </Field>
    );
  };

  const text = (part: "sokak" | "binaNo" | "daire" | "postaKodu", span: string) => (
    <Field className={span} label={labelOf(part)} htmlFor={idOf(part)} error={errors?.[part]}>
      <Input
        id={idOf(part)}
        value={value[part]}
        onChange={(e) => change(part, e.target.value)}
        placeholder={placeholders[part]}
        disabled={disabled}
        // Browsers would fill a whole street line into one of these.
        autoComplete={part === "postaKodu" ? "postal-code" : "off"}
        inputMode={part === "postaKodu" ? "numeric" : undefined}
        aria-required={requiredParts.includes(part) || undefined}
        aria-invalid={invalid(part)}
      />
    </Field>
  );

  return (
    <div data-slot="address-picker" className={cn("@container", className)} {...props}>
      {/* Narrow, such as on a phone, only the two short numbers share a row. */}
      <div className="grid grid-cols-2 gap-(--form-gap) @xl:grid-cols-3 @2xl:grid-cols-12">
        {picker("il", { options: ilOptions, status: "ready" }, ilItems)}
        {picker("ilce", ilce, ilceItems)}
        {picker("mahalle", mahalle, mahalleItems)}
        {text("sokak", "col-span-2 @xl:col-span-3 @2xl:col-span-6")}
        {text("binaNo", "@2xl:col-span-2")}
        {text("daire", "@2xl:col-span-2")}
        {text("postaKodu", "col-span-2 @xl:col-span-1 @2xl:col-span-2")}
      </div>
    </div>
  );
}
