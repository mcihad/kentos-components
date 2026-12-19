import { ChevronLeftIcon, ChevronRightIcon, CircleAlertIcon, ListIcon } from "lucide-react";
import {
  type ComponentProps,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  createFormIndex,
  defaultFormView,
  type FormColumns,
  type FormDensity,
  type FormIndex,
  type FormLabels,
  FormLayoutContext,
  type FormLayoutState,
  FormSectionContext,
  type FormVariant,
  type FormView,
  FormViewContext,
  fieldPlace,
  sectionNeighbours,
  useFormLayout,
} from "../lib/form-layout";
import { cn } from "../lib/utils";
import { Button } from "../ui/button";
import { Drawer, DrawerBody, DrawerContent, DrawerHeader, DrawerTitle, DrawerTrigger } from "./drawer";
import { FormNav, FormSectionState } from "./form-nav";

/*
 * Forms from five fields to five hundred. A FormLayout chooses once how the
 * form looks; FormSections group its Fields, and a FormActions bar holds
 * "Kaydet". Columns follow the form's own width, so the same form works on a
 * page, in a drawer and on a phone (one column).
 *
 *   <FormLayout columns={3} variant="card" nav onSubmit={save}>
 *     <FormErrorSummary />
 *     <FormSection title="Taşınmaz" description="Tapudaki bilgiler">
 *       <Field label="Ada" required short error={errors.ada}><Input …/></Field>
 *       <Field label="Parsel" required short><Input …/></Field>
 *       <Field label="Adres" span="full"><Textarea …/></Field>
 *     </FormSection>
 *     <FormActions><Button type="submit">Kaydet</Button></FormActions>
 *   </FormLayout>
 *
 * Looks: `labels` top, start or end; `density` compact to roomy; `variant`
 * plain, card or ruled (the cells of a printed form). Long forms: `nav` adds
 * the section menu with a field search, `flow="paged"` shows one section at a
 * time, sections can be `collapsible`, and `enterKey="next"` lets people type
 * through a form without touching the mouse.
 */

const calm = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The element that scrolls this one; null when the page does. */
function scrollerOf(element: HTMLElement): HTMLElement | null {
  for (let at = element.parentElement; at; at = at.parentElement) {
    const { overflowY } = getComputedStyle(at);
    if ((overflowY === "auto" || overflowY === "scroll") && at.scrollHeight > at.clientHeight) return at;
  }
  return null;
}

/** Scrolls to an element: gliding when it is near, at once when it is a long way off. */
function scrollTo(element: HTMLElement, block: ScrollLogicalPosition) {
  const { top, bottom } = element.getBoundingClientRect();
  const far = Math.max(-bottom, top - innerHeight) > innerHeight * 1.5;
  element.scrollIntoView({ block, behavior: far || calm() ? "auto" : "smooth" });
}

const focusable =
  'input:not([type="hidden"]), textarea, select, button, [tabindex]:not([tabindex="-1"]), [contenteditable="true"]';

function usable(element: HTMLElement): boolean {
  if ((element as HTMLInputElement).disabled || element.tabIndex < 0) return false;
  return typeof element.checkVisibility === "function"
    ? element.checkVisibility({ visibilityProperty: true })
    : element.getClientRects().length > 0;
}

/** The controls of one field that are filled in: its inputs, or its one button (a picker, a check box). */
function controlsOf(field: HTMLElement): HTMLElement[] {
  const all = [...field.querySelectorAll<HTMLElement>(focusable)].filter(usable);
  let radio = false;
  const typed = all.filter((el) => {
    if (!el.matches("input, textarea, select")) return false;
    if ((el as HTMLInputElement).type !== "radio") return true;
    // A radio group is one stop.
    if (radio) return false;
    radio = true;
    return true;
  });
  if (typed.length) return typed;
  const chosen = all.find((el) => el.getAttribute("aria-checked") === "true");
  return chosen ? [chosen] : all.slice(0, 1);
}

