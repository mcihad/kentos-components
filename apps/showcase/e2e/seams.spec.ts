import { expect, type Locator, type Page, test } from "@playwright/test";
import { coloursIn, demo, farthestIn, kinkIn, openPage, openTables, unevenRowsIn } from "./support";

// Between two parts of one colour the base behind them can shine through as a line thinner than a pixel. It shows only on
// a screen whose scale is no whole number, as most phones and many laptops have, so the pictures of visual.spec.ts, which
// are taken at a whole one, do not show it.
test.use({ deviceScaleFactor: 1.5 });

/** Corners as the user chooses them, or a radius of the application such as "6.3px". */
const chooseCorners = (page: Page, choice: string) =>
  page.evaluate((choice) => {
    const root = document.documentElement;
    const own = choice.endsWith("px");
    root.className = root.className.replace(/\bradius-\w+/g, "");
    if (!own) root.classList.add(`radius-${choice}`);
    root.style.setProperty("--radius-lg", own ? choice : "");
  }, choice);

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

// Every opaque layer that ends at a round corner covers a part of what its edge lets through: two of them one on the other
// harden it until its steps show, most of all on a screen without a scale.
test.describe("round corners", () => {
  test.use({ deviceScaleFactor: 1 });
  for (const label of ["Kurumsal", "Bilgi", "Sade"]) {
    test(`the window "${label}" has corners as smooth as a box of one colour`, async ({ page, isMobile }) => {
      await openPage(page, "window-dialog");
      await demo(page, "Başlık renkleri").getByRole("button", { name: label, exact: true }).click();
      const dialog = page.getByRole("dialog");
      await expect(dialog).toBeVisible();
      await dialog.evaluate((element) => Promise.all(element.getAnimations().map((a) => a.finished)));
      // Only the surfaces, without what stands on them.
      await dialog.evaluate((element) => {
        for (const part of element.querySelectorAll<HTMLElement>(
          '[data-slot="window-dialog-header"] > *, [data-slot="window-dialog-footer"] > *',
        ))
          part.style.visibility = "hidden";
      });
      // The sheet of a phone is a layer of its own, whose straight edge may lie between two pixels: only its curve counts.
      const size = isMobile ? 16 : 24;
      for (const choice of isMobile ? ["moderate"] : ["tight", "moderate", "soft"]) {
        await chooseCorners(page, choice);
        const box = await boxOf(dialog);
        const [left, top] = [Math.round(box.x), Math.round(box.y)];
        const [right, bottom] = [left + Math.round(box.width), top + Math.round(box.height)];
        const corners = {
          "top left": { x: left, y: top, inside: { x: left + 40, y: top + 6 } },
          "top right": { x: right - size, y: top, inside: { x: right - 60, y: top + 6 } },
          // The sheet of a phone ends at the edge of the screen, without a corner.
          ...(isMobile
            ? {}
            : {
                "bottom left": { x: left, y: bottom - size, inside: { x: left + 40, y: bottom - 6 } },
                "bottom right": {
                  x: right - size,
                  y: bottom - size,
                  inside: { x: right - 40, y: bottom - 6 },
                },
              }),
        };
        for (const [name, { x, y, inside }] of Object.entries(corners)) {
          const [colour] = await coloursIn(page, { ...inside, width: 1, height: 1 });
          const corner = { x, y, width: size, height: size };
          // The same corner, drawn by the frame of the window alone. As a gradient, because the browser draws the shadow of
          // a box with a plain opaque colour in another way.
          const difference = await farthestIn(page, corner, () =>
            dialog.evaluate((element, value) => {
              for (const part of element.children) (part as HTMLElement).style.visibility = "hidden";
              element.style.background = `linear-gradient(rgb(${value}), rgb(${value}))`;
            }, colour),
          );
          await dialog.evaluate((element) => {
            for (const part of element.children) (part as HTMLElement).style.visibility = "";
            element.style.background = "";
          });
          expect.soft(difference, `${name}, corners "${choice}"`).toBeLessThanOrEqual(12);
        }
      }
    });
  }
});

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

