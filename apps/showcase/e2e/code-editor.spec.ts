import { expect, type Locator, type Page, test } from "@playwright/test";
import { BASE_URL } from "./env";
import { caretToEnd, caretToLineEnd, demo, openPage, pageUrl } from "./support";

// The field for code in a real browser: its colours stand behind the letters of a textarea, so the two must never drift
// apart, and it takes keys that a page needs too, so nobody may be caught in it.

const editorIn = (card: Locator) => card.locator('[data-slot="code-editor"]');
const boxOf = (editor: Locator) => editor.locator('[data-slot="code-editor-box"]');

/** Tabs at the start and between letters, letters of two columns, signs of several characters, another direction. */
const mixed = [
  "#!/usr/bin/env bash",
  '\tfor dosya in *.log; do\techo\t"$dosya"\t# sekmeler',
  'echo "✅ 備份完成 → ok"; echo "👩‍💻 ñ é ğüşıöçİ"; printf "%s" $HOME',
  'echo "مرحبا" 42 "שלום" done',
  `curl --silent "https://ornek.test/${"uzun-yol/".repeat(40)}" | grep -v 'ﬁ != === =>' # son`,
  "",
  "    fi  ;  done   ",
].join("\n");

/** Paints the letters of one of the two layers black and hides the other. */
const paint = `
  [data-slot="code-editor"] textarea { caret-color: transparent !important }
  [data-slot="code-editor-colours"] * { color: black !important }
  [data-slot="code-editor-colours"] { color: black !important }
  html[data-letters="field"] [data-slot="code-editor-colours"] { visibility: hidden !important }
  html[data-letters="field"] [data-slot="code-editor"] textarea { color: black !important }`;

/** How far the two layers differ in the darkness of a pixel, at most: about 70 of 255 by the smoothing of a letter. */
async function drift(page: Page, editor: Locator): Promise<number> {
  const letters = async (layer: string) => {
    await page.evaluate((name) => document.documentElement.setAttribute("data-letters", name), layer);
    return (await boxOf(editor).screenshot()).toString("base64");
  };
  const pictures = [await letters("colours"), await letters("field")];
  return page.evaluate(async (both) => {
    const [ours, theirs] = await Promise.all(
      both.map(async (data) => {
        const image = new Image();
        image.src = `data:image/png;base64,${data}`;
        await image.decode();
        const context = new OffscreenCanvas(image.width, image.height).getContext("2d");
        if (!context) throw new Error("no canvas");
        context.drawImage(image, 0, 0);
        return context.getImageData(0, 0, image.width, image.height).data;
      }),
    );
    if (!ours || !theirs) throw new Error("no pictures");
    let most = 0;
    let dark = 0;
    for (let at = 0; at < ours.length; at += 4) {
      most = Math.max(most, Math.abs((ours[at] ?? 0) - (theirs[at] ?? 0)));
      if ((theirs[at] ?? 255) < 100) dark++;
    }
    if (dark < 100) throw new Error("no letters in the picture");
    return most;
  }, pictures);
}

/** The largest drift at so many places of the text, from its start to its end, every second one far to the right. */
async function mostDrift(page: Page, editor: Locator, places: number): Promise<number> {
  let most = 0;
  for (let place = 0; place < places; place++) {
    await boxOf(editor).evaluate(
      (box, { down, right }) => box.scrollTo(right * box.scrollWidth, down * box.scrollHeight),
      { down: place / (places - 1), right: place % 2 },
    );
    most = Math.max(most, await drift(page, editor));
  }
  return most;
}

const text = (editor: Locator) =>
  editor.locator("textarea").evaluate((field: HTMLTextAreaElement) => ({
    value: field.value,
    start: field.selectionStart,
    end: field.selectionEnd,
  }));