/** The next (or previous) control to fill in after `from`; null at the end. */
function neighbourControl(form: HTMLElement, from: HTMLElement, back: boolean): HTMLElement | null {
  const order = [
    ...new Set(
      [...form.querySelectorAll<HTMLElement>('[data-slot="field"]')].flatMap((field) => controlsOf(field)),
    ),
  ];
  let at = order.indexOf(from);
  // From a control that is not a stop itself (the second box of a radio group).
  if (at < 0) {
    const field = from.closest('[data-slot="field"]');
    at = order.findIndex((el) => field?.contains(el));
    if (at < 0) return null;
  }
  return order[at + (back ? -1 : 1)] ?? null;
}

/** Follows the section on screen while the form scrolls. */
function useSectionSpy(
  root: RefObject<HTMLElement | null>,
  index: FormIndex,
  on: boolean,
  pinned: RefObject<boolean>,
) {
  useEffect(() => {
    if (!on) return;
    let frame = 0;
    const look = () => {
      frame = 0;
      const form = root.current;
      const { sections } = index.read();
      const last = sections.at(-1);
      if (!form || !last || pinned.current) return;
      const scroller = scrollerOf(form);
      const box = scroller?.getBoundingClientRect() ?? { top: 0, height: innerHeight };
      const el = scroller ?? document.documentElement;
      // At the very end short last sections never reach the line.
      const ended = el.scrollTop > 0 && el.scrollHeight - el.scrollTop - el.clientHeight < 2;
      const bottom = form.getBoundingClientRect().bottom;
      if (ended && bottom <= box.top + box.height + 2) {
        index.setActive(last.id);
        return;
      }
      const line = box.top + box.height * 0.3;
      let current = sections[0]?.id ?? null;
      for (const s of sections) {
        if (s.element && s.element.getBoundingClientRect().top <= line) current = s.id;
      }
      index.setActive(current);
    };
    const soon = () => {
      frame ||= requestAnimationFrame(look);
    };
    // The person scrolls: a section chosen from the menu no longer holds the mark.
    const release = () => {
      pinned.current = false;
    };
    const stop = index.subscribe(soon);
    document.addEventListener("scroll", soon, { capture: true, passive: true });
    for (const type of ["wheel", "touchmove", "keydown"]) {
      document.addEventListener(type, release, { capture: true, passive: true });
    }
    soon();
    return () => {
      cancelAnimationFrame(frame);
      stop();
      document.removeEventListener("scroll", soon, { capture: true });
      for (const type of ["wheel", "touchmove", "keydown"]) {
        document.removeEventListener(type, release, { capture: true });
      }
    };
  }, [root, index, on, pinned]);
}

function useView(over: Partial<FormView>): FormView {
  const around = useContext(FormViewContext) ?? defaultFormView;
  const columns = over.columns ?? around.columns;
  const labels = over.labels ?? around.labels;
  const density = over.density ?? around.density;
  const variant = over.variant ?? around.variant;
  return useMemo(() => ({ columns, labels, density, variant }), [columns, labels, density, variant]);
}

// Space between sections: the user's density (--section-gap), scaled by the form's own.
const sectionGap: Record<FormVariant, Record<FormDensity, string>> = {
  plain: {
    compact: "gap-[calc(var(--section-gap)*1.5)]",
    standard: "gap-[calc(var(--section-gap)*2)]",
    roomy: "gap-[calc(var(--section-gap)*3)]",
  },
  card: {
    compact: "gap-[calc(var(--section-gap)*0.75)]",
    standard: "gap-(--section-gap)",
    roomy: "gap-[calc(var(--section-gap)*1.5)]",
  },
  ruled: {
    compact: "gap-[calc(var(--section-gap)*0.75)]",
    standard: "gap-(--section-gap)",
    roomy: "gap-[calc(var(--section-gap)*1.5)]",
  },
};

