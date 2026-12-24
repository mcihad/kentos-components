import { expect, type Locator, type Page, test } from "@playwright/test";
import { demo, hardStepsIn, openPage } from "./support";

// What must stand still while a person works: the page and the window around the part that changes. A browser of the
// tests hides its scroll bars, and with them every shift that they cause, so this one shows them, and its animations run.
test.use({ launchOptions: { ignoreDefaultArgs: ["--hide-scrollbars"] }, reducedMotion: "no-preference" });

type Box = { x: number; y: number; width: number; height: number };

async function boxOf(target: Locator): Promise<Box> {
  const box = await target.boundingBox();
  if (!box) throw new Error("element has no box");
  return box;
}

const resting = (dialog: Locator) =>
  dialog.evaluate((element) => Promise.all(element.getAnimations().map((a) => a.finished)));

/** The room that a scroll bar takes on this device: none on a phone. */
const barOf = (page: Page) =>
  page.evaluate(() =>
    Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--scrollbar-w")),
  );

test("a window with tabs, its buttons, and its fields stand still when another tab opens", async ({
  page,
  isMobile,
}) => {
  // So low that some of the tabs fit and others scroll.
  if (!isMobile) await page.setViewportSize({ width: 1100, height: 340 });
  await openPage(page, "form-tabs");
  await page.evaluate(() => window.scrollTo(0, 60));
  await page.getByRole("button", { name: "Abonelik aç" }).first().click();
  const dialog = page.getByRole("dialog");
  await resting(dialog);
  // Low as it is, the page behind the window is scrolled too, which must not count for the tabs in the window.
  if (!isMobile) expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  const part = dialog.locator('[role="tabpanel"][data-state="active"]');
  const tabs = dialog.getByRole("tab");
  const around = async () => ({
    window: await boxOf(dialog),
    row: await boxOf(dialog.locator('[data-slot="tabs-viewport"]')),
    footer: await boxOf(dialog.locator('[data-slot="window-dialog-footer"]')),
    part: await boxOf(part),
    // Where the fields of the part begin and end.
    left: (await boxOf(part.locator('[data-slot="field"]').first())).x,
    room: await part.evaluate((element) => {
      const style = getComputedStyle(element);
      return (
        element.clientWidth - Number.parseFloat(style.paddingLeft) - Number.parseFloat(style.paddingRight)
      );
    }),
  });
  const first = await around();
  const scrolls = new Set<boolean>();
  for (let i = 0; i < (await tabs.count()); i++) {
    await tabs.nth(i).click();
    await expect(tabs.nth(i)).toHaveAttribute("data-state", "active");
    scrolls.add(await part.evaluate((element) => element.scrollHeight > element.clientHeight));
    expect(await around(), `tab ${i + 1}`).toEqual(first);
  }
  expect([...scrolls].sort(), "some parts scroll and some do not").toEqual(
    isMobile ? [false] : [false, true],
  );
  // The bar takes its room from the space beside the fields, which stays as wide as at their other side.
  const frame = first.window;
  expect(frame.x + frame.width - (first.left + first.room)).toBeCloseTo(first.left - frame.x, 0);
});

test("the row of tabs never goes back on its way to the tab that was chosen", async ({ page, isMobile }) => {
  test.skip(isMobile, "a finger scrolls the row, without buttons at its ends");
  await openPage(page, "tabs");
  const row = page.locator('[data-slot="tabs-row"]', { has: page.locator('[data-slot="tabs-viewport"]') });
  // The first row of the page that does not fit.
  const index = await row.evaluateAll((rows) =>
    rows.findIndex((element) => {
      const viewport = element.querySelector('[data-slot="tabs-viewport"]');
      return viewport && viewport.scrollWidth > viewport.clientWidth + 100;
    }),
  );
  expect(index, "a row that does not fit").toBeGreaterThanOrEqual(0);
  const viewport = row.nth(index).locator('[data-slot="tabs-viewport"]');
  const before = await boxOf(viewport);
  const way = await viewport.evaluate(async (element) => {
    const places: number[] = [];
    let on = true;
    const step = () => {
      places.push(element.scrollLeft);
      if (on) requestAnimationFrame(step);
    };
    step();
    const tabs = element.querySelectorAll<HTMLElement>('[role="tab"]:not([disabled]), a');
    const press = (type: string) =>
      tabs[tabs.length - 1]?.dispatchEvent(
        new MouseEvent(type, { bubbles: true, button: 0, cancelable: true }),
      );
    press("mousedown");
    press("mouseup");
    press("click");
    await new Promise((done) => setTimeout(done, 900));
    on = false;
    return places;
  });
  expect(way.at(-1), "it scrolls").toBeGreaterThan(way[0] ?? 0);
  expect(way.filter((place, i) => i > 0 && place < (way[i - 1] ?? 0))).toEqual([]);
  expect(await boxOf(viewport)).toEqual(before);
});

