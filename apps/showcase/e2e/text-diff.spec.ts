import { expect, type Locator, type Page, test } from "@playwright/test";
import { demo, faintTexts, openPage } from "./support";

const rowsOf = (card: Locator) => card.locator('[data-slot="text-diff-row"]');
const foldsOf = (card: Locator) => card.getByRole("button", { name: /satır daha$/ });
const lineCount = async (fold: Locator) =>
  Number.parseInt((await fold.innerText()).replaceAll(".", "").trim(), 10);
/** The place of the row with the focus among the rows and folds around it, or -1. */
const focusedRow = (page: Page) =>
  page.evaluate(() => {
    const row = document.activeElement?.closest('[data-slot="text-diff-row"]');
    return row ? [...(row.parentElement?.children ?? [])].indexOf(row) : -1;
  });

for (const by of ["a press", "a key"] as const)
  test(`TextDiff: a fold opens where it stands by ${by}, and its first line takes the focus`, async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile && by === "a key", "a phone has no keyboard");
    await openPage(page, "text-diff");
    const card = demo(page, "Bir betiğin iki sürümü");
    const fold = foldsOf(card);
    await expect(fold).toHaveCount(1);
    const hidden = await lineCount(fold);
    const rows = await rowsOf(card).count();
    const place = await fold.evaluate((el) => [...(el.parentElement?.children ?? [])].indexOf(el));
    // A finger needs room.
    if (isMobile) expect((await fold.boundingBox())?.height).toBeGreaterThanOrEqual(40);
    if (by === "a key") {
      await fold.focus();
      await page.keyboard.press("Enter");
    } else await fold.click();
    await expect(fold).toHaveCount(0);
    await expect(rowsOf(card)).toHaveCount(rows + hidden);
    expect(await focusedRow(page)).toBe(place);
    await expect(page.locator(":focus")).toContainText("docker exec veritabani");
    await expect(page.locator(":focus")).toBeInViewport();
  });

test("TextDiff: two columns where there is room for them, and one elsewhere", async ({ page, isMobile }) => {
  await openPage(page, "text-diff");
  const card = demo(page, "Bir betiğin iki sürümü");
  const halves = card.locator("[data-side]");
  if (isMobile) {
    await expect(rowsOf(card).first()).toBeVisible();
    await expect(halves).toHaveCount(0);
    return;
  }
  // Both halves of a row are as high as the longer text in it, so the lines stay opposite each other.
  await expect(halves.first()).toBeVisible();
  const uneven = await rowsOf(card).evaluateAll(
    (rows) =>
      rows.filter((row) => {
        const [left, right] = [...row.children].map((half) => half.getBoundingClientRect());
        return !left || !right || left.height !== right.height || Math.abs(left.width - right.width) > 1;
      }).length,
  );
  expect(uneven).toBe(0);
  await page.setViewportSize({ width: 1000, height: 860 });
  await expect(halves).toHaveCount(0);
  await expect(rowsOf(card).first()).toBeVisible();
});

test("TextDiff: a selection takes the text of one version, without numbers and signs", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "a phone selects with handles of its own");
  await openPage(page, "text-diff");
  const card = demo(page, "Bir betiğin iki sürümü");
  // Each selection starts while the one in the other column is still there.
  for (const side of ["before", "after", "before"]) {
    const cells = card.locator(`[data-side="${side}"] span.whitespace-pre-wrap`);
    const texts = (await cells.allTextContents()).slice(0, 12).map((text) => text.replace(/^\n$/, ""));
    await cells.nth(6).evaluate((el) => el.scrollIntoView({ block: "center" }));
    const from = await cells.first().boundingBox();
    const to = await cells.nth(11).boundingBox();
    if (!from || !to) throw new Error("the lines have no place");
    await page.mouse.move(from.x + 1, from.y + 6);
    await page.mouse.down();
    await page.mouse.move(to.x + to.width - 4, to.y + to.height - 6, { steps: 12 });
    await page.mouse.up();
    expect((await page.evaluate(() => String(getSelection()))).trimEnd()).toBe(texts.join("\n"));
  }
});

test("TextDiff: a long comparison is drawn in steps", async ({ page }) => {
  await openPage(page, "text-diff");
  const card = demo(page, "Uzun metinler");
  const all = card.locator('[data-slot="text-diff-row"], [data-slot="text-diff-fold"]');
  await expect(all).toHaveCount(1001);
  const rest = foldsOf(card).last();
  const before = await lineCount(rest);
  expect(before).toBeGreaterThan(1000);
  await rest.click();
  await expect(all).toHaveCount(2001);
  expect(await lineCount(rest)).toBeLessThan(before);
  // What takes the focus is the first of the new rows, be it a line or a fold.
  expect(await all.nth(1000).evaluate((el) => el === document.activeElement)).toBe(true);
});

test("TextDiff: what is added and removed stays readable, in every theme", async ({ page, isMobile }) => {
  test.skip(isMobile, "the colours are the same");
  await openPage(page, "text-diff");
  const inks = ["foreground", "code-comment", "code-string", "code-number", "code-keyword", "code-type"];
  const tints = ["success", "danger"];
  expect(
    await faintTexts(
      page,
      [...inks, "code-gutter"].map((ink) => `var(--${ink})`),
      tints.map((tint) => ["var(--code-bg)", `var(--status-${tint}-bg)`]),
    ),
  ).toEqual([]);
  for (const tint of tints)
    expect(
      await faintTexts(page, [`var(--status-${tint}-fg)`], [["var(--code-bg)", `var(--status-${tint}-bg)`]]),
    ).toEqual([]);
  expect(await faintTexts(page, ["var(--muted-foreground)"], [["var(--surface-muted)"]])).toEqual([]);
});
