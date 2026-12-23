import { describe, expect, it } from "vitest";
import { nameAfter, tileAfter } from "./grid-focus";

describe("the keys in a grid of tiles", () => {
  // Three beside one another, three below, and one alone in the last row.
  const tiles = Array.from({ length: 7 }, (_, at) => ({
    left: (at % 3) * 100,
    top: Math.floor(at / 3) * 80,
    width: 90,
  }));

  it("go along the rows and over their ends", () => {
    expect(tileAfter(tiles, 0, "ArrowRight")).toBe(1);
    expect(tileAfter(tiles, 2, "ArrowRight")).toBe(3);
    expect(tileAfter(tiles, 3, "ArrowLeft")).toBe(2);
    expect(tileAfter(tiles, 0, "ArrowLeft")).toBe(0);
    expect(tileAfter(tiles, 6, "ArrowRight")).toBe(6);
  });

  it("go to the nearest tile of the next row", () => {
    expect(tileAfter(tiles, 1, "ArrowDown")).toBe(4);
    expect(tileAfter(tiles, 5, "ArrowDown")).toBe(6);
    expect(tileAfter(tiles, 6, "ArrowUp")).toBe(3);
    expect(tileAfter(tiles, 1, "ArrowUp")).toBe(1);
  });

  it("go to both ends", () => {
    expect(tileAfter(tiles, 4, "Home")).toBe(0);
    expect(tileAfter(tiles, 4, "End")).toBe(6);
    expect(tileAfter(tiles, 4, "x")).toBe(4);
  });
});

describe("typing a name", () => {
  const names = ["Emlak", "Genel", "İmar", "Islak imza", "Gelir"];

  it("leads to the next one that begins so, and round again", () => {
    expect(nameAfter(names, 0, "g")).toBe(1);
    expect(nameAfter(names, 1, "g")).toBe(4);
    expect(nameAfter(names, 4, "g")).toBe(1);
    expect(nameAfter(names, 1, "gel")).toBe(4);
    expect(nameAfter(names, 0, "z")).toBe(-1);
  });

  it("knows İ from I", () => {
    expect(nameAfter(names, 0, "i")).toBe(2);
    expect(nameAfter(names, 0, "I")).toBe(3);
  });
});
