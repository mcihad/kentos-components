import { CheckIcon, PencilIcon, XIcon } from "lucide-react";
import {
  type ComponentProps,
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { cn } from "../lib/utils";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Textarea } from "../ui/textarea";

/*
 * A value you can change in place: detail pages, inside DescriptionList
 * values. Shows the value with a pencil; the pencil turns it into a field with
 * save (✓) and cancel (×) buttons. Enter saves (Ctrl/⌘+Enter in a multi-line
 * field), Escape cancels. `onSave` may return a promise: the field waits,
 * stays open with an error if it rejects, and closes when it succeeds.
 *
 *   <DescriptionItem label="Telefon">
 *     <InlineEdit label="Telefon" value={phone} onSave={savePhone} validate={checkPhone} />
 *   </DescriptionItem>
 */

/** What saving a draft comes to before `onSave` is called. */
export type InlineEditCheck =
  | { status: "unchanged" }
  | { status: "invalid"; message: string }
  | { status: "ready"; value: string };

/** Decides what saving a draft comes to: trimmed, refused by `validate`, unchanged, or ready for `onSave`. */
export function checkInlineEdit(
  draft: string,
  value: string,
  validate?: (value: string) => string | null | undefined,
): InlineEditCheck {
  const next = draft.trim();
  const message = validate?.(next);
  if (message) return { status: "invalid", message };
  if (next === value) return { status: "unchanged" };
  return { status: "ready", value: next };
}

/** Runs `onSave`; resolves `true` when it finished and `false` when it threw or its promise rejected. */
export async function saveInlineEdit(value: string, onSave: (value: string) => unknown): Promise<boolean> {
  try {
    await onSave(value);
    return true;
  } catch {
    return false;
  }
}

/** What a key press in the field does: Enter saves (Ctrl/⌘+Enter when `multiline`), Escape cancels, else `null`. */
export function inlineEditKeyAction(
  event: { key: string; ctrlKey?: boolean; metaKey?: boolean; isComposing?: boolean },
  multiline = false,
): "save" | "cancel" | null {
  if (event.isComposing) return null;
  if (event.key === "Escape") return "cancel";
  if (event.key === "Enter") return !multiline || event.ctrlKey || event.metaKey ? "save" : null;
  return null;
}

