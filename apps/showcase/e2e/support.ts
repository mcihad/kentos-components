import { crc32, deflateSync } from "node:zlib";
import type { Page, Request } from "@playwright/test";
import { FIXED_TIME } from "./env";

/** Where the application's pages open: `#/<id>`; the home page has the empty id. */
export const pageUrl = (id: string) => `/#/${id}`;

/** A file-name safe form of a page or section id (Turkish letters transliterated). */
export function slug(text: string): string {
  return text
    .toLocaleLowerCase("tr")
    .replace(/ğ/g, "g")
    .replace(/ü/g, "u")
    .replace(/ş/g, "s")
    .replace(/ı/g, "i")
    .replace(/ö/g, "o")
    .replace(/ç/g, "c")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** The name a page goes by in test titles and snapshot files; the home page has the empty id. */
export const pageName = (id: string) => slug(id) || "overview";

/** Pages whose clock `freezeTime` stood still: only those need `openPage` to move it. */
const frozen = new WeakSet<Page>();

/**
 * Stands the page's clock still at FIXED_TIME from the first script on, so
 * relative times, "today", the calendar's month and timer-driven demos (the
 * live upload) look the same on every run. Call before `openPage`, then
 * `settle` once the page is up. Timers and animation frames do not run until
 * the clock is told to.
 */
export async function freezeTime(page: Page): Promise<void> {
  frozen.add(page);
  await page.clock.install({ time: FIXED_TIME });
  await page.clock.pauseAt(new Date(FIXED_TIME.getTime() + 1000));
}

/**
 * Waits until the browser has drawn the page twice, so parts that measure themselves have done so. A frozen clock holds
 * `requestAnimationFrame`, but not a ResizeObserver.
 */
export const drawn = (page: Page) =>
  page.evaluate(async () => {
    for (let i = 0; i < 2; i++)
      await new Promise<void>((done) => {
        const observer = new ResizeObserver(() => {
          observer.disconnect();
          done();
        });
        observer.observe(document.body);
      });
  });

/**
 * Lets a frozen page run for a moment (effects, animation frames for charts
 * and popper positions, the first upload steps), then stands it still again,
 * and loads every picture and font. No polling in here: with the clock paused
 * the page's own timers and frames do not run. Not a round time: the timers of
 * the examples end at round ones, now a little before and now a little after.
 */
export async function settle(page: Page, runMs = 3100): Promise<void> {
  await drawn(page);
  // In steps: React draws between two of them, as it does between the timers of a page whose clock runs.
  for (let left = runMs; left > 0; left -= 100) await page.clock.runFor(Math.min(100, left));
  await mapsDrawn(page);
  await page.evaluate(async () => {
    for (const img of document.querySelectorAll<HTMLImageElement>("img[loading=lazy]")) img.loading = "eager";
    await Promise.all(
      [...document.images].map((img) =>
        img.complete
          ? null
          : new Promise((resolve) => {
              img.addEventListener("load", resolve, { once: true });
              img.addEventListener("error", resolve, { once: true });
            }),
      ),
    );
    await document.fonts.ready;
  });
  await drawn(page);
}

/**
 * A map loads its library and its tiles in real time, which on a busy computer takes longer than the clock ran, and draws
 * them only while the clock runs.
 */
async function mapsDrawn(page: Page): Promise<void> {
  const waiting = page.locator('[data-slot="map-view-canvas"]:not([data-drawn])');
  for (let tries = 0; (await waiting.count()) > 0; tries++) {
    if (tries === 200) throw new Error("A map on this page did not draw its shapes within 10 seconds.");
    await new Promise((done) => setTimeout(done, 50));
    await page.clock.runFor(100);
  }
}

/** A tile of the street map, drawn here: light ground with a few "streets", the same in every run. */
function mapTile(ground: [number, number, number]): Buffer {
  const size = 256;
  const rows = Buffer.alloc(size * (size * 3 + 1));
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const isStreet = (x >= 60 && x < 72) || (y >= 180 && y < 190);
      const colour = isStreet ? [255, 255, 255] : x % 128 < 1 || y % 128 < 1 ? [205, 200, 192] : ground;
      rows.set(colour, y * (size * 3 + 1) + 1 + x * 3);
    }
  }
  const chunk = (name: string, data: Buffer) => {
    const body = Buffer.concat([Buffer.from(name, "latin1"), data]);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(crc32(body), body.length + 4);
    return out;
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header.set([8, 2, 0, 0, 0], 8); // 8 bit, colour without transparency
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(rows)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

const street = mapTile([230, 226, 218]);
const aerial = mapTile([104, 118, 84]);
const answered = new WeakSet<Page>();

/** The tests never ask the servers of OpenStreetMap and Google: they answer with tiles of their own. */
async function answerTiles(page: Page): Promise<void> {
  if (answered.has(page)) return;
  answered.add(page);
  for (const [server, body] of [
    ["https://tile.openstreetmap.org/**", street],
    ["https://mt1.google.com/**", aerial],
  ] as const) {
    await page.route(server, (route) =>
      route.fulfill({ contentType: "image/png", body, headers: { "access-control-allow-origin": "*" } }),
    );
  }
}

/** Chrome drops what is on its way when the network of the computer changes, as with each container that Docker starts. */
const networkChanged = /ERR_NETWORK_CHANGED/;

/**
 * Opens a showcase page and waits for its first Demo heading, so a lazily
 * loaded page counts as ready (not only the `load` event). A page that lost a
 * file because the network changed under it would never come, or come without
 * its font: it is loaded again. Nothing else that fails is tried twice.
 */
export async function openPage(page: Page, id: string): Promise<void> {
  await answerTiles(page);
  const heading = page.locator("main section h2").first();
  let lost = false;
  const watch = (request: Request) => {
    if (networkChanged.test(request.failure()?.errorText ?? "")) lost = true;
  };
  page.on("requestfailed", watch);
  for (let tries = 1; tries <= 5; tries++) {
    lost = false;
    try {
      if (tries > 1) {
        // Chrome first puts up its own page about a document that was lost, in place of whatever is opened meanwhile.
        await page.waitForTimeout(300);
        // An address that differs behind its "#" alone loads nothing.
        await page.goto("about:blank");
      }
      await page.goto(pageUrl(id));
    } catch (error) {
      if (tries === 1 && !networkChanged.test(String(error))) throw error;
      lost = true;
    }
    // Pages load lazily, and React commits a resolved Suspense boundary on a
    // timer: with a frozen clock, nudge it in 16ms steps until the page is up.
    // Small steps keep the time that passes after mount (timer demos) the same
    // from run to run. A page with the real clock just waits: runFor would
    // install a fake one at 1970 and stop time for the rest of the test.
    for (let i = 0; !lost && i < 1000 && !(await heading.isVisible()); i++) {
      if (frozen.has(page)) await page.clock.runFor(16);
      await page.waitForTimeout(10);
    }
    if (!lost) break;
  }
  page.off("requestfailed", watch);
  await heading.waitFor({ state: "visible" });
}

/**
 * The Demo cards of the current page: a `section` with an `h2` inside `main`.
 * Sections nested in a demo (a launcher group, say) belong to that demo's shot.
 */
export const demoSections = (page: Page) => page.locator("main section:not(section section):has(h2)");

/**
 * One Demo card by its heading text (exact). Found by tag and text, not by
 * role: while a dialog or sheet is open the rest of the page is aria-hidden,
 * and a role-based locator would lose the card in the middle of a test.
 */
export const demo = (page: Page, title: string) =>
  page.locator("main section", {
    has: page.locator("h2", { hasText: new RegExp(`^${title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`) }),
  });

/**
 * Opens the page of the tables and waits for the demos that load their records:
 * the page grows with them, and what stands below would slide away from under
 * the pointer of a test.
 */
export async function openTables(page: Page): Promise<void> {
  await openPage(page, "data-table");
  for (const title of ["Sunucu tarafında sıralama ve sayfalama", "Dışa aktarma"])
    await demo(page, title).getByText("60 proje").first().waitFor();
}

export type Point = { x: number; y: number };

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** A point inside a box, given as fractions of its width and height. */
export const within = (
  box: { x: number; y: number; width: number; height: number },
  fx: number,
  fy: number,
) => ({
  x: box.x + box.width * fx,
  y: box.y + box.height * fy,
});

/** A straight line of `steps` points from `from` to `to`, ends included. */
export function line(from: Point, to: Point, steps = 8): Point[] {
  return Array.from({ length: steps + 1 }, (_, i) => ({
    x: from.x + ((to.x - from.x) * i) / steps,
    y: from.y + ((to.y - from.y) * i) / steps,
  }));
}

/** A finger that rests this long before it lifts leaves no speed behind; 60 ms are too short for Chrome. */
const restBeforeLift = 150;

/**
 * One finger down at the first point, dragged through the others, lifted at
 * the last: real touch input (pointer events with pointerType "touch"), sent
 * through the DevTools protocol. Needs a project with `hasTouch`.
 *
 * The finger rests before it lifts, as one that puts something down does. With
 * "flick" it lifts while it still moves, as a swipe does: Chrome then takes a
 * tap in the next quarter of a second for the one that stops the glide, and
 * that tap clicks nothing. With "cancel" the system takes the finger away at
 * the last point instead.
 */
export async function touchPath(
  page: Page,
  points: Point[],
  end: "lift" | "flick" | "cancel" = "lift",
): Promise<void> {
  const [first, ...rest] = points;
  if (!first) return;
  const cdp = await page.context().newCDPSession(page);
  try {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [first] });
    for (const point of rest) {
      await pause(16);
      await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [point] });
    }
    if (end === "lift") await pause(restBeforeLift);
    await cdp.send("Input.dispatchTouchEvent", {
      type: end === "cancel" ? "touchCancel" : "touchEnd",
      touchPoints: [],
    });
  } finally {
    await cdp.detach();
  }
}

