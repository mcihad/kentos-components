import { expect, type Page, test } from "@playwright/test";
import { demo, openPage } from "./support";

// A paper with debit and credit (common/ledger-sheet). The demo finds the codes after 150 ms, as a server would.

const sheet = (page: Page) => demo(page, "Yazılan sayfa").locator('[data-slot="ledger-sheet"]');
const balance = (page: Page) => sheet(page).locator('[data-slot="ledger-balance"]');
const cell = (page: Page, line: number, name: string) =>
  sheet(page)
    .getByRole(name === "Hesap kodu" ? "combobox" : "textbox", { name: `${line}. satır, ${name}` })
    .first();

test.describe("The sheet of a ledger", () => {
  test.beforeEach(({ page }) => openPage(page, "ledger-sheet"));

  test("is written with the keyboard alone", async ({ page, isMobile }) => {
    test.skip(isMobile, "A phone writes a line in a sheet of its own.");
    await cell(page, 4, "Hesap kodu").click();
    await page.keyboard.type("102");
    await expect(page.getByRole("option", { name: "Ana hesap" })).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await expect(cell(page, 4, "İlgilisi")).toBeFocused();
    await expect(cell(page, 4, "İlgilisi")).toHaveAttribute("placeholder", "Anadolu Bankası");
    await page.keyboard.press("Enter");
    // Both sides were equal, so a new line begins at the debit.
    await expect(cell(page, 4, "Borç")).toBeFocused();
    await page.keyboard.type("1250,5");
    await expect(cell(page, 4, "Borç")).toHaveValue("1.250,5");
    await expect(balance(page)).toHaveText("Alacak 1.250,50 eksik");
    await page.keyboard.press("Enter");
    // Enter before the list is there takes the first code as soon as it comes.
    await page.keyboard.type("yurt ici");
    await page.keyboard.press("Enter");
    await expect(cell(page, 5, "İlgilisi")).toBeFocused();
    await expect(cell(page, 5, "Hesap kodu")).toHaveValue("320.01");
    await page.keyboard.press("Enter");
    await expect(cell(page, 5, "Alacak")).toBeFocused();
    await expect(cell(page, 5, "Alacak")).toHaveAttribute("placeholder", "1.250,50");
    await page.keyboard.press("Enter");
    await expect(balance(page)).toHaveText("Borç ve alacak eşit");
    await expect(cell(page, 6, "Hesap kodu")).toBeFocused();
  });

  test("writes what is missing with =, and keeps one amount in a line", async ({ page, isMobile }) => {
    test.skip(isMobile, "The cells of a wide sheet.");
    await cell(page, 3, "Alacak").click();
    await page.keyboard.type("5");
    await page.keyboard.press("=");
    await expect(cell(page, 3, "Alacak")).toHaveValue("11.746,46");
    await cell(page, 3, "Borç").click();
    await page.keyboard.type("7");
    await expect(cell(page, 3, "Alacak")).toHaveValue("");
    await expect(cell(page, 3, "Borç")).toHaveValue("7");
  });

  test("goes on behind the amount that Enter takes, on both sides and in the empty line", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "The cells of a wide sheet.");
    // Without its first amount the debit side lacks it.
    await cell(page, 1, "Borç").fill("");
    await expect(cell(page, 1, "Borç")).toHaveAttribute("placeholder", "11.840,00");
    await page.keyboard.press("Enter");
    await expect(cell(page, 1, "Borç")).toHaveValue("11.840,00");
    await expect(cell(page, 2, "Hesap kodu")).toBeFocused();
    // The credit that is missing goes into the empty line, whose place the next empty one takes.
    await cell(page, 3, "Alacak").fill("");
    await cell(page, 4, "Alacak").click();
    await page.keyboard.press("Enter");
    await expect(cell(page, 4, "Alacak")).toHaveValue("11.746,46");
    await expect(cell(page, 5, "Hesap kodu")).toBeFocused();
  });

  test("takes only a code that the list shows for what was typed", async ({ page, isMobile }) => {
    test.skip(isMobile, "The cells of a wide sheet.");
    const first = cell(page, 4, "Hesap kodu");
    await first.click();
    await page.keyboard.type("320");
    await expect(page.getByRole("option").first()).toBeVisible();
    // The search for the longer text fails, so what it had found before is not for the taking.
    await first.fill("bağlantı");
    await expect(page.getByText("Hesaplar getirilemedi. Yeniden yazın.").last()).toBeVisible();
    await page.keyboard.press("Enter");
    await expect(first).toBeFocused();
    await expect(first).toHaveValue("bağlantı");
    await expect(sheet(page).getByRole("combobox", { name: "5. satır, Hesap kodu" })).toHaveCount(0);
  });

  test("leaves the focus where somebody went while a code was on its way", async ({ page, isMobile }) => {
    test.skip(isMobile, "The cells of a wide sheet.");
    await cell(page, 4, "Hesap kodu").click();
    await page.keyboard.type("10201");
    await page.keyboard.press("Enter");
    await cell(page, 2, "İlgilisi").click();
    await expect(cell(page, 4, "Hesap kodu")).toHaveValue("102.01.01");
    await expect(cell(page, 2, "İlgilisi")).toBeFocused();
  });

  test("keeps no account that its field does not show", async ({ page, isMobile }) => {
    test.skip(isMobile, "The cells of a wide sheet.");
    await cell(page, 1, "Hesap kodu").fill("zzz");
    await cell(page, 2, "İlgilisi").click();
    await expect(cell(page, 1, "Hesap kodu")).toHaveAttribute("aria-invalid", "true");
    await expect(sheet(page).getByText("Kırtasiye alımları")).toHaveCount(0);
  });

  test("gives back the code that a line had, and says when a text is none", async ({ page, isMobile }) => {
    test.skip(isMobile, "The cells of a wide sheet.");
    await cell(page, 1, "Hesap kodu").click();
    await page.keyboard.type("zzz");
    await expect(page.getByText("Böyle bir hesap yok.").last()).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(cell(page, 1, "Hesap kodu")).toHaveValue("770.01");
    await page.keyboard.type("zzz");
    await page.keyboard.press("Tab");
    await expect(cell(page, 1, "Hesap kodu")).toHaveAttribute("aria-invalid", "true");
    await expect(cell(page, 1, "Hesap kodu")).toHaveAttribute("title", "Listeden bir hesap seçin.");
  });

  test("adds and deletes a line, and keeps the place", async ({ page, isMobile }) => {
    test.skip(isMobile, "The cells of a wide sheet.");
    await sheet(page).getByRole("button", { name: "2. satırın işlemleri" }).click();
    await page.getByRole("menuitem", { name: "Üstüne satır ekle" }).click();
    await expect(cell(page, 2, "Hesap kodu")).toBeFocused();
    await expect(cell(page, 3, "Hesap kodu")).toHaveValue("360.03");
    await page.keyboard.press("Control+Delete");
    await expect(cell(page, 2, "Hesap kodu")).toHaveValue("360.03");
    await expect(cell(page, 2, "Hesap kodu")).toBeFocused();
    await page.keyboard.press("Control+Insert");
    await expect(cell(page, 2, "Hesap kodu")).toHaveValue("");
    await expect(cell(page, 2, "Hesap kodu")).toBeFocused();
    await expect(cell(page, 3, "Hesap kodu")).toHaveValue("360.03");
  });

  test("finds a line of a long sheet, and keeps it while it changes", async ({ page, isMobile }) => {
    const long = demo(page, "Uzun sayfa").locator('[data-slot="ledger-sheet"]');
    const find = long.getByRole("searchbox", { name: "Satırlarda ara" });
    await find.fill("777 kayit");
    await expect(long.getByRole("listitem")).toHaveCount(1);
    if (isMobile) {
      await expect(long.getByRole("button", { name: "777. satırı düzenle" })).toBeVisible();
      await expect(long.getByRole("button", { name: "Satır ekle" })).toBeHidden();
    } else {
      const text = long.getByRole("textbox", { name: "777. satır, İlgilisi" });
      await text.fill("Başka bir şey");
      await expect(text).toBeFocused();
      await expect(text).toHaveValue("Başka bir şey");
      // With the only line that it found, the search is what is left.
      await page.keyboard.press("Control+Delete");
      await expect(find).toBeFocused();
    }
    await find.fill("böyle bir satır olamaz");
    await expect(long.getByText("Böyle bir satır yok.")).toBeVisible();
    await find.press("Escape");
    await expect(find).toHaveValue("");
    await expect(long.getByText("Böyle bir satır yok.")).toBeHidden();
    // A short sheet is seen whole.
    await expect(sheet(page).getByRole("searchbox")).toHaveCount(0);
  });

  test("stays quick and in its frame with a thousand lines", async ({ page, isMobile }) => {
    test.skip(isMobile, "A phone draws them in steps.");
    const long = demo(page, "Uzun sayfa").locator('[data-slot="ledger-sheet"]');
    await long.scrollIntoViewIfNeeded();
    expect(await long.locator("[data-line]").count()).toBeLessThan(60);
    await long.evaluate((box) => {
      box.scrollTop = box.scrollHeight;
    });
    const last = long.getByRole("combobox", { name: "1201. satır, Hesap kodu" });
    await expect(last).toBeVisible();
    // Whoever looks at other lines in the middle of one comes back to it as it was.
    await last.click();
    await page.keyboard.type("yurt");
    await long.evaluate((box) => {
      box.scrollTop = 0;
    });
    await expect(long.getByRole("combobox", { name: "1. satır, Hesap kodu", exact: true })).toBeVisible();
    await expect(last).toBeFocused();
    await expect(last).toHaveValue("yurt");
    await page.keyboard.press("Escape");
    await long.evaluate((box) => {
      box.scrollTop = box.scrollHeight;
    });
    // The sums stay at the foot, and a cell with the focus comes out from under them.
    await long.getByRole("textbox", { name: "1200. satır, Alacak" }).click();
    for (let up = 0; up < 20; up += 1) await page.keyboard.press("ArrowUp");
    const field = long.getByRole("textbox", { name: "1180. satır, Alacak" });
    await expect(field).toBeFocused();
    const [cellBox, sheetBox] = [await field.boundingBox(), await long.boundingBox()];
    expect(cellBox && sheetBox && cellBox.y > sheetBox.y + 90).toBe(true);
  });

  test("writes a line on a phone in a sheet of its own", async ({ page, isMobile }) => {
    test.skip(!isMobile, "A tap opens it.");
    await sheet(page).getByRole("button", { name: "Satır ekle" }).tap();
    const line = page.getByRole("dialog", { name: "Yeni satır" });
    await line.getByRole("searchbox").fill("kira");
    await line.getByRole("button", { name: /Kira gelirleri/ }).tap();
    await line.getByRole("textbox", { name: "Tutar" }).fill("250");
    await line.getByRole("button", { name: "Tamam" }).tap();
    await expect(sheet(page).getByRole("button", { name: "4. satırı düzenle" })).toContainText("250,00 borç");
    await expect(sheet(page).getByRole("status").first()).toHaveText("Alacak 250,00 eksik");
  });
});
