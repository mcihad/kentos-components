/*
 * The framework-free half of `common/unsaved-changes`: deciding whether a
 * form was changed, and the question "leave this page?" as a promise.
 */

/** Options of `isDirty`. */
export type IsDirtyOptions = {
  /**
   * `null`, `undefined`, "" and whitespace-only text count as the same
   * "nothing" (a field that was `null` and was typed in and emptied again
   * is not a change). Default false.
   */
  ignoreBlank?: boolean;
};

const isBlank = (value: unknown) => value == null || (typeof value === "string" && value.trim() === "");

const isPlainObject = (value: unknown): value is Record<string, unknown> => {
  if (typeof value !== "object" || value === null) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
};

function same(a: unknown, b: unknown, ignoreBlank: boolean): boolean {
  if (a === b || (Number.isNaN(a) && Number.isNaN(b))) return true;
  if (ignoreBlank && isBlank(a) && isBlank(b)) return true;
  if (a instanceof Date && b instanceof Date)
    return a.getTime() === b.getTime() || (Number.isNaN(a.getTime()) && Number.isNaN(b.getTime()));
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((item, i) => same(item, b[i], ignoreBlank));
  }
  if (isPlainObject(a) && isPlainObject(b)) {
    // A key that is missing reads as `undefined`.
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    for (const key of keys) if (!same(a[key], b[key], ignoreBlank)) return false;
    return true;
  }
  return false;
}

/**
 * Whether `current` differs from `initial`: numbers, text, dates (by time),
 * arrays (in order) and plain objects (key by key, a missing key reads as
 * `undefined`) are compared by value, anything else (a `File`, a class
 * instance) by identity. Use it for `useUnsavedChanges(isDirty(saved, form))`;
 * data with cycles is not supported.
 */
export function isDirty(initial: unknown, current: unknown, options: IsDirtyOptions = {}): boolean {
  return !same(initial, current, options.ignoreBlank ?? false);
}

/**
 * Runs the save behind "Kaydet ve çık" and says how it went: `null` when it
 * worked, otherwise the message to show. A save that throws (an `Error` with
 * a message, or a string) fails with that message, one that throws something
 * else or returns `false` fails with `fallback`; any other result is success.
 */
export async function runSave(save: () => unknown, fallback: string): Promise<string | null> {
  try {
    return (await save()) === false ? fallback : null;
  } catch (error) {
    if (error instanceof Error && error.message) return error.message;
    if (typeof error === "string" && error) return error;
    return fallback;
  }
}

/** Where `guardUnload` listens: `window`. */
export type UnloadTarget = {
  addEventListener: (type: "beforeunload", listener: (event: BeforeUnloadEvent) => void) => void;
  removeEventListener: (type: "beforeunload", listener: (event: BeforeUnloadEvent) => void) => void;
};

/**
 * Makes the browser ask before the tab closes or reloads (its own prompt, in
 * the user's language; phones may skip it). `skip()` is asked at that moment:
 * return `true` to let the page go without a question. Returns the function
 * that removes the guard.
 */
export function guardUnload(target: UnloadTarget, skip: () => boolean = () => false): () => void {
  const ask = (event: BeforeUnloadEvent) => {
    if (skip()) return;
    event.preventDefault();
    // Older browsers show the prompt only when a value is set.
    event.returnValue = "";
  };
  target.addEventListener("beforeunload", ask);
  return () => target.removeEventListener("beforeunload", ask);
}

/** The question "leave this page?" as a promise; see `createLeaveGate`. */
export type LeaveGate = {
  /** Whether a question is waiting for its answer. */
  readonly asking: boolean;
  /** Starts a question and resolves with the answer; while one is open, the same promise. */
  ask: () => Promise<boolean>;
  /** Answers the open question (`true` to leave); nothing happens when none is open. */
  settle: (leave: boolean) => void;
};

/**
 * The promise behind `confirmLeave`: `ask()` opens a question, `settle(true)`
 * (leave) or `settle(false)` (stay) answers it. `onAskingChange` tells a
 * dialog when to open and close. Asking again while a question is open
 * returns the same promise, so two navigations at once ask once.
 */
export function createLeaveGate(onAskingChange?: (asking: boolean) => void): LeaveGate {
  let open: { promise: Promise<boolean>; resolve: (leave: boolean) => void } | null = null;
  return {
    get asking() {
      return open !== null;
    },
    ask() {
      if (open) return open.promise;
      let resolve: (leave: boolean) => void = () => {};
      const promise = new Promise<boolean>((r) => {
        resolve = r;
      });
      open = { promise, resolve };
      onAskingChange?.(true);
      return promise;
    },
    settle(leave) {
      if (!open) return;
      const { resolve } = open;
      open = null;
      onAskingChange?.(false);
      resolve(leave);
    },
  };
}
