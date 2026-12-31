import { expect, type Page, test } from "@playwright/test";
import { pageIds } from "./pages";
import { findBrokenWords, findCoveredText, findCutContent, findLooseContent } from "./room";
import { freezeTime, openPage, pageName, settle } from "./support";

// Nothing is cut off, pushed out of its button, broken in the middle of a word or drawn over, above all where there is
// little room: on a phone with the largest text, and on a tablet, where the content stands beside the menu and is as
// narrow as on a phone though the screen is not. And what scrolls or is cut off takes its hidden texts with it, so they
// never stretch the page. The visual tests cannot find this: a picture of a fault is accepted like any other.

// The messages say what is wrong and where; a trace of every page would take most of the time.
test.use({ trace: "off" });

type Room = { name: string; width: number; large?: boolean; touch?: boolean };
const phone: Room[] = [{ name: "phone, largest text", width: 360, large: true, touch: true }];
// Without loading the page again, as when a person turns a tablet or makes a window narrow.
const wide: Room[] = [
  { name: "desktop", width: 1280 },
  { name: "tablet", width: 768, touch: true },
  { name: "tablet on its side, largest text", width: 1024, large: true, touch: true },
  { name: "tablet, largest text", width: 768, large: true, touch: true },
];

/** The largest text, and the density that takes the most room. */
const largeText = (page: Page, on = true) =>
  page.evaluate((on) => {
    for (const scope of ["textsize-larger", "density-roomy"])
      document.documentElement.classList.toggle(scope, on);
  }, on);

test.describe("A page has room for what it shows", () => {
  for (const id of pageIds) {
    const name = pageName(id);
    test(name, async ({ page, isMobile }) => {
      await freezeTime(page);
      await openPage(page, id);
      const browser = await page.context().newCDPSession(page);
      for (const room of isMobile ? phone : wide) {
        // Under a finger the controls are larger.
        await browser.send("Emulation.setTouchEmulationEnabled", { enabled: room.touch === true });
        const finger = await page.evaluate(() => matchMedia("(pointer: coarse)").matches);
        if (room.touch) expect(finger, "a touch screen").toBe(true);
        await largeText(page, room.large === true);
        await page.setViewportSize({ width: room.width, height: 1024 });
        await settle(page, 1500);
        // As high as the page: covered text is found in the viewport only.
        await page.setViewportSize({ width: room.width, height: 9000 });
        await settle(page, 100);
        for (const find of [findCutContent, findCoveredText, findBrokenWords, findLooseContent])
          expect
            .soft(await page.evaluate(find, "main"), `${name} on a ${room.name}: ${find.name}`)
            .toEqual([]);
      }
    });
  }
});

test.describe("A sheet has room for what it shows", () => {
  const pages = ["date-picker", "date-range-picker", "date-time-picker", "month-picker", "time-picker"];
  for (const id of pages.filter((page) => pageIds.includes(page))) {
    test(id, async ({ page, isMobile }) => {
      test.skip(!isMobile, "a desktop opens a popover");
      await openPage(page, id);
      await largeText(page);
      const opener = page.locator("main [aria-haspopup]:not([aria-haspopup=false]):not([disabled])").first();
      await opener.tap();
      await expect(page.getByRole("dialog")).toBeVisible();
      await expect.poll(() => page.evaluate(findCutContent, "[role=dialog]"), { timeout: 3000 }).toEqual([]);
      expect(await page.evaluate(findLooseContent, "[role=dialog]")).toEqual([]);
    });
  }
});

test.describe("A part beside the menu of a tablet goes by its own width, not by the screen's", () => {
  test.beforeEach(async ({ page, isMobile }) => {
    test.skip(isMobile, "on a phone both are narrow");
    await page.setViewportSize({ width: 768, height: 1024 });
  });
  const widen = (page: Page) => page.setViewportSize({ width: 1280, height: 1024 });

  test("panels stand under one another, without lines to drag", async ({ page }) => {
    await openPage(page, "resizable");
    const group = page.locator('main [data-slot="resizable-group"]').first();
    await expect(group).toHaveAttribute("data-stacked");
    await expect(group.getByRole("separator")).toHaveCount(0);
    await widen(page);
    await expect(group).not.toHaveAttribute("data-stacked");
    await expect(group.getByRole("separator")).toHaveCount(2);
  });

  test("a report has the bar of a phone, and its parameters in a sheet", async ({ page }) => {
    await openPage(page, "report-viewer");
    const viewer = page.locator('main [data-slot="report-viewer"]').first();
    await expect(viewer.locator('[data-slot="report-mobile-bar"]')).toBeVisible();
    await expect(viewer.locator('[data-slot="report-parameters"]')).toHaveCount(0);
    await widen(page);
    await expect(viewer.locator('[data-slot="report-parameters"]')).toBeVisible();
    await expect(viewer.locator('[data-slot="report-mobile-bar"]')).toHaveCount(0);
  });

  test("a pager gives up its page numbers, not the way to the next page", async ({ page }) => {
    await openPage(page, "pagination");
    const pager = page.getByRole("navigation", { name: "Sayfalar" }).first();
    for (const name of ["Önceki sayfa", "Sonraki sayfa"])
      await expect(pager.getByRole("button", { name })).toBeInViewport({ ratio: 1 });
    await expect(pager.getByRole("button", { name: /^Sayfa \d/ })).toHaveCount(0);
    await widen(page);
    await expect(pager.getByRole("button", { name: /^Sayfa \d/ }).first()).toBeVisible();
  });

  test("steps keep their circles and write the title of the current one under them", async ({ page }) => {
    await openPage(page, "stepper");
    const steps = page.locator('main [data-slot="stepper"][data-orientation="horizontal"]').first();
    await expect(steps.getByText(/^Adım \d\/\d:/)).toBeVisible();
    // What the step is about, such as its last day, stands nowhere else on a phone.
    await expect(steps.locator("p").nth(1)).toBeVisible();
    await widen(page);
    await expect(steps.getByText(/^Adım \d\/\d:/)).toHaveCount(0);
  });
});

