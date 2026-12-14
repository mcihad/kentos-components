import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useNow } from "./relative-time";

function Clock({ live = true }: { live?: boolean }) {
  return <>{useNow(live)}</>;
}

const read = (live = true) => Number(renderToStaticMarkup(<Clock live={live} />));

describe("useNow", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  // The shared clock was read when this module loaded and has not ticked since; a record saved a moment ago read as
  // one still to come («birazdan») until the next tick.
  it("is never older than the render asking for it", () => {
    vi.useFakeTimers();
    const later = Date.now() + 40_000;
    vi.setSystemTime(later);
    expect(read()).toBeGreaterThanOrEqual(later);
  });

  it("without live updates is the time of the render", () => {
    vi.useFakeTimers();
    const later = Date.now() + 40_000;
    vi.setSystemTime(later);
    expect(read(false)).toBe(later);
  });
});
