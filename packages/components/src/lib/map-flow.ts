/*
 * Arrows on lines that run one way, such as the water in a sewer: where they stand, how they glide for a few seconds, and
 * what they look like. Plain arithmetic and a canvas, without a map library. Lengths are in the units of the lines.
 */

type Place = readonly number[];

/** West, south, east, north. */
type Box = readonly [number, number, number, number];

/** Lines that go on from each other, as one: its places from where it begins, and how far along it each of them lies. */
export type FlowRun = { places: readonly Place[]; along: readonly number[]; length: number; box: Box };

/** An arrow on a line: its middle, and where it points in radians. */
export type FlowArrow = { x: number; y: number; angle: number };

const keyOf = (place: Place | undefined) => `${place?.[0]},${place?.[1]}`;

function runOf(places: readonly Place[]): FlowRun {
  const along = [0];
  const box: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity];
  let length = 0;
  places.forEach(([x = 0, y = 0], at) => {
    const [fromX = x, fromY = y] = places[at - 1] ?? [];
    length += Math.hypot(x - fromX, y - fromY);
    along[at] = length;
    box[0] = Math.min(box[0], x);
    box[1] = Math.min(box[1], y);
    box[2] = Math.max(box[2], x);
    box[3] = Math.max(box[3], y);
  });
  return { places, along, length, box };
}

const lengthOf = (line: readonly Place[]) =>
  line.reduce((sum, [x = 0, y = 0], at) => {
    const [fromX = x, fromY = y] = line[at - 1] ?? [];
    return sum + Math.hypot(x - fromX, y - fromY);
  }, 0);

/** How long the longest way is that comes to the end of each line, with the line itself. A circle counts once. */
function reachesOf(lines: readonly (readonly Place[])[], before: (at: number) => readonly number[]) {
  const reaches: number[] = [];
  const open = new Set<number>();
  for (const last of lines.keys()) {
    // Without recursion, because a way may have thousands of lines.
    const waiting = [last];
    for (let at = waiting.at(-1); at !== undefined; at = waiting.at(-1)) {
      const first = before(at).filter((other) => reaches[other] === undefined && !open.has(other));
      if (reaches[at] === undefined && first.length > 0) {
        open.add(at);
        waiting.push(...first);
        continue;
      }
      reaches[at] ??=
        lengthOf(lines[at] ?? []) + Math.max(0, ...before(at).map((other) => reaches[other] ?? 0));
      waiting.pop();
    }
  }
  return reaches;
}

/**
 * Lines as the longest ways that they make, each up to where it meets a longer one, so that arrows run on along a street full
 * of short pipes, and from far away only the short side ways go without. Every line is in one of them, the longest comes first.
 */
export function flowRuns(lines: readonly (readonly Place[])[]): FlowRun[] {
  const ending = new Map<string, number[]>();
  for (const [at, line] of lines.entries()) {
    const key = keyOf(line.at(-1));
    ending.set(key, [...(ending.get(key) ?? []), at]);
  }
  const before = (at: number) => ending.get(keyOf(lines[at]?.[0])) ?? [];
  const reaches = reachesOf(lines, before);
  const byReach = (one: number, other: number) => (reaches[other] ?? 0) - (reaches[one] ?? 0);
  const used = new Set<number>();
  const runs: FlowRun[] = [];
  for (const last of [...lines.keys()].sort(byReach)) {
    if (used.has(last)) continue;
    const way: number[] = [];
    for (let at: number | undefined = last; at !== undefined; ) {
      used.add(at);
      way.push(at);
      at = before(at)
        .filter((other) => !used.has(other))
        .sort(byReach)[0];
    }
    runs.push(
      runOf(
        way.reverse().flatMap((at, place) => (place > 0 ? (lines[at] ?? []).slice(1) : (lines[at] ?? []))),
      ),
    );
  }
  return runs;
}

/** The place so far along a run, looked for from the piece of it that ends with the place `at`. */
function placeAlong({ places, along }: FlowRun, distance: number, at: number): [number, number] {
  let end = at;
  while (end > 1 && (along[end - 1] ?? 0) > distance) end--;
  while (end < places.length - 1 && (along[end] ?? 0) < distance) end++;
  const [[x = 0, y = 0], [toX = 0, toY = 0]] = [places[end - 1] ?? [], places[end] ?? []];
  const [from = 0, to = 0] = [along[end - 1], along[end]];
  const share = to > from ? (distance - from) / (to - from) : 0;
  return [x + (toX - x) * share, y + (toY - y) * share];
}

