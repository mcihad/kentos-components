import { describe, expect, it } from "vitest";
import { contrastRatio } from "./color";
import {
  boxBetween,
  boxInside,
  isTiny,
  type MarkSetting,
  markBox,
  markColors,
  markHandles,
  markShapes,
  markUnit,
  moveInside,
  moveMark,
  newMarkId,
  noteLayout,
  noteNumbers,
  numberColor,
  type PictureMark,
  pictureNotes,
  pointInside,
  resizeMark,
  textLines,
  textMeasure,
} from "./picture-marks";

const frame = { x: 0, y: 0, width: 900, height: 560 };
/** Every letter is 7 pixels wide at the size of a note. */
const setting: MarkSetting = { frame, measure: (text, size) => text.length * (size / 2) };
const note = (id: string, text: string, at: [number, number] = [100, 100]): PictureMark => ({
  id,
  kind: "note",
  color: markColors.red,
  at,
  text,
});
const box: PictureMark = {
  id: "m1",
  kind: "frame",
  color: markColors.blue,
  box: { x: 10, y: 20, width: 100, height: 50 },
};
const arrow: PictureMark = { id: "m2", kind: "arrow", color: markColors.red, from: [10, 10], to: [110, 10] };

describe("the size of a mark", () => {
  it("follows the size of the picture and is never smaller than a pixel", () => {
    expect(markUnit({ width: 900, height: 560 })).toBe(1);
    expect(markUnit({ width: 1920, height: 1080 })).toBeCloseTo(2.13, 2);
    expect(markUnit({ width: 390, height: 844 })).toBeCloseTo(1.51, 2);
    expect(markUnit({ width: 200, height: 100 })).toBe(1);
  });
});

describe("places and boxes", () => {
  it("has a box between two corners in any direction", () => {
    expect(boxBetween([50, 60], [10, 20])).toEqual({ x: 10, y: 20, width: 40, height: 40 });
  });

  it("keeps a place on the picture", () => {
    expect(pointInside([-5, 700], frame)).toEqual([0, 560]);
    expect(pointInside([5, 7], frame)).toEqual([5, 7]);
  });

  it("cuts what lies beyond the picture", () => {
    expect(boxInside({ x: -10, y: 500, width: 50, height: 100 }, frame)).toEqual({
      x: 0,
      y: 500,
      width: 40,
      height: 60,
    });
    expect(boxInside({ x: 900, y: 0, width: 10, height: 10 }, frame)).toBeNull();
  });
});

describe("textLines", () => {
  const measure = (text: string) => text.length;

  it("breaks between words, and a long word where the line ends", () => {
    expect(textLines("bu düğme hiç çalışmıyor", 9, measure)).toEqual(["bu düğme", "hiç", "çalışmıyo", "r"]);
  });

  it("keeps the lines that somebody made", () => {
    expect(textLines("bir\n\niki", 9, measure)).toEqual(["bir", "", "iki"]);
  });
});

describe("noteLayout", () => {
  it("begins at its number and goes on to the right", () => {
    const { box: at, lines, textX } = noteLayout({ at: [100, 100], text: "Tutar yanlış" }, setting);
    expect(lines).toEqual(["Tutar yanlış"]);
    expect(at.x).toBeLessThan(100);
    expect(textX).toBeGreaterThan(100);
  });

  it("goes to the other side at the right edge and upwards at the lower one", () => {
    const text = "Buna basınca hiçbir şey olmuyor ve sayfa yeniden açılıyor";
    const { box: at, lines, textX } = noteLayout({ at: [880, 550], text }, setting);
    expect(lines.length).toBeGreaterThan(1);
    expect(textX).toBeLessThan(880);
    expect(at.x).toBeGreaterThanOrEqual(0);
    expect(at.y + at.height).toBeLessThanOrEqual(550 + 12.5);
  });

  it("is only its number while it has no words", () => {
    const { box: at, lines } = noteLayout({ at: [100, 100], text: "  " }, setting);
    expect(lines).toEqual([]);
    expect(at.width).toBe(at.height);
  });
});