/** Selects from one piece of the text to the end of another, or puts the caret before the first. */
const select = (editor: Locator, from: string, to?: string) =>
  editor.locator("textarea").evaluate(
    (field: HTMLTextAreaElement, [first, last]) => {
      const start = field.value.indexOf(first ?? "");
      field.focus();
      field.setSelectionRange(start, last ? field.value.indexOf(last, start) + last.length : start);
    },
    [from, to],
  );

/** Where the caret stands in the box, measured on the coloured letter before it. */
const caret = (editor: Locator) =>
  editor.evaluate((root) => {
    const field = root.querySelector("textarea");
    const box = root.querySelector('[data-slot="code-editor-box"]');
    const gutter = root.querySelector('[data-slot="code-editor-gutter"]');
    const colours = root.querySelector('[data-slot="code-editor-colours"]');
    if (!field || !box || !gutter || !colours) throw new Error("no editor");
    const at = field.selectionStart;
    const line = field.value.slice(0, at).split("\n").length;
    const column = at - (field.value.lastIndexOf("\n", at - 1) + 1);
    const [first] = (gutter.querySelector("pre")?.textContent ?? "").trim().split("\n");
    const above = colours.firstElementChild?.textContent?.trim() === "" && Number(first) > 1 ? 1 : 0;
    const row = colours.children[line - Number(first) + above];
    if (!row) throw new Error(`line ${line} is not drawn`);
    const place = (left: number) => {
      const [around, own] = [box.getBoundingClientRect(), row.getBoundingClientRect()];
      return {
        fromNumbers: left - gutter.getBoundingClientRect().right,
        fromEnd: around.right - left,
        fromTop: own.top - around.top,
        fromBottom: around.bottom - own.bottom,
      };
    };
    if (column === 0) return place(row.getBoundingClientRect().left);
    const letters = document.createTreeWalker(row, NodeFilter.SHOW_TEXT);
    let left = column;
    for (let node = letters.nextNode(); node; node = letters.nextNode()) {
      const length = node.textContent?.length ?? 0;
      if (left <= length) {
        const range = document.createRange();
        range.setStart(node, left);
        range.setEnd(node, left);
        return place(range.getBoundingClientRect().left);
      }
      left -= length;
    }
    throw new Error("no letter at the caret");
  });

test.describe("CodeEditor: the colours and the letters", () => {
  test("stand in the same place, with tabs, wide letters and long lines", async ({ page }) => {
    await openPage(page, "code-editor");
    await page.addStyleTag({ content: paint });
    const editor = editorIn(demo(page, "Uzun metin"));
    expect(await mostDrift(page, editor, 5)).toBeLessThan(110);
    await editor.locator("textarea").fill(`${mixed}\n`.repeat(30));
    expect(await mostDrift(page, editor, 5)).toBeLessThan(110);
  });

  // 110% is a zoom that people choose: there every line is a little higher than asked, and thousands of them add up.
  test("stand in the same place on an enlarged page", async ({ playwright, isMobile }) => {
    test.skip(isMobile, "a phone enlarges a page as a whole");
    const browser = await playwright.chromium.launch({
      channel: "chrome",
      args: ["--force-device-scale-factor=1.1", "--window-size=1500,1100"],
    });
    try {
      const page = await browser.newPage({ viewport: null, deviceScaleFactor: undefined });
      await page.goto(`${BASE_URL}${pageUrl("code-editor")}`);
      const editor = editorIn(demo(page, "Uzun metin"));
      await editor.waitFor();
      await page.evaluate(() => document.fonts.ready);
      await page.addStyleTag({ content: paint });
      expect(await mostDrift(page, editor, 15)).toBeLessThan(110);
    } finally {
      await browser.close();
    }
  });

  test("stay together while somebody writes past every edge", async ({ page, isMobile }) => {
    await openPage(page, "code-editor");
    const editor = editorIn(demo(page, "Betik ve bulgular"));
    const field = editor.locator("textarea");
    // The field has room for all of its text at every moment: it would scroll itself otherwise, away from its colours.
    const isWhole = () =>
      field.evaluate(
        (area: HTMLTextAreaElement) =>
          area.scrollTop === 0 && area.scrollLeft === 0 && area.scrollWidth <= area.clientWidth + 1,
      );
    await select(editor, "log() {");
    await caretToLineEnd(page);
    await page.keyboard.type(` # ${"uzun bir açıklama ".repeat(12)}`);
    expect(await isWhole()).toBe(true);
    // The caret is clear of the copy button, and of the line numbers when it is back at the start.
    expect((await caret(editor)).fromEnd).toBeGreaterThanOrEqual(isMobile ? 32 : 36);
    await page.keyboard.press(process.platform === "darwin" ? "Meta+ArrowLeft" : "Home");
    expect((await caret(editor)).fromNumbers).toBeGreaterThanOrEqual(7);
    await field.evaluate((area: HTMLTextAreaElement) => area.setSelectionRange(1e9, 1e9));
    for (let line = 0; line < 12; line++) await page.keyboard.press("Enter");
    // Much at once, and letters that are wider than any counting knows: the caret is in sight after both.
    for (const pasted of [`echo "satır"\n`.repeat(80), "𒐫﷽".repeat(60)]) {
      await page.keyboard.insertText(pasted);
      expect(await isWhole()).toBe(true);
      const place = await caret(editor);
      expect(place.fromTop).toBeGreaterThanOrEqual(0);
      expect(place.fromBottom).toBeGreaterThanOrEqual(0);
      expect(place.fromNumbers).toBeGreaterThan(0);
      expect(place.fromEnd).toBeGreaterThan(8);
    }
  });
});

