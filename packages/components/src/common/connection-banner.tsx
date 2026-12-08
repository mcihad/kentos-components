import { CircleCheckIcon, WifiOffIcon } from "lucide-react";
import { type ComponentProps, useEffect, useRef, useState } from "react";
import { useOnline } from "../lib/use-online";
import { cn } from "../lib/utils";

/*
 * A strip that tells the user the connection is gone and, once it is back,
 * confirms it for a few seconds. It is a polite live region that stays
 * mounted (empty and without height while all is well), so screen readers
 * announce each change. Place it where AppShellBanner goes, above the app
 * bar: it takes the shell's banner area itself.
 *
 *   <AppShell>
 *     <ConnectionBanner />
 *     <AppShellHeader>…</AppShellHeader>
 *   </AppShell>
 */

/** What a ConnectionBanner shows: the offline warning, the reconnected confirmation or nothing. */
export type ConnectionPhase = "offline" | "reconnected" | null;

/**
 * Decides what the banner shows. `status` "offline" and "online" force the
 * warning and the confirmation (demos, tests); "auto" follows the browser:
 * the warning while offline, the confirmation while `reconnected`.
 */
export function connectionPhase(
  status: "auto" | "offline" | "online",
  online: boolean,
  reconnected: boolean,
): ConnectionPhase {
  if (status === "offline") return "offline";
  if (status === "online") return "reconnected";
  if (!online) return "offline";
  return reconnected ? "reconnected" : null;
}

/** The "bağlantı yok" warning and "yeniden kuruldu" confirmation strip for the shell's banner area. */
export function ConnectionBanner({
  status = "auto",
  offlineText = "İnternet bağlantısı yok. Bağlantı gelince yeniden deneyin.",
  onlineText = "Bağlantı yeniden kuruldu",
  hideAfter = 4000,
  className,
  ...props
}: ComponentProps<"div"> & {
  /**
   * "auto" (default) follows the browser; "offline" and "online" force the
   * warning and the (kept) confirmation, to show or test each state.
   */
  status?: "auto" | "offline" | "online";
  offlineText?: string;
  onlineText?: string;
  /** How long the confirmation stays after the connection returns, in ms. */
  hideAfter?: number;
}) {
  const online = useOnline();
  const [reconnected, setReconnected] = useState(false);
  const wasOffline = useRef(false);

  // Remember an offline spell, and confirm when it ends.
  useEffect(() => {
    if (status !== "auto") return;
    if (!online) {
      wasOffline.current = true;
      setReconnected(false);
    } else if (wasOffline.current) {
      wasOffline.current = false;
      setReconnected(true);
    }
  }, [online, status]);

  // The confirmation hides itself.
  useEffect(() => {
    if (!reconnected || status !== "auto") return;
    const timer = window.setTimeout(() => setReconnected(false), hideAfter);
    return () => window.clearTimeout(timer);
  }, [reconnected, status, hideAfter]);

  const phase = connectionPhase(status, online, reconnected);
  const Icon = phase === "offline" ? WifiOffIcon : CircleCheckIcon;

  return (
    <div
      role="status"
      aria-live="polite"
      data-slot="connection-banner"
      data-phase={phase ?? undefined}
      className={
        phase
          ? cn(
              "flex min-h-10 animate-in items-center justify-center gap-2 border-b px-4 py-2 text-center text-sm duration-(--duration-base) [grid-area:banner] fade-in-0 print:hidden",
              phase === "offline" &&
                "border-(--status-warning-border) bg-(--status-warning-bg) text-(--status-warning-fg)",
              phase === "reconnected" &&
                "border-(--status-success-border) bg-(--status-success-bg) text-(--status-success-fg)",
              className,
            )
          : "[grid-area:banner]"
      }
      {...props}
    >
      {phase ? (
        <>
          <Icon aria-hidden className="size-4 shrink-0" />
          <span className="min-w-0">{phase === "offline" ? offlineText : onlineText}</span>
        </>
      ) : null}
    </div>
  );
}