/** A form: its columns, labels, spacing and surface, chosen once for every section inside. */
export function FormLayout({
  columns = defaultFormView.columns,
  labels = defaultFormView.labels,
  density = defaultFormView.density,
  variant = defaultFormView.variant,
  labelWidth,
  nav = false,
  navLabel = "Form bölümleri",
  flow = "scroll",
  section,
  onSectionChange,
  enterKey = "submit",
  focusErrors = true,
  className,
  style,
  children,
  onSubmit,
  onInput,
  onKeyDown,
  ...props
}: ComponentProps<"form"> & {
  /** Most columns side by side (default 2); fewer where the form is narrow, one on phones. */
  columns?: FormColumns;
  /** Labels above the controls (default), before them, or before them and aligned to them. */
  labels?: FormLabels;
  density?: FormDensity;
  variant?: FormVariant;
  /** Width of the labels beside the controls (default `"10rem"`). */
  labelWidth?: string;
  /** The section menu and field search: beside the form, or in FormActions where there is no room. */
  nav?: boolean;
  /** Accessible name of the section menu. */
  navLabel?: string;
  /** `"paged"` shows one section at a time, with previous and next. */
  flow?: "scroll" | "paged";
  /** The section shown page by page (controlled). */
  section?: string;
  onSectionChange?: (section: string) => void;
  /** `"next"`: Enter goes to the next field, Shift+Enter back, for people who type in forms all day. */
  enterKey?: "submit" | "next";
  /** Goes to the first error after a submit (default true). */
  focusErrors?: boolean;
}) {
  const root = useRef<HTMLFormElement>(null);
  const formId = useId();
  const [index] = useState(createFormIndex);
  const listeners = useRef(new Map<string, Set<() => void>>());
  const pinned = useRef(false);
  const checking = useRef(false);
  const lastField = useRef<Element | null>(null);
  const changed = useRef(onSectionChange);
  changed.current = onSectionChange;
  const paged = flow === "paged";

  const state = useMemo<FormLayoutState>(() => {
    const reveal = (id: string) => {
      for (const listener of listeners.current.get(id) ?? []) listener();
    };
    const show = (id: string) => {
      if (flow !== "paged") return;
      index.setActive(id);
      changed.current?.(id);
    };
    return {
      index,
      flow,
      // Asked while the page is being built, before the form's own ref is set.
      contains: (element) =>
        element.closest<HTMLElement>('[data-slot="form-layout"]')?.dataset.form === formId,
      lastField: () => lastField.current,
      goToField: (id) => {
        const field = index.read().fields.find((f) => f.id === id);
        const element = field?.element;
        if (!field || !element) return;
        lastField.current = element;
        if (field.section !== null) {
          show(field.section);
          reveal(field.section);
          pinned.current = true;
          index.setActive(field.section);
        }
        // After the section has opened.
        setTimeout(() => {
          scrollTo(element, "center");
          controlsOf(element)[0]?.focus({ preventScroll: true });
          element.removeAttribute("data-flash");
          requestAnimationFrame(() => element.setAttribute("data-flash", ""));
          setTimeout(() => element.removeAttribute("data-flash"), 1700);
        });
      },
      goToSection: (id) => {
        show(id);
        reveal(id);
        pinned.current = true;
        index.setActive(id);
        setTimeout(() => {
          const element = index.read().sections.find((s) => s.id === id)?.element;
          if (!element) return;
          scrollTo(element, "start");
          element.querySelector<HTMLElement>("[data-form-section-title]")?.focus({ preventScroll: true });
        });
      },
      onReveal: (id, listener) => {
        const set = listeners.current.get(id) ?? new Set();
        listeners.current.set(id, set);
        set.add(listener);
        return () => {
          set.delete(listener);
        };
      },
    };
  }, [index, flow, formId]);

  // Page by page: the first section until something else is chosen. After the
  // sections have reported (a parent's layout effect runs after theirs).
  useLayoutEffect(() => {
    if (!paged) return;
    index.flush();
    const { sections } = index.read();
    const wanted = section ?? index.readActive();
    index.setActive(sections.some((s) => s.id === wanted) ? (wanted ?? null) : (sections[0]?.id ?? null));
  }, [paged, section, index]);
  useSectionSpy(root, index, nav && !paged, pinned);

  useEffect(() => {
    const form = root.current;
    if (!form) return;
    const onFocus = ({ target }: FocusEvent) => {
      const field = target instanceof Element ? target.closest('[data-slot="field"]') : null;
      if (!field) return;
      lastField.current = field;
      // Already typing elsewhere: an error that comes late must not take the focus.
      checking.current = false;
    };
    form.addEventListener("focusin", onFocus);
    return () => form.removeEventListener("focusin", onFocus);
  }, []);

  // After a submit: to the first error, whether it is there at once or comes back from the server.
  useEffect(() => {
    if (!focusErrors) return;
    return index.subscribe(() => {
      const first = index.read().errors[0];
      if (!checking.current || !first) return;
      checking.current = false;
      state.goToField(first.id);
    });
  }, [focusErrors, index, state]);

  const view = useMemo(() => ({ columns, labels, density, variant }), [columns, labels, density, variant]);

  function typeThrough(event: KeyboardEvent<HTMLFormElement>) {
    onKeyDown?.(event);
    if (enterKey !== "next" || event.key !== "Enter") return;
    if (event.nativeEvent.isComposing || event.altKey || event.ctrlKey || event.metaKey) return;
    const { target } = event;
    if (!(target instanceof HTMLElement) || !target.closest('[data-slot="field"]')) return;
    // A check box swallows Enter itself; an open list, a picker button and a text area need it.
    const box = target.matches('[role="checkbox"], [role="radio"]');
    if (!box && (event.defaultPrevented || !(target instanceof HTMLInputElement))) return;
    if (target.getAttribute("aria-expanded") === "true") return;
    event.preventDefault();
    const next =
      neighbourControl(event.currentTarget, target, event.shiftKey) ??
      (event.shiftKey ? null : event.currentTarget.querySelector<HTMLElement>('button[type="submit"]'));
    next?.focus();
    if (next instanceof HTMLInputElement) next.select();
  }

  return (
    <FormLayoutContext.Provider value={state}>
      <FormViewContext.Provider value={view}>
        <form
          noValidate
          ref={root}
          data-slot="form-layout"
          data-form={formId}
          onSubmit={(event) => {
            onSubmit?.(event);
            checking.current = true;
            // Errors that were already there bring no news.
            setTimeout(() => {
              const first = index.read().errors[0];
              if (!focusErrors || !checking.current || !first) return;
              checking.current = false;
              state.goToField(first.id);
            });
          }}
          onInput={(event) => {
            checking.current = false;
            onInput?.(event);
          }}
          onKeyDown={typeThrough}
          style={{ ...(labelWidth ? ({ "--form-label-w": labelWidth } as CSSProperties) : null), ...style }}
          className={cn("@container/form w-full min-w-0", className)}
          {...props}
        >
          <div
            className={cn(nav && "@4xl/form:grid @4xl/form:grid-cols-[14rem_minmax(0,1fr)] @4xl/form:gap-8")}
          >
            {nav ? (
              <div data-slot="form-rail" className="hidden @4xl/form:block print:hidden">
                <FormNav
                  label={navLabel}
                  className="sticky top-[calc(var(--shell-top,0px)+1rem)] max-h-[calc(100dvh-var(--shell-top,0px)-2rem)]"
                />
              </div>
            ) : null}
            <div
              data-slot="form-main"
              data-nav={nav || undefined}
              className={cn("grid min-w-0 grid-cols-[minmax(0,1fr)]", sectionGap[variant][density])}
            >
              {children}
            </div>
          </div>
        </form>
      </FormViewContext.Provider>
    </FormLayoutContext.Provider>
  );
}

