import { expect, type Locator, type Page, test } from "@playwright/test";
import { demo, openPage } from "./support";

// Many numbers typed one after the other (common/entry-table), with the keys of a spreadsheet. The server of the demo
// takes 400 ms for a save, and refuses it while its switch is on.

const card = (page: Page) => demo(page, "Arka arkaya yazılan tutarlar");
const field = (page: Page, name: string) =>
  card(page).getByRole("textbox", { name: `${name}, 2028 teklifi` });
const total = (page: Page) => card(page).locator('[data-slot="entry-table-total"]');
const refuse = (page: Page, isMobile: boolean) => {
  const button = card(page).getByRole("switch", { name: "Sunucuya ulaşılamasın" });
  return isMobile ? button.tap() : button.click();
};

/** Whether the whole text of the field is chosen, so that typing replaces it. */
const isAllChosen = (input: Locator) =>
  input.evaluate(
    (node: HTMLInputElement) => node.selectionStart === 0 && node.selectionEnd === node.value.length,
  );

/** Pastes a text as a spreadsheet hands it over. */
const paste = (input: Locator, text: string) =>
  input.evaluate((node, copied) => {
    const clipboardData = new DataTransfer();
    clipboardData.setData("text", copied);
    node.dispatchEvent(new ClipboardEvent("paste", { clipboardData, bubbles: true, cancelable: true }));
  }, text);

/** Whether the browser would ask before the page closes. */
const asksToStay = (page: Page) =>
  page.evaluate(() => {
    const event = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(event);
    return event.defaultPrevented;
  });

