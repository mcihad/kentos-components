import * as React from "react";
import { cn } from "../lib/utils";

// field-sizing: content grows the box with its text where supported
// (Chromium, Safari); elsewhere the height follows scrollHeight on input.
const sizesItself =
  typeof CSS !== "undefined" && typeof CSS.supports === "function" && CSS.supports("field-sizing", "content");

function Textarea({
  className,
  rows,
  minRows = rows ?? 3,
  maxRows,
  showCount = false,
  style,
  onChange,
  value,
  defaultValue,
  maxLength,
  ref,
  ...props
}: React.ComponentProps<"textarea"> & {
  /** Height to start with, in lines (default: rows, else 3). A min-h-* class overrides it. */
  minRows?: number;
  /** Stop growing here and scroll instead. */
  maxRows?: number;
  /** Shows "12/280" under the field (with maxLength) or the length. */
  showCount?: boolean;
}) {
  const inner = React.useRef<HTMLTextAreaElement | null>(null);
  const [length, setLength] = React.useState(String(value ?? defaultValue ?? "").length);
  const shownLength = value !== undefined ? String(value).length : length;

  const fit = React.useCallback(() => {
    const el = inner.current;
    if (!el || sizesItself) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight + 2}px`;
  }, []);
  // biome-ignore lint/correctness/useExhaustiveDependencies: refit when a controlled value changes.
  React.useLayoutEffect(fit, [fit, value]);

  const textarea = (
    <textarea
      ref={(el) => {
        inner.current = el;
        if (typeof ref === "function") ref(el);
        else if (ref) ref.current = el;
      }}
      data-slot="textarea"
      value={value}
      defaultValue={defaultValue}
      maxLength={maxLength}
      onChange={(e) => {
        setLength(e.target.value.length);
        fit();
        onChange?.(e);
      }}
      rows={rows}
      style={
        {
          "--textarea-min": `calc(${minRows}lh + 1rem + 2px)`,
          "--textarea-max": maxRows ? `calc(${maxRows}lh + 1rem + 2px)` : undefined,
          ...style,
        } as React.CSSProperties
      }
      className={cn(
        "flex field-sizing-content min-h-(--textarea-min) w-full resize-none rounded-md border border-(--input-border) bg-(--input-bg) px-2.5 py-2 text-base text-foreground leading-normal outline-none transition-[color,box-shadow,border-color] duration-(--duration-fast) placeholder:text-subtle hover:border-(--input-border-hover) focus-visible:border-(--input-border-focus) focus-visible:shadow-(--focus-shadow-bordered) focus-visible:outline-none disabled:cursor-not-allowed disabled:bg-(--surface-muted) disabled:opacity-70 aria-invalid:border-(--input-border-invalid) aria-invalid:bg-(--input-bg-invalid) aria-invalid:focus-visible:border-destructive aria-invalid:focus-visible:shadow-(--shadow-focus-danger-bordered) md:text-sm",
        // The browser's own colour of an autofilled field cannot be replaced, only covered (styles/tokens.css).
        "autofill:inset-shadow-[0_0_0_100rem_var(--input-bg)] aria-invalid:autofill:inset-shadow-[0_0_0_100rem_var(--input-bg-invalid)]",
        maxRows && "max-h-(--textarea-max) overflow-y-auto",
        className,
      )}
      {...props}
    />
  );
  if (!showCount) return textarea;
  const near = maxLength !== undefined && shownLength >= maxLength * 0.9;
  return (
    <div data-slot="textarea-field" className="grid gap-1">
      {textarea}
      <p
        aria-live="polite"
        className={cn("justify-self-end text-subtle text-xs tabular", near && "text-(--status-warning-fg)")}
      >
        {shownLength}
        {maxLength !== undefined ? `/${maxLength}` : null}
      </p>
    </div>
  );
}

export { Textarea };
