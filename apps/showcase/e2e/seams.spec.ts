import { expect, type Locator, test } from "@playwright/test";
import { coloursIn, demo, openPage, openTables, unevenRowsIn } from "./support";

// Between two parts of one colour the base behind them can shine through as a line thinner than a pixel. It shows only on
// a screen whose scale is no whole number, as most phones and many laptops have, so the pictures of visual.spec.ts, which
// are taken at a whole one, do not show it.
test.use({ deviceScaleFactor: 1.5 });

async function boxOf(target: Locator) {
  const box = await target.boundingBox();
  if (!box) throw new Error("element has no box");
  return box;
}

for (const label of ["Kurumsal", "Bilgi", "Sade"]) {
  test(`a phone shows the header "${label}" and its handle as one surface`, async ({ page, isMobile }) => {
    test.skip(!isMobile, "a desktop shows no handle");
    await openPage(page, "window-dialog");
    await demo(page, "Başlık renkleri").getByRole("button", { name: label, exact: true }).tap();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await dialog.evaluate((element) => Promise.all(element.getAnimations().map((a) => a.finished)));
    // With each of these heights the sheet begins at another part of a pixel.
    for (const height of [300, 301, 302, 303]) {
      await dialog.evaluate((element, value) => element.style.setProperty("height", `${value}px`), height);
      const header = await boxOf(dialog.locator('[data-slot="window-dialog-header"]'));
      const top = (await boxOf(dialog)).y;
      // A strip left of the icon, below the round corner and above the line under the header.
      const strip = { x: 5, y: top + 7, width: 2, height: header.y + header.height - top - 10 };
      expect(await coloursIn(page, strip), `${height}px`).toHaveLength(1);
    }
  });
}

for (const { title, width } of [
  { title: "Geniş tablo", width: "100%" },
  // Narrow, so that it scrolls sideways; its rows do not scroll in it.
  { title: "Sunucu tarafında sıralama ve sayfalama", width: "480px" },
]) {
  test(`the line under the rows of the table "${title}" is as thick under the columns that stay as beside them`, async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "a phone shows the rows as cards");
    await openTables(page);
    const table = demo(page, title).locator('[data-slot="data-table"]');
    await table.evaluate((element, value) => {
      element.style.maxWidth = value;
    }, width);
    const cells = table.locator("tbody tr").first().locator("td");
    const staying = () =>
      cells.evaluateAll((all) => all.filter((cell) => getComputedStyle(cell).position === "sticky").length);
    await expect.poll(staying).toBeGreaterThan(0);
    await table.evaluate((element) => element.scrollIntoView({ block: "center" }));
    await page.mouse.move(0, 0);
    const last = await boxOf(cells.nth((await staying()) - 1));
    // With each of these places the line begins at another part of a pixel.
    for (const down of [0, 0.33, 0.5]) {
      await table.evaluate((element, value) => {
        element.style.marginTop = `${value}px`;
      }, down);
      const foot = (await boxOf(table.locator('[data-slot="data-table-footer"]'))).y;
      // From the room beside the text of the last column that stays to that of the next one.
      const clip = { x: last.x + last.width - 6, y: foot - 2, width: 12, height: 6 };
      expect(await unevenRowsIn(page, clip), `${down}px down`).toEqual([]);
    }
  });
}

test("the current tab, the corner of the actions, and the corner of the page have no line at their edges", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "the row of tabs on a desktop");
  await openPage(page, "shell");
  const example = demo(page, "Sekmeli sayfalar: işlemler sekmelerin ucunda");
  const shell = example.locator('[data-slot="app-shell"]');
  const bar = example.locator('[data-slot="app-shell-header"]');
  const current = example.locator('[data-slot="page-tab-item"][data-active]');
  const corner = example.locator('[data-slot="app-shell-page-actions"]');
  await shell.evaluate((element) => element.scrollIntoView({ block: "center" }));
  await page.mouse.move(0, 0);
  const round = 10;
  // Every pair puts the edges at another part of a pixel, as scrolling and the names of the tabs do.
  for (const down of [0, 0.33, 0.5]) {
    await shell.evaluate((element, value) => {
      element.style.marginTop = `${value}px`;
    }, down);
    for (const width of [150, 150.4, 150.7]) {
      await current.evaluate((element, value) => {
        element.style.minWidth = element.style.maxWidth = `${value}px`;
      }, width);
      const at = `${down}px down, ${width}px wide`;
      const own = await boxOf(bar);
      const foot = own.y + own.height;
      const tab = await boxOf(current);
      const actions = await boxOf(corner);
      const surfaces = {
        // The foot of the tab over both of its sides, and the first pixel of the page below it.
        tab: { x: tab.x - 1, y: foot - 2, width: tab.width + 2, height: 3 },
        actions: { x: actions.x - 1, y: foot - 2, width: 4, height: 3 },
        // The bar beside the tab, where the box of its curve begins, and around the corner of the page.
        besideTheTab: { x: tab.x - round - 1, y: foot - round - 2, width: round - 2, height: 4 },
        cornerOfThePage: { x: own.x, y: foot - 2, width: 2, height: 4 },
      };
      for (const [name, clip] of Object.entries(surfaces)) {
        expect(await coloursIn(page, clip), `${name}, ${at}`).toHaveLength(1);
      }
    }
  }
});