/** The same drag with the mouse, for the desktop project. */
export async function mousePath(page: Page, points: Point[]): Promise<void> {
  const [first, ...rest] = points;
  if (!first) return;
  await page.mouse.move(first.x, first.y);
  await page.mouse.down();
  for (const point of rest) {
    await pause(16);
    await page.mouse.move(point.x, point.y);
  }
  await page.mouse.up();
}

type Clip = { x: number; y: number; width: number; height: number };
type Colour = readonly number[];

/** The pixels of a part of the screen, row by row, as a person sees them, also between two elements. */
async function pixelsIn(page: Page, clip: Clip): Promise<Colour[][]> {
  const picture = (await page.screenshot({ clip })).toString("base64");
  return page.evaluate(async (data) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const context = new OffscreenCanvas(image.width, image.height).getContext("2d");
    if (!context) throw new Error("no canvas");
    context.drawImage(image, 0, 0);
    const { data: bytes } = context.getImageData(0, 0, image.width, image.height);
    return Array.from({ length: image.height }, (_, y) =>
      Array.from({ length: image.width }, (_, x) => [
        ...bytes.slice((y * image.width + x) * 4, (y * image.width + x) * 4 + 3),
      ]),
    );
  }, picture);
}

/** Colours that differ by the rounding of the browser only, by one of 255, are one. */
const isSame = (one: Colour, other: Colour) =>
  one.every((part, at) => Math.abs(part - (other[at] ?? 0)) <= 1);