/** The grid the fields stand in. */
function FormGrid({ view, children }: { view: FormView; children: ReactNode }) {
  return (
    <div className="form-body">
      <div
        data-slot="form-grid"
        data-columns={view.columns}
        data-labels={view.labels}
        data-density={view.density}
        data-variant={view.variant}
        className="form-grid"
      >
        {children}
      </div>
    </div>
  );
}

/** Keeps a closed section in the page for the browser's own search, which opens it when it finds something. */
function useFoldedBody(open: boolean, onFound: () => void) {
  const body = useRef<HTMLDivElement>(null);
  const found = useRef(onFound);
  found.current = onFound;
  useLayoutEffect(() => {
    const element = body.current;
    if (!element) return;
    if (open) element.removeAttribute("hidden");
    else element.setAttribute("hidden", "until-found");
  }, [open]);
  useEffect(() => {
    const element = body.current;
    if (!element) return;
    const onMatch = () => found.current();
    element.addEventListener("beforematch", onMatch);
    return () => element.removeEventListener("beforematch", onMatch);
  }, []);
  return body;
}

// A section's counts as one string, so a section renders again only when its own change.
function useSectionCounts(id: string) {
  const form = useContext(FormLayoutContext);
  const key = useSyncExternalStore(
    form?.index.subscribe ?? (() => () => {}),
    () => {
      const s = form?.index.read().sections.find((x) => x.id === id);
      return s ? [s.errors, s.required, s.filled, s.complete ? 1 : 0].join(" ") : "";
    },
    () => "",
  );
  const [errors = 0, required = 0, filled = 0, complete = 0] = key ? key.split(" ").map(Number) : [];
  return { errors, required, filled, complete: complete === 1 };
}

