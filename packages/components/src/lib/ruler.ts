/*
 * The marks of a ruler: which distances get a line, which of them a longer one
 * and a number, at a scale that changes with the zoom. Framework-free.
 */

/** One mark: where it stands in pixels, how long its line is, and its number when it has one. */
export type RulerTick = { at: number; size: "major" | "middle" | "minor"; label: string | null };

/** The steps between two numbers, from which the one that leaves room for them is taken. */
const steps = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000];

/** The distance between two numbers of a ruler, in its unit, so that they are at least `room` pixels apart. */
export function rulerStep(pixelsPerUnit: number, room = 44): number {
  if (!(pixelsPerUnit > 0)) return steps.at(-1) ?? 1;
  // Units larger than a centimetre get numbers at every one of them, and smaller units below one.
  for (const step of [0.1, 0.2, 0.5, ...steps]) if (step * pixelsPerUnit >= room) return step;
  return steps.at(-1) ?? 1;
}

/**
 * The marks from 0 to `length` pixels: a number at every step, a middle line
 * half way and small ones between, as many as leave 4 pixels free.
 */
export function rulerTicks(length: number, pixelsPerUnit: number, room?: number): RulerTick[] {
  const step = rulerStep(pixelsPerUnit, room);
  // Ten parts of a step when they are apart enough, else five, two or none. The digits of a step
  // decide it too: a fifth of 2 reads well and a fifth of 5 does not.
  const leading = Number(String(step).replace(/[0.]/g, "")[0] ?? 1);
  const parts = (leading === 2 ? [4, 2, 1] : [10, 5, 2, 1]).find((n) => (step * pixelsPerUnit) / n >= 4) ?? 1;
  const ticks: RulerTick[] = [];
  const count = Math.floor(length / ((step * pixelsPerUnit) / parts) + 1e-6);
  for (let i = 0; i <= count; i++) {
    const at = (i * step * pixelsPerUnit) / parts;
    const whole = i % parts === 0;
    const middle = parts % 2 === 0 && i % (parts / 2) === 0;
    ticks.push({
      at,
      size: whole ? "major" : middle ? "middle" : "minor",
      label: whole ? String(Number(((i / parts) * step).toFixed(3))).replace(".", ",") : null,
    });
  }
  return ticks;
}
