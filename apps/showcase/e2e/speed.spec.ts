import { readFileSync } from "node:fs";
import { type Browser, expect, type Page, test } from "@playwright/test";
import { openPage, openTables } from "./support";

// What an interaction costs on a large page, as the number of elements that the browser styles again. Counted and not
// timed, so a slow computer finds the same as a fast one. What makes a whole page be styled again and how to avoid it:
// .claude/rules/styles.md.

type TraceEvent = { name: string; args?: { elementCount?: number } };

/**
 * How often an element of the page is styled again, on average, while `act` runs and until the page rests: 1 is the
 * whole page once.
 */
async function restyled(
  browser: Browser,
  page: Page,
  act: () => Promise<void>,
  file: string,
): Promise<number> {
  const all = await page.evaluate(() => document.querySelectorAll("*").length);
  await browser.startTracing(page, { path: file, categories: ["devtools.timeline"] });
  await act();
  await page.waitForTimeout(800);
  await browser.stopTracing();
  const { traceEvents } = JSON.parse(readFileSync(file, "utf8")) as { traceEvents: TraceEvent[] };
  const styled = traceEvents
    .filter((event) => event.name === "UpdateLayoutTree")
    .reduce((sum, event) => sum + (event.args?.elementCount ?? 0), 0);
  // Something always is: with nothing in the trace, this browser counts under another name.
  expect(styled, "elements that the trace counts").toBeGreaterThan(0);
  return styled / all;
}

test.describe("Styling a page of tables again", () => {
  test("a menu that opens or closes styles the page once at most", async ({
    browser,
    page,
    isMobile,
  }, info) => {
    test.skip(isMobile, "a phone shows the menu as a sheet");
    await openTables(page);
    const trigger = page.locator('main button[aria-haspopup="menu"]').first();
    await trigger.scrollIntoViewIfNeeded();
    const menu = page.getByRole("menu");

    // Once: the menu takes the pointer from everything behind it (`pointer-events` on <body>, which is inherited).
    const opened = await restyled(browser, page, () => trigger.click(), info.outputPath("open.json"));
    await expect(menu).toBeVisible();
    expect(opened).toBeLessThan(1.5);

    const closed = await restyled(
      browser,
      page,
      () => page.keyboard.press("Escape"),
      info.outputPath("close.json"),
    );
    await expect(menu).toHaveCount(0);
    expect(closed).toBeLessThan(1.5);
  });

  test("a sidebar that folds styles only what follows it", async ({ browser, page, isMobile }, info) => {
    test.skip(isMobile, "the sidebar of a phone is a drawer");
    await openTables(page);
    const frame = page.locator("[data-sidebar]").first();
    await expect(frame).toHaveAttribute("data-sidebar", "expanded");
    const folded = await restyled(
      browser,
      page,
      () => page.keyboard.press("ControlOrMeta+b"),
      info.outputPath("fold.json"),
    );
    await expect(frame).toHaveAttribute("data-sidebar", "collapsed");
    expect(folded).toBeLessThan(0.5);
  });

  test("a new theme styles the page twice: for the look, and when it rests", async ({
    browser,
    page,
  }, info) => {
    // With motion, every element could fade by itself: it would be styled again in each frame.
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await openTables(page);
    const themed = await restyled(
      browser,
      page,
      () => page.getByRole("button", { name: "Koyu temaya geç" }).click(),
      info.outputPath("theme.json"),
    );
    await expect(page.locator("html")).toHaveClass(/\bdark\b/);
    expect(themed).toBeLessThan(2.5);
  });
});