test("CodeEditor: a short text in place of a long one is in sight, wherever the long one was scrolled to", async ({
  page,
}) => {
  await openPage(page, "code-editor");
  const card = demo(page, "Uzun metin");
  const editor = editorIn(card);
  const box = boxOf(editor);
  const colours = editor.locator('[data-slot="code-editor-colours"]');
  await editor.locator("textarea").evaluate((field: HTMLTextAreaElement) => {
    field.focus();
    field.setSelectionRange(field.value.length, field.value.length);
  });
  await page.keyboard.insertText("echo 1\necho 2\n");
  await expect(colours).toContainText("echo 2");
  await expect(colours).not.toContainText('veritabani-1"');
  await card.getByRole("radiogroup", { name: "Metnin uzunluğu" }).getByText("Kısa").click();
  await expect(colours).toContainText('veritabani-1"');
  // As far as its own text goes, and not further.
  const { room, lines } = await box.evaluate((el) => ({
    room: el.scrollHeight / Number.parseFloat(getComputedStyle(el).lineHeight),
    lines: el.querySelector("textarea")?.value.split("\n").length ?? 0,
  }));
  expect(room).toBeGreaterThan(lines);
  expect(room).toBeLessThan(lines + 3);
});

test.describe("CodeEditor: the keys", () => {
  test("Tab indents what is selected, Shift+Tab takes it back, and one undo takes back one step", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "a phone has no Tab key");
    await openPage(page, "code-editor");
    const editor = editorIn(demo(page, "Betik ve bulgular"));
    const before = await text(editor);
    await select(editor, "backup_dir=", "keep_days=14");
    const selected = await text(editor);
    await page.keyboard.press("Tab");
    const after = await text(editor);
    expect(after.value).toBe(
      before.value.replace("\nbackup_dir=", "\n  backup_dir=").replace("\nkeep_days", "\n  keep_days"),
    );
    // The same words are selected, with the indentation of the lines in between.
    expect([after.start, after.end]).toEqual([selected.start, selected.end + 4]);
    await page.keyboard.press("Shift+Tab");
    expect(await text(editor)).toEqual(selected);
    await page.keyboard.press("ControlOrMeta+z");
    expect((await text(editor)).value).toBe(after.value);
    await page.keyboard.press("ControlOrMeta+z");
    expect((await text(editor)).value).toBe(before.value);
    // The application hears of every step: the colours are drawn from what it holds.
    await expect(editor.locator('[data-slot="code-editor-colours"]')).toContainText('\nbackup_dir="/var');
  });

  test("Enter goes on as far in as the line before", async ({ page }) => {
    await openPage(page, "code-editor");
    const editor = editorIn(demo(page, "Sabit yükseklik, sekmeyle girinti"));
    await select(editor, "\t})\n");
    await caretToLineEnd(page);
    await page.keyboard.press("Enter");
    await page.keyboard.type("// son");
    expect((await text(editor)).value).toContain("\t})\n\t// son\n\thttp.ListenAndServe");
  });

  test("undo takes back what was written in one go, not letter by letter", async ({ page }) => {
    await openPage(page, "code-editor");
    const editor = editorIn(demo(page, "Betik ve bulgular"));
    const before = (await text(editor)).value;
    await select(editor, "keep_days=14");
    await caretToLineEnd(page);
    await page.keyboard.type(" # iki hafta saklanır, sonra silinir");
    expect((await text(editor)).value).not.toBe(before);
    let steps = 0;
    for (; steps < 40 && (await text(editor)).value !== before; steps++)
      await page.keyboard.press("ControlOrMeta+z");
    expect(steps).toBeLessThanOrEqual(3);
  });

  test("lines that are indented together stay where they are", async ({ page, isMobile }) => {
    test.skip(isMobile, "a phone has no Tab key");
    await openPage(page, "code-editor");
    const editor = editorIn(demo(page, "Uzun metin"));
    await editor.locator("textarea").focus();
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.press("Tab");
    expect((await text(editor)).value.startsWith("  #!/usr/bin/env bash\n  # Veri")).toBe(true);
    expect(await boxOf(editor).evaluate((box) => box.scrollTop)).toBe(0);
  });

  test("a reset of its form leaves it with what the application holds", async ({ page }) => {
    await openPage(page, "form-fields");
    const editor = editorIn(demo(page, "Bütün alanlar bir formda"));
    await editor.locator("textarea").fill("echo 1");
    await editor.evaluate((root) => root.closest("form")?.reset());
    expect((await text(editor)).value).toBe("echo 1");
    await expect(editor.locator('[data-slot="code-editor-colours"]')).toHaveText("echo 1");
  });

  test("Escape and then Tab leaves the field, which says so", async ({ page, isMobile }) => {
    test.skip(isMobile, "a phone has no Tab key");
    await openPage(page, "code-editor");
    const card = demo(page, "Sabit yükseklik, sekmeyle girinti");
    const editor = editorIn(card);
    const field = editor.getByRole("textbox", { name: "Go kodu" });
    await expect(field).toHaveAccessibleDescription(/Alandan çıkmak için önce Esc'ye, sonra Tab'a basın\./);
    const note = editor.getByRole("status");
    await field.focus();
    const before = (await text(editor)).value;
    // Somebody who came with the keyboard and wants to go on learns how at the first press.
    await page.keyboard.press("Tab");
    await expect(field).toBeFocused();
    await expect(note).toHaveText("Alandan çıkmak için Esc, sonra Tab.");
    await page.keyboard.press("ControlOrMeta+z");
    await expect(note).toBeEmpty();
    expect((await text(editor)).value).toBe(before);
    await page.keyboard.press("Escape");
    await expect(note).toHaveText("Tab şimdi alandan çıkar.");
    await page.keyboard.press("Tab");
    await expect(field).not.toBeFocused();
    await expect(editor.getByRole("button", { name: "Kodu kopyala" })).toBeFocused();
    expect((await text(editor)).value).toBe(before);
    // Back again it indents again; Escape gives the way back too.
    await page.keyboard.press("Shift+Tab");
    await expect(field).toBeFocused();
    await expect(note).toBeEmpty();
    await page.keyboard.press("Escape");
    await page.keyboard.press("Shift+Tab");
    await expect(field).not.toBeFocused();
    expect((await text(editor)).value).toBe(before);
  });

  test("a click in the field and writing on make Tab indent again", async ({ page, isMobile }) => {
    test.skip(isMobile, "a phone has no Tab key");
    await openPage(page, "code-editor");
    const editor = editorIn(demo(page, "Sabit yükseklik, sekmeyle girinti"));
    await select(editor, "import");
    await page.keyboard.press("Escape");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Tab");
    await expect(editor.locator("textarea")).toBeFocused();
    expect((await text(editor)).value).toContain('import "net/http"\n\t\nfunc');
  });

  test("the first Escape leaves a drawer open, the second closes it", async ({ page }) => {
    await openPage(page, "code-editor");
    await demo(page, "Dar bir panelde").getByRole("button", { name: "Betiği düzenle" }).click();
    const drawer = page.getByRole("dialog", { name: "Betiği düzenle" });
    await drawer.getByRole("textbox", { name: "Betik" }).focus();
    await page.keyboard.press("Escape");
    await expect(drawer.getByRole("status")).toHaveText("Tab şimdi alandan çıkar.");
    await expect(drawer).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(drawer).toBeHidden();
  });

  test("so does a side panel, whichever of the two hears of the key first", async ({ page, isMobile }) => {
    test.skip(isMobile, "a phone has the drawer instead");
    await openPage(page, "code-editor");
    const card = demo(page, "Dar bir panelde");
    await card.getByRole("button", { name: "Listenin yanında düzenle" }).click();
    const panel = card.getByRole("region", { name: "Günlük yedek" });
    const field = panel.getByRole("textbox", { name: "Betik" });
    const note = panel.getByRole("status");
    await field.focus();
    await caretToEnd(page);
    await page.keyboard.type("echo bir");
    // Both listen on the window. The field began before the panel, and begins anew each time it takes Tab back.
    await page.keyboard.press("Escape");
    await expect(note).toHaveText("Tab şimdi alandan çıkar.");
    await page.keyboard.type(" iki");
    await expect(note).toBeEmpty();
    await page.keyboard.press("Escape");
    await expect(note).toHaveText("Tab şimdi alandan çıkar.");
    await expect(field).toHaveValue(/echo bir iki$/);
    await page.keyboard.press("Escape");
    await expect(panel).toBeHidden();
  });
});

