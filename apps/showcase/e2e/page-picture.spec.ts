import { expect, type Page, test } from "@playwright/test";
import { demo, openPage } from "./support";

// The picture that a page takes of itself, beside a real one: styles, fonts, fields, drawings, and boxes that were scrolled.

/** Presses the button that takes the picture, and says how much of it differs from what was on the screen, from 0 to 1. */
async function difference(page: Page): Promise<number> {
  const image = page.locator('[data-slot="picture-editor-surface"] image');
  const before = (await image.getAttribute("href")) ?? "";
  // With the keys: a pointer over the button would colour it.
  await page.getByRole("button", { name: "Bu sayfa" }).focus();
  const seen = (await page.screenshot()).toString("base64");
  await page.keyboard.press("Enter");
  await expect(image).not.toHaveAttribute("href", before);
  return image.evaluate(async (image, seen) => {
    const pixelsOf = async (address: string) => {
      const picture = new Image();
      picture.src = address;
      await picture.decode();
      const context = new OffscreenCanvas(picture.width, picture.height).getContext("2d");
      if (!context) throw new Error("no canvas");
      context.drawImage(picture, 0, 0);
      return context.getImageData(0, 0, picture.width, picture.height);
    };
    const taken = await pixelsOf((image as SVGImageElement).href.baseVal);
    const real = await pixelsOf(`data:image/png;base64,${seen}`);
    if (taken.width !== real.width || taken.height !== real.height) return 1;
    let apart = 0;
    for (let i = 0; i < real.data.length; i += 4)
      if ([0, 1, 2].some((part) => Math.abs((real.data[i + part] ?? 0) - (taken.data[i + part] ?? 0)) > 64))
        apart += 1;
    return apart / (real.data.length / 4);
  }, seen);
}

test("looks like the page, also where somebody typed and scrolled", async ({ page }) => {
  await openPage(page, "picture-editor");
  const editor = demo(page, "Resim düzenleyici").locator('[data-slot="picture-editor"]');
  await page.locator('[data-slot="picture-editor-surface"]').waitFor();
  await editor.evaluate((editor) => {
    const field = document.createElement("textarea");
    field.value = "Yazılan metin";
    const box = document.createElement("div");
    box.style.cssText = "height:6rem;width:12rem;overflow:auto;border:1px solid";
    box.innerHTML = Array.from({ length: 30 }, (_, i) => `<p style="margin:0">Satır ${i + 1}</p>`).join("");
    editor.parentElement?.before(field, box);
    box.scrollTop = 200;
    window.scrollBy(0, 60);
  });
  // The ring of the focus is not on the picture, and letters may stand a fraction of a pixel apart.
  expect(await difference(page)).toBeLessThan(0.01);
});
