import { TriangleAlertIcon } from "lucide-react";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { createLeaveGate, guardUnload, runSave } from "../lib/dirty";
import { useKitWords } from "../lib/words";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "../ui/alert-dialog";
import { Button } from "../ui/button";

/*
 * Protects a form with unsaved changes. While `dirty` is true the browser asks
 * before the tab is closed or reloaded (its own prompt), and `confirmLeave()`
 * asks in a dialog before the application's own navigation. The kit has no
 * router, so the application calls it: from a link's click handler, or from
 * its router's blocker.
 *
 *   const { confirmLeave, dialogProps } = useUnsavedChanges(isDirty(saved, form), { onSave: save });
 *
 *   <a href="/basvurular" onClick={async (e) => { e.preventDefault(); if (await confirmLeave()) navigate("/basvurular"); }}>
 *   <UnsavedChangesDialog {...dialogProps} />
 *
 *   // react-router: ask when the blocker stops a navigation
 *   const blocker = useBlocker(dirty);
 *   useEffect(() => { if (blocker.state === "blocked") confirmLeave().then((ok) => (ok ? blocker.proceed() : blocker.reset())); }, [blocker, confirmLeave]);
 */

/** Options of `useUnsavedChanges`. */
export type UnsavedChangesOptions = {
  /**
   * Saves the form for "Kaydet ve çık" (the dialog shows that button only
   * when this is given). A promise keeps the dialog open with a spinner. To
   * keep the user on the page (a validation failure, a server error) throw an
   * `Error` with the message to show, or return `false`: the user stays and
   * the edits are not lost. Any other outcome means saved, and the user leaves.
   */
  onSave?: () => unknown | Promise<unknown>;
  /** Asks through the browser's own prompt before the tab closes or reloads while dirty (default true). */
  beforeUnload?: boolean;
};

/** Props of `UnsavedChangesDialog`. */
export type UnsavedChangesDialogProps = {
  open: boolean;
  /** Called with `false` when the user stays: the "Sayfada kal" button or Escape. */
  onOpenChange: (open: boolean) => void;
  /** Called when the user leaves ("Çık", or "Kaydet ve çık" once `onSave` succeeded); close the dialog here. */
  onLeave: () => void;
  /** Shows "Kaydet ve çık"; see `UnsavedChangesOptions.onSave`. */
  onSave?: () => unknown | Promise<unknown>;
  title?: string;
  description?: ReactNode;
  stayLabel?: string;
  leaveLabel?: string;
  saveLabel?: string;
  /** Text of the save button while `onSave` runs. */
  pendingLabel?: string;
  /** Shown when `onSave` fails without a message of its own. */
  errorFallback?: string;
};

/** What `useUnsavedChanges` returns. */
export type UnsavedChangesGuard = {
  /**
   * Resolves `true` at once when nothing is dirty; otherwise opens the dialog
   * and resolves with the choice (`true` to leave, `false` to stay). Asking
   * again while it is open returns the same answer.
   */
  confirmLeave: () => Promise<boolean>;
  /** Spread onto `UnsavedChangesDialog`. */
  dialogProps: Pick<UnsavedChangesDialogProps, "open" | "onOpenChange" | "onLeave" | "onSave">;
};

/**
 * Guards a dirty form: the browser's prompt before the tab closes, and
 * `confirmLeave()` for the application's own navigation (render
 * `UnsavedChangesDialog` with `dialogProps`). Compute `dirty` with `isDirty`
 * from `lib/dirty`. A form in a component of its own tells it in
 * `useLayoutEffect`: after `useEffect` it arrives a moment late, and an Escape
 * right after a letter leaves without a question.
 */
