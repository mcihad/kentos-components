import { type LucideIcon, XIcon } from "lucide-react";
import { Popover as PopoverPrimitive, Slot } from "radix-ui";
import { type ComponentProps, type ReactElement, type ReactNode, type RefObject, useId, useRef } from "react";
import { usePortalContainer } from "../lib/fullscreen";
import { cn, idRefs } from "../lib/utils";
import { useKitWords } from "../lib/words";
import { ActionSheet, ActionSheetContent } from "./action-sheet";

/*
 * The field shell of the date and time pickers: a button that shows the chosen
 * value (or an input with an icon button that opens the picker), an optional
 * × that empties it, and what opens: a dropdown on desktop, a bottom sheet on
 * phones. DatePicker, DateRangePicker and TimePicker are built on it; build a
 * picker of your own (a period, a colour) the same way, so it looks and
 * behaves like them. `actions` adds buttons joined to the field's end (add a
 * value, browse a table); without children the field only reports
 * `onOpenChange(true)`, for pickers that open a dialog of their own.
 *
 *   <PickerField slot="period-field" open={open} onOpenChange={setOpen} text={label} placeholder="Dönem seçin"
 *     icon={CalendarRangeIcon} sheetTitle="Dönem seçin" clearLabel="Dönemi temizle" sheet={useIsMobile()}>
 *     …the list or calendar…
 *   </PickerField>
 */

const triggerClass = cn(
  "flex h-[max(var(--control-h-md),2.5rem)] w-full min-w-0 items-center gap-2 rounded-md border border-(--input-border) bg-(--input-bg) px-2.5 text-left text-base text-foreground outline-none md:text-sm transition-[color,box-shadow,border-color] duration-(--duration-fast) md:h-(--control-h-md)",
  // The × and the joined buttons stand on the field: hovering them is hovering the field.
  "hover:border-(--input-border-hover) group-hover/picker-field:border-(--input-border-hover) focus-visible:border-(--input-border-focus) focus-visible:shadow-(--focus-shadow-bordered) data-[state=open]:border-(--input-border-focus)",
  "disabled:cursor-not-allowed disabled:bg-(--surface-muted) disabled:opacity-70",
  "aria-invalid:border-(--input-border-invalid) aria-invalid:bg-(--input-bg-invalid) aria-invalid:focus-visible:border-destructive aria-invalid:focus-visible:shadow-(--shadow-focus-danger-bordered)",
);

const inputWrapClass = cn(
  "flex h-[max(var(--control-h-md),2.5rem)] w-full min-w-0 items-center rounded-md border border-(--input-border) bg-(--input-bg) text-foreground transition-[color,box-shadow,border-color] duration-(--duration-fast) md:h-(--control-h-md)",
  "hover:border-(--input-border-hover) focus-within:border-(--input-border-focus) focus-within:shadow-(--focus-shadow-bordered)",
);

const popoverClass =
  "z-50 origin-(--radix-popover-content-transform-origin) overflow-hidden rounded-lg border bg-popover text-popover-foreground shadow-(--shadow-lg) outline-none data-[state=closed]:animate-out data-[state=open]:animate-in data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95";

/**
 * Classes of the text input that goes in `input` of an editable `PickerField`;
 * add `pr-11 md:pr-9` while the × shows, so the text does not run under it.
 */
export const pickerInputClass =
  "h-full min-w-0 flex-1 bg-transparent pr-2.5 text-base tabular outline-none placeholder:text-(--input-placeholder) disabled:cursor-not-allowed md:text-sm";

/** A button joined to the end of a `PickerField` ("Yeni değer ekle"). */
export type PickerFieldAction = {
  icon: LucideIcon;
  /** Accessible name and tooltip. */
  label: string;
  onClick: () => void;
  disabled?: boolean;
};

