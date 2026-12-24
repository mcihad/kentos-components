import {
  Children,
  type ComponentProps,
  Fragment,
  isValidElement,
  type ReactElement,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";
import { FormLayoutContext } from "../lib/form-layout";
import { useFormState } from "../lib/form-state";
import { cn } from "../lib/utils";
import { Button } from "../ui/button";
import { Progress } from "../ui/progress";
import { FormError } from "./field";
import { Step, Stepper } from "./stepper";

/*
 * A multi-step form on top of Stepper: one WizardStep at a time, "Geri" and
 * "İleri" below, the last step's button sends. A step's `validate` runs
 * before the wizard moves on (sync or async) and blocks it with a message;
 * the focus then goes to the first field of the step with an error.
 *
 *   <Wizard value={step} onValueChange={setStep} onComplete={submit}>
 *     <WizardStep title="Başvuran" validate={() => (name ? undefined : "Adınızı yazın.")}>…</WizardStep>
 *     <WizardStep title="İşyeri">…</WizardStep>
 *     <WizardStep title="Onay">…</WizardStep>
 *   </Wizard>
 *
 * Only the current step is mounted: keep field values in state.
 */

/**
 * What `validate` and `onComplete` return: a message blocks the step and is
 * shown under the form, `false` blocks it silently (the fields show their own
 * errors), anything else lets it through.
 */
// biome-ignore lint/suspicious/noConfusingVoidType: a callback that returns nothing passes
export type WizardCheck = string | boolean | null | undefined | void;

/** A step's `validate` / the wizard's `onComplete`: sync or async. */
export type WizardCheckFn = () => WizardCheck | Promise<WizardCheck>;

/** The settled result of a check: did it pass and, if not, what to tell the user. */
export type WizardOutcome = { ok: true } | { ok: false; message?: string };

/** Keeps a step index inside `0 … count - 1` (0 when there are no steps). */
export function clampStep(index: number, count: number): number {
  if (count <= 0 || !Number.isFinite(index)) return 0;
  return Math.min(count - 1, Math.max(0, Math.trunc(index)));
}

/** Where a wizard at step `current` of `count` can go. */
export type WizardNav = {
  /** The step, clamped into range. */
  current: number;
  first: boolean;
  last: boolean;
  /** Step "Geri" goes to; null on the first step. */
  back: number | null;
  /** Step "İleri" goes to; null on the last step (it completes instead). */
  next: number | null;
  /** 0–100, with the current step counted: step 2 of 4 is 50. */
  progress: number;
};

/** The navigation rules of a wizard: first and last step, back, next and progress. */
export function wizardNav(current: number, count: number): WizardNav {
  const at = clampStep(current, count);
  const first = at === 0;
  const last = at >= count - 1;
  return {
    current: at,
    first,
    last,
    back: first ? null : at - 1,
    next: last ? null : at + 1,
    progress: count <= 0 ? 0 : ((at + 1) / count) * 100,
  };
}

/**
 * Whether the stepper may jump to `target`: only back to a step already
 * passed. Going forward always goes through "İleri", which validates.
 */
export function canJumpTo(target: number, current: number, count: number): boolean {
  const at = clampStep(current, count);
  return Number.isInteger(target) && target >= 0 && target < at;
}

/** Turns what a check returned into pass or block: a non-empty string is the message, `false` blocks silently. */
export function settleCheck(result: WizardCheck): WizardOutcome {
  if (typeof result === "string" && result.trim() !== "") return { ok: false, message: result };
  if (result === false) return { ok: false };
  return { ok: true };
}

/**
 * Runs a check. A sync check settles at once (no pending state to flash); an
 * async one returns a promise. A throw or rejection blocks with `failedMessage`.
 */
export function runCheck(
  check: WizardCheckFn | undefined,
  failedMessage: string,
): WizardOutcome | Promise<WizardOutcome> {
  if (!check) return { ok: true };
  try {
    const result = check();
    if (result instanceof Promise) {
      return result.then(settleCheck, () => ({ ok: false, message: failedMessage }) as const);
    }
    return settleCheck(result);
  } catch {
    return { ok: false, message: failedMessage };
  }
}

type WizardStepProps = Omit<ComponentProps<"div">, "title"> & {
  /** Shown in the stepper and as the step's heading. */
  title: ReactNode;
  /** One line under the heading. */
  description?: ReactNode;
  /** Runs before "İleri" (and "Gönder" on the last step); see `WizardCheck`. */
  validate?: WizardCheckFn;
};

/** One step of a Wizard: its title, optional validation and the fields. */
export function WizardStep({
  title: _title,
  description: _description,
  validate: _validate,
  className,
  children,
  ...props
}: WizardStepProps) {
  // The Wizard reads title, description and validate from this element.
  return (
    <div data-slot="wizard-step" className={cn("grid gap-(--form-gap)", className)} {...props}>
      {children}
    </div>
  );
}

/**
 * A multi-step form: the stepper (a compact "Adım 2 / 4" header with a
 * progress bar on phones), the current step, and Geri / İleri buttons.
 * Phone buttons stick to the bottom of the scrolling area; set
 * `--wizard-bottom` on the wizard if that area ends above the screen edge.
 */
export function Wizard({
  value,
  defaultValue = 0,
  onValueChange,
  onComplete,
  completeLabel = "Gönder",
  nextLabel = "İleri",
  backLabel = "Geri",
  label = "Adımlar",
  progressLabel = (step, total) => `Adım ${step} / ${total}`,
  failedMessage = "Adım doğrulanamadı. Yeniden deneyin.",
  completeFailedMessage = "Gönderilemedi. Yeniden deneyin.",
  focusErrors = true,
  onChange,
  onInput,
  className,
  ref,
  children,
  ...props
}: Omit<ComponentProps<"form">, "onSubmit" | "defaultValue" | "children"> & {
  /** Index of the current step (controlled). */
  value?: number;
  /** Step to start on when uncontrolled. */
  defaultValue?: number;
  onValueChange?: (step: number) => void;
  /** Runs when the last step passes its validation; same results as `validate`. */
  onComplete?: WizardCheckFn;
  /** Text of the last step's button. */
  completeLabel?: string;
  nextLabel?: string;
  backLabel?: string;
  /** Accessible name of the stepper. */
  label?: string;
  /** The phone header's "Adım 2 / 4" (`step` counts from 1). */
  progressLabel?: (step: number, total: number) => string;
  /** Shown when a `validate` throws or rejects. */
  failedMessage?: string;
  /** Shown when `onComplete` throws or rejects. */
  completeFailedMessage?: string;
  /** Goes to the first error of a step that did not pass (default true). */
  focusErrors?: boolean;
  children: ReactNode;
}) {
  const steps = Children.toArray(children).filter(isValidElement) as ReactElement<WizardStepProps>[];
  const count = steps.length;
  const [inner, setInner] = useState(defaultValue);
  const nav = wizardNav(value ?? inner, count);
  const { current } = nav;
  const step = steps[current]?.props;
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<{ message?: string } | null>(null);
  // Bumped when the step changes or the wizard unmounts: a check that comes
  // back later is stale and must not act.
  const run = useRef(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const shown = useRef(current);
  const root = useRef<HTMLFormElement | null>(null);
  const form = useFormState(root, { focusErrors });
  const { index } = form.state;

  useEffect(() => {
    // Moving to a step moves focus to its heading (a screen reader reads
    // it; the next Tab lands in the step's first field).
    if (shown.current !== current) {
      shown.current = current;
      heading.current?.focus();
    }
  }, [current]);

  useEffect(
    () => () => {
      run.current += 1;
    },
    [],
  );

  useEffect(() => {
    // The message goes with the last wrong field: a value that comes from a
    // picker or from the application sends no event to the form.
    if (!problem) return;
    index.flush();
    if (!index.read().errors.length) return;
    return index.subscribe(() => {
      if (!index.read().errors.length) setProblem(null);
    });
  }, [problem, index]);

  function goTo(target: number) {
    const to = clampStep(target, count);
    run.current += 1;
    setBusy(false);
    setProblem(null);
    // The step begins at its heading, also when a field of it has an error already.
    form.typed();
    if (value === undefined) setInner(to);
    if (to !== current) onValueChange?.(to);
  }

  async function advance() {
    if (busy) return;
    const id = ++run.current;
    setProblem(null);
    form.submitted();
    const checks: [WizardCheckFn | undefined, string][] = [[step?.validate, failedMessage]];
    if (nav.last) checks.push([onComplete, completeFailedMessage]);
    for (const [check, failed] of checks) {
      let outcome = runCheck(check, failed);
      if (outcome instanceof Promise) {
        setBusy(true);
        outcome = await outcome;
      }
      if (id !== run.current) return;
      if (!outcome.ok) {
        setBusy(false);
        setProblem({ message: outcome.message });
        return;
      }
    }
    setBusy(false);
    if (nav.next !== null) goTo(nav.next);
  }

  return (
    <FormLayoutContext.Provider value={form.state}>
      <form
        ref={(element) => {
          root.current = element;
          if (typeof ref === "function") return ref(element);
          if (ref) ref.current = element;
        }}
        noValidate
        data-slot="wizard"
        data-form={form.id}
        data-step={current}
        aria-busy={busy || undefined}
        onSubmit={(event) => {
          event.preventDefault();
          void advance();
        }}
        onChange={(event) => {
          // Editing a field retires the message about the old value.
          if (problem) setProblem(null);
          onChange?.(event);
        }}
        onInput={(event) => {
          form.typed();
          onInput?.(event);
        }}
        className={cn("flex min-w-0 flex-col gap-(--section-gap)", className)}
        {...props}
      >
        <div data-slot="wizard-header" className="grid gap-2 md:gap-(--section-gap)">
          {/* Desktop: the full stepper; passed steps go back on click. */}
          <Stepper current={current} label={label} className="max-md:hidden">
            {steps.map((s, i) => (
              <Step
                key={s.key ?? i}
                title={s.props.title}
                // While a message blocks the step, it shows as failed; it stays the current step.
                state={i === current && problem ? "error" : undefined}
                aria-current={i === current ? "step" : undefined}
                onClick={canJumpTo(i, current, count) && !busy ? () => goTo(i) : undefined}
              />
            ))}
          </Stepper>
          <p data-slot="wizard-progress-label" className="tabular text-muted-foreground text-sm md:hidden">
            {progressLabel(current + 1, count)}
          </p>
          <h2
            ref={heading}
            tabIndex={-1}
            data-slot="wizard-heading"
            className="scroll-mt-4 font-semibold text-lg text-strong leading-snug outline-none"
          >
            {step?.title}
          </h2>
          <Progress aria-hidden value={nav.progress} data-slot="wizard-progress" className="h-1 md:hidden" />
        </div>
        <div data-slot="wizard-body" className="grid gap-(--section-gap)">
          {step?.description ? (
            <p className="-mt-2 text-muted-foreground text-sm">{step.description}</p>
          ) : null}
          <Fragment key={current}>{steps[current]}</Fragment>
        </div>
        <div
          data-slot="wizard-footer"
          className={cn(
            // Phones: stuck to the bottom of the scrolling area, clear of the bottom
            // bar (--shell-bottom) and the home indicator.
            "sticky bottom-[var(--wizard-bottom,var(--shell-bottom,0px))] z-10 grid gap-3 border-t bg-background pt-3 pb-[max(0.75rem,var(--page-safe-bottom,env(safe-area-inset-bottom)))]",
            "md:static md:border-0 md:bg-transparent md:p-0",
          )}
        >
          <FormError message={problem?.message} />
          <div className="grid grid-cols-2 gap-3 md:flex md:justify-end">
            {nav.back !== null ? (
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => goTo(nav.back as number)}
              >
                {backLabel}
              </Button>
            ) : null}
            <Button type="submit" loading={busy} className={cn(nav.first && "col-span-2 md:col-span-1")}>
              {nav.last ? completeLabel : nextLabel}
            </Button>
          </div>
        </div>
      </form>
    </FormLayoutContext.Provider>
  );
}
