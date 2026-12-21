import { afterEach, describe, expect, it, vi } from "vitest";
import { isInToast, keepOpenOnToast, stopSubmitAtEdge, toasterSelector } from "./layers";

/** An element that answers closest() for the toaster only when it is inside one. */
class FakeElement {
  constructor(private readonly inToaster: boolean) {}
  closest(selector: string) {
    return selector === toasterSelector && this.inToaster ? this : null;
  }
}

afterEach(() => vi.unstubAllGlobals());

describe("stopSubmitAtEdge", () => {
  it("runs the layer's own handler first, then stops the submit", () => {
    const calls: string[] = [];
    const event = { stopPropagation: () => calls.push("stopped") };
    stopSubmitAtEdge(() => calls.push("handled"))(event);
    expect(calls).toEqual(["handled", "stopped"]);
  });

  it("stops the submit without a handler", () => {
    const stopPropagation = vi.fn();
    stopSubmitAtEdge()({ stopPropagation });
    expect(stopPropagation).toHaveBeenCalledOnce();
  });
});

describe("keepOpenOnToast", () => {
  const outside = (target: unknown) => {
    const event = new Event("dismissableLayer.pointerDownOutside", { cancelable: true });
    Object.defineProperty(event, "target", { value: target });
    return event;
  };

  it("keeps the layer open when a toast is pressed", () => {
    vi.stubGlobal("Element", FakeElement);
    const event = outside(new FakeElement(true));
    keepOpenOnToast()(event);
    expect(event.defaultPrevented).toBe(true);
  });

  it("lets a press elsewhere close the layer, and runs the given handler", () => {
    vi.stubGlobal("Element", FakeElement);
    const handler = vi.fn();
    const event = outside(new FakeElement(false));
    keepOpenOnToast(handler)(event);
    expect(handler).toHaveBeenCalledWith(event);
    expect(event.defaultPrevented).toBe(false);
  });

  it("finds nothing outside a browser", () => {
    expect(isInToast(null)).toBe(false);
  });
});
