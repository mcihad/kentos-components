import { CircleCheckIcon, CircleXIcon, InboxIcon, type LucideIcon } from "lucide-react";
import type * as React from "react";
import { useEffect, useRef } from "react";
import { cn } from "../lib/utils";
import { useKitWords } from "../lib/words";
import { Button } from "../ui/button";
import { CopyButton } from "./copy-button";

/** Shown when a list has nothing to show; says what to do next. */
export function EmptyState({
  icon: Icon = InboxIcon,
  title,
  children,
  action,
  className,
}: {
  icon?: LucideIcon;
  title: string;
  children?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      data-slot="empty-state"
      className={cn("flex flex-col items-center gap-2.5 px-6 py-12 text-center", className)}
    >
      <span className="mb-0.5 grid size-12 place-items-center rounded-lg bg-(--surface-muted) text-muted-foreground">
        <Icon aria-hidden className="size-6" strokeWidth={1.75} />
      </span>
      <div className="max-w-sm space-y-1">
        <p className="font-semibold text-md text-strong">{title}</p>
        {children ? <div className="text-muted-foreground text-sm leading-relaxed">{children}</div> : null}
      </div>
      {action}
    </div>
  );
}

/**
 * Shown when loading failed: what went wrong, in the user's language, and a
 * way to try again. Applications turn their errors into `message`; a `title`
 * above it names what could not be loaded.
 */
export function ErrorState({
  icon: Icon = CircleXIcon,
  title,
  message,
  onRetry,
  retryLabel: ownRetryLabel,
  className,
}: {
  icon?: LucideIcon;
  /** What failed, e.g. "Kayıtlar yüklenemedi"; `message` then says why. */
  title?: string;
  message: React.ReactNode;
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
}) {
  const say = useKitWords();
  const retryLabel = ownRetryLabel ?? say("Yeniden dene");
  return (
    <div
      data-slot="error-state"
      className={cn("flex flex-col items-center gap-2.5 px-6 py-12 text-center", className)}
    >
      <span className="mb-0.5 grid size-12 place-items-center rounded-lg bg-status-danger-bg text-status-danger-fg">
        <Icon aria-hidden className="size-6" strokeWidth={1.75} />
      </span>
      <div className="max-w-sm space-y-1">
        {title ? <p className="font-semibold text-md text-strong">{title}</p> : null}
        <div className="text-muted-foreground text-sm leading-relaxed">{message}</div>
      </div>
      {onRetry ? (
        <Button variant="outline" size="sm" onClick={onRetry}>
          {retryLabel}
        </Button>
      ) : null}
    </div>
  );
}

/**
 * Shown when an action finished (an application was received, a payment went
 * through): says what happened, optionally the reference number to quote
 * with a copy button, and what to do next. Announced as a status.
 */
export function SuccessState({
  icon: Icon = CircleCheckIcon,
  title,
  children,
  reference,
  copyLabel: ownCopyLabel,
  actions,
  autoFocus = false,
  className,
  ...props
}: Omit<React.ComponentProps<"div">, "title" | "autoFocus"> & {
  icon?: LucideIcon;
  title: string;
  children?: React.ReactNode;
  /** A number the user keeps, e.g. `{ label: "Takip no", value: "2026-000123" }`. */
  reference?: { label: string; value: string };
  /** Accessible name of the reference's copy button. */
  copyLabel?: string;
  /** Next steps (buttons or links); full width on phones. */
  actions?: React.ReactNode;
  /**
   * Moves the focus to the title when the state appears. Turn it on when it
   * replaces the form the user was in (the form's focus is gone with it and a
   * screen reader would not announce the new content); leave it off for a
   * state that is just part of the page.
   */
  autoFocus?: boolean;
}) {
  const say = useKitWords();
  const copyLabel = ownCopyLabel ?? say("Kopyala");
  const heading = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (autoFocus) heading.current?.focus();
  }, [autoFocus]);
  return (
    <div
      role="status"
      data-slot="success-state"
      className={cn("flex flex-col items-center gap-2.5 px-6 py-12 text-center", className)}
      {...props}
    >
      <span className="mb-0.5 grid size-12 place-items-center rounded-lg bg-status-success-bg text-status-success-fg">
        <Icon aria-hidden className="size-6" strokeWidth={1.75} />
      </span>
      <div className="max-w-sm space-y-1">
        <p
          ref={heading}
          // Focusable by script only (-1): the keyboard's tab order stays as it was.
          tabIndex={autoFocus ? -1 : undefined}
          className="rounded-sm font-semibold text-md text-strong outline-none focus-visible:shadow-(--focus-shadow)"
        >
          {title}
        </p>
        {children ? <div className="text-muted-foreground text-sm leading-relaxed">{children}</div> : null}
      </div>
      {reference ? (
        <div
          data-slot="success-state-reference"
          className="mt-1 flex max-w-full items-center gap-1 rounded-md border bg-sunken py-0.5 pr-0.5 pl-3"
        >
          <span className="shrink-0 text-muted-foreground text-sm">{reference.label}</span>
          <code className="tabular min-w-0 truncate font-mono font-semibold text-sm text-strong">
            {reference.value}
          </code>
          <CopyButton value={reference.value} label={copyLabel} className="size-10 md:size-8" />
        </div>
      ) : null}
      {actions ? (
        <div
          data-slot="success-state-actions"
          className="mt-2 flex w-full max-w-sm flex-col gap-2 sm:w-auto sm:max-w-none sm:flex-row sm:flex-wrap sm:justify-center max-sm:[&>*]:w-full"
        >
          {actions}
        </div>
      ) : null}
    </div>
  );
}
