import type { Page } from "@playwright/test";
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
 * Lets a frozen page run for a moment (effects, animation frames for charts
 * and popper positions, the first upload steps), then stands it still again,
 * and loads every picture and font. No polling in here: with the clock paused
 * the page's own timers and frames do not run.
 */
export async function settle(page: Page, runMs = 3000): Promise<void> {
  await page.clock.runFor(runMs);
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
}

/**
 * Opens a showcase page and waits for its first Demo heading, so a lazily
 * loaded page counts as ready (not only the `load` event).
 */
export async function openPage(page: Page, id: string): Promise<void> {
  await page.goto(pageUrl(id));
  const heading = page.locator("main section h2").first();
  // Pages load lazily, and React commits a resolved Suspense boundary on a
  // timer: with a frozen clock, nudge it in 16ms steps until the page is up.
  // Small steps keep the time that passes after mount (timer demos) the same
  // from run to run. A page with the real clock just waits: runFor would
  // install a fake one at 1970 and stop time for the rest of the test.
  for (let i = 0; frozen.has(page) && i < 1000; i++) {
    if (await heading.isVisible()) return;
    await page.clock.runFor(16);
    await page.waitForTimeout(10);
  }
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

/**
 * One finger down at the first point, dragged through the others, lifted at
 * the last: real touch input (pointer events with pointerType "touch"), sent
 * through the DevTools protocol. Needs a project with `hasTouch`.
 */
export async function touchPath(page: Page, points: Point[]): Promise<void> {
  const [first, ...rest] = points;
  if (!first) return;
  const cdp = await page.context().newCDPSession(page);
  try {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [first] });
    for (const point of rest) {
      await pause(16);
      await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [point] });
    }
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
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