test("CodeEditor: looks disabled in a fieldset that is, as other fields do", async ({ page }) => {
  await openPage(page, "code-editor");
  const editor = editorIn(demo(page, "Sabit yükseklik, sekmeyle girinti"));
  await expect(editor).toHaveCSS("opacity", "1");
  await editor.evaluate((frame) => {
    const set = document.createElement("fieldset");
    set.disabled = true;
    frame.replaceWith(set);
    set.append(frame);
  });
  await expect(editor).toHaveCSS("opacity", "0.7");
  await expect(editor).toHaveCSS("cursor", "not-allowed");
});

for (const slot of ["code-editor", "code-field"])
  test(`${slot}: its frame has the ring in the high contrast themes of Windows`, async ({ page }) => {
    // That of the field in it is cut off: the field is as large as its text and scrolls in the frame.
    await page.emulateMedia({ forcedColors: "active" });
    await openPage(page, slot);
    const frame = page.locator(`main [data-slot="${slot}"]`).first();
    const ringOf = (target: Locator) =>
      target.evaluate((element) => {
        const { outlineStyle, outlineWidth, outlineColor, outlineOffset } = getComputedStyle(element);
        return outlineStyle === "none" ? "none" : `${outlineWidth} ${outlineColor}, ${outlineOffset} away`;
      });
    expect(await ringOf(frame)).toBe("none");
    await frame.locator("textarea").focus();
    expect(await ringOf(frame)).not.toBe("none");
    expect(await ringOf(frame)).toBe(await ringOf(frame.locator("textarea")));
  });

