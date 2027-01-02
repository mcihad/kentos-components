import { expect, type Page, test } from "@playwright/test";
import { demo, openPage } from "./support";

// A paper with debit and credit (common/ledger-sheet). The demo finds the codes after 150 ms, as a server would.

const sheet = (page: Page) => demo(page, "Yazılan sayfa").locator('[data-slot="ledger-sheet"]');
const line = (page: Page, at: number) =>
  sheet(page)
    .getByRole("listitem")
    .nth(at - 1);
const balance = (page: Page) => sheet(page).locator('[data-slot="ledger-balance"]');
const cell = (page: Page, line: number, name: string) =>
  sheet(page).getByLabel(`${line}. satır, ${name}`, { exact: true }).first();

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
    // This account asks for a firm, which its first letters find.
    await page.keyboard.type("anado");
    await page.keyboard.press("Enter");
    await expect(line(page, 5)).toContainText("Anadolu Akaryakıt A.Ş.");
    await expect(cell(page, 5, "Alacak")).toBeFocused();
    await expect(cell(page, 5, "Alacak")).toHaveAttribute("placeholder", "1.250,50");
    await page.keyboard.press("Enter");
    await expect(balance(page)).toHaveText("Borç ve alacak eşit");
    await expect(cell(page, 6, "Hesap kodu")).toBeFocused();
  });

  test("proposes the last firms and takes none by chance", async ({ page, isMobile }) => {
    test.skip(isMobile, "The cells of a wide sheet.");
    await cell(page, 4, "Hesap kodu").click();
    await page.keyboard.type("32001");
    await page.keyboard.press("Enter");
    await expect(page.getByRole("option", { name: "Ayşe Şeker" })).toBeVisible();
    await expect(page.locator('[role="option"][aria-selected="true"]')).toHaveCount(0);
    await page.keyboard.press("Enter");
    // The line above has the same code on this side.
    await expect(cell(page, 4, "Alacak")).toBeFocused();
    await expect(cell(page, 4, "İlgilisi")).toHaveValue("");
    // With an arrow it is chosen on purpose, also before the list is there.
    await cell(page, 4, "İlgilisi").click();
    await page.keyboard.press("ArrowDown");
    await expect(page.getByRole("option", { name: /Yıldız Kırtasiye/ })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await expect(line(page, 4)).toContainText("Anadolu Akaryakıt A.Ş.");
  });

  test("looks further, and keeps the words that no record has", async ({ page, isMobile }) => {
    test.skip(isMobile, "The cells of a wide sheet.");
    const firm = cell(page, 3, "İlgilisi");
    // Whoever comes into the cell has the firm marked, so typing looks for another one.
    await cell(page, 3, "Hesap kodu").click();
    await page.keyboard.press("Enter");
    await expect(firm).toBeFocused();
    await page.keyboard.type("yıldız");
    await expect(page.getByRole("option", { name: /Yıldız Kırtasiye/ })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await page.getByRole("option", { name: "Bütün kayıtlarda ara" }).click();
    await expect(firm).toBeFocused();
    await page.getByRole("option", { name: /Yıldız İnşaat/ }).click();
    await expect(line(page, 3)).toContainText("Yıldız İnşaat, Taahhüt");
    await expect(cell(page, 3, "Alacak")).toBeFocused();
    // Delete empties the cell, and words stay as they are.
    await cell(page, 3, "Hesap kodu").click();
    await page.keyboard.press("Enter");
    await page.keyboard.press("Delete");
    await expect(line(page, 3)).not.toContainText("Yıldız İnşaat");
    await page.keyboard.type("Ali Veli");
    await expect(page.getByText("Kayıtlarda yok. Yazdığınız gibi kalır.").last()).toBeVisible();
    await page.keyboard.press("Enter");
    await expect(firm).toHaveValue("Ali Veli");
    await expect(cell(page, 3, "Alacak")).toBeFocused();
    // So do words that have a record, for whoever closes the list.
    await firm.fill("yıldız");
    await expect(page.getByRole("option").first()).toBeVisible();
    await page.keyboard.press("Escape");
    await page.keyboard.press("Tab");
    await expect(firm).toHaveValue("yıldız");
  });

  test("writes beside the firm what else the line is about", async ({ page, isMobile }) => {
    test.skip(isMobile, "The cells of a wide sheet.");
    const firm = cell(page, 3, "İlgilisi");
    await cell(page, 3, "Hesap kodu").click();
    await page.keyboard.press("Enter");
    await page.keyboard.press("End");
    await page.keyboard.type("A-118");
    await expect(line(page, 3)).toContainText("Yıldız Kırtasiye Ltd. Şti.");
    await expect(firm).toHaveValue("A-118");
    // Another account of the same kind keeps the firm, and one without a firm lets it go.
    await cell(page, 3, "Hesap kodu").fill("32002");
    await page.keyboard.press("Enter");
    await expect(line(page, 3)).toContainText("Yurt dışı satıcılar");
    await expect(line(page, 3)).toContainText("Yıldız Kırtasiye Ltd. Şti.");
    await cell(page, 3, "Hesap kodu").fill("77002");
    await page.keyboard.press("Enter");
    await expect(line(page, 3)).toContainText("Haberleşme giderleri");
    await expect(line(page, 3)).not.toContainText("Yıldız Kırtasiye");
    await expect(firm).toBeFocused();
    await expect(firm).toHaveValue("A-118");
  });

  test("keeps what the line is about when another firm takes its place", async ({ page, isMobile }) => {
    test.skip(isMobile, "The cells of a wide sheet.");
    const firm = cell(page, 3, "İlgilisi");
    await cell(page, 3, "Hesap kodu").click();
    await page.keyboard.press("Enter");
    await page.keyboard.press("End");
    await page.keyboard.type("A-118");
    await line(page, 3).getByText("Yıldız Kırtasiye Ltd. Şti.").click();
    await page.getByRole("option", { name: /Anadolu Akaryakıt/ }).click();
    await expect(line(page, 3)).toContainText("Anadolu Akaryakıt A.Ş.");
    await expect(firm).toHaveValue("A-118");
  });

  test("brings the record that a code always has", async ({ page, isMobile }) => {
    test.skip(isMobile, "The cells of a wide sheet.");
    await cell(page, 4, "Hesap kodu").click();
    await page.keyboard.type("damga");
    await page.keyboard.press("Enter");
    await expect(line(page, 4)).toContainText("Örnek Vergi Dairesi");
    await expect(page.getByRole("option")).toHaveCount(0);
    // Whoever types there says what the line is about, and the office stays.
    await page.keyboard.type("binde 9,48");
    await expect(line(page, 4)).toContainText("Örnek Vergi Dairesi");
    await expect(cell(page, 4, "İlgilisi")).toHaveValue("binde 9,48");
    // Whoever wants another one takes the words away and then the office, and the list stands there.
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.press("Delete");
    await expect(line(page, 4)).toContainText("Örnek Vergi Dairesi");
    await page.keyboard.press("Delete");
    await expect(line(page, 4)).not.toContainText("Örnek Vergi Dairesi");
    await expect(page.getByRole("option").first()).toBeVisible();
    await page.keyboard.press("Escape");
    await cell(page, 4, "Hesap kodu").fill("damga");
    await page.keyboard.press("Enter");
    await expect(line(page, 4)).toContainText("Örnek Vergi Dairesi");
    // Nobody chose the office, so it goes with its code.
    await cell(page, 4, "Hesap kodu").fill("32001");
    await page.keyboard.press("Enter");
    await expect(line(page, 4)).toContainText("Yurt içi satıcılar");
    await expect(line(page, 4)).not.toContainText("Örnek Vergi Dairesi");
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

  test("goes on at the side of a code that is there already", async ({ page, isMobile }) => {
    // A payment to two firms: the second debt stands where the first one does, and not where something is missing.
    const empty = demo(page, "Boş sayfa").locator('[data-slot="ledger-sheet"]');
    if (isMobile) {
      const write = async (text: string, name: RegExp) => {
        await empty.getByRole("button", { name: "Satır ekle" }).tap();
        const line = page.getByRole("dialog", { name: "Yeni satır" });
        await line.getByRole("searchbox").fill(text);
        await line.getByRole("button", { name }).tap();
        return line;
      };
      const first = await write("yurt", /Yurt içi satıcılar/);
      await first.getByRole("textbox", { name: "Tutar" }).fill("62400");
      await first.getByRole("button", { name: "Tamam" }).tap();
      const second = await write("yurt", /Yurt içi satıcılar/);
      await expect(second.getByRole("radio", { name: "Borç" })).toBeChecked();
      await expect(second.getByRole("button", { name: /Eksik olan/ })).toBeHidden();
      return;
    }
    const at = (line: number, name: string) =>
      empty.getByLabel(`${line}. satır, ${name}`, { exact: true }).first();
    await at(1, "Hesap kodu").click();
    await page.keyboard.type("32001");
    await page.keyboard.press("Enter");
    await expect(at(1, "İlgilisi")).toBeFocused();
    await page.keyboard.press("Enter");
    await page.keyboard.type("62400");
    await page.keyboard.press("Enter");
    await page.keyboard.type("32001");
    await page.keyboard.press("Enter");
    await expect(at(2, "İlgilisi")).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(at(2, "Borç")).toBeFocused();
    await expect(at(2, "Alacak")).not.toHaveAttribute("placeholder", /./);
    await page.keyboard.type("17158,76");
    await page.keyboard.press("Enter");
    await page.keyboard.type("1020101");
    await page.keyboard.press("Enter");
    await expect(at(3, "İlgilisi")).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(at(3, "Alacak")).toBeFocused();
    await expect(at(3, "Alacak")).toHaveAttribute("placeholder", "79.558,76");
  });

  test("lets its fields scroll away where they leave the lines no room", async ({ page, isMobile }) => {
    test.skip(isMobile, "A phone scrolls the page.");
    const long = demo(page, "Uzun sayfa").locator('[data-slot="ledger-sheet"]');
    const names = long.getByText("Hesap adı", { exact: true });
    const fields = long.getByText("Açıklama", { exact: true });
    const end = () =>
      long.evaluate((box) => {
        box.scrollIntoView({ block: "center" });
        box.scrollTop = box.scrollHeight / 2;
      });
    await end();
    await expect(fields).toBeInViewport();
    await long.evaluate((box) => {
      (box.querySelector('[data-slot="field"]') as HTMLElement).style.minHeight = "20rem";
    });
    await end();
    await expect(fields).not.toBeInViewport();
    await expect(names).toBeInViewport();
    const [head, sheetBox] = [await names.boundingBox(), await long.boundingBox()];
    expect(head && sheetBox && head.y - sheetBox.y).toBeLessThan(30);
    // The search among the names of the columns is in sight, and the field before it comes back with the focus.
    await long.getByRole("searchbox", { name: "Satırlarda ara" }).focus();
    await expect(fields).not.toBeInViewport();
    await page.keyboard.press("Shift+Tab");
    await expect(long.locator('[data-slot="field"] input')).toBeFocused();
    await expect(fields).toBeInViewport();
  });

  test("gives the text of a field the room of the signs that only show under the pointer", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "A finger sees all signs.");
    const cashier = sheet(page).getByRole("button", { name: /^Kasa:/ });
    const text = cashier.locator("[data-tip]");
    await cashier.scrollIntoViewIfNeeded();
    await page.mouse.move(0, 0);
    const width = () => text.evaluate((name) => name.clientWidth);
    const atRest = await width();
    await cashier.hover();
    await expect.poll(width).toBeLessThan(atRest);
    await expect(sheet(page).getByRole("button", { name: "Seçimi temizle" })).toHaveCSS("opacity", "1");
    await page.mouse.move(0, 0);
    await expect.poll(width).toBe(atRest);
    // A name that is longer still shows whole with the focus of the keyboard too.
    await page.keyboard.press("Tab");
    await cashier.focus();
    await expect(page.locator('[data-slot="overflow-tip"]')).toHaveText(
      "Muhammed Abdurrahman Karahanoğulları",
    );
  });

  test("is as high as its lines where it is narrow on a desk", async ({ page, isMobile }) => {
    test.skip(isMobile, "A phone is narrow at once.");
    // The page gives the sheet a height, for the lines of a wide one that scroll in themselves. A narrow one scrolls with the page.
    const long = demo(page, "Uzun sayfa").locator('[data-slot="ledger-sheet"]');
    await long.evaluate((box) => {
      (box.parentElement as HTMLElement).style.width = "640px";
    });
    await expect(long).toHaveAttribute("data-narrow", "");
    await expect.poll(() => long.evaluate((box) => box.scrollHeight - box.clientHeight)).toBeLessThan(2);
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

  test("finds the firm of a line on a phone", async ({ page, isMobile }) => {
    test.skip(!isMobile, "A tap opens it.");
    await sheet(page).getByRole("button", { name: "3. satırı düzenle" }).tap();
    const one = page.getByRole("dialog", { name: "3. satır" });
    await one.getByRole("button", { name: /Yıldız Kırtasiye/ }).tap();
    await one.getByRole("searchbox").fill("ayşe");
    await one.getByRole("button", { name: /Ayşe Şeker/ }).tap();
    await one.getByRole("button", { name: "Tamam" }).tap();
    await expect(sheet(page).getByRole("button", { name: "3. satırı düzenle" })).toContainText("Ayşe Şeker");
    await sheet(page).getByRole("button", { name: "3. satırı düzenle" }).tap();
    await one.getByRole("button", { name: /Ayşe Şeker/ }).tap();
    await one.getByRole("searchbox").fill("Ali Veli");
    await one.getByRole("button", { name: "“Ali Veli” olarak yaz" }).tap();
    await one.getByRole("button", { name: "Tamam" }).tap();
    await expect(sheet(page).getByRole("button", { name: "3. satırı düzenle" })).toContainText("Ali Veli");
  });

  test("keeps a line on a phone as it was for whoever looks for no other firm", async ({
    page,
    isMobile,
  }) => {
    test.skip(!isMobile, "A tap opens it.");
    await sheet(page).getByRole("button", { name: "3. satırı düzenle" }).tap();
    const one = page.getByRole("dialog", { name: "3. satır" });
    await one.getByRole("textbox", { name: "Satırın açıklaması" }).fill("A-118");
    await one.getByRole("button", { name: /Yıldız Kırtasiye/ }).tap();
    await one.getByRole("searchbox").fill("böyle biri yok");
    await expect(one.getByText("Kayıtlarda yok. Yazdığınız gibi kalır.")).toBeVisible();
    await one.getByRole("button", { name: "Vazgeç" }).tap();
    await expect(one.getByRole("button", { name: /Yıldız Kırtasiye/ })).toBeVisible();
    // Another firm leaves what the line is about.
    await one.getByRole("button", { name: /Yıldız Kırtasiye/ }).tap();
    await one.getByRole("searchbox").fill("ayşe");
    await one.getByRole("button", { name: /Ayşe Şeker/ }).tap();
    await expect(one.getByRole("textbox", { name: "Satırın açıklaması" })).toHaveValue("A-118");
  });

  test("asks for a budget where a code belongs to one, with the names whole on a phone", async ({
    page,
    isMobile,
  }) => {
    test.skip(!isMobile, "A tap opens it.");
    await sheet(page).getByRole("button", { name: "Satır ekle" }).tap();
    const line = page.getByRole("dialog", { name: "Yeni satır" });
    await line.getByRole("searchbox").fill("770.04");
    await line.getByRole("button", { name: /Kiralar/ }).tap();
    await line.getByRole("button", { name: "İlgilisi: Bütçe" }).tap();
    const choice = line.getByRole("button", { name: /Saha ekipleri/ });
    // What is left of it is long, so it goes below the name instead of squeezing it.
    const [name, mark] = [
      await choice.getByText("Saha ekipleri").boundingBox(),
      await choice.getByText("kalan 48.250,00").boundingBox(),
    ];
    expect(name && mark && mark.y > name.y + name.height).toBe(true);
    await choice.tap();
    await expect(line.getByRole("button", { name: /Saha ekipleri/ })).toBeVisible();
  });

  test("writes a line on a phone in a sheet of its own", async ({ page, isMobile }) => {
    test.skip(!isMobile, "A tap opens it.");
    await sheet(page).getByRole("button", { name: "Satır ekle" }).tap();
    const line = page.getByRole("dialog", { name: "Yeni satır" });
    // Nearly every account has this letter, and above so long a list the search keeps the height that a finger needs.
    await line.getByRole("searchbox").fill("a");
    await expect(line.getByRole("button", { name: /Kira gelirleri/ })).toBeVisible();
    expect((await line.getByRole("searchbox").boundingBox())?.height).toBeGreaterThanOrEqual(36);
    await line.getByRole("searchbox").fill("kira");
    await line.getByRole("button", { name: /Kira gelirleri/ }).tap();
    await line.getByRole("textbox", { name: "Tutar" }).fill("250");
    await line.getByRole("button", { name: "Tamam" }).tap();
    await expect(sheet(page).getByRole("button", { name: "4. satırı düzenle" })).toContainText("250,00 borç");
    await expect(sheet(page).getByRole("status").first()).toHaveText("Alacak 250,00 eksik");
  });
});