describe("markShapes", () => {
  it("draws a line and an arrow on a light rim", () => {
    const pen: PictureMark = {
      id: "m3",
      kind: "pen",
      color: markColors.green,
      points: [
        [0, 0],
        [10, 0],
        [20, 10],
      ],
    };
    for (const mark of [pen, box, arrow]) {
      const [rim, line] = markShapes(mark, setting);
      if (rim?.kind !== "path" || line?.kind !== "path") throw new Error("no paths");
      expect(rim.path).toBe(line.path);
      expect(rim.width).toBeGreaterThan(line.width ?? 0);
    }
  });

  it("covers with one solid shape", () => {
    const shapes = markShapes({ id: "m4", kind: "cover", box: frame }, setting);
    expect(shapes).toHaveLength(1);
    expect(shapes[0]).toMatchObject({ kind: "path" });
    expect(shapes[0]).not.toHaveProperty("opacity");
  });

  it("writes the number and the words of a note", () => {
    const texts = markShapes(note("m5", "Bu ne?"), { ...setting, number: 3 }).flatMap((shape) =>
      shape.kind === "text" ? [shape.text] : [],
    );
    expect(texts).toEqual(["3", "Bu ne?"]);
  });

  it("writes the number so that it can be read on every colour", () => {
    for (const color of Object.values(markColors))
      expect(contrastRatio(color, numberColor(color))).toBeGreaterThanOrEqual(4.5);
  });

  it("draws a dot for a press of the pen", () => {
    const [, dot] = markShapes({ id: "m6", kind: "pen", color: markColors.red, points: [[5, 5]] }, setting);
    expect(dot).toMatchObject({ path: "M5 5L5 5" });
  });
});

describe("moving and resizing", () => {
  it("moves every part of a mark", () => {
    expect(moveMark(box, 5, -5)).toMatchObject({ box: { x: 15, y: 15, width: 100, height: 50 } });
    expect(moveMark(arrow, 5, 5)).toMatchObject({ from: [15, 15], to: [115, 15] });
    expect(moveMark(note("m1", "a"), 1, 2)).toMatchObject({ at: [101, 102] });
    expect(moveMark({ id: "m1", kind: "pen", color: "", points: [[1, 1]] }, 1, 1)).toMatchObject({
      points: [[2, 2]],
    });
  });

  it("lets the middle of a mark come to the edge and not beyond it", () => {
    expect(moveInside({ x: 0, y: 0, width: 100, height: 50 }, frame, -80, 10)).toEqual([-50, 10]);
  });

  it("has a box around each mark", () => {
    expect(markBox(box, setting)).toEqual({ x: 10, y: 20, width: 100, height: 50 });
    expect(markBox(arrow, setting)).toEqual({ x: 6, y: 6, width: 108, height: 8 });
  });

  it("gives handles to the corners of a box and to the ends of an arrow", () => {
    expect(markHandles(box).map(({ handle }) => handle)).toEqual(["nw", "ne", "sw", "se"]);
    expect(markHandles(arrow).map(({ at }) => at)).toEqual([
      [10, 10],
      [110, 10],
    ]);
    expect(markHandles(note("m1", "a"))).toEqual([]);
  });

  it("keeps the corner across, also when the box turns over", () => {
    expect(resizeMark(box, "se", [210, 120])).toMatchObject({
      box: { x: 10, y: 20, width: 200, height: 100 },
    });
    expect(resizeMark(box, "nw", [200, 100])).toMatchObject({
      box: { x: 110, y: 70, width: 90, height: 30 },
    });
    expect(resizeMark(arrow, "from", [0, 0])).toMatchObject({ from: [0, 0], to: [110, 10] });
    expect(resizeMark(note("m1", "a"), "se", [0, 0])).toEqual(note("m1", "a"));
  });

  it("finds a mark too small that came from a press without a drag", () => {
    expect(isTiny({ ...arrow, to: [12, 10] }, 1)).toBe(true);
    expect(isTiny(arrow, 1)).toBe(false);
    expect(isTiny({ ...box, box: { x: 0, y: 0, width: 90, height: 2 } }, 1)).toBe(true);
    expect(isTiny({ id: "m1", kind: "pen", color: "", points: [[1, 1]] }, 1)).toBe(false);
  });
});

describe("the notes of a drawing", () => {
  const marks = [note("m1", " Tutar yanlış "), box, note("m4", "Düğme çalışmıyor")];

  it("are numbered in the order in which they were written", () => {
    expect([...noteNumbers(marks)]).toEqual([
      ["m1", 1],
      ["m4", 2],
    ]);
    expect(pictureNotes({ marks, crop: null })).toEqual([
      { number: 1, text: "Tutar yanlış" },
      { number: 2, text: "Düğme çalışmıyor" },
    ]);
  });

  it("gives a mark an id of its own, also after one was deleted", () => {
    expect(newMarkId(marks)).toBe("m5");
    expect(newMarkId([])).toBe("m1");
  });
});

it("estimates a text without a browser", () => {
  expect(textMeasure()("abcd", 10, 400)).toBeCloseTo(22);
});
