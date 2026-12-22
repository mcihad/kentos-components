import { describe, expect, it } from "vitest";
import { type DockPlace, foldSide, movePanel, placesOf, readDock, showPanel } from "./dock";

const panels: DockPlace[] = [
  { id: "tools", side: "left" },
  { id: "tree", side: "left" },
  { id: "properties", side: "right" },
  { id: "problems", side: "bottom" },
];

describe("the panels around a work area", () => {
  it("begin with what the application says", () => {
    const state = readDock(null, panels, { left: "tree", right: "properties" });
    expect(state.shown).toEqual({ left: "tree", right: "properties", bottom: null });
    expect(state.last).toEqual({ left: "tree", right: "properties", bottom: "problems" });
    expect(state.size.left).toBeGreaterThan(0);
  });

  it("come back as they were left, folded sides too", () => {
    const left = foldSide(showPanel(readDock(null, panels, {}), { id: "tree", side: "left" }), "left");
    const back = readDock(JSON.stringify({ ...left, size: { ...left.size, right: 400 } }), panels, {
      left: "tools",
    });
    expect(back.shown.left).toBeNull();
    expect(back.last.left).toBe("tree");
    expect(back.size.right).toBe(400);
  });

  it("can be put on another side, which is remembered, and back", () => {
    const start = readDock(null, panels, { left: "tools", right: "properties" });
    const state = movePanel(start, panels, "tools", "right");
    expect(state.shown).toEqual({ left: "tree", right: "tools", bottom: null });
    const back = readDock(JSON.stringify(state), panels, { left: "tools" });
    expect(back).toEqual(state);
    expect(placesOf(panels, back.moved).filter((panel) => panel.side === "right")).toHaveLength(2);
    expect(movePanel(back, panels, "tools", "left").moved).toEqual({});

    // The last one of a side leaves nothing behind.
    expect(movePanel(start, panels, "problems", "left").last.bottom).toBeNull();
    expect(readDock('{"moved":{"tools":"top","gone":"left","tree":"left"}}', panels, {}).moved).toEqual({});
  });

  it("forget a panel that is not there any more and a size nobody can use", () => {
    const text = '{"shown":{"left":"gone","right":"tree"},"size":{"left":3,"right":"wide"}}';
    const state = readDock(text, panels, {});
    expect(state.shown).toEqual({ left: null, right: null, bottom: null });
    expect(state.size.left).toBeGreaterThanOrEqual(200);
    expect(Number.isFinite(state.size.right)).toBe(true);
    expect(readDock("not json", panels, { left: "tools" }).shown.left).toBe("tools");
  });
});