function useIsShown(id: string): boolean {
  const form = useContext(FormLayoutContext);
  const active = useSyncExternalStore(
    form?.index.subscribe ?? (() => () => {}),
    () => form?.flow !== "paged" || form.index.readActive() === id,
    () => true,
  );
  return active;
}

/** A titled group of fields, in the form's section menu. Works without a FormLayout too (a dialog). */
export function FormSection({
  id,
  title,
  description,
  actions,
  heading = "top",
  collapsible = false,
  open,
  defaultOpen = true,
  onOpenChange,
  showState = true,
  columns,
  labels,
  className,
  children,
  ...props
}: Omit<ComponentProps<"section">, "title"> & {
  /** Also the anchor of the section; stable ids make links to a section possible. */
  id?: string;
  title: ReactNode;
  /** One line under the title. */
  description?: ReactNode;
  /** Buttons at the end of the heading. */
  actions?: ReactNode;
  /** `"start"` puts the heading beside the fields where there is room (settings); sections one after another are divided by a rule. */
  heading?: "top" | "start";
  /** The heading folds the section. Folded fields stay in the form. */
  collapsible?: boolean;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Error count and progress at the end of the heading (default true). */
  showState?: boolean;
  columns?: FormColumns;
  labels?: FormLabels;
}) {
  const auto = useId();
  const sectionId = id ?? auto;
  const headingId = `${sectionId}-title`;
  const bodyId = `${sectionId}-fields`;
  const form = useContext(FormLayoutContext);
  const view = useView({ columns, labels });
  const { variant } = view;
  const [inner, setInner] = useState(defaultOpen);
  const shownOpen = !collapsible || (open ?? inner);
  const root = useRef<HTMLElement>(null);
  const name = useRef<HTMLSpanElement>(null);
  const counts = useSectionCounts(sectionId);
  const shown = useIsShown(sectionId);
  const side = heading === "start" && variant !== "ruled";

  const setOpen = (next: boolean) => {
    if (open === undefined) setInner(next);
    if (next !== shownOpen) onOpenChange?.(next);
  };
  const reveal = useRef(() => {});
  reveal.current = () => {
    if (collapsible) setOpen(true);
  };
  const body = useFoldedBody(shownOpen, () => reveal.current());

  const plainTitle = typeof title === "string" ? title : null;
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new title is new text on the page.
  useLayoutEffect(() => {
    if (!form || !root.current || !form.contains(root.current)) return;
    form.index.putSection({
      id: sectionId,
      title: name.current?.textContent?.trim() ?? "",
      element: root.current,
    });
  }, [form, sectionId, plainTitle]);
  const index = form?.index;
  useLayoutEffect(() => () => index?.dropSection(sectionId), [index, sectionId]);
  useEffect(() => form?.onReveal(sectionId, () => reveal.current()), [form, sectionId]);

  const text = (
    <span ref={name} className="min-w-0">
      {title}
    </span>
  );
  return (
    <FormSectionContext.Provider value={sectionId}>
      <FormViewContext.Provider value={view}>
        <section
          ref={root}
          id={sectionId}
          data-slot="form-section"
          data-variant={variant}
          data-open={shownOpen || undefined}
          aria-labelledby={headingId}
          hidden={!shown}
          className={cn(
            "@container/section w-full min-w-0 scroll-mt-[calc(var(--shell-top,0px)+1rem)]",
            variant === "ruled" && "overflow-clip rounded-lg border bg-card",
            variant === "card" && !side && "card",
            // Settings: a rule between one subject and the next.
            side &&
              variant === "plain" &&
              "[[data-slot=form-section]+&]:border-t [[data-slot=form-section]+&]:pt-[calc(var(--section-gap)*2)]",
            className,
          )}
          {...props}
        >
          <div
            className={cn(
              side &&
                "grid gap-x-[calc(var(--section-gap)*2)] gap-y-(--form-gap) @3xl/section:grid-cols-[15rem_minmax(0,1fr)]",
            )}
          >
            <header
              data-slot="form-section-header"
              className={cn(
                "flex min-w-0 flex-wrap items-start gap-3",
                side && "@3xl/section:flex-col",
                variant === "plain" && !side && cn("border-b pb-2.5", shownOpen && "mb-5"),
                variant === "card" && !side && cn("px-4 py-3 md:px-(--card-p)", shownOpen && "border-b"),
                variant === "ruled" && cn("bg-(--surface-muted) px-3 py-2", shownOpen && "border-b"),
              )}
            >
              <div className={cn("min-w-0", side ? "flex-[1_1_14rem] @3xl/section:flex-none" : "flex-1")}>
                <h2
                  id={headingId}
                  className={cn(
                    "font-semibold text-strong leading-snug tracking-tight",
                    variant === "plain" ? "text-lg" : variant === "card" ? "text-md" : "text-sm",
                  )}
                >
                  {collapsible ? (
                    <button
                      type="button"
                      data-form-section-title
                      aria-expanded={shownOpen}
                      aria-controls={bodyId}
                      onClick={() => setOpen(!shownOpen)}
                      className="relative -mx-1 flex max-w-full items-center gap-2 rounded-sm px-1 text-left outline-none after:absolute after:-inset-x-1 after:-inset-y-2.5 after:content-[''] focus-visible:shadow-(--focus-shadow)"
                    >
                      <ChevronRightIcon
                        aria-hidden
                        className={cn(
                          "size-4 shrink-0 text-muted-foreground transition-transform duration-(--duration-fast)",
                          shownOpen && "rotate-90",
                        )}
                      />
                      {text}
                    </button>
                  ) : (
                    <span data-form-section-title tabIndex={-1} className="block outline-none">
                      {text}
                    </span>
                  )}
                </h2>
                {description ? (
                  <p
                    className={cn(
                      "mt-0.5 text-muted-foreground text-sm leading-relaxed",
                      collapsible && "pl-6",
                    )}
                  >
                    {description}
                  </p>
                ) : null}
              </div>
              {showState || actions ? (
                <div className="flex shrink-0 items-center gap-2">
                  {showState ? <FormSectionState {...counts} /> : null}
                  {actions}
                </div>
              ) : null}
            </header>
            <div ref={body} id={bodyId} data-slot="form-section-body" className="min-w-0">
              <div
                className={cn(
                  variant === "card" && "p-4 md:p-(--card-p)",
                  variant === "card" && side && "card",
                )}
              >
                <FormGrid view={view}>{children}</FormGrid>
              </div>
            </div>
          </div>
          {form?.flow === "paged" ? <FormPager id={sectionId} variant={variant} side={side} /> : null}
        </section>
      </FormViewContext.Provider>
    </FormSectionContext.Provider>
  );
}

