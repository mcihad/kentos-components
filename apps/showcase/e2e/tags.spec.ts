import { expect, type Locator, test } from "@playwright/test";
import { demo, openPage } from "./support";

// Tags in a real browser: a name that is cut shows itself whole without a mouse too, and a list of tags stays in one
// line at every width.

const longName = "Yalnızca mesai saatlerinde güncellenebilir";

test.describe("TagBadge", () => {
  test("shows the whole of a cut name: under the mouse, with the focus, after a tap", async ({
    page,
    isMobile,
  }) => {
    await openPage(page, "tag-badge");
    const card = demo(page, "Sığmayan ad");
    const tag = card.locator('[data-slot="tag-badge"]').first();
    const tip = page.locator('[data-slot="overflow-tip"]');
    await tag.scrollIntoViewIfNeeded();
    if (isMobile) {
      await tag.tap();
      await expect(tip).toContainText(longName);
      await card.locator("h2").tap();
      await expect(tip).toHaveCount(0);
      return;
    }
    await tag.hover();
    await expect(tip).toContainText(longName);
    await card.locator("h2").hover();
    await expect(tip).toHaveCount(0);
    // The keyboard stops at the cut names and at the button that removes one, not at the short name after them.
    await tag.locator('[data-slot="tag-name"]').focus();
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");
    await expect(tag.locator('[data-slot="tag-name"]')).toBeFocused();
    await expect(tip).toContainText(longName);
    await page.keyboard.press("Tab");
    await expect(card.locator('[data-slot="tag-name"]').nth(1)).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(card.getByRole("button", { name: `${longName} etiketini kaldır` })).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(card.getByRole("button", { name: "Kodu göster" })).toBeFocused();
  });

  test("says nothing about a name that is whole", async ({ page, isMobile }) => {
    await openPage(page, "tag-badge");
    const tag = demo(page, "Sığmayan ad").locator('[data-slot="tag-badge"]').last();
    await tag.scrollIntoViewIfNeeded();
    await (isMobile ? tag.tap() : tag.hover());
    await page.waitForTimeout(700);
    await expect(page.locator('[data-slot="overflow-tip"]')).toHaveCount(0);
  });

  test("takes a press anywhere on it, and one beside it from a finger", async ({ page, isMobile }) => {
    await openPage(page, "tag-badge");
    const tag = demo(page, "Bağlantı, düğme ve kaldırma")
      .locator('[data-slot="tag-badge"]')
      .filter({ hasText: "veritabanı" });
    await tag.scrollIntoViewIfNeeded();
    const box = await tag.boundingBox();
    if (!box) throw new Error("no tag");
    // On its icon at the start of the tag, or 7px above it.
    if (isMobile) await page.touchscreen.tap(box.x + box.width / 2, box.y - 7);
    else await page.mouse.click(box.x + 4, box.y + box.height / 2);
    await expect(page.getByText("Liste “veritabanı” etiketine göre filtrelendi.")).toBeVisible();
  });
});

/** What a list shows: the tags and the counter that are seen, and whether they stand in one line, inside the list. */
const look = (list: Locator) =>
  list.evaluate((ul) => {
    const seen = [
      ...ul.querySelectorAll<HTMLElement>('[data-slot="tag-badge"], [data-slot="tag-list-rest"] button'),
    ].filter((part) => getComputedStyle(part).visibility === "visible");
    const boxes = seen.map((part) => part.getBoundingClientRect());
    const place = ul.getBoundingClientRect();
    const { paddingRight } = getComputedStyle(ul);
    return {
      tags: seen.filter((part) => part.matches('[data-slot="tag-badge"]')).length,
      cut: seen.filter((part) => part.querySelector("[data-own-tip]")).length,
      rest: Number(ul.querySelector('[data-slot="tag-list-rest"]')?.textContent?.slice(1) ?? 0),
      lines: new Set(boxes.map((box) => Math.round(box.top + box.height / 2))).size,
      over: Math.max(...boxes.map((box) => box.right)) - (place.right - Number.parseFloat(paddingRight)),
      overlaps: boxes.some((box, at) => at > 0 && box.left < (boxes[at - 1]?.right ?? 0)),
    };
  });

