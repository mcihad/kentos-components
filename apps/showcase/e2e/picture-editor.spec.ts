import { readFile } from "node:fs/promises";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { demo, line, mousePath, openPage, touchPath, within } from "./support";

// What somebody draws on a picture, with the mouse, a finger and the keys, and the finished picture that comes of it.

const editorOf = (page: Page) => demo(page, "Resim düzenleyici").locator('[data-slot="picture-editor"]');
const surfaceOf = (page: Page) => editorOf(page).locator('[data-slot="picture-editor-surface"]');
/** What is drawn on the picture, by its name for a screen reader. */
const marksOf = (page: Page, name?: string | RegExp) =>
  surfaceOf(page)
    .locator('g[role="button"]')
    .and(name ? page.getByLabel(name) : page.locator("g"));
const button = (page: Page, name: string) => editorOf(page).getByRole("button", { name, exact: true });
const take = (page: Page, tool: string) =>
  editorOf(page).getByRole("radio", { name: tool, exact: true }).click();

async function openEditor(page: Page) {
  await openPage(page, "picture-editor");
  await editorOf(page).scrollIntoViewIfNeeded();
  await surfaceOf(page).waitFor();
  await expect(marksOf(page)).toHaveCount(5);
}

/** A place on the picture, as parts of its width and height. */
async function placeOf(page: Page, x: number, y: number) {
  const box = await surfaceOf(page).boundingBox();
  if (!box) throw new Error("the picture has no box");
  return within(box, x, y);
}

async function drag(page: Page, isMobile: boolean, from: [number, number], to: [number, number]) {
  const path = line(await placeOf(page, ...from), await placeOf(page, ...to));
  await (isMobile ? touchPath(page, path) : mousePath(page, path));
}

/** How wide a mark is, in pixels of the picture. */
const widthOf = (mark: Locator) =>
  mark
    .locator("path")
    .first()
    .evaluate((path) => (path as SVGPathElement).getBBox().width);

async function press(page: Page, isMobile: boolean, at: [number, number]) {
  const { x, y } = await placeOf(page, ...at);
  await (isMobile ? page.touchscreen.tap(x, y) : page.mouse.click(x, y));
}

/** The finished picture as the application gets it: its size, and the colours at places of it. */
async function finished(page: Page, places: [number, number][]) {
  const coming = page.waitForEvent("download");
  await page.getByRole("button", { name: "Bitmiş resmi indir" }).click();
  const data = await readFile(await (await coming).path(), "base64");
  return page.evaluate(
    async ({ data, places }) => {
      const image = new Image();
      image.src = `data:image/webp;base64,${data}`;
      await image.decode();
      const context = new OffscreenCanvas(image.width, image.height).getContext("2d");
      if (!context) throw new Error("no canvas");
      context.drawImage(image, 0, 0);
      return {
        width: image.width,
        height: image.height,
        colours: places.map(([x, y]) => [...context.getImageData(x, y, 1, 1).data.slice(0, 3)]),
      };
    },
    { data, places },
  );
}

test("a frame is drawn, made larger, taken back, and deleted", async ({ page, isMobile }) => {
  await openEditor(page);
  await take(page, "Çerçeve");
  await drag(page, isMobile, [0.1, 0.6], [0.3, 0.8]);
  await expect(marksOf(page)).toHaveCount(6);
  const frame = marksOf(page, "Çerçeve").last();
  await expect(frame).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => widthOf(frame)).toBeCloseTo(320, -1);
  await drag(page, isMobile, [0.3, 0.8], [0.4, 0.9]);
  // Its corner went along: nothing new was drawn.
  await expect(marksOf(page)).toHaveCount(6);
  await expect.poll(() => widthOf(frame)).toBeCloseTo(480, -1);

  await button(page, "Geri al").click();
  await expect.poll(() => widthOf(frame)).toBeCloseTo(320, -1);
  await button(page, "Geri al").click();
  await expect(marksOf(page)).toHaveCount(5);
  await button(page, "Yinele").click();
  await expect(marksOf(page)).toHaveCount(6);

  await expect(button(page, "Sil")).toBeDisabled();
  await take(page, "Seç");
  await press(page, isMobile, [0.2, 0.6]);
  await expect(frame).toHaveAttribute("aria-pressed", "true");
  await button(page, "Sil").click();
  await expect(marksOf(page)).toHaveCount(5);
});