/** Previous and next section, at the end of the one shown. */
function FormPager({ id, variant, side }: { id: string; variant: FormVariant; side: boolean }) {
  const form = useFormLayout();
  if (!form) return null;
  const { previous, next } = sectionNeighbours(form.sections, id);
  const titleOf = (to: string) => form.sections.find((s) => s.id === to)?.title ?? "";
  if (!previous && !next) return null;
  return (
    <div
      data-slot="form-pager"
      className={cn(
        "flex items-center justify-between gap-3 print:hidden",
        variant === "plain" || side ? "mt-6" : "border-t px-2 py-2",
      )}
    >
      {previous ? (
        <Button type="button" variant="ghost" className="min-w-0" onClick={() => form.goToSection(previous)}>
          <ChevronLeftIcon aria-hidden />
          <span className="sr-only">Önceki bölüm: </span>
          <span className="truncate">{titleOf(previous)}</span>
        </Button>
      ) : (
        <span />
      )}
      {next ? (
        <Button type="button" variant="ghost" className="min-w-0" onClick={() => form.goToSection(next)}>
          <span className="sr-only">Sonraki bölüm: </span>
          <span className="truncate">{titleOf(next)}</span>
          <ChevronRightIcon aria-hidden />
        </Button>
      ) : null}
    </div>
  );
}