test.describe("TagList", () => {
  test("stands in one line at every width, and counts the tags without room", async ({ page }) => {
    await openPage(page, "tag-badge");
    const list = demo(page, "Tek satırda etiketler").locator('[data-slot="tag-list"]').first();
    const frame = list.locator("xpath=..");
    const counts: number[] = [];
    for (let width = 90; width <= 760; width += 13) {
      await frame.evaluate((box, width) => {
        box.style.width = `${width}px`;
        box.style.maxWidth = "none";
      }, width);
      // Drawn again before the frame is painted: the next one shows it.
      await page.evaluate(
        () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
      );
      const now = await look(list);
      expect(now, `${width}px`).toMatchObject({ lines: 1, overlaps: false });
      expect(now.over, `${width}px`).toBeLessThanOrEqual(0.5);
      expect(now.tags + now.rest, `${width}px`).toBe(7);
      // Only one that stands alone is cut.
      if (now.tags > 1) expect(now.cut, `${width}px`).toBe(0);
      counts.push(now.tags);
    }
    expect(counts[0]).toBe(1);
    expect(counts.at(-1)).toBeGreaterThan(5);
    expect(counts, "more room never shows fewer").toEqual([...counts].sort((a, b) => a - b));
  });

  test("shows as many tags as `max` says, also in a place that is only as wide as what is in it", async ({
    page,
  }) => {
    await openPage(page, "tag-badge");
    const list = demo(page, "Tek satırda etiketler").locator('[data-slot="tag-list"]').nth(1);
    const row = list.locator("xpath=..");
    const give = (style: string) =>
      row.evaluate((box, style) => box.setAttribute("style", style), `${style};max-width:none`);
    for (const place of ["width:700px", "width:max-content", "display:table"]) {
      await give(place);
      await expect
        .poll(() => look(list), { message: place })
        .toMatchObject({ tags: 3, rest: 4, lines: 1, cut: 0, overlaps: false });
      expect((await look(list)).over, place).toBeLessThanOrEqual(0.5);
    }
    // Where there is less room, fewer, and the counter takes in the others.
    await give("width:230px");
    await expect.poll(async () => (await look(list)).tags).toBeLessThan(3);
    const narrow = await look(list);
    expect(narrow).toMatchObject({ rest: 7 - narrow.tags, lines: 1 });
    expect(narrow.over).toBeLessThanOrEqual(0.5);
  });

  test("keeps to the room inside of its padding", async ({ page }) => {
    await openPage(page, "tag-badge");
    const list = demo(page, "Tek satırda etiketler").locator('[data-slot="tag-list"]').first();
    await list.evaluate((ul) => {
      ul.style.padding = "0 24px";
    });
    const frame = list.locator("xpath=..");
    for (let width = 150; width <= 500; width += 25) {
      await frame.evaluate((box, width) => {
        box.style.width = `${width}px`;
        box.style.maxWidth = "none";
      }, width);
      await expect.poll(() => look(list), { message: `${width}px` }).toMatchObject({ lines: 1 });
      expect((await look(list)).over, `${width}px`).toBeLessThanOrEqual(0.5);
    }
  });

  test("names the others in the tooltip of the counter, and to a screen reader", async ({
    page,
    isMobile,
  }) => {
    await openPage(page, "tag-badge");
    const list = demo(page, "Tek satırda etiketler").locator('[data-slot="tag-list"]').first();
    const counter = list.getByRole("button", { name: /^\d etiket daha: / });
    await counter.scrollIntoViewIfNeeded();
    const label = (await counter.getAttribute("aria-label")) ?? "";
    expect(label).toContain(longName);
    if (isMobile) await counter.tap();
    else {
      await counter.focus();
      await page.keyboard.press("Shift+Tab");
      await page.keyboard.press("Tab");
      await expect(counter).toBeFocused();
    }
    const tip = page.locator('[data-slot="tooltip-content"]');
    // It is called by the names already: described by them too, a screen reader would say them twice.
    await expect(tip).toBeVisible();
    await expect(counter).not.toHaveAttribute("aria-describedby");
    for (const name of label.split(": ")[1]?.split(", ") ?? []) await expect(tip).toContainText(name);
  });

  test("asks a table for the same width whatever it shows, so that the columns come to rest", async ({
    page,
  }) => {
    await openPage(page, "tag-badge");
    const list = demo(page, "Tek satırda etiketler").locator('[data-slot="tag-list"]').first();
    // The list in a table whose columns go by what is in them, beside a column that also wants all it can get.
    const widths = await list.evaluate(async (ul) => {
      const frame = ul.parentElement as HTMLElement;
      const table = document.createElement("div");
      table.style.cssText = "display:table;width:480px";
      const words = document.createElement("div");
      words.style.cssText = "display:table-cell";
      words.textContent = "Uygulama sunucusunun uzunca bir açıklaması ".repeat(4);
      frame.before(table);
      table.append(words, frame);
      frame.style.cssText = "display:table-cell;max-width:none";
      const seen: number[] = [];
      for (let at = 0; at < 20; at++) {
        await new Promise((done) => requestAnimationFrame(done));
        seen.push(Math.round(frame.getBoundingClientRect().width));
      }
      return seen;
    });
    expect(new Set(widths.slice(2)).size, widths.join(" ")).toBe(1);
    expect(await look(list)).toMatchObject({ lines: 1 });
  });

  test("asks a column without room for its first tag, up to 8rem of it, and for the counter", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "a table is a list of cards on a phone");
    await openPage(page, "tag-badge");
    const table = demo(page, "Yana kayan tabloda").locator("table");
    const box = table.locator("xpath=..");
    expect(await box.evaluate((el) => el.scrollWidth - el.clientWidth), "it scrolls").toBeGreaterThan(40);
    // One row at a time: a column is as wide as the widest of its cells.
    const alone = async (name: string) => {
      const rows = table.locator("tbody tr");
      await rows.evaluateAll((all, name) => {
        for (const row of all as HTMLElement[])
          row.style.display = row.textContent?.includes(name) ? "" : "none";
      }, name);
      return rows.filter({ hasText: name }).locator('[data-slot="tag-list"]');
    };
    const inCell = (list: Locator) =>
      list.evaluate((ul) => {
        const cell = ul.parentElement as HTMLElement;
        const end =
          cell.getBoundingClientRect().right - Number.parseFloat(getComputedStyle(cell).paddingRight);
        return ul.getBoundingClientRect().right - end;
      });
    for (const [name, expected] of [
      ["Arşiv sunucusu", { tags: 1, rest: 1, cut: 0 }],
      ["Deneme sunucusu", { tags: 1, rest: 0, cut: 0 }],
      ["E-posta sunucusu", { tags: 1, rest: 0, cut: 1 }],
    ] as const) {
      const list = await alone(name);
      await expect.poll(() => look(list), { message: name }).toMatchObject({ ...expected, lines: 1 });
      expect((await look(list)).over, name).toBeLessThanOrEqual(0.5);
      expect(await inCell(list), name).toBeLessThanOrEqual(0.5);
    }
    const long = await alone("E-posta sunucusu");
    expect(await long.evaluate((ul) => ul.getBoundingClientRect().width)).toBeCloseTo(8 * 16, 0);

    // Larger letters ask for more.
    const list = await alone("Arşiv sunucusu");
    const textSize = (size: string, on: boolean) =>
      page.evaluate(([size, on]) => document.documentElement.classList.toggle(size, on), [size, on] as const);
    for (const size of ["textsize-larger", "textsize-small"]) {
      await textSize(size, true);
      await expect
        .poll(() => look(list), { message: size })
        .toMatchObject({ tags: 1, rest: 1, cut: 0, lines: 1 });
      expect(await inCell(list), size).toBeLessThanOrEqual(0.5);
      await textSize(size, false);
    }

    // Where the columns cannot grow, the list has to do with less, and pushes nothing out.
    for (const limit of ["table-layout: fixed; width: 640px", "td: max-width: 90px"]) {
      await table.evaluate((el, limit) => {
        const cell = limit.startsWith("td: ")
          ? el.querySelectorAll<HTMLElement>("tbody td:nth-child(2)")
          : [];
        el.style.cssText = cell.length ? "" : limit;
        for (const one of cell) one.style.cssText = limit.slice(4);
      }, limit);
      await expect.poll(() => inCell(list), { message: limit }).toBeLessThanOrEqual(0.5);
      expect(await look(list), limit).toMatchObject({ tags: 1, rest: 1, lines: 1 });
    }
  });

  test("asks for nothing in the card of a phone, where no column can grow", async ({ page, isMobile }) => {
    test.skip(!isMobile, "a table is a list of cards on a phone only");
    await openPage(page, "tag-badge");
    const list = demo(page, "Yana kayan tabloda").locator('[data-slot="tag-list"]').first();
    const fields = list.locator("xpath=ancestor::dl");
    const cuts: number[] = [];
    for (const width of [280, 180, 130]) {
      await fields.evaluate((dl, width) => {
        dl.style.width = `${width}px`;
      }, width);
      const past = async () => {
        const [end, edge] = await Promise.all(
          [list, fields].map((part) => part.evaluate((el) => el.getBoundingClientRect().right)),
        );
        return (end ?? 0) - (edge ?? 0);
      };
      await expect.poll(past, { message: `${width}px` }).toBeLessThanOrEqual(0.5);
      const now = await look(list);
      expect(now, `${width}px`).toMatchObject({ lines: 1, overlaps: false });
      expect(now.over, `${width}px`).toBeLessThanOrEqual(0.5);
      cuts.push(now.cut);
    }
    expect(cuts, "both tags, one and the counter, and one that is cut").toEqual([0, 0, 1]);
  });

  test("has its own tooltip in a table: the name of the tag, not all that is in the cell", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "a table is a list of cards on a phone");
    await page.setViewportSize({ width: 800, height: 900 });
    await openPage(page, "tag-badge");
    const table = demo(page, "Tek satırda etiketler").locator("table");
    const tag = table.locator('[data-slot="tag-badge"]').filter({ hasText: longName }).last();
    // A column that has no room for the name.
    await table.evaluate((t) => {
      t.style.tableLayout = "fixed";
      t.style.width = "420px";
    });
    await expect(tag.locator('[data-slot="tag-text"]')).toHaveAttribute("data-own-tip", "");
    await tag.scrollIntoViewIfNeeded();
    await tag.hover();
    const tips = page.locator('[data-slot="overflow-tip"]');
    await expect(tips).toHaveCount(1);
    await page.waitForTimeout(700);
    await expect(tips).toHaveCount(1);
    await expect(tips).toHaveText(new RegExp(`^(${longName})+$`));
  });
});

