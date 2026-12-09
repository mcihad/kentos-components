import { type LucideIcon, XIcon } from "lucide-react";
import { Popover as PopoverPrimitive, Slot } from "radix-ui";
import { type ComponentProps, type ReactElement, type ReactNode, type RefObject, useRef } from "react";
import { cn } from "../lib/utils";
import { ActionSheet, ActionSheetContent } from "./action-sheet";

/*
 * The field shell of the date and time pickers: a button that shows the chosen
 * value (or an input with an icon button that opens the picker), an optional
 * × that empties it, and what opens: a dropdown on desktop, a bottom sheet on
 * phones. DatePicker, DateRangePicker and TimePicker are built on it; build a
 * picker of your own (a period, a colour) the same way, so it looks and
 * behaves like them.
 *
 *   <PickerField slot="period-field" open={open} onOpenChange={setOpen} text={label} placeholder="Dönem seçin"
 *     icon={CalendarRangeIcon} sheetTitle="Dönem seçin" clearLabel="Dönemi temizle" sheet={useIsMobile()}>
 *     …the list or calendar…
 *   </PickerField>
 */

const triggerClass = cn(
  "flex h-[max(var(--control-h-md),2.5rem)] w-full min-w-0 items-center gap-2 rounded-md border border-(--input-border) bg-(--input-bg) px-2.5 text-left text-foreground text-sm outline-none transition-[color,box-shadow,border-color] duration-(--duration-fast) md:h-(--control-h-md)",
  "hover:border-(--input-border-hover) focus-visible:border-(--input-border-focus) focus-visible:shadow-(--focus-shadow) data-[state=open]:border-(--input-border-focus)",
  "disabled:cursor-not-allowed disabled:bg-(--surface-muted) disabled:opacity-70",
  "aria-invalid:border-destructive aria-invalid:focus-visible:shadow-(--shadow-focus-danger)",
);

const inputWrapClass = cn(
  "flex h-[max(var(--control-h-md),2.5rem)] w-full min-w-0 items-center rounded-md border border-(--input-border) bg-(--input-bg) text-foreground transition-[color,box-shadow,border-color] duration-(--duration-fast) md:h-(--control-h-md)",
  "hover:border-(--input-border-hover) focus-within:border-(--input-border-focus) focus-within:shadow-(--focus-shadow)",
);

const popoverClass =
  "z-50 origin-(--radix-popover-content-transform-origin) overflow-hidden rounded-lg border bg-popover text-popover-foreground shadow-(--shadow-lg) outline-none data-[state=closed]:animate-out data-[state=open]:animate-in data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95";

/**
 * Classes of the text input that goes in `input` of an editable `PickerField`;
 * add `pr-11 md:pr-9` while the × shows, so the text does not run under it.
 */
export const pickerInputClass =
  "h-full min-w-0 flex-1 bg-transparent pr-2.5 text-base tabular outline-none placeholder:text-(--input-placeholder) disabled:cursor-not-allowed md:text-sm";

/** Props of `PickerField`. */
export type PickerFieldProps = {
  /** `data-slot` of the root ("date-field"); a picker's blur check can look for it. */
  slot: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The chosen value as text; `null` shows the placeholder. */
  text: string | null;
  placeholder: string;
  /** The field's icon (a calendar, a clock): in the field button, and the button of an editable field. */
  icon: LucideIcon;
  /** Name of the icon button of an editable field; "Seçiciyi aç" by default. */
  iconLabel?: string;
  /** Title of the phone sheet. */
  sheetTitle: string;
  /** Shows the × that empties the field. */
  onClear?: () => void;
  clearLabel: string;
  disabled?: boolean;
  id?: string;
  className?: string;
  /** Native props of the root `div` (not used by an editable field, whose wrapper is the picker's). */
  rootProps?: ComponentProps<"div">;
  ariaLabel?: string;
  ariaInvalid?: boolean | "true" | "false";
  /** The phone presentation: a bottom sheet instead of a dropdown. */
  sheet: boolean;
  /** A text input instead of the field button; style it with `pickerInputClass`. */
  input?: ReactNode;
  inputRef?: RefObject<HTMLInputElement | null>;
  /** Marks the editable field invalid (red border). */
  invalid?: boolean;
  /** `bodyClassName` and `showCancel` of the phone sheet. */
  sheetProps?: Pick<ComponentProps<typeof ActionSheetContent>, "bodyClassName" | "showCancel">;
  /** `className` (width: `w-auto` by default) and `aria-label` of the dropdown. */
  popoverProps?: Pick<ComponentProps<typeof PopoverPrimitive.Content>, "className" | "aria-label">;
  /** What opens: the calendar or the list. */
  children: ReactNode;
};

