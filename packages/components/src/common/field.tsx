import {
  type CSSProperties,
  cloneElement,
  isValidElement,
  type ReactElement,
  type ReactNode,
  type Ref,
  useContext,
  useId,
  useLayoutEffect,
  useRef,
} from "react";
import {
  type FormLabels,
  FormLayoutContext,
  FormSectionContext,
  type FormSpan,
  FormViewContext,
  spanVariables,
} from "../lib/form-layout";
import { cn } from "../lib/utils";
import { Label } from "../ui/label";

/*
 * A labelled form control. On its own it is a label, the control and a hint
 * or error under one another; inside a FormSection or FormGroup
 * (common/form-layout) it is a cell of the form's grid, which decides where
 * the label sits and how many columns the field takes (styles/form.css).
 *
 * A control that is the only child gets the label, the error and the hint by
 * itself: no `htmlFor`, `id`, `aria-invalid` to write.
 *
 *   <Field label="Ada no" required error={errors.ada}>
 *     <Input value={ada} onChange={…} />
 *   </Field>
 */

type FieldPlacement = {
  /** Columns the field takes in a form grid; `"full"` is the whole row. */
  span?: FormSpan;
  /** A short value (a year, a number): on phones two short fields share a row. */
  short?: boolean;
  /** Marks the label and counts the field among the required ones. */
  required?: boolean;
  /** Whether the field has a value (`isFilled(value)`), for the form's progress. */
  filled?: boolean;
  error?: string;
  hint?: ReactNode;
  className?: string;
};

/** Anything that can take the label's id: a component or a native control, not a plain `<div>`. */
function isControl(node: ReactNode): node is ReactElement<Record<string, unknown>> {
  if (!isValidElement(node)) return false;
  const { type } = node;
  return typeof type === "string"
    ? type === "input" || type === "textarea" || type === "select"
    : typeof type === "function" || typeof type === "object";
}

/** Gives an only-child control its id, its description and its invalid state, unless it sets them. */
function wire(
  children: ReactNode,
  htmlFor: string | undefined,
  auto: string,
  message?: string,
  error?: string,
) {
  if (!isControl(children)) return { control: children, controlId: htmlFor };
  const { props } = children;
  const ownId = typeof props.id === "string" ? props.id : undefined;
  const controlId = htmlFor ?? ownId ?? `${auto}-control`;
  const control = cloneElement(children, {
    // A given htmlFor may name something deeper down: only an id of ours goes on the control.
    ...(ownId === undefined && htmlFor === undefined ? { id: controlId } : null),
    ...(message && props["aria-describedby"] === undefined ? { "aria-describedby": message } : null),
    ...(error && props["aria-invalid"] === undefined ? { "aria-invalid": true } : null),
  });
  return { control, controlId };
}

/** The title of the group or record around a field, as the page shows it. */
function groupOf(field: HTMLElement): string | undefined {
  const group = field.parentElement?.closest('[data-slot="form-rows-row"], [data-slot="form-group"]');
  const title =
    group?.getAttribute("aria-label") ??
    group?.querySelector('[data-slot="form-group-title"]')?.textContent?.trim();
  return title || undefined;
}

/** Tells the form around a field about it, so the section menu, the search and the error count know it. */
function useFieldReport({
  id,
  required,
  filled,
  error,
  label,
  labelHidden = false,
}: {
  id: string;
  label: ReactNode;
  labelHidden?: boolean;
  required: boolean;
  filled: boolean | undefined;
  error: string | undefined;
}) {
  const form = useContext(FormLayoutContext);
  const section = useContext(FormSectionContext);
  const root = useRef<HTMLDivElement>(null);
  const text = useRef<HTMLSpanElement>(null);

  // The label is a node, so only the page knows its text.
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new label is new text on the page.
  useLayoutEffect(() => {
    const element = root.current;
    // A dialog opened from the form is a React child of it, not a part of it.
    if (!form || !element || !form.contains(element)) return;
    form.index.putField({
      id,
      label: text.current?.textContent?.trim() ?? "",
      labelHidden,
      section,
      group: groupOf(element),
      required,
      filled,
      error: error || undefined,
      element,
    });
  }, [form, id, section, required, filled, error, labelHidden, typeof label === "string" ? label : null]);
  const index = form?.index;
  useLayoutEffect(() => () => index?.dropField(id), [index, id]);
  return { root, text };
}

// The label's size follows the form: smaller where it is packed.
function labelClass(view: { density: string; variant: string } | null): string {
  if (!view) return "font-medium text-sm leading-snug";
  if (view.variant === "ruled") return "font-normal text-muted-foreground text-xs leading-snug";
  return cn("font-medium leading-snug", view.density === "compact" ? "text-xs" : "text-sm");
}

/**
 * The asterisk of a required value, for a name that is no label of a `Field`: the title of a tab, the header of a column.
 * It stands right after the text, in the same element.
 */
export function RequiredMark({
  label = "zorunlu",
}: {
  /** What a screen reader hears for the asterisk. */
  label?: string;
}) {
  return (
    <>
      <span aria-hidden className="text-destructive">
        {" *"}
      </span>
      <span className="sr-only"> {label}</span>
    </>
  );
}

function LabelText({
  children,
  required,
  requiredLabel,
  textRef,
}: {
  children: ReactNode;
  required: boolean;
  requiredLabel: string;
  textRef: Ref<HTMLSpanElement>;
}) {
  return (
    <span>
      <span ref={textRef} data-slot="field-label-text">
        {children}
      </span>
      {required ? <RequiredMark label={requiredLabel} /> : null}
    </span>
  );
}

