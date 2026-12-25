import {
  BookmarkPlusIcon,
  CalendarIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  HistoryIcon,
  ListTreeIcon,
  PlusIcon,
  SearchIcon,
  XIcon,
} from "lucide-react";
import { type KeyboardEvent, type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  applyChange,
  arrangeTree,
  asReportError,
  branchOf,
  type FormChange,
  type FormDto,
  type FormFieldDto,
  type FormValues,
  filterTree,
  formSections,
  fromKey,
  isoDateTime,
  isoDay,
  type LastValuesDto,
  listOf,
  type OptionDto,
  optionKey,
  type ParameterSetDto,
  periodParts,
  periodValue,
  type ReportViewerApi,
  type ReportViewerError,
  rangeOf,
  toRange,
  visibleTreeRows,
  type WireValue,
  wireDate,
  wireTime,
} from "../lib/report";
import { finishTyped } from "../lib/typed-value";
import { useIsMobile } from "../lib/use-mobile";
import { cn } from "../lib/utils";
import { Alert, AlertDescription } from "../ui/alert";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Checkbox } from "../ui/checkbox";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Switch } from "../ui/switch";
import { Textarea } from "../ui/textarea";
import { Combobox, type ComboboxOption, MultiSelect } from "./combobox";
import { CurrencyInput } from "./currency-input";
import { DatePicker, DateRangePicker } from "./date-picker";
import { DateTimePicker } from "./date-time-picker";
import { PickerField } from "./picker-field";
import { Spinner } from "./spinner";
import { ErrorState } from "./states";
import { TimePicker } from "./time-picker";
import {
  WindowDialog,
  WindowDialogBody,
  WindowDialogFooter,
  WindowDialogForm,
  WindowDialogHeader,
} from "./window-dialog";

/*
 * The parameter form of a report, drawn from the server's projection. The
 * form keeps no rules of its own: every edit is sent to `applyForm` and the
 * answer is drawn again, so dependent lists, defaults and validation are the
 * server's. `useReportParameterForm` holds that conversation;
 * `ReportParameterForm` draws it with the kit's pickers.
 */

/** Interface texts of the parameter form (Turkish by default). */
export type ReportFormLabels = {
  title: string;
  fieldCount: (count: number) => string;
  noParameters: string;
  invalidCount: (count: number) => string;
  required: string;
  reset: string;
  run: string;
  rangeFrom: string;
  rangeTo: string;
  noOptions: string;
  pickPlaceholder: string;
  pickSearch: string;
  selectedCount: (count: number) => string;
  treeExpand: string;
  treeCollapse: string;
  clear: string;
  savedSets: string;
  lastRun: string;
  saveSet: string;
  saveSetConfirm: string;
  setName: string;
  shareSet: string;
  shareSetHint: string;
  sharedSet: string;
  setOwner: (name: string) => string;
  deleteSet: (name: string) => string;
  cancel: string;
  months: readonly string[];
  quarter: (part: number) => string;
  periodPlaceholder: string;
  previousYear: string;
  nextYear: string;
  /** Captions of the server's presets by name; an unknown name is shown as is. */
  presets: Record<string, string>;
  loading: string;
  failed: string;
  retry: string;
};

/** The default (Turkish) texts of `ReportParameterForm`. */
export const reportFormLabels: ReportFormLabels = {
  title: "Parametreler",
  fieldCount: (count) => `${count} alan`,
  noParameters: "Bu rapor parametre istemiyor.",
  invalidCount: (count) => `${count} alan düzeltilmeli.`,
  required: "Zorunlu",
  reset: "Sıfırla",
  run: "Raporu çalıştır",
  rangeFrom: "Başlangıç",
  rangeTo: "Bitiş",
  noOptions: "Seçenek yok",
  pickPlaceholder: "Seçin",
  pickSearch: "Ara",
  selectedCount: (count) => `${count} seçili`,
  treeExpand: "Alt dalları göster",
  treeCollapse: "Alt dalları gizle",
  clear: "Seçimi temizle",
  savedSets: "Kayıtlı değerler",
  lastRun: "Son çalıştırmam",
  saveSet: "Bu değerleri kaydet",
  saveSetConfirm: "Kaydet",
  setName: "Adı",
  shareSet: "Herkesle paylaş",
  shareSetHint: "Raporu çalıştırabilen herkes bu değerleri seçebilir.",
  sharedSet: "Paylaşılan",
  setOwner: (name) => `${name} paylaştı`,
  deleteSet: (name) => `${name} setini sil`,
  cancel: "Vazgeç",
  months: [
    "Ocak",
    "Şubat",
    "Mart",
    "Nisan",
    "Mayıs",
    "Haziran",
    "Temmuz",
    "Ağustos",
    "Eylül",
    "Ekim",
    "Kasım",
    "Aralık",
  ],
  quarter: (part) => `Ç${part}`,
  periodPlaceholder: "Dönem seçin",
  previousYear: "Önceki yıl",
  nextYear: "Sonraki yıl",
  presets: {
    today: "Bugün",
    yesterday: "Dün",
    lastSevenDays: "Son 7 gün",
    lastThirtyDays: "Son 30 gün",
    thisMonth: "Bu ay",
    lastMonth: "Geçen ay",
    thisQuarter: "Bu çeyrek",
    lastQuarter: "Geçen çeyrek",
    thisYear: "Bu yıl",
    lastYear: "Geçen yıl",
    yearToDate: "Yıl başından",
  },
  loading: "Yükleniyor",
  failed: "Parametreler yüklenemedi.",
  retry: "Yeniden dene",
};

/** What `useReportParameterForm` returns: the server's form, the values and the edits. */
export type ReportParameterFormState = {
  api: ReportViewerApi;
  code: string;
  form: FormDto | null;
  values: FormValues;
  /** The values as of now, also inside an event handler that ran after an edit. */
  getValues: () => FormValues;
  loading: boolean;
  applying: boolean;
  error: ReportViewerError | null;
  /** True once a run was tried, so every field shows its error. */
  showErrors: boolean;
  /** How often `reveal` was called: the form goes to its first missing answer each time. */
  revealed?: number;
  /** How often the values were given anew (`apply`, `reset`): a typed text that says no value goes then. */
  renewed?: number;
  /**
   * Edits by field that the service has not answered yet, also after an error, and those typed ones that it refused;
   * null for an emptied field.
   */
  pending?: FormValues;
  commit: (name: string, value: WireValue) => void;
  applyPreset: (name: string, preset: string) => void;
  /** Replaces all values (a saved set, the last run). */
  apply: (values: FormValues) => void;
  reset: () => void;
  reveal: () => void;
  reload: () => void;
  /** Waits for the edit the service is still answering and resolves with the form it gives back. */
  settle: () => Promise<FormDto | null>;
};