/** The colours of a part of the screen as "r,g,b", each once. */
export async function coloursIn(page: Page, clip: Clip): Promise<string[]> {
  const colours: Colour[] = [];
  for (const colour of (await pixelsIn(page, clip)).flat()) {
    if (!colours.some((known) => isSame(known, colour))) colours.push(colour);
  }
  return colours.map((colour) => colour.join(","));
}

/** How far apart two pictures of one size are where they differ most, in steps of one channel (0 to 255). */
const farthest = (one: Colour[][], other: Colour[][]) =>
  Math.max(
    ...one.flatMap((row, y) =>
      row.flatMap((colour, x) =>
        colour.map((channel, c) => Math.abs(channel - (other[y]?.[x]?.[c] ?? Number.POSITIVE_INFINITY))),
      ),
    ),
  );

/** How far a change moves the colour of the pixel that it moves most: 0 where a part looks the same before and after it. */
export async function farthestIn(page: Page, clip: Clip, change: () => Promise<unknown>): Promise<number> {
  const before = await pixelsIn(page, clip);
  await change();
  return farthest(before, await pixelsIn(page, clip));
}

/**
 * How far the edges of a light surface on a dark ground leave their course from one row of pixels to the next, in pixels:
 * near 0 where each runs on evenly, and 1 where a piece of it stands a pixel beside the next one. The part of the screen
 * begins and ends inside the surface, so its first and its last row belong to it too.
 */