// Right padding of the value button and position of the × for 0–2 joined actions (40px each, 36px from md).
const actionPad = ["", "pr-10 md:pr-9", "pr-20 md:pr-18"] as const;
const clearPad = ["pr-11 md:pr-9", "pr-20 md:pr-17", "pr-30 md:pr-26"] as const;
const clearAt = ["right-1.5", "right-11.5 md:right-10.5", "right-21.5 md:right-19.5"] as const;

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
  icon?: LucideIcon;
  /** Drawn before the text in place of the icon: a colour, a flag. */
  leading?: ReactNode;
  /** Drawn after the text inside the field button: a code, a chevron. */
  trailing?: ReactNode;
  /** Buttons joined to the field's end (at most two), after the ×. */
  actions?: readonly PickerFieldAction[];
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
  /** Native props of the root `div`; the `onBlur` of a typed picker goes here (`useTypedValue`). */
  rootProps?: ComponentProps<"div">;
  ariaLabel?: string;
  ariaInvalid?: boolean | "true" | "false";
  /** What else describes the button, such as the message of a `Field` (`aria-describedby`). */
  ariaDescribedby?: string;
  /** The phone presentation: a bottom sheet instead of a dropdown. */
  sheet: boolean;
  /** A text input instead of the field button: style it with `pickerInputClass`, and read it with `useTypedValue`. */
  input?: ReactNode;
  inputRef?: RefObject<HTMLInputElement | null>;
  /** Marks the editable field invalid (red border). */
  invalid?: boolean;
  /** `className` (height), `bodyClassName`, `showCancel` and `cancelLabel` of the phone sheet. */
  sheetProps?: Pick<
    ComponentProps<typeof ActionSheetContent>,
    "className" | "bodyClassName" | "showCancel" | "cancelLabel"
  >;
  /** `className` (width: `w-auto` by default) and `aria-label` of the dropdown. */
  popoverProps?: Pick<ComponentProps<typeof PopoverPrimitive.Content>, "className" | "aria-label">;
  /** What opens: the calendar or the list. Leave out to open a dialog of your own from `onOpenChange`. */
  children?: ReactNode;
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
  leading,
  trailing,
  actions = [],
  iconLabel: ownIconLabel,
  sheetTitle,
  onClear,
  clearLabel,
  disabled,
  id,
  className,
  rootProps,
  ariaLabel,
  ariaInvalid,
  ariaDescribedby,
  sheet,
  input,
  inputRef,
  invalid,
  sheetProps,
  popoverProps,
  children,
}: PickerFieldProps) {
  const say = useKitWords();
  const iconLabel = ownIconLabel ?? say("Seçiciyi aç");
  const button = useRef<HTMLButtonElement>(null);
  const container = usePortalContainer();
  // A <label> names the button and hides its text from screen readers: the value describes it.
  const valueId = useId();
  const joined = Math.min(actions.length, 2) as 0 | 1 | 2;
  const field = input ? (
    <button
      ref={button}
      type="button"
      aria-label={iconLabel}
      aria-haspopup="dialog"
      aria-expanded={open}
      disabled={disabled}
      // The icon and the text stand where those of the button form do.
      className="flex h-full w-10 shrink-0 items-center rounded-l-md pl-2.5 text-muted-foreground outline-none transition-colors duration-(--duration-fast) hover:text-foreground focus-visible:bg-(--surface-hover) focus-visible:text-foreground disabled:pointer-events-none md:w-8.5 [&>svg]:size-4"
    >
      {Icon ? <Icon aria-hidden /> : null}
    </button>
  ) : (
    <button
      ref={button}
      id={id}
      type="button"
      aria-haspopup="dialog"
      aria-expanded={open}
      aria-label={ariaLabel ? `${ariaLabel}: ${text ?? placeholder}` : undefined}
      // Named by a <label> (its htmlFor is the id), the button's own text is hidden: the value
      // describes it. Without a label the text is the name already.
      aria-describedby={idRefs(!ariaLabel && id && valueId, ariaDescribedby)}
      aria-invalid={ariaInvalid}
      disabled={disabled}
      data-placeholder={text ? undefined : ""}
      className={cn(triggerClass, onClear ? clearPad[joined] : actionPad[joined])}
    >
      {leading ?? (Icon ? <Icon aria-hidden className="size-4 shrink-0 text-muted-foreground" /> : null)}
      <span id={valueId} className={cn("min-w-0 flex-1 truncate tabular", !text && "text-subtle")}>
        {text ?? placeholder}
      </span>
      {trailing}
    </button>
  );
  const wrapClass = cn(
    // Not stretched by a row with something taller, or the × and the joined buttons would leave the field.
    "group/picker-field relative h-fit w-full min-w-0",
    input && inputWrapClass,
    input && open && "border-(--input-border-focus)",
    input &&
      invalid &&
      "border-(--input-border-invalid) bg-(--input-bg-invalid) focus-within:border-destructive focus-within:shadow-(--shadow-focus-danger-bordered)",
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
      className={cn(
        "absolute top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-sm text-muted-foreground outline-none after:absolute after:content-[''] hover:bg-(--surface-hover) hover:text-foreground focus-visible:shadow-(--focus-shadow) max-md:after:-inset-0.5 md:size-7 md:pointer-coarse:after:-inset-1.5 [&>svg]:size-3.5",
        clearAt[joined],
      )}
    >
      <XIcon aria-hidden />
    </button>
  ) : null;
  // Joined segments at the end: a hairline before each, full height inside the field's border, so the
  // colour of a hovered one never covers the border, and the field's own hover.
  const joinedActions = joined ? (
    // Beside a typed field the segments take their own room in the row, so they cover no text; on the
    // field button they stand inside its border.
    <div
      data-slot="picker-field-actions"
      className={cn("flex", input ? "shrink-0 self-stretch" : "absolute inset-y-px right-px")}
    >
      {actions.slice(0, 2).map((a) => (
        <button
          key={a.label}
          type="button"
          aria-label={a.label}
          title={a.label}
          disabled={disabled || a.disabled}
          onClick={a.onClick}
          className="grid w-10 place-items-center border-(--input-border) border-l text-muted-foreground outline-none transition-colors duration-(--duration-fast) last:rounded-r-[calc(var(--radius-md)-1px)] hover:bg-(--surface-hover) hover:text-foreground focus-visible:bg-(--surface-hover) focus-visible:text-foreground focus-visible:shadow-(--focus-shadow) disabled:pointer-events-none disabled:opacity-50 md:w-9 [&>svg]:size-4"
        >
          <a.icon aria-hidden />
        </button>
      ))}
    </div>
  ) : null;

  if (sheet || children === undefined) {
    return (
      <div data-slot={slot} {...rootProps} className={wrapClass}>
        <Slot.Root onClick={() => onOpenChange(true)}>{field as ReactElement}</Slot.Root>
        {input}
        {clear}
        {joinedActions}
        {children === undefined ? null : (
          <ActionSheet open={open} onOpenChange={onOpenChange}>
            <ActionSheetContent title={sheetTitle} {...sheetProps}>
              {children}
            </ActionSheetContent>
          </ActionSheet>
        )}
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
          {joinedActions}
        </div>
      </PopoverPrimitive.Anchor>
      <PopoverPrimitive.Portal container={container}>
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
          className={cn(
            popoverClass,
            "relative max-h-(--radix-popover-content-available-height) overflow-y-auto",
            popoverProps?.className ?? "w-auto",
          )}
        >
          {children}
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}
