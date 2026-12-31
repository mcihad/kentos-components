import { expect, type Page, test } from "@playwright/test";
import { openPage } from "./support";

// A wide official table (common/sheet-table): its headings and its first columns stay while the rest scrolls, and only
// the rows in view are drawn.

const box = (page: Page, name: string) => page.getByRole("region", { name });

test.beforeEach(({ page }) => openPage(page, "sheet-table"));

test("draws only the rows in view, and the others when somebody scrolls to them", async ({
  page,
  isMobile,
}) => {
  const table = box(page, "Aylık giderler");
  await table.scrollIntoViewIfNeeded();
  expect(await table.locator("tbody tr").count()).toBeLessThan(80);
  // The rows that are not there still take their room.
  const height = await table.evaluate((element) => element.scrollHeight);
  expect(height).toBeGreaterThan(5000 * 32);
  // On a phone each name has two lines.
  await table.evaluate((element, row) => element.scrollTo(0, 4000 * row), isMobile ? 44 : 32);
  await expect(table.getByRole("cell", { name: "4.005", exact: true })).toBeVisible();
  await table.evaluate((element) => element.scrollTo(0, element.scrollHeight));
  await expect(table.getByRole("cell", { name: "5.000", exact: true })).toBeInViewport();
  await expect(table.getByRole("columnheader", { name: "Hesap adı" })).toBeInViewport();
});

test("keeps the names in place where they leave room for the numbers", async ({ page, isMobile }) => {
  const table = box(page, "Program sınıflandırması");
  const name = table.getByRole("cell", { name: "Yönetim ve Destek" });
  const before = await name.boundingBox();
  await table.evaluate((element) => element.scrollTo(element.scrollWidth, 0));
  await expect(table.getByRole("columnheader", { name: "2030" })).toBeInViewport();
  const after = await name.boundingBox();
  // On a phone the codes slide away, and the name of the row stops at the edge and leaves room for the numbers.
  const frame = await table.boundingBox();
  if (isMobile) expect(after?.x).toBeCloseTo(frame?.x ?? 0, 0);
  else expect(after?.x).toBeCloseTo(before?.x ?? 0, 0);
  expect(after?.width).toBeLessThan((frame?.width ?? 0) / 2);
  // A note reaches over all columns, and its words stay in view.
  const note = table.getByText(/^12 mahallede zemin etüdü/);
  await note.evaluate((element) => {
    const box = element.closest("section");
    if (box) box.scrollTop = (element.closest("tr")?.offsetTop ?? 0) - 100;
  });
  await expect(note).toBeInViewport({ ratio: 0.9 });
  // The sum of everything stays at the bottom.
  await expect(table.getByRole("cell", { name: "Genel toplam" })).toHaveCount(1);
});

test("the keyboard scrolls the table", async ({ page }) => {
  const table = box(page, "Aylık giderler");
  await table.focus();
  await page.keyboard.press("PageDown");
  await expect.poll(() => table.evaluate((element) => element.scrollTop)).toBeGreaterThan(100);
});