export async function kinkIn(page: Page, clip: Clip): Promise<number> {
  const rows = (await pixelsIn(page, clip)).map((row) =>
    row.map((colour) => colour.reduce((sum, c) => sum + c, 0)),
  );
  const all = rows.flat();
  const dark = Math.min(...all);
  const whole = Math.max(...all) - dark;
  const middle = Math.floor((rows[0]?.length ?? 0) / 2);
  const kinkOf = (side: (row: number[]) => number[]) => {
    const reach = rows.map((row) => side(row).reduce((sum, light) => sum + (light - dark) / whole, 0));
    const steps = reach.slice(1).map((value, y) => Math.abs(value - (reach[y] ?? value)));
    // A curve takes longer steps towards its flat end; the step of a kink is longer than both of its neighbours.
    return Math.max(
      ...steps.slice(1, -1).map((step, y) => step - Math.max(steps[y] ?? 0, steps[y + 2] ?? 0)),
    );
  };
  return Math.max(
    kinkOf((row) => row.slice(0, middle)),
    kinkOf((row) => row.slice(middle)),
  );
}

/**
 * How often two neighbours in a row of pixels go from one of the two colours of a part to the other with nothing between
 * them: the steps of a curve that is not smooth.
 */
export async function hardStepsIn(page: Page, clip: Clip): Promise<number> {
  const rows = (await pixelsIn(page, clip)).map((row) =>
    row.map((colour) => colour.reduce((sum, c) => sum + c, 0)),
  );
  const all = rows.flat();
  const whole = Math.max(...all) - Math.min(...all);
  return rows.reduce(
    (steps, row) =>
      steps + row.filter((light, x) => Math.abs(light - (row[x - 1] ?? light)) > whole * 0.9).length,
    0,
  );
}

/**
 * The rows of pixels, counted from the top of the part, whose first and last pixel differ in colour: where a line that
 * runs from side to side is thicker, thinner, or broken on one side.
 */
export async function unevenRowsIn(page: Page, clip: Clip): Promise<string[]> {
  return (await pixelsIn(page, clip)).flatMap((row, y) => {
    const [first, last] = [row[0], row.at(-1)];
    return first && last && !isSame(first, last) ? [`row ${y}: ${first.join(",")} | ${last.join(",")}`] : [];
  });
}

// A Mac has keys of its own for the caret: Control+Home does nothing there, and End moves the page.
const mac = process.platform === "darwin";

/** Puts the caret at the very start of the field that has the focus. */
export const caretToStart = (page: Page) => page.keyboard.press(mac ? "Meta+ArrowUp" : "Control+Home");

/** Puts the caret at the very end of the field that has the focus. */
export const caretToEnd = (page: Page) => page.keyboard.press(mac ? "Meta+ArrowDown" : "Control+End");

/** Puts the caret at the end of the line it is in. */
export const caretToLineEnd = (page: Page) => page.keyboard.press(mac ? "Meta+ArrowRight" : "End");