/**
 * The edits that the service refused: what was typed stays in its field, beside the reason. A choice from a list goes
 * with its list, and what a preset gave is no edit.
 */
function refused(form: FormDto, edits: FormValues, preset: string | undefined): FormValues {
  const fields = form.fields.filter(
    ({ name, errors, hasOptions }) => name in edits && name !== preset && errors.length > 0 && !hasOptions,
  );
  return Object.fromEntries(fields.map(({ name }) => [name, edits[name] ?? null]));
}

/**
 * Holds a report's parameter form: loads it, sends every edit to the server
 * and keeps the latest answer (older answers that arrive late are dropped).
 */
export function useReportParameterForm({
  api,
  code,
  initialValues,
  onValuesChange,
  onError,
}: {
  api: ReportViewerApi;
  code: string;
  initialValues?: FormValues;
  onValuesChange?: (values: FormValues) => void;
  onError?: (error: ReportViewerError) => void;
}): ReportParameterFormState {
  const initial = useMemo(() => initialValues ?? {}, [initialValues]);
  const [form, setForm] = useState<FormDto | null>(null);
  const [values, setValues] = useState<FormValues>(initial);
  const [loading, setLoading] = useState(true);
  const [applying, setApplying] = useState(false);
  const [error, setError] = useState<ReportViewerError | null>(null);
  const [showErrors, setShowErrors] = useState(false);
  const [revealed, setRevealed] = useState(0);
  const [renewed, setRenewed] = useState(0);
  const [pending, setPending] = useState<FormValues>({});
  const sequence = useRef(0);
  const valuesRef = useRef<FormValues>(initial);
  const formRef = useRef<FormDto | null>(null);
  const inflight = useRef<Promise<void> | null>(null);
  /** The presets that have no value yet, in their order: only the service says what each of them means. */
  const presets = useRef<Extract<FormChange, { kind: "preset" }>[]>([]);
  const events = useRef({ onValuesChange, onError });
  events.current = { onValuesChange, onError };

  const store = useCallback((next: FormValues) => {
    valuesRef.current = next;
    setValues(next);
    events.current.onValuesChange?.(next);
  }, []);

  const request = useCallback(
    (state: FormValues, change: FormChange | null) => {
      const id = ++sequence.current;
      if (change === null) setLoading(true);
      else setApplying(true);
      const work = (async () => {
        try {
          let from = state;
          let asked: FormChange | null | undefined = change;
          while (asked !== undefined) {
            const answer: FormDto =
              asked === null ? await api.getForm(code, from) : await api.applyForm(code, from, asked);
            if (id !== sequence.current) return;
            const adopt = asked?.kind === "preset" ? asked.field : undefined;
            formRef.current = answer;
            setForm(answer);
            // Each request carries the edits before it, so the last answer is one to all of them.
            setPending((edits) => refused(answer, edits, adopt));
            setError(null);
            if (adopt !== undefined) {
              // A preset is the server's to resolve: take the value it chose.
              store({ ...valuesRef.current, [adopt]: answer.values[adopt] ?? null });
              presets.current = presets.current.slice(1);
            }
            // A request carries one change, so a preset that waits follows the answer to the one before it.
            from = valuesRef.current;
            asked = presets.current[0];
          }
        } catch (failure) {
          if (id !== sequence.current) return;
          presets.current = [];
          const problem = asReportError(failure);
          setError(problem);
          events.current.onError?.(problem);
        } finally {
          if (id === sequence.current) {
            inflight.current = null;
            setLoading(false);
            setApplying(false);
          }
        }
      })();
      inflight.current = work;
      return work;
    },
    [api, code, store],
  );

  const renew = useCallback(() => {
    presets.current = [];
    setShowErrors(false);
    setPending({});
    setRenewed((times) => times + 1);
  }, []);

  const projected = useRef<{ initial: FormValues; code: string } | null>(null);
  useEffect(() => {
    const fresh =
      projected.current === null || projected.current.initial !== initial || projected.current.code !== code;
    projected.current = { initial, code };
    const from = fresh ? initial : valuesRef.current;
    valuesRef.current = from;
    setValues(from);
    // The same values from another `api`, such as one with a new token: what somebody is typing stays.
    if (fresh) renew();
    else setShowErrors(false);
    void request(from, null);
  }, [initial, code, renew, request]);

  const commit = useCallback(
    (name: string, value: WireValue) => {
      const change: FormChange = { kind: "value", field: name, value };
      const before = valuesRef.current;
      store(applyChange(before, change));
      setPending((edits) => ({ ...edits, [name]: value }));
      // It takes the place of a preset for the same field. Those for other fields follow its answer.
      presets.current = presets.current.filter(({ field }) => field !== name);
      void request(before, change);
    },
    [request, store],
  );
  const applyPreset = useCallback(
    (name: string, preset: string) => {
      const [asked] = presets.current;
      const others = presets.current.filter(({ field }) => field !== name);
      presets.current = [...others, { kind: "preset", field: name, preset }];
      const [first] = presets.current;
      if (first && first !== asked) void request(valuesRef.current, first);
    },
    [request],
  );
  const apply = useCallback(
    (next: FormValues) => {
      renew();
      store(next);
      void request(next, null);
    },
    [renew, request, store],
  );
  const reset = useCallback(() => {
    const before = valuesRef.current;
    renew();
    store({});
    void request(before, { kind: "reset" });
  }, [renew, request, store]);
  const reveal = useCallback(() => {
    setShowErrors(true);
    setRevealed((times) => times + 1);
  }, []);
  const settle = useCallback(async () => {
    // A newer edit may start while one is awaited: wait until none is left.
    for (let work = inflight.current; work; work = inflight.current) {
      await work;
    }
    return formRef.current;
  }, []);
  const reload = useCallback(() => void request(valuesRef.current, null), [request]);
  const getValues = useCallback(() => valuesRef.current, []);

  return {
    api,
    code,
    form,
    values,
    getValues,
    loading,
    applying,
    error,
    showErrors,
    revealed,
    renewed,
    pending,
    commit,
    applyPreset,
    apply,
    reset,
    reveal,
    reload,
    settle,
  };
}