/** Fields inside a section under a small heading, with columns or labels of their own; without a title, only a grid. */
export function FormGroup({
  title,
  description,
  columns,
  labels,
  density,
  variant,
  className,
  children,
  ...props
}: Omit<ComponentProps<"div">, "title"> & {
  title?: ReactNode;
  description?: ReactNode;
  columns?: FormColumns;
  labels?: FormLabels;
  density?: FormDensity;
  variant?: FormVariant;
}) {
  const id = useId();
  const view = useView({ columns, labels, density, variant });
  return (
    <FormViewContext.Provider value={view}>
      {/* biome-ignore lint/a11y/useAriaPropsSupportedByRole: the name comes with role="group". */}
      <div
        data-slot="form-group"
        role={title ? "group" : undefined}
        aria-labelledby={title ? id : undefined}
        className={cn("w-full min-w-0", className)}
        {...props}
      >
        {title ? (
          <div className="mb-3">
            <p id={id} data-slot="form-group-title" className="font-semibold text-sm text-strong">
              {title}
            </p>
            {description ? <p className="mt-0.5 text-muted-foreground text-sm">{description}</p> : null}
          </div>
        ) : null}
        <div className={cn(view.variant === "ruled" && "overflow-clip rounded-md border bg-card")}>
          <FormGrid view={view}>{children}</FormGrid>
        </div>
      </div>
    </FormViewContext.Provider>
  );
}

/**
 * The bar with "Kaydet", in sight at the bottom of the form: how the form
 * stands (errors, required fields), the section menu where there is no room
 * for it beside the form, and the buttons.
 */
export function FormActions({
  sticky = true,
  status,
  errorLabel = (n) => `${n} hatalı alan`,
  progressLabel = (filled, all) => `Zorunlu alanlar ${filled}/${all}`,
  menuLabel = "Bölümler",
  className,
  children,
  ...props
}: ComponentProps<"div"> & {
  /** Stays at the bottom of the screen while the form scrolls (default true). */
  sticky?: boolean;
  /** What to say when there is no error ("Taslak 14.32'de kaydedildi"); instead of the progress. */
  status?: ReactNode;
  /** The button that goes to the next error. */
  errorLabel?: (count: number) => string;
  progressLabel?: (filled: number, required: number) => string;
  /** Title of the section menu in its sheet. */
  menuLabel?: string;
}) {
  const form = useFormLayout();
  const errors = form?.errors.length ?? 0;
  const line =
    errors > 0 ? (
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="-ml-2 text-destructive hover:text-destructive"
        onClick={() => form?.goToNextError()}
      >
        <CircleAlertIcon aria-hidden />
        {errorLabel(errors)}
        <ChevronRightIcon aria-hidden />
      </Button>
    ) : status !== undefined ? (
      status
    ) : form && form.required > 0 ? (
      <span className="tabular">{progressLabel(form.filled, form.required)}</span>
    ) : null;

  return (
    <div
      data-slot="form-actions"
      className={cn(
        "grid gap-2 border-t pt-3 pb-[max(0.75rem,var(--page-safe-bottom,env(safe-area-inset-bottom)))] print:hidden",
        // Paints over the page's padding without taking room there, so nothing shows beside it.
        sticky &&
          "sticky bottom-(--form-bottom,var(--shell-bottom,0px)) z-10 bg-(--form-surface,var(--background)) shadow-[0_0_0_var(--form-bleed)_var(--form-surface,var(--background))] [--form-bleed:1rem] [clip-path:inset(0_calc(var(--form-bleed)*-1))] md:[--form-bleed:var(--gutter)]",
        "@2xl/form:flex @2xl/form:items-center @2xl/form:gap-4 @2xl/form:rounded-lg @2xl/form:border @2xl/form:bg-card @2xl/form:px-4 @2xl/form:py-2.5",
        sticky &&
          "@2xl/form:bottom-[calc(var(--form-bottom,var(--shell-bottom,0px))+0.75rem)] @2xl/form:shadow-(--shadow-lg) @2xl/form:[clip-path:none]",
        className,
      )}
      {...props}
    >
      {line ? (
        <div
          className={cn(
            "flex min-w-0 items-center text-muted-foreground text-sm",
            // Phones: the section menu shows the progress; the bar stays one row.
            errors === 0 && status === undefined && "hidden @2xl/form:flex",
          )}
        >
          {line}
        </div>
      ) : null}
      <div className="flex min-w-0 gap-2 @2xl/form:ml-auto">
        <FormMenuButton label={menuLabel} />
        <div className="flex min-w-0 flex-1 gap-2 *:flex-1 @2xl/form:*:flex-none">{children}</div>
      </div>
    </div>
  );
}

