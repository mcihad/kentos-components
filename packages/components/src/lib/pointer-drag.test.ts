import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { startPointerDrag } from "./pointer-drag";

const keys = { shiftKey: false, ctrlKey: false, altKey: false, metaKey: false };
const down = { pointerId: 1, clientX: 10, clientY: 10, ...keys };

describe("startPointerDrag", () => {
  let page: EventTarget;
  let frames: (() => void)[] = [];
  const style = {
    cursor: "",
    userSelect: "",
    removeProperty(name: string) {
      if (name === "cursor") this.cursor = "";
      else this.userSelect = "";
    },
  };
  const send = (type: string, more: object) => page.dispatchEvent(Object.assign(new Event(type), more));
  const pointer = (type: string, x: number, y: number, pointerId = 1) =>
    send(type, { ...keys, clientX: x, clientY: y, pointerId });
  const tick = () => {
    const due = frames;
    frames = [];
    for (const callback of due) callback();
  };

  beforeEach(() => {
    page = new EventTarget();
    vi.stubGlobal("window", page);
    vi.stubGlobal("document", { body: { style } });
    vi.stubGlobal("requestAnimationFrame", (callback: () => void) => frames.push(callback));
    vi.stubGlobal("cancelAnimationFrame", () => {
      frames = [];
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("is a click until the pointer has gone far enough", () => {
    const drag = { onStart: vi.fn(), onMove: vi.fn(), onEnd: vi.fn(), onClick: vi.fn() };
    startPointerDrag(down, drag);
    pointer("pointermove", 12, 11);
    pointer("pointerup", 12, 11);
    expect(drag.onStart).not.toHaveBeenCalled();
    expect(drag.onEnd).not.toHaveBeenCalled();
    expect(drag.onClick).toHaveBeenCalledOnce();
  });

  it("moves once per frame and ends with the last step", () => {
    const drag = { onStart: vi.fn(), onMove: vi.fn(), onEnd: vi.fn() };
    startPointerDrag(down, { ...drag, cursor: "grabbing" });
    pointer("pointermove", 20, 10);
    pointer("pointermove", 30, 15);
    expect(style.cursor).toBe("grabbing");
    tick();
    expect(drag.onStart).toHaveBeenCalledOnce();
    expect(drag.onMove).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ dx: 20, dy: 5 }));
    pointer("pointermove", 40, 15);
    pointer("pointerup", 50, 20);
    expect(drag.onEnd).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ x: 50, y: 20, dx: 40 }));
    expect(drag.onMove).toHaveBeenLastCalledWith(expect.objectContaining({ dx: 40 }));
    expect(style.cursor).toBe("");
    pointer("pointermove", 90, 90);
    tick();
    expect(drag.onMove).toHaveBeenCalledTimes(2);
  });

  it("hands over every place that a fast pointer went through", () => {
    const onMove = vi.fn();
    startPointerDrag(down, { onMove, threshold: 0 });
    const through = [
      { clientX: 12, clientY: 10 },
      { clientX: 16, clientY: 12 },
    ];
    send("pointermove", {
      ...keys,
      clientX: 16,
      clientY: 12,
      pointerId: 1,
      getCoalescedEvents: () => through,
    });
    pointer("pointermove", 20, 14);
    tick();
    expect(onMove).toHaveBeenLastCalledWith(
      expect.objectContaining({
        through: [
          { x: 12, y: 10 },
          { x: 16, y: 12 },
          { x: 20, y: 14 },
        ],
      }),
    );
    pointer("pointerup", 24, 16);
    expect(onMove).toHaveBeenLastCalledWith(expect.objectContaining({ through: [{ x: 24, y: 16 }] }));
  });

  it("is given up with Escape", () => {
    const drag = { onMove: vi.fn(), onEnd: vi.fn(), onCancel: vi.fn() };
    startPointerDrag(down, drag);
    pointer("pointermove", 30, 10);
    send("keydown", { ...keys, key: "Escape" });
    pointer("pointerup", 30, 10);
    expect(drag.onCancel).toHaveBeenCalledOnce();
    expect(drag.onEnd).not.toHaveBeenCalled();
  });

  it("follows the keys while the pointer rests, and only its own pointer", () => {
    const onMove = vi.fn();
    startPointerDrag(down, { onMove });
    pointer("pointermove", 30, 10);
    tick();
    send("keydown", { ...keys, key: "Shift", shiftKey: true });
    tick();
    expect(onMove).toHaveBeenLastCalledWith(expect.objectContaining({ dx: 20, shiftKey: true }));
    pointer("pointermove", 80, 80, 2);
    tick();
    expect(onMove).toHaveBeenCalledTimes(2);
    pointer("pointerup", 30, 10);
  });
});