/**
 * A report's parameter form: optional header, saved value sets, the fields by
 * section and a Reset / Run footer. Enter in a field runs the report.
 */
export function ReportParameterForm({
  id,
  state,
  onRun,
  busy = false,
  header = true,
  leading,
  footer = true,
  labels: labelsProp,
  mobile,
  className,
}: {
  /** Of the `<form>`: a run button that stands outside of it is a `type="submit"` with this `form`. */
  id?: string;
  state: ReportParameterFormState;
  /** Called by Run and by Enter; leave it out for a form without a run button. */
  onRun?: () => void;
  /** Disables Run while a run starts. */
  busy?: boolean;
  /** Shows the title row with the field count. */
  header?: boolean;
  /** Drawn before the title (a panel toggle). */
  leading?: ReactNode;
  footer?: boolean;
  labels?: Partial<ReportFormLabels>;
  /** Forces the phone (true) or desktop (false) pickers. */
  mobile?: boolean;
  className?: string;
}) {
  const labels = { ...reportFormLabels, ...labelsProp };
  const sheet = useIsMobile(mobile);
  const { form } = state;
  const sections = useMemo(() => (form ? formSections(form) : []), [form]);
  const fieldCount = sections.reduce((sum, section) => sum + section.fields.length, 0);
  const invalid = form ? form.fields.filter((field) => field.visible && field.errors.length > 0).length : 0;
  const frame = useRef<HTMLFormElement>(null);
  const missing = useRef<string | undefined>(undefined);
  missing.current = sections
    .flatMap((section) => section.fields)
    .find((field) => field.errors.length > 0)?.name;

  // A long form was refused by a sentence at its top, and the answer that was missing stood somewhere below.
  useEffect(() => {
    if (!state.revealed || missing.current === undefined) return;
    const field = [...(frame.current?.querySelectorAll<HTMLElement>("[data-field]") ?? [])].find(
      (one) => one.dataset.field === missing.current,
    );
    field?.scrollIntoView?.({ block: "center" });
    field?.querySelector<HTMLElement>("input, textarea, button, [tabindex]")?.focus({ preventScroll: true });
  }, [state.revealed]);
  const notesFor = (name: string | null) =>
    (form?.notes ?? []).filter((note) => (note.field ?? null) === name && note.severity !== "error");

  return (
    <form
      ref={frame}
      id={id}
      data-slot="report-parameter-form"
      aria-label={labels.title}
      aria-busy={state.loading || state.applying || undefined}
      className={cn("flex min-h-0 flex-col bg-card", className)}
      onSubmit={(event) => {
        event.preventDefault();
        onRun?.();
      }}
    >
      {header ? (
        <div className="flex min-h-12 shrink-0 items-center gap-2 border-b px-3 py-2">
          {leading}
          <h2 className="min-w-0 flex-1 truncate font-semibold text-sm">{form?.name || labels.title}</h2>
          {form ? (
            <span className="shrink-0 text-muted-foreground text-xs">{labels.fieldCount(fieldCount)}</span>
          ) : null}
        </div>
      ) : null}
      <div className="relative flex min-h-0 flex-1 flex-col gap-(--section-gap) overflow-y-auto overscroll-contain p-4">
        {!form ? (
          state.error ? (
            <ErrorState
              message={state.error.message || labels.failed}
              onRetry={state.reload}
              retryLabel={labels.retry}
            />
          ) : (
            <div className="grid place-items-center py-10">
              <Spinner label={labels.loading} />
            </div>
          )
        ) : (
          <>
            {form.description ? <p className="text-muted-foreground text-sm">{form.description}</p> : null}
            <SavedSets state={state} labels={labels} />
            {notesFor(null).map((note) => (
              <Alert
                key={`${note.code}-${note.message}`}
                variant={note.severity === "warning" ? "warning" : "info"}
              >
                <AlertDescription>{note.message}</AlertDescription>
              </Alert>
            ))}
            {state.showErrors && invalid > 0 ? (
              <Alert variant="destructive">
                <AlertDescription>{labels.invalidCount(invalid)}</AlertDescription>
              </Alert>
            ) : null}
            {fieldCount === 0 ? <p className="text-muted-foreground text-sm">{labels.noParameters}</p> : null}
            {sections.map((section) => (
              <fieldset key={section.key} className="flex min-w-0 flex-col gap-(--form-gap)">
                {section.caption ? (
                  <legend className="mb-1 font-semibold text-sm text-strong">{section.caption}</legend>
                ) : null}
                {section.fields.map((field) => (
                  <ReportField
                    key={field.name}
                    field={field}
                    state={state}
                    labels={labels}
                    sheet={sheet}
                    notes={notesFor(field.name).map((note) => note.message)}
                  />
                ))}
              </fieldset>
            ))}
          </>
        )}
      </div>
      {/* Enter in a text field submits even without a visible Run button. */}
      {onRun && !footer ? <button type="submit" hidden tabIndex={-1} aria-hidden /> : null}
      {footer && onRun ? (
        <div className="flex shrink-0 items-center justify-end gap-2 border-t bg-card px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <Button type="button" variant="ghost" onClick={state.reset} disabled={!form}>
            {labels.reset}
          </Button>
          <Button type="submit" disabled={busy || !form} className="max-md:flex-1">
            {labels.run}
          </Button>
        </div>
      ) : null}
    </form>
  );
}

// ── Fields ─────────────────────────────────────────────────────────────────

type FieldProps = {
  field: FormFieldDto;
  state: ReportParameterFormState;
  labels: ReportFormLabels;
  sheet: boolean;
};

/** The field with its last edit, which the service may not have answered yet: its texts say the value before it. */
function withEdit(field: FormFieldDto, edits: FormValues = {}): FormFieldDto {
  if (!(field.name in edits)) return field;
  return { ...field, value: edits[field.name] ?? null, text: undefined, rangeText: undefined };
}