test.describe("What the search for these faults finds", () => {
  const style = `<style>
    body { margin: 0; font: 16px/20px sans-serif }
    main { width: 300px }
    .hide { overflow: hidden }
    .long { width: 400px; white-space: nowrap }
    .end { overflow: hidden; text-overflow: ellipsis; white-space: nowrap }
    .down { height: 60px; overflow-y: auto }
    .over { position: absolute; background: #fff }
    .read { position: absolute; width: 1px; height: 1px; overflow: hidden }
    button { width: 60px; padding: 0; white-space: nowrap; border: 1px solid; box-sizing: border-box }
  </style>`;
  const text = "Ruhsat başvurusu incelemede, ek belge bekleniyor, süre durdu";
  const cases: [name: string, html: string, expected: RegExp | null][] = [
    ["text that its box cuts", `<div class="hide"><p class="long">${text}</p></div>`, /^div cuts \d+px of p/],
    [
      "text in a line that its box cuts",
      `<div class="hide"><span style="white-space:nowrap"><b>${text}</b></span></div>`,
      /^div cuts \d+px of b/,
    ],
    [
      "a label in a line wider than its button",
      "<button><span>Başvuruyu gönder</span></button>",
      /^button is \d+px narrower than/,
    ],
    ["a cut that the box shows with …", `<p class="end">${text}</p>`, null],
    [
      "a wide table in a box that scrolls",
      `<div class="overflow-x-auto" style="overflow-x:auto"><p class="long">${text}</p></div>`,
      null,
    ],
    [
      "a box made to scroll down that moves sideways",
      `<div class="down"><p class="long">${text}</p></div>`,
      /^div moves \d+px sideways/,
    ],
    [
      "a row made to scroll sideways that moves up and down",
      `<div class="overflow-x-auto" style="overflow-x:auto;height:16px"><p style="margin:0">Ruhsat</p></div>`,
      /^div moves 4px up and down/,
    ],
    ["a label wider than its button", "<button>Başvuruyu gönder</button>", /^button is \d+px narrower than/],
    ["a button wide enough", "<button>Ara</button>", null],
    [
      "a part over the text of another",
      `<p>${text}</p><div class="over" style="top:0">İki</div>`,
      /^div "İki" covers "Ruhsat/,
    ],
    [
      "a button over a list that scrolls",
      `<div class="down"><p>${text}</p><p>${text}</p></div><div class="over" style="top:20px">En alta git</div>`,
      null,
    ],
    [
      "a hidden text that does not scroll with its box",
      `<div class="down"><p>${text}</p><span class="read">İşlemler</span></div>`,
      /^div scrolls without span "İşlemler"$/,
    ],
    [
      "a hit area that does not scroll with its box",
      `<style>.hit::after { content: ""; position: absolute; inset: 0 }</style>
        <div class="down"><p><a class="hit">Aç</a></p></div>`,
      /^div scrolls without ::after of a "Aç"$/,
    ],
    [
      "a hidden text in a positioned box that scrolls",
      `<div class="down" style="position:relative"><p>${text}</p><span class="read">İşlemler</span></div>`,
      null,
    ],
    [
      "a hidden text behind the end of a line that is cut off",
      `<p class="end">${text}<span class="read">, 3 gün kaldı</span></p>`,
      /^p does not cut off span ", 3 gün kaldı", \d+px beyond it$/,
    ],
    [
      "a hidden text at the start of such a line",
      `<p class="end"><span class="read">Durum: </span>${text}</p>`,
      null,
    ],
  ];
  for (const [name, html, expected] of cases) {
    test(name, async ({ page }) => {
      await page.setContent(`${style}<main>${html}</main>`);
      const problems = [
        ...(await page.evaluate(findCutContent, "main")),
        ...(await page.evaluate(findCoveredText, "main")),
        ...(await page.evaluate(findBrokenWords, "main")),
        ...(await page.evaluate(findLooseContent, "main")),
      ];
      if (expected) expect(problems.join("\n")).toMatch(expected);
      else expect(problems).toEqual([]);
    });
  }
});
