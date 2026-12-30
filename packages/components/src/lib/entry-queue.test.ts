import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createEntryQueue, type EntryDrafts } from "./entry-queue";

/** A save that ends when the test says so. */
function openSave() {
  const calls: { values: Record<string, number | null>; end: () => void; fail: () => void }[] = [];
  const save = (values: ReadonlyMap<string, number | null>) =>
    new Promise<void>((end, fail) => {
      calls.push({ values: Object.fromEntries(values), end, fail: () => fail(new Error("offline")) });
    });
  return { calls, save };
}

const states = (drafts: EntryDrafts) =>
  Object.fromEntries(Array.from(drafts, ([key, draft]) => [key, draft.state]));

describe("createEntryQueue", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const setUp = () => {
    const { calls, save } = openSave();
    let drafts: EntryDrafts = new Map();
    const queue = createEntryQueue({
      save,
      onChange: (next) => {
        drafts = next;
      },
    });
    const type = (values: Record<string, number | null>) => queue.add(new Map(Object.entries(values)));
    return { calls, queue, type, now: () => states(drafts) };
  };
  const pass = () => vi.runAllTimersAsync();

  it("saves a value at once, and keeps it until the application has it in its rows", async () => {
    const { calls, queue, type, now } = setUp();
    type({ a: 5 });
    expect(calls.map((call) => call.values)).toEqual([{ a: 5 }]);
    expect(now()).toEqual({ a: "saving" });
    calls[0]?.end();
    await pass();
    expect(now()).toEqual({ a: "saved" });
    queue.settle();
    expect(now()).toEqual({});
  });

  it("sends what is typed during a save together with the next one", async () => {
    const { calls, type, now } = setUp();
    type({ a: 5 });
    type({ b: 6 });
    type({ c: 7, a: null });
    expect(calls).toHaveLength(1);
    expect(now()).toEqual({ a: "waiting", b: "waiting", c: "waiting" });
    calls[0]?.end();
    await pass();
    expect(calls.map((call) => call.values)).toEqual([{ a: 5 }, { a: null, b: 6, c: 7 }]);
  });

  it("marks what could not be saved, tries it again, and goes on with the others", async () => {
    const { calls, queue, type, now } = setUp();
    type({ a: 5 });
    type({ b: 6 });
    calls[0]?.fail();
    await pass();
    expect(now()).toEqual({ a: "failed", b: "saving" });
    calls[1]?.end();
    await pass();
    queue.retry();
    expect(calls[2]?.values).toEqual({ a: 5 });
    calls[2]?.end();
    await pass();
    expect(now()).toEqual({ a: "saved", b: "saved" });
  });

  it("gives the saved value back only to a cell whose typed one failed", async () => {
    const { calls, queue, type, now } = setUp();
    type({ a: 5 });
    queue.drop("a");
    expect(now()).toEqual({ a: "saving" });
    calls[0]?.fail();
    await pass();
    queue.drop("a");
    expect(now()).toEqual({});
  });

  it("keeps what is not saved when other rows arrive", async () => {
    const { calls, queue, type, now } = setUp();
    type({ a: 5 });
    queue.settle();
    expect(now()).toEqual({ a: "saving" });
    calls[0]?.fail();
    await pass();
    queue.settle();
    expect(now()).toEqual({ a: "failed" });
  });

  it("takes a save that throws at once as one that failed", async () => {
    let drafts: EntryDrafts = new Map();
    const queue = createEntryQueue({
      save: () => {
        throw new Error("no");
      },
      onChange: (next) => {
        drafts = next;
      },
    });
    queue.add(new Map([["a", 1]]));
    await pass();
    expect(states(drafts)).toEqual({ a: "failed" });
  });
});