function ReportField({ field, state, labels, sheet, notes }: FieldProps & { notes: string[] }) {
  const id = `report-field-${field.name}`;
  // A preset, a saved set and "Sıfırla" can give the value that the field has already: a typed picker begins anew with
  // it, or a text that says no value would stay there.
  const [preset, setPreset] = useState(0);
  const error = state.showErrors || field.dirty ? field.errors[0]?.message : undefined;
  const invalid = error !== undefined;
  const commit = (value: WireValue) => state.commit(field.name, value);
  const group = field.editor === "boolean" || field.editor === "checkList" || field.editor === "dateRange";
  const caption = (
    <>
      {field.caption}
      {field.isRequired ? (
        <span className="text-(--status-danger-fg)" title={labels.required}>
          {" "}
          *
        </span>
      ) : null}
    </>
  );
  const hint = error ?? (notes.length > 0 ? notes.join(" ") : field.helpText ? field.helpText : undefined);
  return (
    <div data-slot="report-field" data-field={field.name} className="grid min-w-0 gap-1.5">
      {field.editor === "boolean" ? null : group ? (
        <span id={`${id}-label`} className="font-medium text-sm">
          {caption}
        </span>
      ) : (
        <Label htmlFor={id} className="font-medium text-sm">
          {caption}
        </Label>
      )}
      <Editor
        id={id}
        // A run takes an edit at once, so the field shows it at once too, and the next edit starts from it.
        field={withEdit(field, state.pending)}
        state={state}
        labels={labels}
        sheet={sheet}
        invalid={invalid}
        caption={caption}
        describedBy={hint ? `${id}-hint` : undefined}
        given={`${state.renewed}-${preset}`}
        commit={commit}
      />
      {field.presets && field.presets.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {field.presets.map((name) => (
            <Button
              key={name}
              type="button"
              size="xs"
              variant="outline"
              className="touch-area relative max-md:h-8"
              disabled={!field.enabled}
              onClick={() => {
                state.applyPreset(field.name, name);
                setPreset((times) => times + 1);
              }}
            >
              {labels.presets[name] ?? name}
            </Button>
          ))}
        </div>
      ) : null}
      {hint ? (
        <p
          id={`${id}-hint`}
          role={error ? "alert" : undefined}
          className={cn(
            "text-xs leading-relaxed",
            error ? "text-(--status-danger-fg)" : "text-muted-foreground",
          )}
        >
          {hint}
        </p>
      ) : null}
    </div>
  );
}

function Editor({
  id,
  field,
  state,
  labels,
  sheet,
  invalid,
  caption,
  describedBy,
  given,
  commit,
}: FieldProps & {
  id: string;
  invalid: boolean;
  caption: ReactNode;
  describedBy?: string;
  /** Changes with each value that was given anew: the key of a typed picker. */
  given: string;
  commit: (value: WireValue) => void;
}) {
  const aria = { "aria-invalid": invalid || undefined, "aria-describedby": describedBy };
  const disabled = !field.enabled;
  switch (field.editor) {
    case "boolean":
      return (
        <div className="flex min-h-10 items-center justify-between gap-3">
          <Label htmlFor={id} className="font-medium text-sm">
            {caption}
          </Label>
          <Switch
            id={id}
            checked={field.value === true || field.value === "true"}
            disabled={disabled}
            onCheckedChange={(checked) => commit(checked)}
            {...aria}
          />
        </div>
      );
    case "text":
    case "integer":
    case "number":
      return <CommitInput id={id} field={field} disabled={disabled} commit={commit} {...aria} />;
    case "multilineText":
      return <CommitInput id={id} field={field} disabled={disabled} commit={commit} multiline {...aria} />;
    case "currency":
      return <CurrencyField id={id} field={field} disabled={disabled} commit={commit} {...aria} />;
    case "date":
      return (
        <DatePicker
          key={given}
          id={id}
          editable
          clearable={!field.isRequired}
          value={wireDate(field.value)}
          onValueChange={(day) => commit(day ? isoDay(day) : null)}
          disabled={disabled}
          mobile={sheet}
          {...aria}
        />
      );
    case "time":
      return (
        <TimePicker
          key={given}
          id={id}
          editable
          value={wireTime(field.value)}
          onValueChange={(time) => commit(time)}
          disabled={disabled}
          mobile={sheet}
          {...aria}
        />
      );
    case "dateTime":
      return (
        <DateTimePicker
          id={id}
          clearable={!field.isRequired}
          value={wireDate(field.value)}
          onValueChange={(moment) => commit(moment ? isoDateTime(moment) : null)}
          disabled={disabled}
          mobile={sheet}
          aria-invalid={invalid || undefined}
        />
      );
    case "dateRange": {
      const range = rangeOf(field.value);
      return (
        <DateRangePicker
          id={id}
          aria-labelledby={`${id}-label`}
          presets={[]}
          clearable={!field.isRequired}
          value={{ from: wireDate(range.from), to: wireDate(range.to) }}
          onValueChange={(next) =>
            commit(toRange(next.from ? isoDay(next.from) : null, next.to ? isoDay(next.to) : null))
          }
          disabled={disabled}
          mobile={sheet}
          {...aria}
        />
      );
    }
    case "numberRange":
      return <NumberRange id={id} field={field} labels={labels} disabled={disabled} commit={commit} />;
    case "timeRange": {
      const range = rangeOf(field.value);
      return (
        <div key={given} className="grid grid-cols-2 gap-2">
          <TimePicker
            id={id}
            editable
            aria-label={labels.rangeFrom}
            value={wireTime(range.from)}
            onValueChange={(time) => commit(toRange(time, range.to))}
            disabled={disabled}
            mobile={sheet}
          />
          <TimePicker
            editable
            aria-label={labels.rangeTo}
            value={wireTime(range.to)}
            onValueChange={(time) => commit(toRange(range.from, time))}
            disabled={disabled}
            mobile={sheet}
          />
        </div>
      );
    }
    case "month":
    case "quarter":
    case "year":
      return (
        <PeriodField id={id} field={field} labels={labels} sheet={sheet} invalid={invalid} commit={commit} />
      );
    case "select":
      return (
        <Combobox
          id={id}
          options={toOptions(field.options ?? [])}
          value={field.value === null || field.value === undefined ? null : optionKey(field.value)}
          onValueChange={(key) => commit(key === null ? null : fromKey(key, field.options ?? []))}
          clearable={!field.isRequired}
          placeholder={field.placeholder ?? labels.pickPlaceholder}
          searchPlaceholder={labels.pickSearch}
          emptyText={labels.noOptions}
          title={field.caption}
          disabled={disabled}
          mobile={sheet}
          {...aria}
        />
      );
    case "multiSelect":
      return (
        <MultiSelect
          id={id}
          options={toOptions(field.options ?? [])}
          value={listOf(field.value).map(optionKey)}
          onValueChange={(keys) => commit(keys.map((key) => fromKey(key, field.options ?? [])))}
          placeholder={field.placeholder ?? labels.pickPlaceholder}
          searchPlaceholder={labels.pickSearch}
          emptyText={labels.noOptions}
          title={field.caption}
          disabled={disabled}
          mobile={sheet}
          {...aria}
        />
      );
    case "checkList":
      return <CheckList id={id} field={field} labels={labels} commit={commit} />;
    case "treePicker":
    case "multiTreePicker":
      return (
        <TreeField
          id={id}
          field={field}
          state={state}
          labels={labels}
          sheet={sheet}
          invalid={invalid}
          commit={commit}
        />
      );
    case "entityPicker":
    case "multiEntityPicker":
      return (
        <EntityField
          id={id}
          field={field}
          state={state}
          labels={labels}
          sheet={sheet}
          invalid={invalid}
          commit={commit}
        />
      );
    default:
      return null;
  }
}

