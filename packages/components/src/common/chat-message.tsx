import { CircleAlertIcon, RefreshCwIcon, SparklesIcon, ThumbsDownIcon, ThumbsUpIcon } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { formatTime } from "../lib/format";
import { closeStreamingMarkdown } from "../lib/markdown-stream";
import { cn } from "../lib/utils";
import { Button } from "../ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "../ui/tooltip";
import { CopyButton } from "./copy-button";
import { Markdown, type MarkdownLink } from "./markdown";

/** Who wrote a chat message. */
export type ChatMessageFrom = "user" | "assistant";

/** The user's verdict on an answer. */
export type ChatFeedback = "up" | "down" | null;

/** Three dots that pulse while an answer has not started yet. */
function Pending({ label }: { label: string }) {
  return (
    <span data-slot="chat-message-pending" className="inline-flex h-6 items-center gap-1">
      <span className="sr-only">{label}</span>
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          aria-hidden
          className="size-1.5 rounded-full bg-(--text-subtle) forced-colors:bg-[CanvasText] motion-safe:animate-pulse"
          style={{ animationDelay: `${i * 160}ms` }}
        />
      ))}
    </span>
  );
}

/**
 * One message in an assistant chat: the user's text in a bubble on the end
 * side, the assistant's answer as Markdown across the width. While
 * `streaming`, half-written Markdown is closed for the moment
 * (`lib/markdown-stream`) and a caret follows the text.
 */
export function ChatMessage({
  from,
  content,
  streaming = false,
  name,
  avatar,
  time,
  error,
  onRetry,
  steps,
  actions,
  renderLink,
  userLabel = "Siz",
  assistantLabel = "Asistan",
  pendingLabel = "Yanıt hazırlanıyor",
  retryLabel = "Yeniden dene",
  className,
  children,
  ...props
}: Omit<ComponentProps<"div">, "content"> & {
  from: ChatMessageFrom;
  /** The text: plain for the user, Markdown for the assistant. `children` replaces it. */
  content?: string;
  /** The answer is still arriving. */
  streaming?: boolean;
  /** Shown above an assistant answer and read before every message. */
  name?: string;
  /** The assistant's picture on wide screens; a sparkle by default. */
  avatar?: ReactNode;
  time?: Date;
  /** Why the answer stopped or failed, under the text. */
  error?: ReactNode;
  onRetry?: () => void;
  /** Above the answer: the `Reasoning` and `ToolCall`s that led to it. */
  steps?: ReactNode;
  /** Under the answer: usually `ChatMessageActions`. */
  actions?: ReactNode;
  /** Passed to `Markdown`: e.g. `citationLinks(sources)` draws `[1](#kaynak-1)` as a `Citation`. */
  renderLink?: (link: MarkdownLink) => ReactNode | undefined;
  userLabel?: string;
  assistantLabel?: string;
  pendingLabel?: string;
  retryLabel?: string;
}) {
  const user = from === "user";
  const who = name ?? (user ? userLabel : assistantLabel);
  const empty = !children && !content;

  const failure = error ? (
    <div
      data-slot="chat-message-error"
      className="flex flex-wrap items-center gap-x-3 gap-y-1 text-(--status-danger-fg) text-sm"
    >
      <span className="inline-flex min-w-0 items-start gap-1.5">
        <CircleAlertIcon aria-hidden className="mt-0.5 size-4 shrink-0" />
        <span className="min-w-0">{error}</span>
      </span>
      {onRetry ? (
        <Button type="button" variant="outline" size="sm" onClick={onRetry}>
          <RefreshCwIcon aria-hidden />
          {retryLabel}
        </Button>
      ) : null}
    </div>
  ) : null;

  if (user) {
    return (
      <div
        data-slot="chat-message"
        data-from="user"
        className={cn("flex flex-col items-end gap-1", className)}
        {...props}
      >
        <div className="max-w-[85%] rounded-2xl rounded-ee-md bg-(--surface-muted) px-4 py-2.5 text-foreground text-md leading-6 [overflow-wrap:anywhere] md:max-w-[75%] md:text-sm">
          <span className="sr-only">{who}: </span>
          {children ?? <p className="whitespace-pre-wrap">{content}</p>}
        </div>
        {time ? <time className="px-1 text-muted-foreground text-xs tabular">{formatTime(time)}</time> : null}
        {failure}
      </div>
    );
  }

  return (
    <div
      data-slot="chat-message"
      data-from="assistant"
      data-streaming={streaming || undefined}
      aria-busy={streaming || undefined}
      className={cn("flex gap-3", className)}
      {...props}
    >
      <span
        aria-hidden
        className="hidden size-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-brand-subtle text-brand-ink md:flex"
      >
        {avatar ?? <SparklesIcon className="size-4" />}
      </span>
      <div className="grid min-w-0 flex-1 gap-2">
        {name || time ? (
          <p className="flex items-baseline gap-2 text-xs">
            {name ? <span className="font-medium text-strong">{name}</span> : null}
            {time ? <time className="text-muted-foreground tabular">{formatTime(time)}</time> : null}
          </p>
        ) : null}
        {steps ? (
          <div data-slot="chat-message-steps" className="grid gap-2">
            {steps}
          </div>
        ) : null}
        <div
          className={cn(
            "min-w-0 md:pt-1",
            empty && !streaming && "hidden",
            empty && streaming && steps && "hidden",
            // The caret after the last paragraph while the text streams.
            streaming &&
              "[&_[data-slot=markdown]>p:last-child]:after:ms-0.5 [&_[data-slot=markdown]>p:last-child]:after:text-brand-ink [&_[data-slot=markdown]>p:last-child]:after:content-['▍'] [&_[data-slot=markdown]>p:last-child]:after:motion-safe:animate-pulse",
          )}
        >
          <span className="sr-only">{who}: </span>
          {empty && streaming ? (
            <Pending label={pendingLabel} />
          ) : (
            (children ??
            (content ? (
              <Markdown
                variant="compact"
                source={streaming ? closeStreamingMarkdown(content) : content}
                renderLink={renderLink}
              />
            ) : null))
          )}
        </div>
        {failure}
        {actions && !streaming ? actions : null}
      </div>
    </div>
  );
}

