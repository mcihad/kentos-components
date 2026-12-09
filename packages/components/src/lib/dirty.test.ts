import { describe, expect, it, vi } from "vitest";
import { createLeaveGate, guardUnload, isDirty, runSave } from "./dirty";

describe("isDirty", () => {
  it("is false for equal values and true for a difference", () => {
    expect(isDirty("a", "a")).toBe(false);
    expect(isDirty("a", "b")).toBe(true);
    expect(isDirty(1, 1)).toBe(false);
    expect(isDirty(Number.NaN, Number.NaN)).toBe(false);
    expect(isDirty(0, -0)).toBe(false);
    expect(isDirty(1, "1")).toBe(true);
    expect(isDirty(null, undefined)).toBe(true);
  });

  it("compares objects and arrays by value, deeply", () => {
    const initial = { name: "Ali", tags: ["a", "b"], address: { il: "16", sokak: "" } };
    expect(isDirty(initial, structuredClone(initial))).toBe(false);
    expect(isDirty(initial, { ...initial, name: "Ayşe" })).toBe(true);
    expect(isDirty(initial, { ...initial, tags: ["b", "a"] })).toBe(true);
    expect(isDirty(initial, { ...initial, tags: ["a"] })).toBe(true);
    expect(isDirty(initial, { ...initial, address: { il: "16", sokak: "Gül Sok." } })).toBe(true);
    expect(isDirty([1, 2], { 0: 1, 1: 2 })).toBe(true);
  });

  it("reads a missing key as undefined", () => {
    expect(isDirty({ a: 1 }, { a: 1, b: undefined })).toBe(false);
    expect(isDirty({ a: 1 }, { a: 1, b: 0 })).toBe(true);
    expect(isDirty({ a: 1, b: "x" }, { a: 1 })).toBe(true);
  });

  it("compares dates by time", () => {
    expect(isDirty(new Date(2026, 11, 8), new Date(2026, 11, 8))).toBe(false);
    expect(isDirty(new Date(2026, 11, 8), new Date(2026, 11, 9))).toBe(true);
    expect(isDirty(new Date(Number.NaN), new Date(Number.NaN))).toBe(false);
    expect(isDirty(new Date(2026, 11, 8), "2026-12-08")).toBe(true);
  });

  it("compares other objects by identity", () => {
    const file = new File(["x"], "a.txt");
    expect(isDirty({ file }, { file })).toBe(false);
    expect(isDirty({ file }, { file: new File(["x"], "a.txt") })).toBe(true);
  });

  it("with ignoreBlank, emptying a field again is not a change", () => {
    const blank = { ignoreBlank: true };
    expect(isDirty({ note: null }, { note: "" })).toBe(true);
    expect(isDirty({ note: null }, { note: "" }, blank)).toBe(false);
    expect(isDirty({ note: undefined }, { note: "  " }, blank)).toBe(false);
    expect(isDirty({ list: [""] }, { list: [null] }, blank)).toBe(false);
    expect(isDirty({ note: null }, { note: "x" }, blank)).toBe(true);
    // 0 and false are values, not blanks.
    expect(isDirty({ n: null }, { n: 0 }, blank)).toBe(true);
    expect(isDirty({ ok: undefined }, { ok: false }, blank)).toBe(true);
  });
});

describe("createLeaveGate", () => {
  it("resolves with the answer and reports when it opens and closes", async () => {
    const changes: boolean[] = [];
    const gate = createLeaveGate((asking) => changes.push(asking));
    expect(gate.asking).toBe(false);
    const answer = gate.ask();
    expect(gate.asking).toBe(true);
    gate.settle(true);
    await expect(answer).resolves.toBe(true);
    expect(gate.asking).toBe(false);
    expect(changes).toEqual([true, false]);
  });

  it("asks once while a question is open, and every caller gets the answer", async () => {
    const onChange = vi.fn();
    const gate = createLeaveGate(onChange);
    const first = gate.ask();
    const second = gate.ask();
    expect(second).toBe(first);
    gate.settle(false);
    await expect(Promise.all([first, second])).resolves.toEqual([false, false]);
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it("ignores an answer when nothing was asked, and asks again afterwards", async () => {
    const onChange = vi.fn();
    const gate = createLeaveGate(onChange);
    gate.settle(true);
    expect(onChange).not.toHaveBeenCalled();
    const a = gate.ask();
    gate.settle(false);
    await expect(a).resolves.toBe(false);
    const b = gate.ask();
    gate.settle(true);
    await expect(b).resolves.toBe(true);
  });

  it("works without a listener", async () => {
    const gate = createLeaveGate();
    const answer = gate.ask();
    gate.settle(true);
    await expect(answer).resolves.toBe(true);
  });
});

describe("runSave", () => {
  it("is null when the save worked, whatever it returns", async () => {
    await expect(runSave(() => undefined, "x")).resolves.toBeNull();
    await expect(runSave(async () => ({ id: 1 }), "x")).resolves.toBeNull();
    await expect(runSave(() => 0, "x")).resolves.toBeNull();
  });

  it("fails with the message of a thrown error or string", async () => {
    await expect(
      runSave(async () => {
        throw new Error("Ad boş olamaz.");
      }, "x"),
    ).resolves.toBe("Ad boş olamaz.");
    await expect(
      runSave(() => {
        throw "Sunucu yanıt vermedi.";
      }, "x"),
    ).resolves.toBe("Sunucu yanıt vermedi.");
  });

  it("fails with the fallback for a messageless throw or a save that returns false", async () => {
    await expect(
      runSave(() => {
        throw new Error("");
      }, "Kaydedilemedi."),
    ).resolves.toBe("Kaydedilemedi.");
    await expect(
      runSave(() => {
        throw 42;
      }, "Kaydedilemedi."),
    ).resolves.toBe("Kaydedilemedi.");
    await expect(runSave(async () => false, "Kaydedilemedi.")).resolves.toBe("Kaydedilemedi.");
  });
});

describe("guardUnload", () => {
  function fakeWindow() {
    const listeners = new Set<(event: BeforeUnloadEvent) => void>();
    return {
      listeners,
      addEventListener: (_type: "beforeunload", fn: (event: BeforeUnloadEvent) => void) => listeners.add(fn),
      removeEventListener: (_type: "beforeunload", fn: (event: BeforeUnloadEvent) => void) =>
        listeners.delete(fn),
      fire() {
        const event = { preventDefault: vi.fn(), returnValue: undefined as unknown };
        for (const fn of listeners) fn(event as unknown as BeforeUnloadEvent);
        return event;
      },
    };
  }

  it("asks the browser to prompt, and stops when removed", () => {
    const target = fakeWindow();
    const remove = guardUnload(target);
    const event = target.fire();
    expect(event.preventDefault).toHaveBeenCalled();
    expect(event.returnValue).toBe("");
    remove();
    expect(target.listeners.size).toBe(0);
    expect(target.fire().preventDefault).not.toHaveBeenCalled();
  });

  it("lets the page go while skip() says so", () => {
    const target = fakeWindow();
    let leaving = false;
    guardUnload(target, () => leaving);
    leaving = true;
    expect(target.fire().preventDefault).not.toHaveBeenCalled();
    leaving = false;
    expect(target.fire().preventDefault).toHaveBeenCalled();
  });
});