function toOptions(options: readonly OptionDto[]): ComboboxOption[] {
  return options.map((option) => ({
    value: optionKey(option.value),
    label: option.display,
    description: option.description ?? undefined,
    disabled: option.isDisabled || undefined,
  }));
}

function textOf(field: FormFieldDto): string {
  if (typeof field.text === "string") return field.text;
  return field.value === null || field.value === undefined || typeof field.value === "object"
    ? ""
    : String(field.value);
}

/** A text box that sends its value when it loses focus or on Enter. */
function CommitInput({
  field,
  multiline,
  commit,
  ...props
}: {
  id: string;
  field: FormFieldDto;
  disabled: boolean;
  multiline?: boolean;
  commit: (value: WireValue) => void;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
}) {
  const [text, setText] = useState(() => textOf(field));
  const shown = textOf(field);
  useEffect(() => setText(shown), [shown]);
  const send = () => {
    if (text !== shown) commit(text.trim() === "" ? null : text);
  };
  if (multiline) {
    return (
      <Textarea
        {...props}
        value={text}
        placeholder={field.placeholder ?? undefined}
        onChange={(event) => setText(event.target.value)}
        onBlur={send}
      />
    );
  }
  return (
    <Input
      {...props}
      value={text}
      inputMode={field.editor === "integer" ? "numeric" : field.editor === "number" ? "decimal" : undefined}
      placeholder={field.placeholder ?? undefined}
      className={field.editor === "text" ? undefined : "tabular"}
      onChange={(event) => setText(event.target.value)}
      onBlur={send}
      onKeyDown={onEnter(send)}
    />
  );
}