function ActionButton({
  label,
  pressed,
  onClick,
  children,
}: {
  label: string;
  pressed?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={label}
          aria-pressed={pressed}
          onClick={onClick}
          className={cn("text-muted-foreground", pressed && "bg-(--surface-selected) text-strong")}
        >
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

/**
 * The buttons under an assistant answer: copy, regenerate and thumbs up or
 * down. Always visible (touch has no hover); pass only the ones you handle.
 */
export function ChatMessageActions({
  copyValue,
  onRegenerate,
  feedback,
  onFeedbackChange,
  label = "Yanıt eylemleri",
  copyLabel = "Yanıtı kopyala",
  regenerateLabel = "Yeniden oluştur",
  upLabel = "İyi yanıt",
  downLabel = "Kötü yanıt",
  className,
  children,
  ...props
}: ComponentProps<"div"> & {
  /** The answer's text; shows the copy button. */
  copyValue?: string;
  onRegenerate?: () => void;
  feedback?: ChatFeedback;
  /** Shows the thumbs; pressing the chosen one again clears it. */
  onFeedbackChange?: (feedback: ChatFeedback) => void;
  label?: string;
  copyLabel?: string;
  regenerateLabel?: string;
  upLabel?: string;
  downLabel?: string;
}) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset would draw a legend and a border around four buttons.
    <div
      role="group"
      aria-label={label}
      data-slot="chat-message-actions"
      className={cn("-ms-2 flex flex-wrap items-center gap-0.5", className)}
      {...props}
    >
      {copyValue ? (
        <CopyButton
          value={copyValue}
          label={copyLabel}
          className="size-[max(var(--control-h-sm),2.25rem)] md:size-(--control-h-sm)"
        />
      ) : null}
      {onRegenerate ? (
        <ActionButton label={regenerateLabel} onClick={onRegenerate}>
          <RefreshCwIcon aria-hidden />
        </ActionButton>
      ) : null}
      {onFeedbackChange ? (
        <>
          <ActionButton
            label={upLabel}
            pressed={feedback === "up"}
            onClick={() => onFeedbackChange(feedback === "up" ? null : "up")}
          >
            <ThumbsUpIcon aria-hidden />
          </ActionButton>
          <ActionButton
            label={downLabel}
            pressed={feedback === "down"}
            onClick={() => onFeedbackChange(feedback === "down" ? null : "down")}
          >
            <ThumbsDownIcon aria-hidden />
          </ActionButton>
        </>
      ) : null}
      {children}
    </div>
  );
}