test.describe("A new look", () => {
  type Seen = { fades: number; transitions: string[]; blocked: number; marked: number };

  /** From now on, notes in each frame what moves while the look changes, and whether the page takes a press. */
  const watch = (page: Page) =>
    page.evaluate(() => {
      const seen = { fades: 0, transitions: [] as string[], blocked: 0, marked: 0 };
      Object.assign(window, { seen });
      const button = document.querySelector('button[aria-label$="temaya geç"]');
      const look = () => {
        if (document.documentElement.hasAttribute("data-appearance-change")) {
          seen.marked++;
          const running = document.getAnimations();
          const fades = running.some((animation) =>
            (animation.effect as KeyframeEffect).pseudoElement?.startsWith("::view-transition"),
          );
          if (fades) seen.fades++;
          for (const animation of running)
            if (animation instanceof CSSTransition) seen.transitions.push(animation.transitionProperty);
          const box = button?.getBoundingClientRect();
          const hit = box && document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
          if (hit && !button?.contains(hit)) seen.blocked++;
        }
        requestAnimationFrame(look);
      };
      look();
    });
  const seen = (page: Page) => page.evaluate(() => (window as unknown as { seen: Seen }).seen);
  const root = (page: Page) => page.locator("html");

  test("fades once, as a picture of the page, and takes presses meanwhile", async ({ page }) => {
    // The other tests run without motion.
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await openPage(page, "button");
    await watch(page);
    await page.getByRole("button", { name: "Koyu temaya geç" }).click();
    await expect(root(page)).toHaveClass(/\bdark\b/);
    await expect(root(page)).not.toHaveAttribute("data-appearance-change");
    const { fades, transitions, blocked } = await seen(page);
    expect(fades, "the browser fades the page").toBeGreaterThan(0);
    expect(transitions, "no element fades by itself").toEqual([]);
    expect(blocked, "the new page takes a press under the picture of the old one").toBe(0);
  });

  test("reaches a chart in place, without its entrance", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await openPage(page, "charts");
    const canvas = page.locator('[data-slot="echart"] canvas').first();
    await canvas.waitFor();
    // The entrance of the first drawing.
    await page.waitForTimeout(1500);
    const picture = () => canvas.evaluate((element) => (element as HTMLCanvasElement).toDataURL());
    const light = await picture();
    await canvas.evaluate((element) => element.setAttribute("data-first", ""));

    await page.getByRole("button", { name: "Koyu temaya geç" }).click();
    await expect.poll(picture).not.toBe(light);
    await expect(root(page)).not.toHaveAttribute("data-appearance-change");
    const dark = await picture();
    await page.waitForTimeout(700);
    expect(await picture(), "nothing is drawn from nothing again").toBe(dark);
    await expect(canvas, "the chart is the same one").toHaveAttribute("data-first");
  });

  test("is there at once for a person who wants no motion", async ({ page }) => {
    await openPage(page, "button");
    await watch(page);
    await page.getByRole("button", { name: "Koyu temaya geç" }).click();
    await expect(root(page)).toHaveClass(/\bdark\b/);
    await expect(root(page)).not.toHaveAttribute("data-appearance-change");
    const { fades, transitions, marked } = await seen(page);
    expect(marked).toBeGreaterThan(0);
    expect(fades).toBe(0);
    expect(transitions).toEqual([]);
  });
});

test.describe("Reduced motion", () => {
  test("what opens and closes does not move", async ({ page, isMobile }) => {
    await openPage(page, "dialog");
    // Everything that runs for longer than an instant, except what turns without end, such as a spinner.
    const moving = () =>
      page.evaluate(() =>
        document
          .getAnimations()
          .map((animation) => ({
            name: animation instanceof CSSAnimation ? animation.animationName : "transition",
            ms: Number(animation.effect?.getComputedTiming().endTime),
          }))
          .filter(({ ms }) => Number.isFinite(ms) && ms > 1),
      );
    const opener = page.locator("main").getByRole("button", { name: "Projeyi sil" });
    const box = page.locator('[data-slot="dialog-content"], [data-slot="alert-dialog-content"]');
    await (isMobile ? opener.tap() : opener.click());
    await expect(box).toBeVisible();
    expect(await moving()).toEqual([]);
    await page.keyboard.press("Escape");
    expect(await moving()).toEqual([]);
    await expect(box).toHaveCount(0);
  });
});