test.describe("CodeEditor: marks", () => {
  test("say what they mean under the mouse and with the keyboard, and lead to their line", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "for a finger see below");
    await openPage(page, "code-editor");
    const editor = editorIn(demo(page, "Betik ve bulgular"));
    const mark = (line: number) => editor.getByRole("button", { name: new RegExp(`^Satır ${line}\\. `) });
    const tip = page.locator('[data-slot="tooltip-content"]');
    await mark(13).hover();
    await expect(tip).toContainText("Değişken tırnak içinde değil");
    await page.mouse.move(0, 0, { steps: 8 });
    await expect(tip).toHaveCount(0);
    // All of them are one stop of the Tab key, before the field; the arrows go from one to the next.
    await editor.locator("textarea").focus();
    await page.keyboard.press("Escape");
    await page.keyboard.press("Shift+Tab");
    await expect(mark(13)).toBeFocused();
    await expect(tip).toContainText("Değişken tırnak içinde değil");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    await expect(mark(27)).toBeFocused();
    await expect(mark(27)).toHaveAccessibleName(
      "Satır 27. Hata: Klasöre sunucudaki her kullanıcı yazabilir.",
    );
    await expect(mark(27)).toBeInViewport({ ratio: 1 });
    await page.keyboard.press("Enter");
    await expect(editor.locator("textarea")).toBeFocused();
    const { value, start } = await text(editor);
    expect(value.slice(start).startsWith("chmod 777")).toBe(true);
    // Mended, the line has none any more.
    await page.keyboard.press("Shift+End");
    await page.keyboard.type('chmod 700 "$backup_dir"');
    await expect(mark(27)).toHaveCount(0);
  });

  test("open under a finger, without the keyboard of the phone", async ({ page, isMobile }) => {
    test.skip(!isMobile, "for the mouse see above");
    await openPage(page, "code-editor");
    const editor = editorIn(demo(page, "Betik ve bulgular"));
    await editor.getByRole("button", { name: /^Satır 13\. / }).tap();
    await expect(page.locator('[data-slot="tooltip-content"]')).toContainText("Değişken tırnak içinde değil");
    await expect(editor.locator("textarea")).not.toBeFocused();
  });

  test("a finger reaches a mark from the lines beside it, unless these have their own", async ({
    page,
    isMobile,
  }) => {
    // Not by a tap: Chrome moves one to the nearest button by itself, other browsers less or not at all.
    const markAt = (card: Locator, line: number, edge: "top" | "bottom", by: number) =>
      card.getByRole("button", { name: new RegExp(`^Satır ${line}\\. `) }).evaluate(
        (mark, { edge, by }) => {
          mark.scrollIntoView({ block: "center" });
          const box = mark.getBoundingClientRect();
          const found = document.elementFromPoint(box.left + box.width / 2, box[edge] + by);
          return Number(found?.closest<HTMLElement>('[data-slot="code-mark"]')?.dataset.line ?? 0);
        },
        { edge, by },
      );
    await openPage(page, "code-editor");
    const card = demo(page, "Betik ve bulgular");
    // A mouse has to be on the mark itself.
    expect(await markAt(card, 13, "top", -6)).toBe(isMobile ? 13 : 0);
    expect(await markAt(card, 13, "bottom", 6)).toBe(isMobile ? 13 : 0);
    await editorIn(card).locator("textarea").fill("rm $a;\nchmod 777 x\n");
    expect(await markAt(card, 1, "bottom", -2)).toBe(1);
    expect(await markAt(card, 2, "top", 2)).toBe(2);
    // Three lines after each other: 5, 6 and 7.
    await openPage(page, "code-block");
    const block = demo(page, "İşaretli satırlar");
    expect(await markAt(block, 5, "top", -6)).toBe(isMobile ? 5 : 0);
    for (const line of [5, 6, 7]) {
      expect(await markAt(block, line, "top", 2)).toBe(line);
      expect(await markAt(block, line, "bottom", -2)).toBe(line);
    }
    expect(await markAt(block, 7, "bottom", 6)).toBe(isMobile ? 7 : 0);
  });

  test("a finding beside the field leads to its line", async ({ page }) => {
    await openPage(page, "code-editor");
    const card = demo(page, "Betik ve bulgular");
    const editor = editorIn(card);
    const line = editor.getByRole("button", { name: /^Satır 27\. / });
    await expect(line).not.toBeInViewport();
    await card
      .getByRole("region", { name: "Bulgular" })
      .getByRole("button", { name: /Satır 27/ })
      .click();
    await expect(line).toBeInViewport({ ratio: 1 });
    await expect(editor.locator("textarea")).toBeFocused();
    const { value, start } = await text(editor);
    expect(value.slice(start).startsWith("chmod 777")).toBe(true);
  });
});