export function useUnsavedChanges(
  dirty: boolean,
  { onSave, beforeUnload = true }: UnsavedChangesOptions = {},
): UnsavedChangesGuard {
  const [open, setOpen] = useState(false);
  const [gate] = useState(() => createLeaveGate(setOpen));
  const dirtyNow = useRef(dirty);
  dirtyNow.current = dirty;
  // After "Çık" the application may leave with a plain link (a full page
  // load): the browser's prompt would ask a second time.
  const leaving = useRef(false);

  useEffect(() => {
    if (!dirty || !beforeUnload) return;
    return guardUnload(window, () => leaving.current);
  }, [dirty, beforeUnload]);

  // A page that goes away with the question open has answered it.
  useEffect(() => () => gate.settle(false), [gate]);

  const confirmLeave = useCallback(async () => {
    if (!dirtyNow.current) return true;
    const leave = await gate.ask();
    if (leave) {
      leaving.current = true;
      setTimeout(() => {
        leaving.current = false;
      }, 1000);
    }
    return leave;
  }, [gate]);

  return {
    confirmLeave,
    dialogProps: {
      open,
      onOpenChange: (next) => {
        if (!next) gate.settle(false);
      },
      onLeave: () => gate.settle(true),
      onSave,
    },
  };
}

/**
 * The dialog behind `confirmLeave`: "Kaydedilmemiş değişiklikler var" with
 * "Sayfada kal" (focused first), "Çık" and, when `onSave` is given, "Kaydet
 * ve çık". Buttons stack on phones with "Sayfada kal" at the bottom, under
 * the thumb; Escape stays.
 */
export function UnsavedChangesDialog({
  open,
  onOpenChange,
  onLeave,
  onSave,
  title: ownTitle,
  description: ownDescription,
  stayLabel: ownStayLabel,
  leaveLabel: ownLeaveLabel,
  saveLabel: ownSaveLabel,
  pendingLabel: ownPendingLabel,
  errorFallback: ownErrorFallback,
}: UnsavedChangesDialogProps) {
  const say = useKitWords();
  const title = ownTitle ?? say("Kaydedilmemiş değişiklikler var");
  const description = ownDescription ?? say("Sayfadan çıkarsanız yaptığınız değişiklikler kaybolur.");
  const stayLabel = ownStayLabel ?? say("Sayfada kal");
  const leaveLabel = ownLeaveLabel ?? say("Çık");
  const saveLabel = ownSaveLabel ?? say("Kaydet ve çık");
  const pendingLabel = ownPendingLabel ?? say("Kaydediliyor…");
  const errorFallback = ownErrorFallback ?? say("Kaydedilemedi. Yeniden deneyin.");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();

  // Reset on every opening, during render so the first frame is already clean.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setError(undefined);
      setPending(false);
    }
  }

  const save = async () => {
    if (!onSave || pending) return;
    setError(undefined);
    setPending(true);
    const message = await runSave(onSave, errorFallback);
    if (message !== null) {
      setError(message);
      setPending(false);
      return;
    }
    // Stays pending: the dialog fades out as it was, spinner included.
    onLeave();
  };

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (pending) return;
        onOpenChange(next);
      }}
    >
      <AlertDialogContent>
        <div data-slot="unsaved-changes-dialog" className="flex gap-4">
          <span
            aria-hidden
            className="grid size-10 shrink-0 place-items-center rounded-full bg-(--status-warning-bg) text-(--status-warning-fg)"
          >
            <TriangleAlertIcon className="size-5" />
          </span>
          <div className="grid min-w-0 flex-1 content-start gap-1.5 pt-1.5">
            <AlertDialogTitle>{title}</AlertDialogTitle>
            <AlertDialogDescription>{description}</AlertDialogDescription>
          </div>
        </div>
        {error ? (
          <p role="alert" className="text-(--status-danger-fg) text-sm">
            {error}
          </p>
        ) : null}
        {/* The first button is the bottom one on phones: the safe choice. */}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <AlertDialogCancel disabled={pending}>{stayLabel}</AlertDialogCancel>
          <Button type="button" variant="destructive" disabled={pending} onClick={onLeave}>
            {leaveLabel}
          </Button>
          {onSave ? (
            <Button type="button" loading={pending} loadingText={pendingLabel} onClick={() => void save()}>
              {saveLabel}
            </Button>
          ) : null}
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
}