test.describe("A table that people type numbers into", () => {
  test.beforeEach(({ page }) => openPage(page, "entry-table"));

  test("goes to the next row with Enter, and saves each number by itself", async ({ page, isMobile }) => {
    const paper = field(page, "Kırtasiye ve büro malzemesi");
    await (isMobile ? paper.tap() : paper.click());
    expect(await isAllChosen(paper)).toBe(true);
    await page.keyboard.type("310000");
    await expect(paper).toHaveValue("310.000");
    await page.keyboard.press("Enter");
    const water = field(page, "Su");
    await expect(water).toBeFocused();
    expect(await isAllChosen(water)).toBe(true);
    // The sums follow at once, and what happens to the number stands beside them.
    await expect(total(page)).toContainText("31.910.000");
    await expect(total(page).getByRole("status")).toHaveText("Kaydedildi");
    await expect(total(page).getByRole("status")).toBeEmpty();
    await page.keyboard.press("Shift+Enter");
    await expect(paper).toBeFocused();
    await expect(paper).toHaveValue("310.000");
    expect(await asksToStay(page)).toBe(false);
  });

  test("leaves a number that nobody changed alone, and gives the saved one back with Escape", async ({
    page,
  }) => {
    const water = field(page, "Su");
    await water.focus();
    await page.keyboard.press("ArrowDown");
    await expect(field(page, "Yakıt ve yağ")).toBeFocused();
    await page.keyboard.press("ArrowUp");
    await expect(water).toBeFocused();
    await expect(total(page).getByRole("status")).toBeEmpty();
    await page.keyboard.type("5");
    await page.keyboard.press("Escape");
    await expect(water).toHaveValue("4.000.000");
    await expect(total(page)).toContainText("31.890.000");
    // An emptied cell is saved as one without a number.
    await water.fill("");
    await water.blur();
    await expect(total(page)).toContainText("27.890.000");
    await expect(water).toHaveValue("");
  });

  test("fills the rows below with a copied column, and says what found no row", async ({ page }) => {
    await field(page, "Zirai malzeme ve ilaç").focus();
    await paste(field(page, "Zirai malzeme ve ilaç"), "1.750.000\r\n19.000.000,00\r\n\r\n3600000\r\n");
    await expect(field(page, "Zirai malzeme ve ilaç")).toHaveValue("1.750.000");
    await expect(field(page, "Personel çalıştırılan bakım ve onarım hizmetleri")).toHaveValue("19.000.000");
    // An empty line leaves the number of its row.
    await expect(field(page, "İş makinesi kirası")).toHaveValue("1.100.000");
    await expect(field(page, "Elektrik")).toHaveValue("3.600.000");
    await expect(total(page)).toContainText("34.240.000");
    await paste(field(page, "Bakım ve onarım"), "350000\n1\n2\n");
    await expect(page.getByText("Yapıştırılan 2 değer tabloya sığmadı.")).toBeVisible();
    await expect(field(page, "Bakım ve onarım")).toHaveValue("350.000");
  });

  test("hands its box to the page, which leads into the first empty cell", async ({ page, isMobile }) => {
    const button = card(page).getByRole("button", { name: "Boş tutara git" });
    await (isMobile ? button.tap() : button.click());
    await expect(field(page, "Zirai malzeme ve ilaç")).toBeFocused();
    // The table keeps the box for itself too: its keys still find the rows.
    await page.keyboard.press("Enter");
    await expect(field(page, "Personel çalıştırılan bakım ve onarım hizmetleri")).toBeFocused();
  });

  test("keeps a number that could not be saved, and tries it again", async ({ page, isMobile }) => {
    await refuse(page, isMobile);
    const water = field(page, "Su");
    await water.fill("4200000");
    await page.keyboard.press("Enter");
    await expect(water).toHaveAttribute("aria-invalid", "true");
    await expect(water).toHaveValue("4.200.000");
    await expect(water).toHaveAccessibleDescription(/Enter yeniden dener/);
    const status = total(page).getByRole("status");
    await expect(status).toContainText("1 değer kaydedilemedi");
    expect(await asksToStay(page)).toBe(true);
    // Escape gives up the typed number, and takes the message with it.
    await water.focus();
    await page.keyboard.press("Escape");
    await expect(water).toHaveValue("4.000.000");
    await expect(status).toBeEmpty();
    await water.fill("4200000");
    await water.blur();
    await expect(water).toHaveAttribute("aria-invalid", "true");
    await refuse(page, isMobile);
    const again = status.getByRole("button", { name: "Yeniden dene" });
    // A finger finds it a little above and below its letters too.
    const reaches = await again.evaluate((el) => {
      const { left, top, bottom } = el.getBoundingClientRect();
      return [top - 6, bottom + 6].map((y) => el.contains(document.elementFromPoint(left + 4, y)));
    });
    expect(reaches).toEqual([true, true]);
    await again.click();
    await expect(water).not.toHaveAttribute("aria-invalid", "true");
    await expect(water).toHaveValue("4.200.000");
    await expect(status).toHaveText("Kaydedildi");
    expect(await asksToStay(page)).toBe(false);
  });

  test("saves two numbers of a row one after the other, and leads to the side", async ({ page }) => {
    const years = demo(page, "Birden çok sütuna yazmak");
    const cell = (name: string) => years.getByRole("textbox", { name });
    await cell("Su, 2029 tahmini").focus();
    await page.keyboard.type("4700000");
    await page.keyboard.press("ArrowRight");
    await expect(cell("Su, 2030 tahmini")).toBeFocused();
    await page.keyboard.type("5300000");
    await page.keyboard.press("ArrowDown");
    await expect(cell("Yakıt ve yağ, 2030 tahmini")).toBeFocused();
    await expect(years.getByRole("status")).toHaveText("Kaydedildi");
    await expect(cell("Su, 2029 tahmini")).toHaveValue("4.700.000");
    await expect(cell("Su, 2030 tahmini")).toHaveValue("5.300.000");
    await paste(cell("Kırtasiye ve büro malzemesi, 2029 tahmini"), "1\t2\n3\t4");
    await expect(cell("Kırtasiye ve büro malzemesi, 2030 tahmini")).toHaveValue("2");
    await expect(cell("Su, 2029 tahmini")).toHaveValue("3");
    await expect(cell("Su, 2030 tahmini")).toHaveValue("4");
  });

  test("shows the number in force until somebody types one, and again once it is deleted", async ({
    page,
  }) => {
    const years = demo(page, "Birden çok sütuna yazmak");
    const cell = (name: string) => years.getByRole("textbox", { name });
    const sums = years.locator('[data-slot="entry-table-total"]');
    const water = cell("Su, 2029 tahmini");
    await expect(water).toHaveValue("");
    await expect(water).toHaveAttribute("placeholder", "4.640.000");
    await expect(sums).toContainText("31.656.400");
    // Looking at it changes nothing.
    await water.focus();
    await page.keyboard.press("Enter");
    await expect(water).toHaveValue("");
    await water.focus();
    await page.keyboard.type("5000000");
    await page.keyboard.press("Enter");
    await expect(water).toHaveValue("5.000.000");
    await expect(sums).toContainText("32.016.400");
    await expect(cell("Su, 2030 tahmini")).toHaveAttribute("placeholder", "5.600.000");
    await water.fill("");
    await water.blur();
    await expect(water).toHaveAttribute("placeholder", "4.640.000");
    await expect(sums).toContainText("31.656.400");
  });

  test("says what a percentage amounts to, and adds that up", async ({ page, isMobile }) => {
    const box = demo(page, "Yüzde yazıp tutarı görmek");
    const share = box.getByRole("textbox", { name: "Su, İlk yarı (%)" });
    const sums = box.locator('[data-slot="entry-table-total"]');
    await expect(share).toHaveAccessibleDescription("1.600.000");
    await expect(sums).toContainText("4.270.000");
    await (isMobile ? share.tap() : share.click());
    await page.keyboard.type("40");
    await page.keyboard.press("Enter");
    await expect(share).toHaveAccessibleDescription("1.280.000");
    await expect(sums).toContainText("3.950.000");
    // More than everything is everything, and the other half has nothing left.
    await share.fill("140");
    await share.press("Enter");
    await expect(share).toHaveValue("100");
    await expect(share).toHaveAccessibleDescription("3.200.000");
    // The part that nobody types follows from it, so it stands pale beside the fields of a phone too.
    const rest = box.getByText("İkinci yarı (%)").first();
    await expect(rest).toBeVisible();
    if (isMobile) await expect(rest.locator("+ span")).toHaveCSS("font-weight", "400");
    await expect(sums).toContainText("2.670.000");
  });

  test("writes the minus of a refund by itself, and takes none in the other rows", async ({ page }) => {
    const incomes = demo(page, "Toplamdan düşen satırlar");
    const sum = incomes.locator('[data-slot="entry-table-total"]');
    const refund = incomes.getByRole("textbox", { name: "İade edilen biletler, 2028 tahmini" });
    await refund.focus();
    await page.keyboard.type("60000");
    await page.keyboard.press("Enter");
    await expect(refund).toHaveValue("-60.000");
    await expect(sum).toContainText("2.490.000");
    // Its field is the last one, so it keeps the focus: what comes next replaces the number.
    await expect.poll(() => isAllChosen(refund)).toBe(true);
    await paste(refund, "70.000");
    await refund.blur();
    await expect(refund).toHaveValue("-70.000");
    // Whoever writes the minus gets no second one.
    await refund.fill("-80000");
    await refund.blur();
    await expect(refund).toHaveValue("-80.000");
    await expect(sum).toContainText("2.470.000");
    const rent = incomes.getByRole("textbox", { name: "Kira gelirleri, 2028 tahmini" });
    await rent.focus();
    await page.keyboard.type("-1800000");
    await page.keyboard.press("Enter");
    await expect(rent).toHaveValue("1.800.000");
    // A copied column brings the refund without its minus.
    await paste(rent, "1.900.000\n850.000\n90.000");
    await expect(refund).toHaveValue("-90.000");
    await expect(sum).toContainText("2.660.000");
  });

  test("gives the number back with Escape before the window around it closes", async ({ page, isMobile }) => {
    const open = page.getByRole("button", { name: "Tahminleri yaz" });
    await (isMobile ? open.tap() : open.click());
    const dialog = page.getByRole("dialog", { name: "Gelecek yılların tahminleri" });
    const water = dialog.getByRole("textbox", { name: "Su, 2029 tahmini" });
    await water.focus();
    await page.keyboard.type("5");
    await page.keyboard.press("Escape");
    await expect(water).toHaveValue("");
    await expect(dialog).toBeVisible();
    // Nothing is left to give back, so the key belongs to the window.
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  });

  test("puts every number and every sum under the header of its column", async ({ page, isMobile }) => {
    test.skip(isMobile, "The rows of a phone have no columns.");
    /** Where the letters of each cell that says something begin and end. */
    const edges = (rows: Locator) =>
      rows.evaluateAll((all) =>
        all.map((row) => {
          let at = 0;
          return [...row.children].flatMap((cell) => {
            const column = at;
            at += (cell as HTMLTableCellElement).colSpan;
            const field = cell.querySelector("input");
            const range = document.createRange();
            range.selectNodeContents(field ?? cell);
            const box = (field ?? cell).getBoundingClientRect();
            const inset = Number.parseFloat(getComputedStyle(field ?? cell).paddingRight);
            return field?.value || cell.textContent ? [[column, Math.round(box.right - inset)]] : [];
          });
        }),
      );
    for (const title of ["Arka arkaya yazılan tutarlar", "Birden çok sütuna yazmak"]) {
      const table = demo(page, title).getByRole("table");
      const [head = []] = await edges(table.locator("thead tr"));
      const ends = new Map(head as [number, number][]);
      const rows = await edges(table.locator("tbody tr, tfoot tr"));
      expect(rows.length).toBeGreaterThan(5);
      // The code and the name begin where their headers begin, so only the numbers behind them end where these end.
      for (const cells of rows)
        for (const [column = 0, end] of cells.filter(([at = 0]) => at >= 2))
          expect(end).toBe(ends.get(column));
    }
  });

  test("keeps the numbers beside the names of a phone once nobody types them, above their sums", async ({
    page,
    isMobile,
  }) => {
    test.skip(!isMobile, "A wide table keeps all of its columns.");
    const sending = demo(page, "Artık yazılmayan tutarlar");
    /** Where the letters of a number end. */
    const endOf = (part: Locator) =>
      part.evaluate((node) => {
        const { paddingRight, borderRightWidth } = getComputedStyle(node);
        const inset = Number.parseFloat(paddingRight) + Number.parseFloat(borderRightWidth);
        return node.getBoundingClientRect().right - inset;
      });
    const end = await endOf(
      sending.locator('[data-slot="entry-table-total"]').getByText("31.890.000", { exact: true }),
    );
    const typed = await endOf(sending.getByRole("textbox", { name: "Su, 2028 teklifi" }));
    expect(Math.abs(typed - end)).toBeLessThanOrEqual(1);
    await sending.getByRole("switch", { name: "Teklif gönderildi" }).tap();
    await expect(sending.getByRole("textbox")).toHaveCount(0);
    const water = sending.getByText("4.000.000", { exact: true });
    expect(Math.abs((await endOf(water)) - end)).toBeLessThanOrEqual(1);
    // Now it is what the list is about, no longer something beside the fields.
    await expect(water).toHaveCSS("font-weight", "500");
  });

  test("keeps the field in sight between the head and the sums", async ({ page, isMobile }) => {
    test.skip(isMobile, "The rows of a phone have no head and no sums that stay.");
    await page.setViewportSize({ width: 1280, height: 420 });
    await field(page, "Kırtasiye ve büro malzemesi").focus();
    for (let row = 0; row < 7; row++) await page.keyboard.press("Enter");
    const last = field(page, "Bakım ve onarım");
    await expect(last).toBeFocused();
    const box = async (part: Locator) => (await part.boundingBox()) ?? { y: 0, height: 0 };
    const [at, sums, head] = await Promise.all([
      box(last),
      box(total(page)),
      box(card(page).getByRole("columnheader", { name: "Kod" })),
    ]);
    expect(at.y + at.height).toBeLessThanOrEqual(sums.y + 1);
    expect(at.y).toBeGreaterThanOrEqual(head.y + head.height - 1);
  });
});
