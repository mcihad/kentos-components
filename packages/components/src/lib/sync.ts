/*
 * Records saved on the device while there is no connection, waiting to be
 * sent. Pure helpers over a plain list: the application stores the records
 * (IndexedDB) and sends them; `common/sync-queue` shows them.
 */

/** Where a record stands on its way to the server. */
export type SyncStatus = "waiting" | "sending" | "failed" | "sent";

/** One record waiting to be sent. */
export type SyncItem = {
  id: string;
  /** "Denetim 2026/118". */
  title: string;
  /** What kind of record or where ("İşyeri denetimi · Özlüce Mah."). */
  description?: string;
  /** When it was saved on the device. */
  createdAt: Date;
  status: SyncStatus;
  /** Percent sent (0–100) while `sending`; left out, the bar runs without an end. */
  progress?: number;
  /** Why it failed and what to do, in the user's words. */
  error?: string;
  /** Bytes to send. */
  size?: number;
};

/** The counts of a queue, and the state that matters most. */
export type SyncSummary = Record<SyncStatus, number> & {
  /** Not sent yet: waiting, sending and failed together. */
  pending: number;
  /** Bytes not sent yet. */
  bytes: number;
  /** "sending" while anything is being sent, else "failed", else "waiting"; "sent" when nothing is left. */
  state: SyncStatus;
};

/** Counts a queue by status and says what state it is in. */
export function syncSummary(items: readonly SyncItem[]): SyncSummary {
  const count: Record<SyncStatus, number> = { waiting: 0, sending: 0, failed: 0, sent: 0 };
  let bytes = 0;
  for (const item of items) {
    count[item.status]++;
    if (item.status !== "sent") bytes += item.size ?? 0;
  }
  const state = count.sending ? "sending" : count.failed ? "failed" : count.waiting ? "waiting" : "sent";
  return { ...count, pending: count.waiting + count.sending + count.failed, bytes, state };
}

const order: Record<SyncStatus, number> = { failed: 0, sending: 1, waiting: 2, sent: 3 };

/** The queue in reading order: failed, being sent, waiting (oldest first), then sent (newest first). */
export function sortSyncItems<T extends SyncItem>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => {
    const byStatus = order[a.status] - order[b.status];
    if (byStatus) return byStatus;
    const byTime = a.createdAt.getTime() - b.createdAt.getTime();
    return a.status === "sent" ? -byTime : byTime;
  });
}