test("the head, the heading of a group, and the sums of a table to type into have no line between their cells", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "a phone shows the rows as cards");
  // Low, so that the head and the sums stay in sight while the rows pass under them.
  await page.setViewportSize({ width: 1280, height: 420 });
  await page.emulateMedia({ colorScheme: "dark" });
  await openPage(page, "entry-table");
  const table = demo(page, "Arka arkaya yazılan tutarlar").locator('[data-slot="entry-table"]');
  await table.evaluate((element) => window.scrollTo(0, element.getBoundingClientRect().top + 100));
  await page.mouse.move(0, 0);
  const parts = {
    head: table.locator("thead tr"),
    group: table.locator('[data-slot="entry-table-group"]').last(),
    sums: table.locator('[data-slot="entry-table-total"]'),
  };
  const typed = await boxOf(table.getByRole("columnheader", { name: "2028 teklifi" }));
  for (const left of [0, 0.33, 0.5]) {
    await table.evaluate((element, value) => {
      element.style.marginLeft = `${value}px`;
    }, left);
    for (const [name, part] of Object.entries(parts)) {
      const row = await boxOf(part);
      // Above the letters, up to the column in another colour.
      const clip = { x: row.x + 2, y: row.y + 4, width: typed.x - row.x - 6, height: 2 };
      expect(await coloursIn(page, clip), `${name}, ${left}px further`).toHaveLength(1);
    }
  }
});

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

// Every choice of corners has another radius, an application may bring one that is no whole number of pixels, and a screen
// or a zoom gives every length another fraction. What a browser paints in a box keeps such a fraction, the box does not: a
// curve that is painted stands beside the straight side that it should meet.
test("the curves of the open tab and of the actions meet their sides with all corners, at every scale", async ({
  playwright,
  channel,
  baseURL,
  isMobile,
}) => {
  test.skip(isMobile, "the row of tabs on a desktop");
  test.slow();
  for (const scale of [1, 1.1, 1.25]) {
    // The scale of a test only enlarges the picture. A screen and a zoom lay the page out on their own pixels.
    const browser = await playwright.chromium.launch({
      channel,
      args: [`--force-device-scale-factor=${scale}`, "--window-size=1500,1000"],
    });
    const page = await browser.newPage({ viewport: null, deviceScaleFactor: undefined, baseURL });
    await openPage(page, "shell");
    const example = demo(page, "Sekmeli sayfalar: işlemler sekmelerin ucunda");
    const current = example.locator('[data-slot="page-tab-item"][data-active]');
    await example
      .locator('[data-slot="app-shell"]')
      .evaluate((element) => element.scrollIntoView({ block: "center" }));
    // Only the surfaces, without what stands on them.
    await example.evaluate((element) => {
      for (const part of element.querySelectorAll<HTMLElement>(
        '[data-slot="page-tab-item"]:not([data-active]), [data-slot="page-tab-item"] > button, [data-page-slot]',
      ))
        part.style.visibility = "hidden";
    });
    for (const corners of ["square", "tight", "moderate", "soft", "6.3px"]) {
      await chooseCorners(page, corners);
      // Every pair puts the two sides at other parts of a pixel, as the names of the tabs before it do.
      for (const [start, width] of [
        [0, 150],
        [0.4, 150.7],
        [0.7, 150.4],
      ] as const) {
        await current.evaluate(
          (element, [start, width]) => {
            element.style.marginLeft = `${start}px`;
            element.style.minWidth = element.style.maxWidth = `${width}px`;
          },
          [start, width] as const,
        );
        const tab = await boxOf(current);
        const actions = await boxOf(example.locator('[data-slot="app-shell-page-actions"]'));
        const rows = { y: Math.ceil(tab.y) + 2, height: Math.floor(tab.height) - 5 };
        const surfaces = {
          tab: { x: Math.floor(tab.x) - 20, width: Math.ceil(tab.width) + 40 },
          actions: { x: Math.floor(actions.x) - 20, width: 60 },
        };
        for (const [name, columns] of Object.entries(surfaces)) {
          const at = `${name}, ${corners}, scale ${scale}, ${start}px further, ${width}px wide`;
          expect.soft(await kinkIn(page, { ...rows, ...columns }), at).toBeLessThan(0.4);
        }
      }
    }
    await browser.close();
  }
});
