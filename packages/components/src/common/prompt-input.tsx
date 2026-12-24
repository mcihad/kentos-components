import { ArrowUpIcon, FileTextIcon, type LucideIcon, SquareIcon, XIcon } from "lucide-react";
import { type ComponentProps, type KeyboardEvent, type ReactNode, useState } from "react";
import { cn } from "../lib/utils";
import { Button } from "../ui/button";
import { Textarea } from "../ui/textarea";

/** Enter sends on a keyboard; on touch screens it starts a new line and the button sends. */
function sendsOnEnter(event: KeyboardEvent<HTMLTextAreaElement>): boolean {
  if (event.key !== "Enter" || event.shiftKey || event.altKey || event.nativeEvent.isComposing) return false;
  if (typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)").matches) return false;
  return true;
}

/**
 * The box the user writes to an assistant in: a field that grows with the
 * text, attachments above it, tools and the send button under it. While an
 * answer streams the send button becomes a stop button. Enter sends on a
 * keyboard (Shift+Enter: new line); on touch screens Enter is a new line.
 */
export function PromptInput({
  value: valueProp,
  defaultValue = "",
  onValueChange,
  onSubmit,
  onStop,
  streaming = false,
  disabled = false,
  placeholder = "Bir şey sorun…",
  label = "Mesaj",
  sendLabel = "Gönder",
  stopLabel = "Yanıtı durdur",
  maxRows = 8,
  maxLength,
  attachments,
  tools,
  className,
  ...props
}: Omit<ComponentProps<"form">, "onSubmit" | "defaultValue"> & {
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /** Called with the trimmed text; an uncontrolled field then empties itself. */
  onSubmit: (value: string) => void;
  /** Shows the stop button while `streaming`. */
  onStop?: () => void;
  streaming?: boolean;
  disabled?: boolean;
  placeholder?: string;
  /** The field's accessible name. */
  label?: string;
  sendLabel?: string;
  stopLabel?: string;
  /** Lines it grows to before it scrolls. */
  maxRows?: number;
  maxLength?: number;
  /** Above the field: chips of attached files or quoted text. */
  attachments?: ReactNode;
  /** Start of the bottom row: attach, model or mode buttons. */
  tools?: ReactNode;
}) {
  const [inner, setInner] = useState(defaultValue);
  const value = valueProp ?? inner;
  const setValue = (next: string) => {
    if (valueProp === undefined) setInner(next);
    onValueChange?.(next);
  };
  const text = value.trim();
  const canSend = !disabled && !streaming && text.length > 0;
  const stopping = streaming && onStop;

  const send = () => {
    if (!canSend) return;
    onSubmit(text);
    if (valueProp === undefined) setInner("");
  };

  return (
    <form
      data-slot="prompt-input"
      data-disabled={disabled || undefined}
      className={cn(
        "grid gap-2 rounded-xl border border-(--input-border) bg-(--input-bg) p-2 shadow-(--shadow-sm) transition-[border-color,box-shadow] duration-(--duration-fast) focus-within:border-(--input-border-focus) focus-within:shadow-(--focus-shadow-bordered) data-disabled:bg-(--surface-muted) data-disabled:opacity-70",
        className,
      )}
      onSubmit={(event) => {
        event.preventDefault();
        send();
      }}
      {...props}
    >
      {attachments ? (
        <div data-slot="prompt-input-attachments" className="flex flex-wrap gap-2 px-1 pt-1">
          {attachments}
        </div>
      ) : null}
      <Textarea
        aria-label={label}
        placeholder={placeholder}
        value={value}
        disabled={disabled}
        maxLength={maxLength}
        minRows={1}
        maxRows={maxRows}
        onChange={(event) => setValue(event.target.value)}
        onKeyDown={(event) => {
          if (!sendsOnEnter(event)) return;
          event.preventDefault();
          send();
        }}
        className="border-0 bg-transparent px-2 py-1.5 shadow-none hover:border-0 focus-visible:shadow-none disabled:bg-transparent disabled:opacity-100"
      />
      <div data-slot="prompt-input-footer" className="flex items-center gap-1">
        <div className="flex min-w-0 flex-1 items-center gap-1">{tools}</div>
        {stopping ? (
          <Button type="button" size="icon" aria-label={stopLabel} onClick={onStop} className="rounded-full">
            <SquareIcon aria-hidden className="fill-current" />
          </Button>
        ) : (
          <Button
            type="submit"
            size="icon"
            aria-label={sendLabel}
            disabled={!canSend}
            className="rounded-full"
          >
            <ArrowUpIcon aria-hidden />
          </Button>
        )}
      </div>
    </form>
  );
}

/**
 * A file or quote attached to a prompt, shown in `PromptInput`'s
 * `attachments`. The remove button keeps a 40px hit area on touch.
 */
export function PromptAttachment({
  name,
  meta,
  icon: Icon = FileTextIcon,
  onRemove,
  removeLabel = "Kaldır",
  className,
  ...props
}: ComponentProps<"div"> & {
  name: string;
  /** A short second line: size, page count, "Yükleniyor". */
  meta?: ReactNode;
  icon?: LucideIcon;
  onRemove?: () => void;
  removeLabel?: string;
}) {
  return (
    <div
      data-slot="prompt-attachment"
      className={cn(
        "flex max-w-full min-w-0 items-center gap-2 rounded-lg border bg-card py-1.5 ps-2 pe-1",
        className,
      )}
      {...props}
    >
      <span className="grid size-8 shrink-0 place-items-center rounded-md bg-(--surface-muted) text-muted-foreground">
        <Icon aria-hidden className="size-4" />
      </span>
      <span className="grid min-w-0 max-w-48 leading-tight">
        <span className="truncate font-medium text-sm text-strong">{name}</span>
        {meta ? <span className="truncate text-muted-foreground text-xs">{meta}</span> : null}
      </span>
      {onRemove ? (
        <button
          type="button"
          aria-label={`${removeLabel}: ${name}`}
          onClick={onRemove}
          className="relative grid size-8 shrink-0 place-items-center rounded-md text-muted-foreground outline-none after:absolute after:-inset-1 after:content-[''] hover:bg-(--surface-hover) hover:text-foreground focus-visible:shadow-(--focus-shadow) md:size-6 md:pointer-coarse:size-8 md:pointer-fine:after:hidden"
        >
          <XIcon aria-hidden className="size-4" />
        </button>
      ) : null}
    </div>
  );
}
