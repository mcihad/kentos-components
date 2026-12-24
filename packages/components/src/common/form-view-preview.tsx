import { type ReactNode, useLayoutEffect, useRef, useState } from "react";
import {
  FormLayoutContext,
  FormSectionContext,
  type FormView,
  formWindowRoom,
  formWindowSize,
} from "../lib/form-layout";
import { cn } from "../lib/utils";
import { windowWidths } from "../lib/window-frame";
import { Checkbox } from "../ui/checkbox";
import { Input } from "../ui/input";
import { CheckField, Field } from "./field";
import { FormGroup } from "./form-layout";

/*
 * What a form looks like in a FormView, beside the controls that choose it
 * (FormViewOptions, a settings page). It draws a sample form in the window that
 * opens for it (formWindowSize). Where there is less room, that window gets as
 * narrow as its columns allow (formWindowRoom), and only then the whole picture
 * shrinks, so three columns stay three columns also on a phone. Nothing in it
 * takes a click or the focus.
 *
 *   <FormViewOptions value={view} onValueChange={setView} />
 *   <FormViewPreview value={view} />
 */

const places: Record<FormView["labels"], string> = {
  top: "etiketler üstte",
  start: "etiketler solda",
  end: "etiketler sağa yaslı",
};

const describeView = (view: FormView) => `Örnek form: ${view.columns} kolon, ${places[view.labels]}`;

/** A picture of a form in a `FormView`, for the page where a person chooses how forms look. */
export function FormViewPreview({
  value,
  label = "Ön izleme",
  title = "Yeni kayıt",
  describe = describeView,
  className,
  children,
}: {
  value: FormView;
  /** Above the picture. */
  label?: ReactNode;
  /** The title of the window in the picture. */
  title?: ReactNode;
  /** What a screen reader hears for the picture. */
  describe?: (value: FormView) => string;
  className?: string;
  /** `Field`s to show instead of the sample. */
  children?: ReactNode;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const form = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState<{ scale: number; height: number }>();
  useLayoutEffect(() => {
    const room = frame.current;
    const picture = form.current;
    if (!room || !picture) return;
    const measure = () => {
      const scale = Math.min(1, room.clientWidth / picture.offsetWidth);
      const height = Math.ceil(picture.offsetHeight * scale);
      setFit((now) => (now?.scale === scale && now.height === height ? now : { scale, height }));
    };
    measure();
    const watcher = new ResizeObserver(measure);
    watcher.observe(room);
    watcher.observe(picture);
    return () => watcher.disconnect();
  }, []);
  return (
    <figure data-slot="form-view-preview" className={cn("grid min-w-0 gap-1.5", className)}>
      <figcaption className="font-medium text-muted-foreground text-xs">{label}</figcaption>
      <div
        ref={frame}
        role="img"
        aria-label={describe(value)}
        className="relative overflow-hidden"
        style={{ height: fit?.height }}
      >
        <div
          ref={form}
          inert
          className="absolute top-0 left-0 origin-top-left overflow-hidden rounded-lg bg-card"
          style={{
            width: `clamp(${formWindowRoom(value)}rem, 100%, ${windowWidths[formWindowSize(value)]}rem)`,
            transform: fit && fit.scale < 1 ? `scale(${fit.scale})` : undefined,
          }}
        >
          {/* As the header and the body of a `WindowDialog` on a desktop. */}
          <div className="bg-(--brand-bg) px-5 py-2.5 font-semibold text-(--brand-fg) text-base leading-snug tracking-tight">
            {title}
          </div>
          {/* The fields are no part of a form around the picture. */}
          <FormLayoutContext.Provider value={null}>
            <FormSectionContext.Provider value={null}>
              {/* The line starts below the header: around a dark one it would show as a light edge. */}
              <div className="rounded-b-lg border border-t-0 px-5 py-4">
                <FormGroup {...value}>{children ?? <SampleFields />}</FormGroup>
              </div>
            </FormSectionContext.Provider>
          </FormLayoutContext.Provider>
        </div>
      </div>
    </figure>
  );
}

/** The room between the rows of a sketch, and inside the cells of a ruled one. */
const sketchRoom: Record<FormView["density"], { gap: string; cell: string }> = {
  compact: { gap: "gap-y-[2px]", cell: "p-[1px]" },
  standard: { gap: "gap-y-[5px]", cell: "p-[2px]" },
  roomy: { gap: "gap-y-[9px]", cell: "p-[3px]" },
};

/** How long the names of the fields are, so an edge that they share shows. */
const sketchNames = ["w-3/4", "w-1/2", "w-5/8"];

/**
 * A sketch of a form in a `FormView`, for the card of the choice that gives it:
 * `<RadioCard picture={<FormViewPicture value={{ ...view, columns: 3 }} />} …>`.
 * It is drawn in the colour of the text.
 */
export function FormViewPicture({ value, className }: { value: FormView; className?: string }) {
  const beside = value.labels !== "top";
  const ruled = value.variant === "ruled";
  return (
    <span
      aria-hidden
      data-slot="form-view-picture"
      className={cn("grid h-12 w-full content-center", className)}
    >
      <span
        className={cn(
          "grid",
          ruled
            ? "gap-px overflow-hidden rounded-[3px] border border-current/45 bg-current/45"
            : cn("gap-x-1.5", sketchRoom[value.density].gap),
          value.variant === "card" && "rounded-[4px] border border-current/45 bg-(--surface-card) p-1.5",
        )}
        style={{ gridTemplateColumns: `repeat(${value.columns}, minmax(0, 1fr))` }}
      >
        {Array.from({ length: value.columns * 3 }, (_, index) => (
          <span
            // biome-ignore lint/suspicious/noArrayIndexKey: the fields of the sketch are all alike.
            key={index}
            className={cn(
              "grid min-w-0",
              beside ? "grid-cols-[2fr_3fr] items-center gap-x-1" : "gap-y-[2px]",
              ruled && cn("bg-(--surface-card)", sketchRoom[value.density].cell),
            )}
          >
            <span
              className={cn(
                "h-[2px] rounded-full bg-current/70",
                sketchNames[Math.floor(index / value.columns) % sketchNames.length],
                value.labels === "end" && "justify-self-end",
              )}
            />
            <span
              className={cn(
                "rounded-[2px]",
                ruled ? "h-[5px] bg-current/15" : "h-[6px] border border-current/45 bg-(--surface-card)",
              )}
            />
          </span>
        ))}
      </span>
    </span>
  );
}

/** Enough fields for two rows of four columns, a whole row, required ones, an empty one and a check box. */
function SampleFields() {
  return (
    <>
      <Field label="Ad" required>
        <Input readOnly value="Ayşe" />
      </Field>
      <Field label="Soyad" required>
        <Input readOnly value="Yılmaz" />
      </Field>
      <Field label="Doğum tarihi" short>
        <Input readOnly value="14.05.1986" />
      </Field>
      <Field label="Cep telefonu" short>
        <Input readOnly value="0532 123 45 67" />
      </Field>
      <Field label="E-posta">
        <Input readOnly value="" placeholder="ad.soyad@ornek.com" />
      </Field>
      <CheckField label="SMS ile bilgi verilsin">
        <Checkbox checked />
      </CheckField>
      <Field label="Adres" span="full">
        <Input readOnly value="Özlüce Mahallesi, Gül Sokak No: 14, Nilüfer" />
      </Field>
    </>
  );
}
