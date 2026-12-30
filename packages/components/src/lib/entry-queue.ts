/*
 * The typed values of a table on their way to the application, for `EntryTable`. One save runs at a time: what somebody
 * types meanwhile goes along with the next one, so a fast typist sends few requests, and a second value of a row is sent
 * only when the application knows the row as the first one left it.
 */

/** Where a typed value stands: it waits for the save before it, is being saved, was saved, or could not be. */
export type EntryState = "waiting" | "saving" | "saved" | "failed";

/** A typed value that the rows of the application do not show yet. */
export type EntryDraft = { value: number | null; state: EntryState };

export type EntryDrafts = ReadonlyMap<string, EntryDraft>;

export type EntryQueue = {
  /** Values that were typed or pasted together, by the keys of their cells. */
  add: (values: ReadonlyMap<string, number | null>) => void;
  /** Tries again what could not be saved. */
  retry: () => void;
  /** Gives the saved value back to a cell whose typed one could not be saved. */
  drop: (key: string) => void;
  /** The application has new rows: they say what was saved, so the typed values make room for them. */
  settle: () => void;
};

/** Whether something is typed that the application does not have: it waits, is on its way, or could not be saved. */
export const isUnsaved = (draft: EntryDraft): boolean => draft.state !== "saved";

export function createEntryQueue({
  save,
  onChange,
}: {
  /** Saves some values; what it throws, or a promise that fails, leaves them marked as not saved. */
  save: (values: ReadonlyMap<string, number | null>) => unknown;
  onChange: (drafts: EntryDrafts) => void;
}): EntryQueue {
  let drafts: EntryDrafts = new Map();
  let running = false;

  const change = (next: Map<string, EntryDraft>) => {
    drafts = next;
    onChange(drafts);
  };
  const turn = (from: EntryState, to: EntryState) =>
    new Map(
      Array.from(drafts, ([key, draft]) => [key, draft.state === from ? { ...draft, state: to } : draft]),
    );

  const run = async () => {
    if (running) return;
    const waiting = Array.from(drafts).filter(([, draft]) => draft.state === "waiting");
    if (waiting.length === 0) return;
    running = true;
    change(turn("waiting", "saving"));
    let saved = true;
    try {
      await save(new Map(waiting.map(([key, draft]) => [key, draft.value])));
    } catch {
      saved = false;
    }
    running = false;
    // What was typed again meanwhile waits already, and stays as it is.
    change(turn("saving", saved ? "saved" : "failed"));
    // The next save begins once the application has drawn the rows that this one changed.
    setTimeout(run);
  };

  return {
    add(values) {
      const next = new Map(drafts);
      for (const [key, value] of values) next.set(key, { value, state: "waiting" });
      change(next);
      void run();
    },
    retry() {
      change(turn("failed", "waiting"));
      void run();
    },
    drop(key) {
      if (drafts.get(key)?.state !== "failed") return;
      const next = new Map(drafts);
      next.delete(key);
      change(next);
    },
    settle() {
      const next = new Map(Array.from(drafts).filter(([, draft]) => isUnsaved(draft)));
      if (next.size < drafts.size) change(next);
    },
  };
}
