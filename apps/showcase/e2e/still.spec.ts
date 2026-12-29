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

test("the cards of a panel beside a map end where the page ends above them, with a scroll bar and without one", async ({
  page,
}) => {
  await openPage(page, "map");
  const example = demo(page, "Sayfayı dolduran harita");
  await example.getByRole("combobox", { name: "Haritada ara" }).click();
  await page.getByRole("option", { name: "Kavak Sokak" }).click();
  const panel = example.getByRole("complementary", { name: "Bulunan sokak" });
  const body = panel.locator('[data-slot="map-panel-body"]');
  const edges = async () => {
    const [whole, card] = [
      await boxOf(panel),
      await boxOf(panel.locator('[data-slot="map-panel-section"]').first()),
    ];
    return { start: card.x - whole.x, end: whole.x + whole.width - card.x - card.width };
  };
  const space = Number.parseFloat(await body.evaluate((element) => getComputedStyle(element).paddingLeft));
  const scrolls = () => body.evaluate((element) => element.scrollHeight > element.clientHeight);
  for (const height of [0, 2000]) {
    await body.evaluate((element, height) => {
      element.lastElementChild?.setAttribute("style", `min-height: ${height}px`);
    }, height);
    if (height) expect(await scrolls()).toBe(true);
    const { start, end } = await edges();
    expect(start).toBeCloseTo(space, 0);
    expect(end).toBeCloseTo(space, 0);
  }
  if (await barOf(page)) {
    // And that is where the actions of the page end, in the row above the map.
    const action = await boxOf(example.locator('[data-slot="page-strip"] [role="toolbar"]'));
    const whole = await boxOf(example.locator('[data-slot="page"]'));
    expect(whole.x + whole.width - action.x - action.width).toBeCloseTo((await edges()).end, 0);
  }
});

test("what stands beside each other in a window with steps has the same space at both of its sides", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "a phone has no column beside the body");
  await openPage(page, "window-dialog");
  await demo(page, "Adımlı pencere").getByRole("button", { name: "Otobüs hattı ekle" }).click();
  const dialog = page.getByRole("dialog");
  await resting(dialog);
  await dialog.getByRole("button", { name: "İleri" }).click();
  const [aside, controls, card, body, fields] = await Promise.all(
    [
      dialog.locator('[data-slot="window-dialog-aside"]'),
      dialog.getByRole("button", { name: "Yönü çevir" }),
      dialog.locator('[data-slot="window-dialog-aside"] [data-slot="card"]'),
      dialog.locator('[data-slot="window-dialog-body"]'),
      dialog.locator('[data-slot="window-dialog-body"] [data-slot="form-group"]'),
    ].map(boxOf),
  );
  if (!aside || !controls || !card || !body || !fields) throw new Error("a part without a box");
  const sides = (inner: Box, outer: Box) => [
    inner.x - outer.x,
    outer.x + outer.width - inner.x - inner.width,
  ];
  for (const [inner, outer] of [
    [controls, aside],
    [card, aside],
    [fields, body],
  ] as const) {
    const [start = 0, end = 0] = sides(inner, outer);
    // The line between the two parts belongs to the column.
    expect(Math.abs(end - start)).toBeLessThanOrEqual(1);
  }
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

/** So low that a list of ten options does not fit. */
const lowWindow = async (page: Page) =>
  page.setViewportSize({ width: page.viewportSize()?.width ?? 0, height: 240 });

const longLists = {
  "a list of options": async (page: Page) => {
    await openPage(page, "advanced-filter");
    await demo(page, "Gelişmiş filtre")
      .getByRole("button", { name: /^Gelişmiş filtre/ })
      .click();
    const panel = page.getByRole("dialog", { name: "Gelişmiş filtre" });
    await resting(panel);
    await lowWindow(page);
    await panel.getByRole("combobox", { name: "Alan" }).click();
  },
  "a list of groups": async (page: Page) => {
    await openPage(page, "select");
    await lowWindow(page);
    await demo(page, "Seçim kutusu").getByRole("combobox", { name: "Şehir" }).click();
  },
};

for (const [name, open] of Object.entries(longLists))
  test(`the rows of ${name} stand still when it begins to scroll and when it comes to its end`, async ({
    page,
    isMobile,
  }) => {
    await open(page);
    await resting(page.getByRole("listbox"));
    const rows = page.locator("[data-radix-select-viewport]");
    // What stands above and below the rows in the frame of the list. If it changes, every row moves, and a press that began
    // on one of them ends on its neighbour.
    const around = await rows.evaluate(async (list) => {
      const frame = list.parentElement as HTMLElement;
      const scrollTo = async (place: number) => {
        list.scrollTop = place;
        for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame);
      };
      // On a computer the frame first grows with the rows, until it is as high as the window.
      await scrollTo(list.scrollHeight);
      const end = list.scrollHeight - list.clientHeight;
      const seen: { scrolled: number; above: number; below: number }[] = [];
      for (const place of [0, 1, end / 2, end, end / 2, 0]) {
        await scrollTo(place);
        const [inner, outer] = [list.getBoundingClientRect(), frame.getBoundingClientRect()];
        seen.push({
          scrolled: Math.round(list.scrollTop),
          above: Math.round(inner.top - outer.top),
          below: Math.round(outer.bottom - inner.bottom),
        });
      }
      return seen;
    });
    // Also one pixel at a time, with the focus on the first row.
    expect(around[1]?.scrolled, "a small step").toBe(1);
    expect(Math.max(...around.map(({ scrolled }) => scrolled)), "the list scrolls").toBeGreaterThan(20);
    expect(new Set(around.map(({ above }) => above)).size, "above the rows").toBe(1);
    expect(new Set(around.map(({ below }) => below)).size, "below the rows").toBe(1);
    if (isMobile) return;
    // The same from the end, with the focus on the last row.
    await page.keyboard.press("End");
    const leftOfEnd = await rows.evaluate(async (list) => {
      const end = list.scrollHeight - list.clientHeight;
      for (const place of [end, end - 1]) {
        list.scrollTop = place;
        for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame);
      }
      return Math.round(end - list.scrollTop);
    });
    expect(leftOfEnd, "a small step back from the end").toBe(1);
    // The keyboard goes from row to row, and none of them hides under a button that scrolls the list.
    const options = page.getByRole("option");
    const count = await options.count();
    const keys = [...Array(count - 1).fill("ArrowDown"), ...Array(count - 1).fill("ArrowUp")] as string[];
    await page.keyboard.press("Home");
    for (const key of keys) {
      await page.keyboard.press(key);
      const hidden = await page.evaluate(async () => {
        for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame);
        const row = document.activeElement?.getBoundingClientRect() ?? new DOMRect();
        return [...document.querySelectorAll('[data-slot^="select-scroll-"]')].some((button) => {
          const { top, bottom } = button.getBoundingClientRect();
          return top < row.bottom - 1 && bottom > row.top + 1;
        });
      });
      expect(hidden, `${key} to ${await page.locator(":focus").innerText()}`).toBe(false);
    }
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