/** The arrow that stands so far along a run. It lies along the line where that has a corner, too. */
export function flowArrowAt(run: FlowRun, distance: number, size: number, at = 1): FlowArrow {
  const [x, y] = placeAlong(run, distance, at);
  const [tailX, tailY] = placeAlong(run, distance - size / 2, at);
  const [tipX, tipY] = placeAlong(run, distance + size / 2, at);
  return { x, y, angle: Math.atan2(tipY - tailY, tipX - tailX) };
}

/**
 * The arrow at the end of a run, `gap` before it. The label of a point stands above the point, `label` high, so an arrow that
 * comes from there waits before the label, or where a short run begins.
 */
export function flowArrowAtEnd(
  run: FlowRun,
  { size, gap, label }: { size: number; gap: number; label: number },
): FlowArrow {
  const near = flowArrowAt(run, run.length - gap, size);
  const [down, across] = [-Math.sin(near.angle), Math.abs(Math.cos(near.angle))];
  if (down < 0.25) return near;
  const before = Math.min(label / Math.max(down, across), run.length - gap);
  return flowArrowAt(run, run.length - before, size);
}

/**
 * The arrows of a run that lie in a box: `spacing` apart and as far from its beginning as from its end, and `shift`, a part of
 * the spacing, farther along while they glide. An arrow is `size` long, and a run shorter than `least` has none. One that comes
 * or goes at an end of its line does so little by little: `strength` says how much of it is seen.
 */
export function flowArrows(
  run: FlowRun,
  {
    spacing,
    size,
    least = 2 * size,
    shift = 0,
    box,
  }: { spacing: number; size: number; least?: number; shift?: number; box: Box },
): (FlowArrow & { strength: number })[] {
  const { places, along, length } = run;
  const [west, south, east, north] = box;
  if (length < least || run.box[0] > east || run.box[2] < west) return [];
  if (run.box[1] > north || run.box[3] < south) return [];
  const count = Math.max(1, Math.floor(length / spacing));
  const first = (length - (count - 1) * spacing) / 2 + shift * spacing;
  const arrows: (FlowArrow & { strength: number })[] = [];
  for (let at = 1; at < places.length; at++) {
    const [[x = 0, y = 0], [toX = 0, toY = 0]] = [places[at - 1] ?? [], places[at] ?? []];
    if (Math.max(x, toX) < west || Math.min(x, toX) > east) continue;
    if (Math.max(y, toY) < south || Math.min(y, toY) > north) continue;
    const [from = 0, to = 0] = [along[at - 1], along[at]];
    for (let next = Math.ceil((from - first) / spacing); first + next * spacing < to; next++) {
      const distance = first + next * spacing;
      const strength = Math.min(1, (Math.min(distance, length - distance) * 2) / size - 1);
      if (strength > 0) arrows.push({ ...flowArrowAt(run, distance, size, at), strength });
    }
  }
  return arrows;
}

/** How long arrows glide. What moves for longer needs a button that stops it (WCAG 2.2.2). */
export const flowTime = 5000;
const slowing = 1500;

/** How far they have glided after so many milliseconds, in spacings: two in all, so each ends where one stands. */
export function flowShift(elapsed: number): number {
  const time = Math.min(Math.max(elapsed, 0), flowTime);
  const slow = Math.max(0, time - (flowTime - slowing));
  return (2 * (time - (slow * slow) / (2 * slowing))) / (flowTime - slowing / 2);
}

/** What an arrow looks like: filled where the way is known, and hollow where it is only assumed. */
export type FlowLook = { size: number; colour: string; rim: string; filled: boolean };

/** The picture of an arrow that points to the right, `ratio` times as large as it is shown, so that it stays sharp. */
export function arrowImage({ size, colour, rim, filled }: FlowLook, ratio: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = Math.ceil((size + 4) * ratio);
  const context = canvas.getContext("2d");
  if (!context) return canvas;
  context.translate(canvas.width / 2, canvas.height / 2);
  context.scale(ratio, ratio);
  context.lineJoin = "round";
  context.beginPath();
  context.moveTo(size * 0.5, 0);
  context.lineTo(size * -0.42, size * -0.44);
  context.lineTo(size * -0.2, 0);
  context.lineTo(size * -0.42, size * 0.44);
  context.closePath();
  const edge = Math.max(1, size / 8);
  context.strokeStyle = rim;
  context.lineWidth = edge * (filled ? 2 : 4);
  context.stroke();
  if (!filled) {
    context.strokeStyle = colour;
    context.lineWidth = edge * 2;
    context.stroke();
  }
  context.fillStyle = filled ? colour : rim;
  context.fill();
  return canvas;
}
