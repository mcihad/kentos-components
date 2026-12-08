import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getOnline, subscribeOnline, useOnline } from "./use-online";

function Status() {
  return <p>{useOnline() ? "çevrimiçi" : "çevrimdışı"}</p>;
}

afterEach(() => vi.unstubAllGlobals());

describe("getOnline", () => {
  it("reads navigator.onLine", () => {
    vi.stubGlobal("navigator", { onLine: false });
    expect(getOnline()).toBe(false);
    vi.stubGlobal("navigator", { onLine: true });
    expect(getOnline()).toBe(true);
  });

  it("assumes online where the browser does not say", () => {
    vi.stubGlobal("navigator", {});
    expect(getOnline()).toBe(true);
    vi.stubGlobal("navigator", undefined);
    expect(getOnline()).toBe(true);
  });
});

describe("subscribeOnline", () => {
  it("notifies on online and offline events until unsubscribed", () => {
    const target = new EventTarget();
    vi.stubGlobal("window", target);
    const seen: string[] = [];
    const stop = subscribeOnline(() => seen.push("changed"));
    target.dispatchEvent(new Event("offline"));
    target.dispatchEvent(new Event("online"));
    expect(seen).toEqual(["changed", "changed"]);
    stop();
    target.dispatchEvent(new Event("offline"));
    expect(seen).toHaveLength(2);
  });
});

describe("useOnline", () => {
  it("renders the connected markup on the server, whatever the navigator says", () => {
    vi.stubGlobal("navigator", { onLine: false });
    expect(renderToStaticMarkup(<Status />)).toContain("çevrimiçi");
  });
});