function numberOf(value: WireValue): number | null {
  if (typeof value === "number") return value;
  if (typeof value === "string" && value.trim() !== "") {
    const n = Number(value.replace(",", "."));
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

/** Sends what was typed before Enter runs the report with it. */
const onEnter = (send: () => void) => (event: KeyboardEvent) => {
  if (event.key === "Enter") send();
};

function CurrencyField({
  field,
  commit,
  ...props
}: {
  id: string;
  field: FormFieldDto;
  disabled: boolean;
  commit: (value: WireValue) => void;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
}) {
  const shown = numberOf(field.value);
  const [amount, setAmount] = useState<number | null>(shown);
  useEffect(() => setAmount(shown), [shown]);
  const send = () => {
    if (amount !== shown) commit(amount);
  };
  return (
    <CurrencyInput
      {...props}
      value={amount}
      onValueChange={setAmount}
      allowNegative
      onBlur={send}
      onKeyDown={onEnter(send)}
    />
  );
}

function NumberRange({
  id,
  field,
  labels,
  disabled,
  commit,
}: {
  id: string;
  field: FormFieldDto;
  labels: ReportFormLabels;
  disabled: boolean;
  commit: (value: WireValue) => void;
}) {
  const range = rangeOf(field.value);
  const shownFrom = field.rangeText?.from ?? String(range.from ?? "");
  const shownTo = field.rangeText?.to ?? String(range.to ?? "");
  const [from, setFrom] = useState(shownFrom);
  const [to, setTo] = useState(shownTo);
  // Each box by itself: the answer about the first one comes while somebody is typing in the second.
  useEffect(() => setFrom(shownFrom), [shownFrom]);
  useEffect(() => setTo(shownTo), [shownTo]);
  const send = () => {
    if (from.trim() !== shownFrom || to.trim() !== shownTo) commit(toRange(from.trim(), to.trim()));
  };
  return (
    <div className="grid grid-cols-2 gap-2">
      <Input
        id={id}
        inputMode="decimal"
        className="tabular"
        aria-label={labels.rangeFrom}
        placeholder={labels.rangeFrom}
        value={from}
        disabled={disabled}
        onChange={(event) => setFrom(event.target.value)}
        onBlur={send}
        onKeyDown={onEnter(send)}
      />
      <Input
        inputMode="decimal"
        className="tabular"
        aria-label={labels.rangeTo}
        placeholder={labels.rangeTo}
        value={to}
        disabled={disabled}
        onChange={(event) => setTo(event.target.value)}
        onBlur={send}
        onKeyDown={onEnter(send)}
      />
    </div>
  );
}

function CheckList({
  id,
  field,
  labels,
  commit,
}: {
  id: string;
  field: FormFieldDto;
  labels: ReportFormLabels;
  commit: (value: WireValue) => void;
}) {
  const options = field.options ?? [];
  const chosen = listOf(field.value).map(optionKey);
  if (options.length === 0) return <p className="text-muted-foreground text-sm">{labels.noOptions}</p>;
  const toggle = (option: OptionDto) => {
    const key = optionKey(option.value);
    const next = chosen.includes(key) ? chosen.filter((one) => one !== key) : [...chosen, key];
    commit(next.map((one) => fromKey(one, options)));
  };
  return (
    <fieldset
      aria-labelledby={`${id}-label`}
      className="relative max-h-64 min-w-0 overflow-y-auto overscroll-contain rounded-md border"
    >
      {options.map((option, index) => {
        const key = optionKey(option.value);
        const box = `${id}-${index}`;
        return (
          <label
            key={key}
            htmlFor={box}
            className="flex min-h-10 cursor-pointer items-center gap-2.5 border-b px-3 py-1.5 text-sm last:border-b-0 hover:bg-(--surface-hover) md:min-h-[max(2.25rem,var(--touch-min))]"
          >
            <Checkbox
              id={box}
              checked={chosen.includes(key)}
              disabled={!field.enabled || option.isDisabled}
              onCheckedChange={() => toggle(option)}
            />
            <span className="min-w-0 flex-1 truncate">{option.display}</span>
            {option.description ? (
              <span className="shrink-0 text-muted-foreground text-xs">{option.description}</span>
            ) : null}
          </label>
        );
      })}
    </fieldset>
  );
}

/** The name of a period, until the service says its own. */
function periodName(
  kind: "month" | "quarter" | "year",
  { year, month }: { year: number; month: number },
  labels: ReportFormLabels,
): string {
  if (kind === "year") return String(year);
  return `${kind === "month" ? labels.months[month - 1] : labels.quarter(Math.ceil(month / 3))} ${year}`;
}

function PeriodField({
  id,
  field,
  labels,
  sheet,
  invalid,
  commit,
}: {
  id: string;
  field: FormFieldDto;
  labels: ReportFormLabels;
  sheet: boolean;
  invalid: boolean;
  commit: (value: WireValue) => void;
}) {
  const kind = field.editor as "month" | "quarter" | "year";
  const chosen = periodParts(field.value);
  const [open, setOpen] = useState(false);
  const [year, setYear] = useState(() => chosen?.year ?? new Date().getFullYear());
  const chosenYear = chosen?.year;
  useEffect(() => {
    if (open && chosenYear !== undefined) setYear(chosenYear);
  }, [open, chosenYear]);
  const pick = (value: string) => {
    setOpen(false);
    commit(value);
  };
  const cells =
    kind === "year"
      ? Array.from({ length: 12 }, (_, i) => year - 6 + i).map((one) => ({
          key: String(one),
          label: String(one),
          value: periodValue("year", one),
          selected: chosen?.year === one,
        }))
      : kind === "quarter"
        ? [1, 2, 3, 4].map((part) => ({
            key: String(part),
            label: labels.quarter(part),
            value: periodValue("quarter", year, part),
            selected: chosen?.year === year && Math.ceil(chosen.month / 3) === part,
          }))
        : labels.months.map((name, i) => ({
            key: String(i + 1),
            label: name,
            value: periodValue("month", year, i + 1),
            selected: chosen?.year === year && chosen.month === i + 1,
          }));
  return (
    <PickerField
      slot="report-period-field"
      id={id}
      open={open}
      onOpenChange={setOpen}
      text={field.rangeText?.caption || (chosen && periodName(kind, chosen, labels))}
      placeholder={field.placeholder || labels.periodPlaceholder}
      icon={CalendarIcon}
      sheetTitle={field.caption}
      clearLabel={labels.clear}
      onClear={field.isRequired || field.value === null ? undefined : () => commit(null)}
      disabled={!field.enabled}
      ariaLabel={field.caption}
      ariaInvalid={invalid || undefined}
      sheet={sheet}
      popoverProps={{ className: "w-72", "aria-label": field.caption }}
    >
      <div className="flex flex-col gap-2 p-2">
        {kind === "year" ? null : (
          <div className="flex items-center justify-between">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={labels.previousYear}
              onClick={() => setYear(year - 1)}
            >
              <ChevronLeftIcon />
            </Button>
            <span className="font-semibold text-sm tabular">{year}</span>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={labels.nextYear}
              onClick={() => setYear(year + 1)}
            >
              <ChevronRightIcon />
            </Button>
          </div>
        )}
        <div className={cn("grid gap-1", kind === "quarter" ? "grid-cols-4" : "grid-cols-3")}>
          {cells.map((cell) => (
            <Button
              key={cell.key}
              type="button"
              variant={cell.selected ? "default" : "ghost"}
              aria-pressed={cell.selected}
              className="h-10 px-1 font-normal tabular md:h-9"
              onClick={() => pick(cell.value)}
            >
              {cell.label}
            </Button>
          ))}
        </div>
      </div>
    </PickerField>
  );
}

function TreeField({
  id,
  field,
  state,
  labels,
  sheet,
  invalid,
  commit,
}: FieldProps & { id: string; invalid: boolean; commit: (value: WireValue) => void }) {
  const multi = field.editor === "multiTreePicker";
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState<OptionDto[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState("");
  const options = field.options && field.options.length > 0 ? field.options : (loaded ?? []);
  const arranged = useMemo(() => arrangeTree(options), [options]);
  const [collapsed, setCollapsed] = useState<Set<string> | null>(null);
  const shut =
    collapsed ??
    new Set(arranged.filter((node) => node.hasChildren).map((node) => optionKey(node.option.value)));
  const rows = query.trim() ? filterTree(arranged, query) : visibleTreeRows(arranged, shut);
  const chosen = listOf(field.value).map(optionKey);
  const { api, code, getValues } = state;

  useEffect(() => {
    if (!open || loaded !== null || (field.options && field.options.length > 0) || !field.hasOptions) return;
    let live = true;
    setBusy(true);
    api
      .getOptions(code, field.name, "", getValues(), {
        skip: 0,
        take: field.pageSize > 0 ? field.pageSize : 500,
      })
      .then((page) => live && setLoaded(page.items))
      .catch(() => live && setLoaded([]))
      .finally(() => live && setBusy(false));
    return () => {
      live = false;
    };
  }, [open, loaded, field.options, field.hasOptions, field.name, field.pageSize, api, code, getValues]);

  const names = arranged.filter((node) => chosen.includes(optionKey(node.option.value)));
  const text =
    chosen.length === 0
      ? null
      : multi
        ? names.length === 1
          ? (names[0]?.path.join(" › ") ?? null)
          : labels.selectedCount(chosen.length)
        : (names[0]?.path.join(" › ") ?? field.rangeText?.caption ?? field.text ?? null);

  const tick = (option: OptionDto) => {
    const branch = branchOf(arranged, option.value).map((one) => one.value);
    const keys = branch.map(optionKey);
    const on = chosen.includes(optionKey(option.value));
    const current = listOf(field.value);
    const next = on
      ? current.filter((value) => !keys.includes(optionKey(value)))
      : [...current, ...branch.filter((value) => !chosen.includes(optionKey(value)))];
    commit(next);
  };
  const flip = (key: string) => {
    const next = new Set(shut);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    setCollapsed(next);
  };

  return (
    <PickerField
      slot="report-tree-field"
      id={id}
      open={open}
      onOpenChange={setOpen}
      text={text}
      placeholder={field.placeholder || labels.pickPlaceholder}
      icon={ListTreeIcon}
      sheetTitle={field.caption}
      clearLabel={labels.clear}
      onClear={chosen.length === 0 || field.isRequired ? undefined : () => commit(multi ? [] : null)}
      disabled={!field.enabled}
      ariaLabel={field.caption}
      ariaInvalid={invalid || undefined}
      sheet={sheet}
      sheetProps={{ bodyClassName: "p-0" }}
      popoverProps={{ className: "w-(--radix-popover-trigger-width) min-w-72", "aria-label": field.caption }}
    >
      <div className="flex flex-col">
        <div className="relative border-b p-2">
          <SearchIcon
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={labels.pickSearch}
            aria-label={labels.pickSearch}
            className="pl-8"
          />
        </div>
        <div className="relative max-h-80 overflow-y-auto overscroll-contain py-1">
          {busy ? (
            <div className="grid place-items-center py-6">
              <Spinner label={labels.loading} />
            </div>
          ) : rows.length === 0 ? (
            <p className="px-3 py-4 text-center text-muted-foreground text-sm">{labels.noOptions}</p>
          ) : (
            rows.map((node) => {
              const key = optionKey(node.option.value);
              const selected = chosen.includes(key);
              const closed = shut.has(key) && !query.trim();
              return (
                <div
                  key={key}
                  data-slot="report-tree-row"
                  className="flex min-h-10 items-center gap-1 pr-2 md:min-h-[max(var(--control-h-sm),2rem)]"
                  style={{ paddingLeft: `${0.25 + node.depth * 1.25}rem` }}
                >
                  {node.hasChildren && !query.trim() ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      className="max-md:size-8"
                      aria-label={closed ? labels.treeExpand : labels.treeCollapse}
                      aria-expanded={!closed}
                      onClick={() => flip(key)}
                    >
                      <ChevronRightIcon className={cn("transition-transform", !closed && "rotate-90")} />
                    </Button>
                  ) : (
                    <span className="w-6 shrink-0 max-md:w-8" />
                  )}
                  {multi ? (
                    <label
                      htmlFor={`${id}-node-${key}`}
                      className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 py-1 text-sm"
                    >
                      <Checkbox
                        id={`${id}-node-${key}`}
                        checked={selected}
                        disabled={node.option.isDisabled}
                        onCheckedChange={() => tick(node.option)}
                      />
                      <span className="truncate">{node.option.display}</span>
                    </label>
                  ) : (
                    <button
                      type="button"
                      aria-pressed={selected}
                      disabled={node.option.isDisabled}
                      onClick={() => {
                        commit(node.option.value);
                        setOpen(false);
                      }}
                      className={cn(
                        "min-w-0 flex-1 truncate rounded-sm px-2 py-1.5 text-left text-sm outline-none hover:bg-(--surface-hover) focus-visible:shadow-(--focus-shadow) disabled:opacity-50",
                        selected && "bg-brand-subtle font-medium text-brand-ink",
                      )}
                    >
                      {node.option.display}
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </PickerField>
  );
}

function EntityField({
  id,
  field,
  state,
  labels,
  sheet,
  invalid,
  commit,
}: FieldProps & { id: string; invalid: boolean; commit: (value: WireValue) => void }) {
  const multi = field.editor === "multiEntityPicker";
  const { api, code, getValues } = state;
  const [items, setItems] = useState<OptionDto[]>(field.options ?? []);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState("");
  const [captions, setCaptions] = useState<Record<string, string>>({});
  const sequence = useRef(0);
  const selected = listOf(field.value);
  const take = field.pageSize > 0 ? field.pageSize : 50;

  useEffect(() => {
    const ticket = ++sequence.current;
    const handle = window.setTimeout(
      () => {
        setLoading(true);
        api
          .getOptions(code, field.name, query, getValues(), { skip: 0, take })
          .then((page) => ticket === sequence.current && setItems(page.items))
          .catch(() => ticket === sequence.current && setItems([]))
          .finally(() => ticket === sequence.current && setLoading(false));
      },
      query ? 250 : 0,
    );
    return () => window.clearTimeout(handle);
  }, [api, code, field.name, query, take, getValues]);

  const valueKey = optionKey(field.value);
  // biome-ignore lint/correctness/useExhaustiveDependencies: asks only when the chosen values change
  useEffect(() => {
    const missing = listOf(field.value).filter(
      (value) =>
        captions[optionKey(value)] === undefined &&
        !items.some((i) => optionKey(i.value) === optionKey(value)),
    );
    if (missing.length === 0 || !api.resolveDisplay) return;
    let live = true;
    api
      .resolveDisplay(code, field.name, getValues(), missing)
      .then((page) => {
        if (!live) return;
        setCaptions((current) => {
          const next = { ...current };
          for (const item of page.items) next[optionKey(item.value)] = item.display;
          return next;
        });
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [valueKey]);

  const known = new Map(items.map((item) => [optionKey(item.value), item]));
  const options = toOptions(items);
  for (const value of selected) {
    const key = optionKey(value);
    if (!known.has(key)) options.unshift({ value: key, label: captions[key] ?? key });
  }
  const wireOf = (key: string) =>
    known.get(key)?.value ??
    fromKey(
      key,
      selected.map((value) => ({ value, display: "", isDisabled: false })),
    );
  const remember = (keys: string[]) =>
    setCaptions((current) => {
      const next = { ...current };
      for (const key of keys) {
        const item = known.get(key);
        if (item) next[key] = item.display;
      }
      return next;
    });

  const common = {
    id,
    options,
    onSearchChange: setQuery,
    loading,
    placeholder: field.placeholder ?? labels.pickPlaceholder,
    searchPlaceholder: labels.pickSearch,
    emptyText: labels.noOptions,
    title: field.caption,
    disabled: !field.enabled,
    mobile: sheet,
    "aria-invalid": invalid || undefined,
  };
  return multi ? (
    <MultiSelect
      {...common}
      value={selected.map(optionKey)}
      onValueChange={(keys) => {
        remember(keys);
        commit(keys.map(wireOf));
      }}
    />
  ) : (
    <Combobox
      {...common}
      clearable={!field.isRequired}
      value={selected.length === 0 ? null : optionKey(selected[0])}
      onValueChange={(key) => {
        if (key !== null) remember([key]);
        commit(key === null ? null : wireOf(key));
      }}
    />
  );
}

// ── Saved sets ─────────────────────────────────────────────────────────────

function SavedSets({ state, labels }: { state: ReportParameterFormState; labels: ReportFormLabels }) {
  const { api, code, form } = state;
  const [sets, setSets] = useState<ParameterSetDto[]>([]);
  const [last, setLast] = useState<LastValuesDto | null>(null);
  const [naming, setNaming] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const reload = useCallback(async () => {
    if (!api.getParameterSets) return;
    try {
      const answer = await api.getParameterSets(code);
      setSets(Array.isArray(answer) ? answer : []);
    } catch {
      setSets([]);
    }
  }, [api, code]);

  useEffect(() => {
    let live = true;
    void (async () => {
      if (api.getLastValues) {
        try {
          const answer = await api.getLastValues(code);
          if (live)
            setLast(answer && typeof answer.values === "object" && answer.values !== null ? answer : null);
        } catch {
          if (live) setLast(null);
        }
      }
      if (live) await reload();
    })();
    return () => {
      live = false;
    };
  }, [api, code, reload]);

  const mayWrite = typeof api.saveParameterSet === "function";
  // Sharing is offered only to readers who may publish the report.
  const mayShare = form?.level === "publish" || form?.level === "manage";

  const save = async (name: string, share: boolean) => {
    if (!api.saveParameterSet) return;
    setFailure(null);
    try {
      // The service may still be saying which days a preset means.
      await state.settle();
      await api.saveParameterSet(code, { name, values: state.getValues(), share });
      setNaming(false);
      await reload();
    } catch (error) {
      setFailure(asReportError(error).message);
    }
  };
  const forget = async (set: ParameterSetDto) => {
    if (!api.deleteParameterSet) return;
    setFailure(null);
    try {
      await api.deleteParameterSet(code, set.id);
      await reload();
    } catch (error) {
      setFailure(asReportError(error).message);
    }
  };

  if (last === null && sets.length === 0 && !mayWrite) return null;
  const chip =
    "inline-flex h-9 max-w-full items-center gap-1.5 rounded-full border bg-card px-3 text-sm outline-none hover:bg-(--surface-hover) focus-visible:shadow-(--focus-shadow) md:h-7 md:text-xs";
  return (
    <fieldset
      data-slot="report-saved-sets"
      aria-label={labels.savedSets}
      className="flex min-w-0 flex-wrap gap-1.5"
    >
      {last ? (
        <button type="button" className={chip} onClick={() => state.apply(last.values)}>
          <HistoryIcon aria-hidden className="size-3.5 text-muted-foreground" />
          {labels.lastRun}
        </button>
      ) : null}
      {sets.map((set) => (
        <span key={set.id} className={cn(chip, "gap-0 p-0")}>
          <button
            type="button"
            className="flex h-full min-w-0 items-center gap-1.5 rounded-full px-3 outline-none focus-visible:shadow-(--focus-shadow)"
            title={set.isMine ? set.name : labels.setOwner(set.ownerName ?? "")}
            onClick={() => state.apply(set.values)}
          >
            <span className="truncate">{set.name}</span>
            {set.isShared ? (
              <Badge variant="info" size="sm">
                {labels.sharedSet}
              </Badge>
            ) : null}
          </button>
          {set.isMine && api.deleteParameterSet ? (
            <button
              type="button"
              aria-label={labels.deleteSet(set.name)}
              className="-ml-1 grid h-full w-8 place-items-center rounded-r-full text-muted-foreground outline-none hover:text-foreground focus-visible:shadow-(--focus-shadow) md:w-6"
              onClick={() => void forget(set)}
            >
              <XIcon aria-hidden className="size-3.5" />
            </button>
          ) : null}
        </span>
      ))}
      {mayWrite ? (
        <button
          type="button"
          className={cn(chip, "border-dashed text-muted-foreground")}
          // As before a run: what is saved is what the fields show.
          onClick={(event) => {
            if (finishTyped(event.currentTarget.form)) setNaming(true);
          }}
        >
          <PlusIcon aria-hidden className="size-3.5" />
          {labels.saveSet}
        </button>
      ) : null}
      {failure ? <p className="w-full text-(--status-danger-fg) text-xs">{failure}</p> : null}
      <SaveSetDialog
        open={naming}
        onOpenChange={setNaming}
        mayShare={mayShare}
        labels={labels}
        onSave={save}
      />
    </fieldset>
  );
}

function SaveSetDialog({
  open,
  onOpenChange,
  mayShare,
  labels,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mayShare: boolean;
  labels: ReportFormLabels;
  onSave: (name: string, share: boolean) => Promise<void>;
}) {
  const [name, setName] = useState("");
  const [share, setShare] = useState(false);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (open) {
      setName("");
      setShare(false);
    }
  }, [open]);
  const submit = async () => {
    if (name.trim() === "") return;
    setSaving(true);
    try {
      await onSave(name.trim(), share);
    } finally {
      setSaving(false);
    }
  };
  return (
    <WindowDialog variant="brand" size="sm" open={open} onOpenChange={onOpenChange} busy={saving}>
      <WindowDialogForm
        onSubmit={(event) => {
          event.preventDefault();
          // The window stands in the form of the parameters, whose own submit runs the report.
          event.stopPropagation();
          void submit();
        }}
      >
        <WindowDialogHeader icon={BookmarkPlusIcon} title={labels.saveSet.replace(/…$/, "")} />
        <WindowDialogBody className="grid content-start gap-(--form-gap)">
          <div className="grid gap-(--field-gap)">
            <Label htmlFor="report-set-name">{labels.setName}</Label>
            <Input
              id="report-set-name"
              value={name}
              autoFocus
              onChange={(event) => setName(event.target.value)}
            />
          </div>
          {mayShare ? (
            <div className="grid gap-(--field-gap)">
              <div className="flex items-center justify-between gap-3">
                <Label htmlFor="report-set-share">{labels.shareSet}</Label>
                <Switch
                  id="report-set-share"
                  aria-describedby="report-set-share-hint"
                  checked={share}
                  onCheckedChange={setShare}
                />
              </div>
              <p id="report-set-share-hint" className="text-muted-foreground text-xs">
                {labels.shareSetHint}
              </p>
            </div>
          ) : null}
        </WindowDialogBody>
        <WindowDialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            {labels.cancel}
          </Button>
          <Button type="submit" disabled={name.trim() === ""} loading={saving}>
            {labels.saveSetConfirm}
          </Button>
        </WindowDialogFooter>
      </WindowDialogForm>
    </WindowDialog>
  );
}