/**
 * The field of a picker: the value button (or input), an optional clear
 * button and the dropdown or phone sheet that holds `children`. It keeps no
 * value: the picker owns it and passes the text.
 */
export function PickerField({
  slot,
  open,
  onOpenChange,
  text,
  placeholder,
  icon: Icon,
  iconLabel = "Seçiciyi aç",
  sheetTitle,
  onClear,
  clearLabel,
  disabled,
  id,
  className,
  rootProps,
  ariaLabel,
  ariaInvalid,
  sheet,
  input,
  inputRef,
  invalid,
  sheetProps,
  popoverProps,
  children,
}: PickerFieldProps) {
  const button = useRef<HTMLButtonElement>(null);
  const field = input ? (
    <button
      ref={button}
      type="button"
      aria-label={iconLabel}
      aria-haspopup="dialog"
      aria-expanded={open}
      disabled={disabled}
      className="grid h-full w-10 shrink-0 place-items-center rounded-l-md text-muted-foreground outline-none transition-colors duration-(--duration-fast) hover:text-foreground focus-visible:bg-(--surface-hover) focus-visible:text-foreground disabled:pointer-events-none md:w-9 [&>svg]:size-4"
    >
      <Icon aria-hidden />
    </button>
  ) : (
    <button
      ref={button}
      id={id}
      type="button"
      aria-haspopup="dialog"
      aria-expanded={open}
      aria-label={ariaLabel ? `${ariaLabel}: ${text ?? placeholder}` : undefined}
      aria-invalid={ariaInvalid}
      disabled={disabled}
      className={cn(triggerClass, onClear && "pr-11 md:pr-9")}
    >
      <Icon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
      <span className={cn("min-w-0 flex-1 truncate tabular", !text && "text-subtle")}>
        {text ?? placeholder}
      </span>
    </button>
  );
  const wrapClass = cn(
    "relative w-full min-w-0",
    input && inputWrapClass,
    input && open && "border-(--input-border-focus)",
    input &&
      invalid &&
      "border-destructive focus-within:border-destructive focus-within:shadow-(--shadow-focus-danger)",
    input && disabled && "cursor-not-allowed bg-(--surface-muted) opacity-70",
    className,
  );
  const clear = onClear ? (
    <button
      type="button"
      aria-label={clearLabel}
      onClick={() => {
        onClear();
        (inputRef?.current ?? button.current)?.focus();
      }}
      // 36px (28px from md) with a 40px hit area on phones and touch screens (DESIGN.md M2).
      className="absolute top-1/2 right-1.5 grid size-9 -translate-y-1/2 place-items-center rounded-sm text-muted-foreground outline-none after:absolute after:content-[''] hover:bg-(--surface-hover) hover:text-foreground focus-visible:shadow-(--focus-shadow) max-md:after:-inset-0.5 md:size-7 md:pointer-coarse:after:-inset-1.5 [&>svg]:size-3.5"
    >
      <XIcon aria-hidden />
    </button>
  ) : null;

  if (sheet) {
    return (
      <div data-slot={slot} {...rootProps} className={wrapClass}>
        <Slot.Root onClick={() => onOpenChange(true)}>{field as ReactElement}</Slot.Root>
        {input}
        {clear}
        <ActionSheet open={open} onOpenChange={onOpenChange}>
          <ActionSheetContent title={sheetTitle} {...sheetProps}>
            {children}
          </ActionSheetContent>
        </ActionSheet>
      </div>
    );
  }
  return (
    <PopoverPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <PopoverPrimitive.Anchor asChild>
        <div data-slot={slot} {...rootProps} className={wrapClass}>
          <PopoverPrimitive.Trigger asChild>{field}</PopoverPrimitive.Trigger>
          {input}
          {clear}
        </div>
      </PopoverPrimitive.Anchor>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          align="start"
          sideOffset={4}
          collisionPadding={8}
          aria-label={popoverProps?.["aria-label"]}
          // The picker focuses its own day or time; an editable field gets the focus back.
          onOpenAutoFocus={(e) => e.preventDefault()}
          onCloseAutoFocus={(e) => {
            if (!inputRef?.current) return;
            e.preventDefault();
            inputRef.current.focus();
          }}
          className={cn(popoverClass, popoverProps?.className ?? "w-auto")}
        >
          {children}
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}