/** Opens the section menu where it does not fit beside the form. */
function FormMenuButton({ label }: { label: string }) {
  const form = useFormLayout();
  const [open, setOpen] = useState(false);
  const pending = useRef<(() => void) | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const [wanted, setWanted] = useState(false);
  // Only beside a form that asked for the menu.
  useLayoutEffect(() => {
    setWanted(button.current?.closest('[data-slot="form-main"]')?.hasAttribute("data-nav") ?? false);
  }, []);
  const { index } = sectionNeighbours(form?.sections ?? [], form?.active ?? null);
  const total = form?.sections.length ?? 0;
  if (!form) return null;
  return (
    <Drawer open={open} onOpenChange={setOpen}>
      <DrawerTrigger asChild>
        <Button
          ref={button}
          type="button"
          variant="outline"
          className={cn("shrink-0 @4xl/form:hidden", (!wanted || total < 2) && "hidden")}
        >
          <ListIcon aria-hidden />
          <span className="sr-only">{label}</span>
          <span className="tabular">
            {index + 1 || 1}/{total}
          </span>
        </Button>
      </DrawerTrigger>
      <DrawerContent
        size="sm"
        // A fixed height: the sheet must not shrink under the finger while the search narrows the list.
        mobileSize="xl"
        aria-describedby={undefined}
        onCloseAutoFocus={(event) => {
          // The choice takes the focus, not the button that opened the menu.
          if (!pending.current) return;
          event.preventDefault();
          pending.current();
          pending.current = null;
        }}
      >
        <DrawerHeader>
          <DrawerTitle>{label}</DrawerTitle>
        </DrawerHeader>
        <DrawerBody>
          <FormNav
            label={label}
            onNavigate={(go) => {
              pending.current = go;
              setOpen(false);
            }}
          />
        </DrawerBody>
      </DrawerContent>
    </Drawer>
  );
}

/** The form's errors in one place, each leading to its field. Shows nothing while there is none. */
export function FormErrorSummary({
  title = (n) => `${n} alan düzeltilmeli`,
  max = 5,
  moreLabel = (n) => `${n} alan daha göster`,
  className,
  ...props
}: Omit<ComponentProps<"div">, "title"> & {
  title?: (count: number) => ReactNode;
  /** Errors listed before "… alan daha göster" (default 5). */
  max?: number;
  moreLabel?: (count: number) => string;
}) {
  const form = useFormLayout();
  const [all, setAll] = useState(false);
  if (!form || form.errors.length === 0) return null;
  const listed = all ? form.errors : form.errors.slice(0, max);
  const rest = form.errors.length - listed.length;
  return (
    <div
      data-slot="form-error-summary"
      className={cn(
        "rounded-lg border border-(--status-danger-border) bg-(--status-danger-bg) px-4 py-3 text-(--status-danger-fg) text-sm",
        className,
      )}
      {...props}
    >
      <p role="alert" className="flex items-center gap-2 font-semibold">
        <CircleAlertIcon aria-hidden className="size-4 shrink-0" />
        {title(form.errors.length)}
      </p>
      <ul className="mt-1 grid pl-6">
        {listed.map((f) => (
          <li key={f.id}>
            <button
              type="button"
              onClick={() => form.goToField(f.id)}
              className="min-h-10 rounded-sm py-1 text-left leading-snug outline-none focus-visible:shadow-(--focus-shadow) md:min-h-7 md:pointer-coarse:min-h-10"
            >
              <span className="font-medium underline underline-offset-4">{f.label}</span>
              {fieldPlace(form, f) ? <span> ({fieldPlace(form, f)})</span> : null}: {f.error}
            </button>
          </li>
        ))}
      </ul>
      {rest > 0 ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="mt-1 ml-3.5 text-current hover:text-current"
          onClick={() => setAll(true)}
        >
          {moreLabel(rest)}
        </Button>
      ) : null}
    </div>
  );
}