test.describe("TagColorPicker", () => {
  test("is one stop of the keyboard, and the arrow keys choose", async ({ page, isMobile }) => {
    test.skip(isMobile, "a keyboard");
    await openPage(page, "tag-badge");
    const card = demo(page, "Etiket rengi seçimi");
    const shown = card.locator('[data-slot="tag-badge"]');
    await card.getByRole("textbox").focus();
    await page.keyboard.press("Tab");
    await expect(card.getByRole("radio", { name: "Kırmızı" })).toBeFocused();
    await page.keyboard.press("ArrowRight");
    await expect(card.getByRole("radio", { name: "Turuncu" })).toBeChecked();
    await expect(shown).toHaveAttribute("data-tag-color", "orange");
    await page.keyboard.press("Tab");
    await expect(card.getByRole("button", { name: "Kodu göster" })).toBeFocused();
  });

  test("takes a press on the name of a colour", async ({ page, isMobile }) => {
    await openPage(page, "tag-badge");
    const card = demo(page, "Etiket rengi seçimi");
    const teal = card.locator("label").filter({ hasText: "Turkuaz" });
    await (isMobile ? teal.tap() : teal.click());
    await expect(card.getByRole("radio", { name: "Turkuaz" })).toBeChecked();
    await expect(card.locator('[data-slot="tag-badge"]')).toHaveAttribute("data-tag-color", "teal");
  });
});
