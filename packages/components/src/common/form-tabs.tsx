import {
  type ComponentType,
  type ReactNode,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { FormLayoutContext, FormSectionContext, useFormLayout } from "../lib/form-layout";
import { cn } from "../lib/utils";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../ui/tabs";
import { RequiredMark } from "./field";

/*
 * A crowded form in parts, one on screen at a time, so the form stays low
 * without packing its fields. The tabs stand above the fields, also while a
 * long part scrolls, and are the only titles of the parts.
 *
 *   <WindowDialogForm onSubmit={save}>
 *     <WindowDialogHeader icon={KeyIcon} title="Anahtar ekle" />
 *     <WindowDialogBody>
 *       <FormTabs
 *         label="Anahtarın bölümleri"
 *         tabs={[
 *           { id: "genel", title: "Genel", icon: KeyIcon, content: <FormGroup>…</FormGroup> },
 *           { id: "islemler", title: "İşlemler", icon: ListChecksIcon, count: 12, content: … },
 *         ]}
 *       />
 *     </WindowDialogBody>
 *     …
 *
 * Every part stays on the page: nothing typed is lost, and the form around
 * the tabs (`FormLayout`, `WindowDialogForm`) knows the errors in the closed
 * ones. Their tabs count them, and a submit that is refused opens the tab of
 * the first error and focuses its field. A control that fills a part stands in
 * a `Field` with `labelHidden`: the tab is its label, and carries its asterisk.
 */

/** One part of a `FormTabs`. */
export type FormTab = {
  id: string;
  /** The title of the part, which stands nowhere else. */
  title: string;
  icon: ComponentType<{ className?: string }>;
  /** How much it holds ("12" chosen operations); the number of errors takes its place. */
  count?: number;
  /** `FormGroup`s with the fields, or one control that fills the part. */
  content: ReactNode;
};

/** The parts of a crowded form as tabs above its fields, each with the number of its errors. */
export function FormTabs({
  label,
  tabs,
  value,
  onValueChange,
  errorLabel = (n) => `${n} hatalı alan`,
  grows = false,
  className,
}: {
  /** What the tabs are the parts of, for screen readers. */
  label: string;
  tabs: readonly FormTab[];
  /** The open part (controlled); the first one opens without it. */
  value?: string;
  onValueChange?: (id: string) => void;
  /** What a screen reader hears after the title of a tab with errors. */
  errorLabel?: (count: number) => string;
  /** Takes the height that is left in a flex column, and gives it to a part whose control fills it (`Field grows`). */
  grows?: boolean;
  className?: string;
}) {
  const auto = useId();
  const [inner, setInner] = useState<string>();
  const sections = useFormLayout()?.sections;
  const open = (tabs.find((tab) => tab.id === (value ?? inner)) ?? tabs[0])?.id;
  const show = (id: string) => {
    if (value === undefined) setInner(id);
    if (id !== open) onValueChange?.(id);
  };
  const sectionOf = (tab: FormTab) => `${auto}-${tab.id}`;
  return (
    <Tabs
      data-slot="form-tabs"
      value={open}
      onValueChange={show}
      // At the top of a frame the tabs stand right below its header.
      className={cn(
        "gap-0 first:[--form-tabs-rise:var(--form-bleed-top,0px)]",
        grows && "flex shrink-0 grow flex-col",
        // A window is as high as its highest part, whichever is open, and each part scrolls by itself: the window, its
        // tabs, and its buttons stand still when another part opens (`window-tabs:` below, WindowDialogBody).
        "[[data-slot=window-dialog-body]>&]:min-h-0 [[data-slot=window-dialog-body]>&]:shrink [[data-slot=window-dialog-body]>&]:grow",
        className,
      )}
    >
      <TabsList
        variant="line"
        aria-label={label}
        // In sight while a long part scrolls under it, from edge to edge of the frame that it stands in. Its tabs reach
        // the width of a focus ring beyond the row, which must not make the frame scroll sideways.
        rowClassName="sticky top-[calc(var(--shell-top,0px)-var(--form-tabs-rise,0px))] z-10 -mt-(--form-tabs-rise,0px) -mr-(--form-bleed-end,var(--form-bleed,0px)) -ml-(--form-bleed,0px) bg-(--form-surface,var(--background)) px-[max(var(--ring-w),calc(var(--form-bleed,0px)-0.875rem))]"
      >
        {tabs.map((tab) => {
          const section = sections?.find((section) => section.id === sectionOf(tab));
          const errors = section?.errors ?? 0;
          const required = section?.fields.some((field) => field.required && field.labelHidden);
          return (
            <TabsTrigger
              key={tab.id}
              value={tab.id}
              icon={tab.icon}
              badge={errors > 0 ? <span aria-hidden>{errors}</span> : tab.count}
              badgeVariant={errors > 0 ? "danger" : "default"}
            >
              {tab.title}
              {required ? <RequiredMark /> : null}
              {errors > 0 ? <span className="sr-only"> ({errorLabel(errors)})</span> : null}
            </TabsTrigger>
          );
        })}
      </TabsList>
      {/* All parts lie on one another, so the form is as high as its highest part and does not jump from tab to tab. On a
          page, which scrolls as a whole, a closed one counts only up to the height of a usual form: a long list must not
          leave an empty page, or an empty end to scroll to. A window that nobody pulled higher stops at 44rem. */}
      <div
        className={cn(
          "grid grid-cols-[minmax(0,1fr)] pt-(--section-gap)",
          grows && "grow",
          "window-tabs:-mx-(--form-bleed) window-tabs:max-h-[44rem] window-tabs:min-h-0 window-tabs:grow window-tabs:grid-rows-[minmax(0,1fr)] window-tabs:pt-0 window-tabs:in-data-tall:max-h-none",
        )}
      >
        {tabs.map((tab) => (
          <TabsContent
            key={tab.id}
            value={tab.id}
            mount="eager"
            // Its fields are the stops of the Tab key, not the part itself.
            tabIndex={-1}
            className={cn(
              "relative col-start-1 row-start-1 data-[state=inactive]:invisible data-[state=inactive]:block data-[state=inactive]:max-h-[min(24rem,100dvh-14rem)] sm:data-[state=inactive]:max-h-[min(28rem,100dvh-14rem)] data-[state=inactive]:overflow-hidden",
              grows && "flex flex-col",
              // The scroll bar stands in the space at the edge, which is there without one too: no field moves.
              "window-tabs:max-h-none! window-tabs:min-h-0 window-tabs:overflow-y-auto! window-tabs:overflow-x-hidden! window-tabs:overscroll-contain window-tabs:pt-(--section-gap) window-tabs:pr-[max(0px,var(--form-bleed)-var(--scrollbar-w,0px))] window-tabs:pb-(--form-bleed-top) window-tabs:pl-(--form-bleed) window-tabs:[scrollbar-gutter:stable]",
            )}
          >
            <FormTabPart id={sectionOf(tab)} title={tab.title} grows={grows} onReveal={() => show(tab.id)}>
              {tab.content}
            </FormTabPart>
          </TabsContent>
        ))}
      </div>
    </Tabs>
  );
}

/** The fields of a tab, as a section of the form around it. */
function FormTabPart({
  id,
  title,
  grows,
  onReveal,
  children,
}: {
  id: string;
  title: string;
  grows: boolean;
  /** An error in it, or a search, wants to be seen. */
  onReveal: () => void;
  children: ReactNode;
}) {
  const form = useContext(FormLayoutContext);
  const root = useRef<HTMLDivElement>(null);
  const reveal = useRef(onReveal);
  reveal.current = onReveal;
  useLayoutEffect(() => {
    const element = root.current;
    // A dialog opened from a form is a React child of it, not a part of it.
    if (!form || !element || !form.contains(element)) return;
    form.index.putSection({ id, title, element });
  }, [form, id, title]);
  const index = form?.index;
  useLayoutEffect(() => () => index?.dropSection(id), [index, id]);
  useEffect(() => form?.onReveal(id, () => reveal.current()), [form, id]);
  return (
    <FormSectionContext.Provider value={id}>
      <div
        ref={root}
        data-slot="form-tab"
        className={cn(
          "gap-(--section-gap)",
          grows ? "flex min-w-0 grow flex-col" : "grid grid-cols-[minmax(0,1fr)]",
        )}
      >
        {children}
      </div>
    </FormSectionContext.Provider>
  );
}