/** A value with a pencil that edits it in place; for label–value details. */
export function InlineEdit({
  label,
  value,
  defaultValue = "",
  onSave,
  validate,
  multiline = false,
  rows,
  type,
  inputMode,
  maxLength,
  placeholder,
  display,
  emptyText = "Boş",
  readOnly = false,
  editing,
  defaultEditing = false,
  onEditingChange,
  editLabel = (name) => `${name} düzenle`,
  saveLabel = "Kaydet",
  cancelLabel = "Vazgeç",
  errorText = "Kaydedilemedi. Yeniden deneyin.",
  className,
  ...props
}: Omit<ComponentProps<"div">, "defaultValue" | "onChange" | "children"> & {
  /** What the value is called ("Telefon"): names the pencil and the field. */
  label: string;
  /** The saved value. Leave it out to let the component keep it (starting from `defaultValue`). */
  value?: string;
  defaultValue?: string;
  /** Called with the trimmed new value; may return a promise (then the field waits for it). */
  onSave: (value: string) => unknown;
  /** Returns a sentence to refuse the (trimmed) value, or `null` to accept it. */
  validate?: (value: string) => string | null | undefined;
  /** A textarea: Enter makes a line, Ctrl/⌘+Enter saves. */
  multiline?: boolean;
  /** Starting height of the multi-line field, in lines. */
  rows?: number;
  type?: "text" | "tel" | "email" | "url";
  inputMode?: ComponentProps<"input">["inputMode"];
  maxLength?: number;
  /** Hint inside the empty field. */
  placeholder?: string;
  /** What to show for the value when not editing (a formatted number, a link). */
  display?: ReactNode;
  /** Shown, muted, when the value is empty. */
  emptyText?: string;
  /** Only shows the value: no pencil. */
  readOnly?: boolean;
  /** Controlled edit mode; with `onEditingChange`. */
  editing?: boolean;
  /** Uncontrolled: start in edit mode. */
  defaultEditing?: boolean;
  onEditingChange?: (editing: boolean) => void;
  editLabel?: (label: string) => string;
  saveLabel?: string;
  cancelLabel?: string;
  /** Shown when `onSave` rejects. */
  errorText?: string;
}) {
  const [savedValue, setSavedValue] = useState(defaultValue);
  const current = value ?? savedValue;
  const [ownEditing, setOwnEditing] = useState(defaultEditing);
  const open = !readOnly && (editing ?? ownEditing);
  const [draft, setDraft] = useState(current);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const errorId = useId();

  // A fresh draft every time the field opens, however it was opened.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setDraft(current);
      setError(null);
      setPending(false);
    }
  }

  const field = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
  const pencil = useRef<HTMLButtonElement>(null);
  const focused = useRef(open);
  const returnFocus = useRef(false);
  // Focus follows the mode: into the field when it opens, back to the pencil
  // when the person closes it. Not on first render: a page that opens with an
  // open field must not steal focus.
  useEffect(() => {
    if (focused.current === open) return;
    focused.current = open;
    if (open) {
      const el = field.current;
      if (!el) return;
      el.focus();
      try {
        el.setSelectionRange(el.value.length, el.value.length);
      } catch {
        // email and number fields have no caret to move.
      }
    } else if (returnFocus.current) {
      returnFocus.current = false;
      pencil.current?.focus();
    }
  }, [open]);

  const setEditing = (next: boolean) => {
    if (editing === undefined) setOwnEditing(next);
    onEditingChange?.(next);
  };

  const cancel = () => {
    if (pending) return;
    returnFocus.current = true;
    setError(null);
    setEditing(false);
  };

  const save = async () => {
    if (pending) return;
    const check = checkInlineEdit(draft, current, validate);
    if (check.status === "invalid") {
      setError(check.message);
      field.current?.focus();
      return;
    }
    if (check.status === "unchanged") {
      cancel();
      return;
    }
    setError(null);
    setPending(true);
    const saved = await saveInlineEdit(check.value, onSave);
    setPending(false);
    if (!saved) {
      setError(errorText);
      field.current?.focus();
      return;
    }
    if (value === undefined) setSavedValue(check.value);
    returnFocus.current = true;
    setEditing(false);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    const action = inlineEditKeyAction(
      { key: e.key, ctrlKey: e.ctrlKey, metaKey: e.metaKey, isComposing: e.nativeEvent.isComposing },
      multiline,
    );
    if (!action) return;
    e.preventDefault();
    if (action === "save") void save();
    else cancel();
  };

  const empty = current === "";
  const fieldProps = {
    "aria-label": label,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error ? errorId : undefined,
    "aria-busy": pending || undefined,
    readOnly: pending,
    maxLength,
    placeholder,
    onKeyDown,
  };
  return (
    <div
      data-slot="inline-edit"
      data-editing={open || undefined}
      className={cn("group/inline-edit min-w-0", className)}
      {...props}
    >
      {open ? (
        <div className="grid gap-1.5">
          <fieldset
            data-slot="inline-edit-form"
            className={cn("min-w-0", multiline ? "grid gap-2" : "flex items-start gap-2")}
          >
            <legend className="sr-only">{label}</legend>
            {multiline ? (
              <Textarea
                {...fieldProps}
                ref={(el) => {
                  field.current = el;
                }}
                value={draft}
                minRows={rows ?? 2}
                maxRows={8}
                onChange={(e) => {
                  setDraft(e.target.value);
                  setError(null);
                }}
              />
            ) : (
              <Input
                {...fieldProps}
                ref={(el) => {
                  field.current = el;
                }}
                type={type}
                inputMode={inputMode}
                value={draft}
                className="flex-1"
                onChange={(e) => {
                  setDraft(e.target.value);
                  setError(null);
                }}
              />
            )}
            <div className={cn("flex shrink-0 gap-2", multiline && "justify-end")}>
              <Button
                type="button"
                variant="outline"
                size="icon"
                data-slot="inline-edit-save"
                aria-label={saveLabel}
                loading={pending}
                className="text-primary"
                onClick={() => void save()}
                onKeyDown={(e) => e.key === "Escape" && cancel()}
              >
                <CheckIcon aria-hidden />
              </Button>
              <Button
                type="button"
                variant="outline"
                size="icon"
                data-slot="inline-edit-cancel"
                aria-label={cancelLabel}
                disabled={pending}
                onClick={cancel}
                onKeyDown={(e) => e.key === "Escape" && cancel()}
              >
                <XIcon aria-hidden />
              </Button>
            </div>
          </fieldset>
          {error ? (
            <p id={errorId} role="alert" data-slot="inline-edit-error" className="text-destructive text-xs">
              {error}
            </p>
          ) : null}
        </div>
      ) : (
        <div className="flex items-start gap-1.5">
          <span
            data-slot="inline-edit-value"
            className={cn(
              "min-w-0 flex-1 break-words",
              multiline && "whitespace-pre-line",
              empty && "text-subtle",
            )}
          >
            {empty ? emptyText : (display ?? current)}
          </span>
          {readOnly ? null : (
            <Button
              ref={pencil}
              type="button"
              variant="ghost"
              size="icon-xs"
              data-slot="inline-edit-trigger"
              aria-label={editLabel(label)}
              onClick={() => setEditing(true)}
              // 40px hit area from a 24px button; always visible on touch, revealed on hover or focus for a mouse.
              className="relative -my-0.5 shrink-0 transition-opacity duration-(--duration-fast) after:absolute after:-inset-2 pointer-fine:opacity-0 pointer-fine:focus-visible:opacity-100 pointer-fine:group-focus-within/inline-edit:opacity-100 pointer-fine:group-hover/inline-edit:opacity-100"
            >
              <PencilIcon aria-hidden className="size-4" />
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