function FieldMessage({ id, error, hint }: { id: string; error?: string; hint?: ReactNode }) {
  if (error) {
    return (
      <p id={id} role="alert" data-slot="field-message" className="text-destructive text-xs">
        {error}
      </p>
    );
  }
  if (!hint) return null;
  return (
    <p id={id} data-slot="field-message" className="text-muted-foreground text-xs">
      {hint}
    </p>
  );
}

/** A labelled form control with an optional hint or error below it. */
export function Field({
  label,
  htmlFor,
  error,
  hint,
  action,
  span = 1,
  short = false,
  required = false,
  filled,
  labels,
  labelHidden = false,
  group = false,
  grows = false,
  requiredLabel = "zorunlu",
  children,
  className,
}: FieldPlacement & {
  label: ReactNode;
  /** The control's id. Not needed when the control is the only child. */
  htmlFor?: string;
  /** At the end of the label's row: a help button, a link. */
  action?: ReactNode;
  /** `"top"` puts this label above its control in a form whose labels are beside them. */
  labels?: Extract<FormLabels, "top">;
  /** Only screen readers hear the label: the control fills a part that a title names already, such as a tab. */
  labelHidden?: boolean;
  /** Several controls under one label (radio buttons, en × boy): the label names the group. */
  group?: boolean;
  /**
   * Takes the height that is left in a flex column, and its control with it: the statement in a window that can be pulled
   * larger. The control says how high it is at least (`rows`) and has no most (`max-h-none`).
   */
  grows?: boolean;
  /** What a screen reader hears for the asterisk. */
  requiredLabel?: string;
  children: ReactNode;
}) {
  const auto = useId();
  const view = useContext(FormViewContext);
  const { root, text } = useFieldReport({ id: auto, label, labelHidden, required, filled, error });
  const message = `${auto}-message`;
  const labelId = `${auto}-label`;
  const described = error || hint ? message : undefined;

  const { control, controlId } = group
    ? { control: children, controlId: undefined }
    : wire(children, htmlFor, auto, described, error);
  const name = (
    <LabelText required={required} requiredLabel={requiredLabel} textRef={text}>
      {label}
    </LabelText>
  );
  return (
    // biome-ignore lint/a11y/useAriaPropsSupportedByRole: the name and description come with role="group".
    <div
      ref={root}
      data-slot="field"
      data-short={short || undefined}
      data-labels={labelHidden ? "top" : labels}
      data-invalid={error ? "" : undefined}
      data-required={required ? "" : undefined}
      data-grows={grows ? "" : undefined}
      role={group ? "group" : undefined}
      aria-labelledby={group ? labelId : undefined}
      aria-describedby={group ? described : undefined}
      style={view ? (spanVariables(span, view.columns) as CSSProperties) : undefined}
      // A hidden label stays in its field, so it never makes the page longer.
      className={cn(labelHidden && "relative", className) || undefined}
    >
      <div data-slot="field-label" className={labelHidden ? "sr-only" : undefined}>
        {group ? (
          <span id={labelId} className={cn("select-none leading-none", labelClass(view))}>
            {name}
          </span>
        ) : (
          <Label htmlFor={controlId} className={labelClass(view)}>
            {name}
          </Label>
        )}
        {action ? <span data-slot="field-action">{action}</span> : null}
      </div>
      <div data-slot="field-control">{control}</div>
      <FieldMessage id={message} error={error} hint={hint} />
    </div>
  );
}

/** A check box or switch with its label beside it, as a cell of the form: "Asansör var". */
export function CheckField({
  label,
  htmlFor,
  error,
  hint,
  action,
  span = 1,
  short = false,
  required = false,
  filled,
  requiredLabel = "zorunlu",
  children,
  className,
}: FieldPlacement & {
  label: ReactNode;
  /** The control's id. Not needed when the control is the only child. */
  htmlFor?: string;
  /** After the label, outside it, so a click on it does not check the box: a help button, a link. */
  action?: ReactNode;
  /** What a screen reader hears for the asterisk. */
  requiredLabel?: string;
  /** The `Checkbox` or `Switch`. */
  children: ReactNode;
}) {
  const auto = useId();
  const view = useContext(FormViewContext);
  const { root, text } = useFieldReport({ id: auto, label, required, filled, error });
  const message = `${auto}-message`;
  const described = error || hint ? message : undefined;
  const { control, controlId } = wire(children, htmlFor, auto, described, error);
  return (
    <div
      ref={root}
      data-slot="field"
      data-check=""
      data-short={short || undefined}
      data-invalid={error ? "" : undefined}
      style={view ? (spanVariables(span, view.columns) as CSSProperties) : undefined}
      className={className}
    >
      <div data-slot="field-control">
        {control}
        <Label
          htmlFor={controlId}
          className={cn("font-normal leading-snug", view?.density === "compact" ? "text-xs" : "text-sm")}
        >
          <LabelText required={required} requiredLabel={requiredLabel} textRef={text}>
            {label}
          </LabelText>
        </Label>
        {action ? <span data-slot="field-action">{action}</span> : null}
      </div>
      <FieldMessage id={message} error={error} hint={hint} />
    </div>
  );
}

/** What is wrong with the whole form. After a submit it comes into view, unless a field has an error. */
export function FormError({ message }: { message?: string }) {
  const form = useContext(FormLayoutContext);
  const section = useContext(FormSectionContext);
  const root = useRef<HTMLParagraphElement>(null);
  useLayoutEffect(() => {
    const element = root.current;
    if (!message || !form || !element || !form.contains(element)) return;
    return form.index.putMessage({ section, element });
  }, [form, section, message]);
  if (!message) return null;
  return (
    <p
      ref={root}
      data-slot="form-error"
      role="alert"
      className="rounded-md border border-destructive/30 bg-destructive/8 px-3 py-2 text-sm text-destructive"
    >
      {message}
    </p>
  );
}