test("the content of a tab stands there at once, without a moment of nothing", async ({ page }) => {
  await openPage(page, "tabs");
  const tabs = page.locator('[data-slot="tabs"]').first();
  // How much of the new content shows in each frame, from the first one in which it is there.
  const shown = await tabs.evaluate(async (element) => {
    const press = { bubbles: true, button: 0, cancelable: true };
    element.querySelectorAll('[role="tab"]')[1]?.dispatchEvent(new MouseEvent("mousedown", press));
    const seen: string[] = [];
    for (let frame = 0; frame < 12; frame++) {
      await new Promise(requestAnimationFrame);
      const content = element.querySelector('[data-slot="tabs-content"][data-state="active"]');
      if (content) seen.push(getComputedStyle(content).opacity);
    }
    return seen;
  });
  await expect(tabs.getByRole("tab").nth(1)).toHaveAttribute("data-state", "active");
  expect([...new Set(shown)]).toEqual(["1"]);
});

test("a person who has scrolled down stays there when a shorter tab opens", async ({ page }) => {
  await openPage(page, "tabs");
  const tabs = page.locator('[data-slot="tabs"]').first();
  // The first part is long and nothing stands below the tabs, as on the page of a record.
  await tabs.evaluate((element) => {
    const content = element.querySelector<HTMLElement>('[data-slot="tabs-content"][data-state="active"]');
    if (content) content.style.minHeight = "3000px";
    for (
      let box: HTMLElement | null = element as HTMLElement;
      box && box !== document.body;
      box = box.parentElement
    ) {
      for (let next = box.nextElementSibling; next; next = next.nextElementSibling)
        if (next instanceof HTMLElement && !next.contains(element)) next.style.display = "none";
    }
    window.scrollTo(0, element.getBoundingClientRect().top + window.scrollY - 100);
  });
  const row = tabs.locator('[data-slot="tabs-row"]');
  const before = await boxOf(row);
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  await tabs.getByRole("tab").nth(1).click();
  await expect(tabs.getByRole("tab").nth(1)).toHaveAttribute("data-state", "active");
  expect((await boxOf(row)).y).toBeCloseTo(before.y, 0);
});

test("the page is as wide with its scroll bar as without it, also behind a window", async ({
  page,
  isMobile,
}) => {
  await openPage(page, "window-dialog");
  const main = page.locator('[data-slot="app-shell-main"]');
  const scrolls = () => page.evaluate(() => document.documentElement.scrollHeight > window.innerHeight);
  await main.evaluate((element) => {
    element.style.minHeight = "3000px";
  });
  expect(await scrolls()).toBe(true);
  const long = await boxOf(main);
  const bar = await barOf(page);
  if (!isMobile) expect(bar, "a scroll bar that takes room").toBeGreaterThan(0);

  await demo(page, "Form penceresi").getByRole("button", { name: "Parsel ekle" }).click();
  const dialog = page.getByRole("dialog");
  await resting(dialog);
  expect((await boxOf(main)).width).toBe(long.width);
  // The backdrop reaches the edge of the screen, also where the bar was.
  const width = page.viewportSize()?.width ?? 0;
  const backdrop = await boxOf(page.locator('[data-slot="window-dialog-overlay"]'));
  expect(backdrop.x + backdrop.width).toBe(width);
  await dialog.getByRole("button", { name: "Kapat" }).click();
  await expect(dialog).toBeHidden();

  await main.evaluate((element) => {
    element.style.minHeight = "";
    for (const part of element.children) (part as HTMLElement).style.display = "none";
  });
  expect(await scrolls()).toBe(false);
  expect((await boxOf(main)).width).toBe(long.width);
});

test("the open page's tab changes with the page, and its curves are smooth", async ({ page, isMobile }) => {
  test.skip(isMobile, "a phone lists the open pages in a sheet");
  await openPage(page, "shell");
  const example = demo(page, "Sekmeli sayfalar: işlemler sekmelerin ucunda");
  await example.scrollIntoViewIfNeeded();
  const items = example.locator('[data-slot="page-tab-item"]');
  const other = example.locator('[data-slot="page-tab-item"]:not([data-active])').first();
  const label = (await other.locator('[data-slot="page-tab"]').innerText()).trim();
  await other.locator('[data-slot="page-tab"]').click();
  const chosen = items.filter({ hasText: label }).first();
  await expect(chosen).toHaveAttribute("data-active");
  // Neither the tab that was chosen nor the one that was left fades.
  expect(await items.evaluateAll((all) => all.flatMap((item) => item.getAnimations()).length)).toBe(0);
  await page.mouse.move(0, 0);
  const tab = await boxOf(chosen);
  const foot = tab.y + tab.height;
  // Its curves run into the page without a step.
  for (const [name, x] of [
    ["left", tab.x - 12],
    ["right", tab.x + tab.width],
  ] as const)
    expect(await hardStepsIn(page, { x, y: foot - 12, width: 12, height: 12 }), name).toBe(0);
});