test("a pen follows the finger, and another line begins on the first one", async ({ page, isMobile }) => {
  await openEditor(page);
  await take(page, "Kalem");
  await drag(page, isMobile, [0.1, 0.6], [0.4, 0.8]);
  await drag(page, isMobile, [0.25, 0.7], [0.4, 0.6]);
  await expect(marksOf(page, "Çizgi")).toHaveCount(2);
});

test("a note is written on the picture, changed with a second press, and gone without words", async ({
  page,
  isMobile,
}) => {
  await openEditor(page);
  const words = demo(page, "Resim düzenleyici").getByRole("listitem");
  await expect(words).toHaveCount(2);
  await take(page, "Not");
  await press(page, isMobile, [0.2, 0.7]);
  const field = editorOf(page).getByRole("textbox", { name: "Not 3" });
  await expect(field).toBeFocused();
  await field.fill("Bu satır iki kez yazılmış");
  await page.keyboard.press("Enter");
  await expect(field).toHaveCount(0);
  await expect(words).toHaveText([/Tutar yanlış/, /Buna basınca/, "Bu satır iki kez yazılmış"]);

  await take(page, "Seç");
  await press(page, isMobile, [0.2, 0.7]);
  await press(page, isMobile, [0.2, 0.7]);
  await expect(field).toHaveValue("Bu satır iki kez yazılmış");
  await field.fill(" ");
  // Escape ends the note alone.
  await page.keyboard.press("Escape");
  await expect(words).toHaveCount(2);
  await expect(marksOf(page)).toHaveCount(5);
});

test("nothing under a cover is in the finished picture, and a crop leaves one part of it", async ({
  page,
  isMobile,
}) => {
  await openEditor(page);
  // Along the number that the cover of the example hides.
  const places = [1068, 1090, 1120, 1150, 1180, 1204].map((x): [number, number] => [x, 222]);
  const whole = await finished(page, places);
  expect([whole.width, whole.height]).toEqual([1600, 900]);
  for (const colour of whole.colours)
    for (const [i, part] of colour.entries())
      expect(Math.abs(part - (whole.colours[0]?.[i] ?? 0))).toBeLessThan(6);

  await take(page, "Kırp");
  await drag(page, isMobile, [0.6, 0.1], [0.95, 0.55]);
  const { width, height } = await finished(page, []);
  expect(width / 1600).toBeCloseTo(0.35, 1);
  expect(height / 900).toBeCloseTo(0.45, 1);
  // The part fills the room, and somebody who cuts again sees all of the picture.
  const cut = await surfaceOf(page).boundingBox();
  expect((cut?.width ?? 0) / (cut?.height ?? 1)).toBeCloseTo(width / height, 1);
  await take(page, "Kırp");
  await expect(surfaceOf(page)).toHaveAttribute("viewBox", "0 0 1600 900");
  await expect(surfaceOf(page).locator('[data-slot="picture-editor-cut"]')).toHaveCount(1);
});

test("the keys draw, move, delete and take back", async ({ page, isMobile }) => {
  test.skip(isMobile, "a phone has no keys");
  await openEditor(page);
  await take(page, "Çerçeve");
  await surfaceOf(page).focus();
  await page.keyboard.press("Enter");
  await expect(marksOf(page)).toHaveCount(6);
  const frame = marksOf(page, "Çerçeve").last();
  await expect(frame).toHaveAttribute("aria-pressed", "true");
  const before = await frame.boundingBox();
  await page.keyboard.press("Shift+ArrowRight");
  await expect.poll(async () => ((await frame.boundingBox())?.x ?? 0) - (before?.x ?? 0)).toBeGreaterThan(10);
  await page.keyboard.press("Delete");
  await expect(marksOf(page)).toHaveCount(5);
  await page.keyboard.press("Control+z");
  await expect(marksOf(page)).toHaveCount(6);
});