test.describe("CodeBlock: marks", () => {
  test("are no part of what a selection copies", async ({ page }) => {
    await openPage(page, "code-block");
    const code = demo(page, "İşaretli satırlar").locator('[data-slot="code-block"] code').first();
    const { copied, lines } = await code.evaluate((element) => {
      getSelection()?.selectAllChildren(element);
      return {
        copied: String(getSelection()),
        // The last part of a line is its code, "\n" where it is empty.
        lines: [...element.children].map((line) =>
          (line.lastElementChild?.textContent ?? "").replace("\n", ""),
        ),
      };
    });
    expect(lines).toContain('chmod 777 "$hedef"');
    // Pasted into a shell, the number of a line would run as a command.
    expect(copied.trimEnd()).toBe(lines.join("\n").trimEnd());
  });

  test("are one stop of the Tab key and say what they mean", async ({ page, isMobile }) => {
    await openPage(page, "code-block");
    const block = demo(page, "İşaretli satırlar").locator('[data-slot="code-block"]').first();
    const mark = (line: number) => block.getByRole("button", { name: new RegExp(`^Satır ${line}\\. `) });
    const tip = page.locator('[data-slot="tooltip-content"]');
    await expect(mark(7)).toHaveAccessibleName(
      "Satır 7. Hata: Klasöre sunucudaki her kullanıcı yazabilir. Bilgi: Yalnızca yedekleyen kullanıcı için 700 yeter.",
    );
    await expect(block.locator('[data-slot="code-mark"][tabindex="0"]')).toHaveCount(1);
    if (isMobile) await mark(7).tap();
    else {
      await mark(5).focus();
      await page.keyboard.press("End");
      await expect(mark(7)).toBeFocused();
    }
    await expect(tip.getByRole("listitem").first()).toHaveText("Klasöre sunucudaki her kullanıcı yazabilir.");
    await expect(tip.getByRole("listitem").nth(1)).toHaveText(
      "Yalnızca yedekleyen kullanıcı için 700 yeter.",
    );
  });

  test("alone have an edge in high contrast, and it moves no code", async ({ page }) => {
    // These themes draw a transparent edge in the colour of the text.
    await page.emulateMedia({ forcedColors: "active" });
    await openPage(page, "code-block");
    const blocks = await page.locator('[data-slot="code-block"] code').evaluateAll((codes) =>
      codes.map((code) =>
        [...code.children].map((line) => ({
          stands: line.matches('[data-highlighted], :has([data-slot="code-mark"])'),
          edge: getComputedStyle(line).borderLeftWidth !== "0px",
          at: line.lastElementChild?.getBoundingClientRect().left,
        })),
      ),
    );
    const lines = blocks.flat();
    expect(lines.filter((line) => line.edge).length).toBeGreaterThan(3);
    expect(lines.filter((line) => line.edge !== line.stands)).toEqual([]);
    for (const block of blocks) expect(new Set(block.map((line) => line.at)).size).toBe(1);
  });
});
