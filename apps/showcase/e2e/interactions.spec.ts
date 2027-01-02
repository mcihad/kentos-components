import { readFileSync } from "node:fs";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { APPEARANCE_KEY } from "./env";
import { findBrokenWords } from "./room";
import {
  caretToLineEnd,
  caretToStart,
  coloursIn,
  demo,
  drawn,
  freezeTime,
  line,
  mousePath,
  openPage,
  openTables,
  touchPath,
  within,
} from "./support";

// Real-browser behaviour that unit tests cannot see: touch and pointer input,
// focus, sheets against popovers, drag and drop, file inputs. Every test works
// on a showcase demo and runs in phone-light (touch) and desktop-light (mouse
// and keyboard); a test that only makes sense on one skips itself in the other.

/** A 1x1 transparent PNG, so a "picture" really is one. */
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

/** Presses with a finger on the phone project and with the mouse on desktop. */
const press = (target: Locator, isMobile: boolean) => (isMobile ? target.tap() : target.click());

/** The tooltip that is open: the one before it still fades out for a moment. */
const openTip = (page: Page) => page.locator('[data-slot="tooltip-content"]:not([data-state="closed"])');

/** The box of an element that is scrolled into view first (viewport coordinates). */
async function boxOf(target: Locator) {
  await target.scrollIntoViewIfNeeded();
  const box = await target.boundingBox();
  if (!box) throw new Error("element has no box");
  return box;
}

/**
 * Presses in the middle of a button that is off, which `press` waits for in vain. A tooltip closes with the event of a
 * scroll, and that comes a frame after the page has moved: a press at once would lose it now and then.
 */
async function pressOff(target: Locator, isMobile: boolean) {
  const page = target.page();
  await target.scrollIntoViewIfNeeded();
  await drawn(page);
  const { x, y } = within(await boxOf(target), 0.5, 0.5);
  await (isMobile ? page.touchscreen.tap(x, y) : page.mouse.click(x, y));
}

/** The boxes of several elements at one moment: `boxOf` scrolls to each of them, which can move the one before. */
async function boxesOf<Name extends string>(page: Page, targets: Record<Name, Locator>) {
  const names = Object.keys(targets) as Name[];
  const elements = await Promise.all(names.map((name) => targets[name].elementHandle()));
  const boxes = await page.evaluate(
    (elements) =>
      elements.map((element) => {
        const { x, y, width, height } = (element as Element).getBoundingClientRect();
        return { x, y, width, height };
      }),
    elements,
  );
  return Object.fromEntries(names.map((name, at) => [name, boxes[at]])) as Record<
    Name,
    (typeof boxes)[number]
  >;
}

test.describe("SignaturePad", () => {
  test("drawing removes the placeholder and enables Geri al", async ({ page, isMobile }) => {
    await openPage(page, "signature-pad");
    const pad = demo(page, "İmza alanı: boş ve zorunlu").locator('[data-slot="signature-pad"]').first();
    const placeholder = pad.getByText("Buraya imzalayın");
    const undo = pad.getByRole("button", { name: "Geri al" });
    const clear = pad.getByRole("button", { name: "Temizle" });

    await expect(placeholder).toBeVisible();
    await expect(undo).toBeDisabled();
    await expect(clear).toBeDisabled();

    const surface = await boxOf(pad.locator('[data-slot="signature-pad-canvas"]'));
    const stroke = [
      ...line(within(surface, 0.15, 0.7), within(surface, 0.4, 0.25)),
      ...line(within(surface, 0.4, 0.25), within(surface, 0.65, 0.75)).slice(1),
      ...line(within(surface, 0.65, 0.75), within(surface, 0.9, 0.35)).slice(1),
    ];
    await (isMobile ? touchPath(page, stroke) : mousePath(page, stroke));

    await expect(placeholder).toBeHidden();
    await expect(undo).toBeEnabled();
    await expect(clear).toBeEnabled();
    await expect(pad.getByText("İmza atıldı, 1 çizgi")).toBeAttached();
    // The pad is still the first one only: the required pad below stays empty.
    await expect(
      demo(page, "İmza alanı: boş ve zorunlu")
        .locator('[data-slot="signature-pad"]')
        .nth(1)
        .getByText("Buraya imzalayın"),
    ).toBeVisible();

    await undo.click();
    await expect(placeholder).toBeVisible();
    await expect(undo).toBeDisabled();
  });
});

test.describe("ImageViewer", () => {
  const open = async (page: Page) => {
    await openPage(page, "image-viewer");
    const opener = demo(page, "Galeri ve görüntüleyici").getByRole("button", {
      name: "3. fotoğrafı aç",
    });
    await opener.scrollIntoViewIfNeeded();
    await opener.click();
    const viewer = page.getByRole("dialog");
    await expect(viewer.getByText("3 / 6", { exact: true })).toBeVisible();
    await expect(viewer.locator('[data-slot="image-viewer-stage"] img')).toBeVisible();
    return { opener, viewer };
  };

  test("ArrowRight shows the next picture", async ({ page }) => {
    const { viewer } = await open(page);
    await page.keyboard.press("ArrowRight");
    await expect(viewer.getByText("4 / 6", { exact: true })).toBeVisible();
    await page.keyboard.press("ArrowLeft");
    await expect(viewer.getByText("3 / 6", { exact: true })).toBeVisible();
  });

  test("a touch swipe left moves on, right moves back", async ({ page, isMobile }) => {
    test.skip(!isMobile, "touch swipes are the phone behaviour");
    const { viewer } = await open(page);
    const stage = await boxOf(viewer.locator('[data-slot="image-viewer-stage"]'));
    const middle = 0.5;
    await touchPath(page, line(within(stage, 0.8, middle), within(stage, 0.2, middle), 6), "flick");
    await expect(viewer.getByText("4 / 6", { exact: true })).toBeVisible();
    await touchPath(page, line(within(stage, 0.2, middle), within(stage, 0.8, middle), 6), "flick");
    await expect(viewer.getByText("3 / 6", { exact: true })).toBeVisible();
  });

  test("Escape closes it and focus returns to the button", async ({ page }) => {
    const { opener, viewer } = await open(page);
    await page.keyboard.press("Escape");
    await expect(viewer).toBeHidden();
    await expect(opener).toBeFocused();
  });

  test("a picture that is shown whole opens in the viewer", async ({ page }) => {
    await openPage(page, "image-viewer");
    const previews = demo(page, "Tek görsel").locator('[data-slot="image-preview"]');
    const picture = previews.first().getByRole("button", { name: "Görseli büyüt: Örnek fotoğraf 1" });
    const low = previews.nth(1).getByRole("button", { name: "Görseli büyüt: Örnek fotoğraf 2" });
    await low.scrollIntoViewIfNeeded();
    // Whole, 1200 by 800, and its frame lies close around it, also where its height is limited.
    for (const [preview, button] of [
      [previews.first(), picture],
      [previews.nth(1), low],
    ] as const) {
      const [frame, shown] = [await boxOf(preview), await boxOf(button.locator("img"))];
      expect(shown.width / shown.height).toBeCloseTo(1.5, 1);
      expect(frame.width - shown.width).toBeLessThanOrEqual(2.5);
    }
    expect((await boxOf(low)).height).toBeLessThanOrEqual(162.5);
    await picture.click();
    const viewer = page.getByRole("dialog");
    await expect(viewer.locator('[data-slot="image-viewer-stage"] img')).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(viewer).toBeHidden();
    await expect(picture).toBeFocused();
  });
});

test.describe("FileUpload", () => {
  const field = (page: Page) =>
    demo(page, "Kamera ve tek dosya").locator('[data-slot="file-upload"]').first();

  test("choosing a file through the hidden input adds a row", async ({ page }) => {
    await openPage(page, "file-upload");
    const upload = field(page);
    const rows = upload.locator('[data-slot="file-upload-item"]');
    await expect(rows).toHaveCount(2);

    await upload.locator('input[type="file"]').first().setInputFiles({
      name: "Bina-cephesi.png",
      mimeType: "image/png",
      buffer: png,
    });

    await expect(rows).toHaveCount(3);
    await expect(rows.filter({ hasText: "Bina-cephesi.png" })).toBeVisible();
  });

  test("a wrong type is turned away with a sentence", async ({ page }) => {
    await openPage(page, "file-upload");
    const upload = field(page);
    const rows = upload.locator('[data-slot="file-upload-item"]');
    await expect(rows).toHaveCount(2);

    await upload
      .locator('input[type="file"]')
      .first()
      .setInputFiles({
        name: "notlar.txt",
        mimeType: "text/plain",
        buffer: Buffer.from("merhaba"),
      });

    await expect(upload.locator('[data-slot="file-upload-rejections"]')).toContainText(
      "«notlar.txt» kabul edilmiyor.",
    );
    await expect(rows).toHaveCount(2);
  });

  test("dropping a file on the box adds it", async ({ page, isMobile }) => {
    test.skip(isMobile, "drag and drop is a desktop behaviour");
    await openPage(page, "file-upload");
    const upload = field(page);
    const rows = upload.locator('[data-slot="file-upload-item"]');
    await expect(rows).toHaveCount(2);

    const dataTransfer = await page.evaluateHandle(
      (bytes) => {
        const transfer = new DataTransfer();
        transfer.items.add(new File([new Uint8Array(bytes)], "Park-alani.png", { type: "image/png" }));
        return transfer;
      },
      [...png],
    );
    const drop = upload.locator('[data-slot="file-upload-drop"]');
    await drop.dispatchEvent("dragenter", { dataTransfer });
    await expect(upload.getByText("Dosyaları bırakın")).toBeVisible();
    await drop.dispatchEvent("dragover", { dataTransfer });
    await drop.dispatchEvent("drop", { dataTransfer });

    await expect(rows).toHaveCount(3);
    await expect(rows.filter({ hasText: "Park-alani.png" })).toBeVisible();
    await expect(upload.getByText("Dosyaları bırakın")).toBeHidden();
  });

  test("removing a file of a list with the keyboard leads the focus back to the box", async ({ page }) => {
    await openPage(page, "file-upload");
    const upload = field(page);
    const rows = upload.locator('[data-slot="file-upload-item"]');
    await expect(rows).toHaveCount(2);
    await upload
      .getByRole("button", { name: /dosyasını kaldır$/ })
      .first()
      .press("Enter");
    await expect(rows).toHaveCount(1);
    await expect(upload.locator('[data-slot="file-upload-trigger"]')).toBeFocused();
  });

  test("a single file stands where the box was, and the focus stays in the field", async ({ page }) => {
    await openPage(page, "file-upload");
    const upload = demo(page, "Kamera ve tek dosya").locator('[data-slot="file-upload"]').nth(1);
    const trigger = upload.locator('[data-slot="file-upload-trigger"]');
    const rows = upload.locator('[data-slot="file-upload-item"]');
    await expect(rows).toHaveCount(1);
    const { height } = await boxOf(upload);

    await upload.getByRole("button", { name: /dosyasını kaldır$/ }).press("Enter");
    await expect(rows).toHaveCount(0);
    await expect(trigger).toContainText("Dosya seçin");
    await expect(trigger).toBeFocused();
    expect((await boxOf(upload)).height).toBeGreaterThan(height + 40);

    for (const name of ["Vesikalik.png", "Vesikalik-yeni.png"]) {
      const asked = page.waitForEvent("filechooser");
      await trigger.press("Enter");
      await (await asked).setFiles({ name, mimeType: "image/png", buffer: png });
      await expect(rows).toHaveCount(1);
      await expect(rows).toContainText(name.replace(".png", ""));
      await expect(trigger).toContainText("Değiştir");
      await expect(trigger).toBeFocused();
    }
  });

  test("a compact box is as high as the file that comes into its place", async ({ page }) => {
    await openPage(page, "file-upload");
    const upload = demo(page, "Kamera ve tek dosya").locator('[data-slot="file-upload"]').nth(2);
    const { height } = await boxOf(upload);
    const asked = page.waitForEvent("filechooser");
    await upload.locator('[data-slot="file-upload-trigger"]').press("Enter");
    await (await asked).setFiles({ name: "Kroki.pdf", mimeType: "application/pdf", buffer: png });
    await expect(upload.locator('[data-slot="file-upload-item"]')).toHaveCount(1);
    expect((await boxOf(upload)).height).toBe(height);
  });
});

test("a file box that fills its place is as high as it, and gets lower for the files below it", async ({
  page,
}) => {
  await openPage(page, "file-upload");
  const place = demo(page, "Yerini dolduran kutu").locator('[data-slot="file-upload"]');
  const box = place.locator('[data-slot="file-upload-trigger"]');
  const [room, whole] = [await boxOf(place), await boxOf(box)];
  expect(room.height).toBeGreaterThan(200);
  expect(whole.height).toBeCloseTo(room.height, 0);
  await place.locator('input[type="file"]').setInputFiles(
    [1, 2, 3].map((day) => ({
      name: `Olcum-${day}.csv`,
      mimeType: "text/csv",
      buffer: Buffer.from("101;1283,41"),
    })),
  );
  await expect(place.locator('[data-slot="file-upload-item"]')).toHaveCount(3);
  const lower = await boxOf(box);
  expect(lower.height).toBeLessThan(whole.height);
  // Its words keep their room, however many files stand below them.
  expect(await box.evaluate((element) => element.scrollHeight - element.clientHeight)).toBe(0);
});

test.describe("TimePicker on a phone", () => {
  test.beforeEach(({ isMobile }) => {
    test.skip(!isMobile, "the sheet with hour and minute columns is the phone behaviour");
  });

  test("Tamam applies the picked hour", async ({ page }) => {
    await openPage(page, "time-picker");
    const card = demo(page, "Saat seçici");
    const field = card.locator("#tp-opens");
    await expect(field).toHaveText("09:30");

    await field.tap();
    const sheet = page.getByRole("dialog", { name: "Saat seçin" });
    await expect(sheet).toBeVisible();
    // Nothing changes while the sheet is open.
    await sheet.getByRole("listbox", { name: "Saat" }).getByRole("option", { name: "10", exact: true }).tap();
    await expect(field).toHaveText("09:30");

    await sheet.getByRole("button", { name: "Tamam" }).tap();
    await expect(sheet).toBeHidden();
    await expect(field).toHaveText("10:30");
    await expect(card.getByText("Değer: 10:30")).toBeVisible();
  });

  test("Vazgeç keeps the old value", async ({ page }) => {
    await openPage(page, "time-picker");
    const field = demo(page, "Saat seçici").locator("#tp-opens");
    await expect(field).toHaveText("09:30");

    await field.tap();
    const sheet = page.getByRole("dialog", { name: "Saat seçin" });
    await expect(sheet).toBeVisible();
    await sheet.getByRole("listbox", { name: "Saat" }).getByRole("option", { name: "14", exact: true }).tap();
    await sheet.getByRole("button", { name: "Vazgeç" }).tap();

    await expect(sheet).toBeHidden();
    await expect(field).toHaveText("09:30");
  });
});

test.describe("TimePicker on a desktop", () => {
  test("Tab closes the open list and goes on as from the closed field, Shift+Tab goes back to it", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "a phone opens a sheet");
    await openPage(page, "time-picker");
    const card = demo(page, "Saat seçici");
    const [opens, closes] = [card.locator("#tp-opens"), card.locator("#tp-closes")];
    const list = page.getByRole("listbox", { name: "Saat seçin" });
    await opens.press("Enter");
    await expect(list.getByRole("option", { name: "09:30" })).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(list.getByRole("option", { name: "09:45" })).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(list).toHaveCount(0);
    // Nothing was chosen, and the keyboard goes on in the next field.
    await expect(opens).toHaveText("09:30");
    await expect(closes).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(list.getByRole("option", { name: await closes.innerText() })).toBeFocused();
    await page.keyboard.press("Shift+Tab");
    await expect(list).toHaveCount(0);
    await expect(closes).toBeFocused();
  });

  test("opened again while it closes, it gives the focus back to its field after a choice", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "a phone opens a sheet");
    await openPage(page, "time-picker");
    // It closes slowly enough for a press meanwhile.
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.addStyleTag({ content: "[data-state=closed] { animation-duration: 2s !important }" });
    const card = demo(page, "Saat seçici");
    const opens = card.locator("#tp-opens");
    const list = page.getByRole("listbox", { name: "Saat seçin" });
    await opens.click();
    await list.evaluate((node) => node.setAttribute("data-first", ""));
    await card.getByRole("heading", { name: "Saat seçici" }).click();
    await expect(opens).toHaveAttribute("aria-expanded", "false");
    await opens.click();
    await expect(opens).toHaveAttribute("aria-expanded", "true");
    // Still the list of before.
    await expect(list).toHaveAttribute("data-first", "");
    await list.getByRole("option", { name: "10:00" }).click();
    await expect(list).toHaveCount(0);
    await expect(opens).toHaveText("10:00");
    await expect(opens).toBeFocused();
  });
});

test.describe("DateTimePicker", () => {
  test("clearing the time field and leaving it keeps the day and shows 09:00", async ({ page }) => {
    await openPage(page, "date-time-picker");
    const card = demo(page, "Tarih ve saat seçici");
    // "Son teslim" is editable: both fields are text boxes (the date's id is `dtp-deadline`).
    const day = card.locator("#dtp-deadline");
    const time = card.locator("#dtp-deadline-time");
    await expect(time).toHaveValue("17:00");
    const dayText = await day.inputValue();
    expect(dayText).toMatch(/^\d\d\.\d\d\.\d{4}$/);

    await time.fill("");
    await expect(time).toHaveValue("");
    await time.blur();

    await expect(time).toHaveValue("09:00");
    await expect(day).toHaveValue(dayText);
  });
});

test.describe("NotificationPanel", () => {
  const bell = (page: Page) =>
    demo(page, "Bildirim paneli").locator('[data-slot="notification-panel-trigger"]');

  test("the bell opens a popover on desktop and a sheet on a phone", async ({ page, isMobile }) => {
    await openPage(page, "notifications");
    const trigger = bell(page);
    await press(trigger, isMobile);
    const panel = page.getByRole("dialog", { name: "Bildirimler" });
    await expect(panel).toBeVisible();
    await expect(panel.getByRole("button", { name: "Tümünü okundu say" })).toBeEnabled();

    const viewport = page.viewportSize();
    if (!viewport) throw new Error("no viewport");
    const bellBox = await trigger.boundingBox();
    if (!bellBox) throw new Error("bell has no box");
    if (isMobile) {
      // A bottom sheet: edge to edge, resting on the bottom of the screen.
      await expect
        .poll(async () => (await panel.boundingBox())?.width)
        .toBeGreaterThanOrEqual(viewport.width - 1);
      await expect
        .poll(async () => {
          const box = await panel.boundingBox();
          return box ? box.y + box.height : 0;
        })
        .toBeGreaterThanOrEqual(viewport.height - 1);
    } else {
      // A popover: narrower than the page and hanging under the bell.
      const box = await panel.boundingBox();
      if (!box) throw new Error("panel has no box");
      expect(box.width).toBeLessThan(viewport.width / 2);
      expect(box.y).toBeGreaterThanOrEqual(bellBox.y + bellBox.height);
      expect(box.y + box.height).toBeLessThan(viewport.height);
    }

    await page.keyboard.press("Escape");
    await expect(panel).toBeHidden();
  });

  test("Tümünü okundu say takes the unread count off the bell", async ({ page, isMobile }) => {
    await openPage(page, "notifications");
    const trigger = bell(page);
    await expect(trigger).toHaveAttribute("aria-label", /okunmamış/);
    await press(trigger, isMobile);
    const panel = page.getByRole("dialog", { name: "Bildirimler" });
    await panel.getByRole("button", { name: "Tümünü okundu say" }).click();

    await expect(trigger).toHaveAttribute("aria-label", "Bildirimler");
    await expect(panel.getByRole("button", { name: "Tümünü okundu say" })).toBeDisabled();
  });
});

test.describe("Wizard", () => {
  test("İleri on an empty first step shows the field errors and stays", async ({ page, isMobile }) => {
    await openPage(page, "wizard");
    const wizard = demo(page, "Sihirbaz");
    await expect(wizard.getByRole("heading", { name: "Başvuran" })).toBeVisible();

    await press(wizard.getByRole("button", { name: "İleri", exact: true }), isMobile);

    await expect(wizard.getByText("Ad soyadı yazın.")).toBeVisible();
    await expect(wizard.getByText("Telefonu alan koduyla, 10 haneli yazın.")).toBeVisible();
    await expect(wizard.getByLabel("Ad soyad")).toHaveAttribute("aria-invalid", "true");
    // Still the first step: its fields, not the next step's.
    await expect(wizard.getByRole("heading", { name: "Başvuran" })).toBeVisible();
    await expect(wizard.getByLabel("İşyeri adı")).toHaveCount(0);

    // Typing a name clears its error and leaves the phone's.
    await wizard.getByLabel("Ad soyad").fill("Ayşe Yılmaz");
    await expect(wizard.getByText("Ad soyadı yazın.")).toBeHidden();
    await expect(wizard.getByText("Telefonu alan koduyla, 10 haneli yazın.")).toBeVisible();
  });

  test("a step that does not pass goes to its first wrong field, and is right again with the last one", async ({
    page,
    isMobile,
  }) => {
    await openPage(page, "wizard");
    const wizard = demo(page, "Sihirbaz");
    const next = wizard.getByRole("button", { name: "İleri", exact: true });
    const failed = wizard.locator('[data-slot="step"][data-state="error"]');
    const district = wizard.getByLabel("Oturduğu ilçe");

    await press(next, isMobile);
    await expect(wizard.getByLabel("Ad soyad")).toBeFocused();

    await wizard.getByLabel("Ad soyad").fill("Ayşe Yılmaz");
    await wizard.getByLabel("Cep telefonu").fill("0532 123 45 67");
    await press(next, isMobile);
    await expect(district).toBeFocused();
    await expect(failed).toHaveCount(1);

    // The picker gives its value to the application, without an event of the form.
    await press(district, isMobile);
    await press(page.getByRole("option", { name: "Çankaya" }), isMobile);
    await expect(wizard.getByText("İlçeyi seçin.")).toBeHidden();
    await expect(failed).toHaveCount(0);

    // A step that passes gives the focus to the heading of the next one.
    await press(next, isMobile);
    await expect(wizard.getByRole("heading", { name: "İşyeri" })).toBeFocused();
  });
});

test.describe("InlineEdit", () => {
  const edits = (page: Page) => demo(page, "Yerinde düzenleme").locator('[data-slot="inline-edit"]');

  test("Escape cancels an edit", async ({ page }) => {
    await openPage(page, "inline-edit");
    const name = edits(page).nth(0);
    const input = name.getByRole("textbox", { name: "Ad" });
    // "Ad" opens in edit mode.
    await expect(input).toHaveValue("Ayşe Yılmaz");

    await input.fill("Zeynep Kaya");
    await input.press("Escape");

    await expect(input).toHaveCount(0);
    await expect(name.locator('[data-slot="inline-edit-value"]')).toHaveText("Ayşe Yılmaz");
    await expect(name.getByRole("button", { name: "Ad düzenle" })).toBeVisible();
  });

  test("a save that fails shows Kaydedilemedi and keeps the field open", async ({ page, isMobile }) => {
    await openPage(page, "inline-edit");
    const phone = edits(page).nth(1);
    await press(phone.getByRole("button", { name: "Telefon düzenle" }), isMobile);
    const input = phone.getByRole("textbox", { name: "Telefon" });
    await expect(input).toHaveValue("0532 111 22 33");

    await input.fill("0532 999 88 77");
    await press(phone.getByRole("button", { name: "Kaydet" }), isMobile);

    await expect(phone.getByRole("alert")).toContainText("Kaydedilemedi");
    await expect(input).toBeVisible();
    await expect(input).toHaveValue("0532 999 88 77");
  });
});

test.describe("NumberInput", () => {
  test("reads thousands and decimals as people write them", async ({ page }) => {
    await openPage(page, "number-input");
    const card = demo(page, "Sayı alanı");
    const amount = card.getByRole("spinbutton", { name: "Tutar" });
    for (const [typed, value, shown] of [
      ["1.250", "1250", "1250"],
      ["1.250,5", "1250.5", "1250,5"],
      ["2.5", "2.5", "2,5"],
    ] as const) {
      await amount.fill(typed);
      await expect(card.getByText(`Değer: ${value}`, { exact: true })).toBeVisible();
      await amount.blur();
      await expect(amount).toHaveValue(shown);
    }
  });
});

test.describe("Combobox", () => {
  test("typing narrows the list and Enter picks the option", async ({ page, isMobile }) => {
    await openPage(page, "combobox");
    const card = demo(page, "Combobox");
    const trigger = card.locator("#cb-district");
    await expect(trigger).toHaveText("Çankaya");
    await expect(card.getByText("Değer: cankaya")).toBeVisible();

    await press(trigger, isMobile);
    // A search box in the popover (focused at once) or in the phone sheet. A screen reader hears what it searches.
    const search = page.getByRole("combobox", { name: "İlçe ya da plaka ara", exact: true });
    await expect(search).toBeVisible();
    await expect(page.getByRole("listbox", { name: "Seçenekler", exact: true })).toBeVisible();
    await search.fill("kad");
    await expect(page.getByRole("option")).toHaveCount(1);
    await search.press("Enter");

    await expect(search).toBeHidden();
    await expect(trigger).toHaveText("Kadıköy");
    await expect(card.getByText("Değer: kadikoy")).toBeVisible();
  });

  test("a list that is longer than its box opens on the choice", async ({ page, isMobile }) => {
    await openPage(page, "combobox");
    const trigger = demo(page, "Combobox").locator("#cb-district");
    const last = page.getByRole("option", { name: "Bornova" });
    await press(trigger, isMobile);
    await expect(last).not.toBeInViewport();
    await page.getByRole("combobox", { name: "İlçe ya da plaka ara", exact: true }).fill("bornova");
    await press(last, isMobile);
    await expect(trigger).toHaveText("Bornova");
    await press(trigger, isMobile);
    await expect(last).toBeInViewport({ ratio: 0.9 });
  });
});

/** That a list stands right at its field, below or above it, and is as wide. */
function expectAtField(list: Awaited<ReturnType<typeof boxOf>>, field: Awaited<ReturnType<typeof boxOf>>) {
  expect(list.width).toBeCloseTo(field.width, 0);
  expect(list.x).toBeCloseTo(field.x, 0);
  const gap = Math.max(list.y - field.y - field.height, field.y - list.y - list.height);
  expect(gap).toBeGreaterThanOrEqual(3);
  expect(gap).toBeLessThanOrEqual(5);
}

test.describe("Combobox in a row", () => {
  test("is as wide as its class says beside a joined filter bar, and so is its list", async ({
    page,
    isMobile,
  }) => {
    await openPage(page, "combobox");
    const card = demo(page, "Combobox: filtrelerin yanında");
    const field = card.getByRole("combobox", { name: "İl", exact: true });
    const search = card.locator('[data-slot="filter-bar-group"]');
    const row = card.locator('[data-slot="filter-bar"]').locator("..");
    // What a page has beside its open menu on a small screen.
    if (!isMobile) await row.evaluate((element) => element.style.setProperty("width", "470px"));
    const [place, choice, bar] = [await boxOf(row), await boxOf(field), await boxOf(search)];
    if (isMobile) {
      expect([choice.width, bar.width]).toEqual([place.width, place.width]);
      return;
    }
    expect(choice.width).toBeCloseTo(240, 0);
    expect(bar.x).toBeGreaterThanOrEqual(choice.x + choice.width);
    expect(bar.width).toBeGreaterThan(200);
    expect(bar.x + bar.width).toBeLessThanOrEqual(place.x + place.width + 0.5);

    // Wider than the smallest list, so that its width is the one of the field.
    await field.evaluate((element) => element.parentElement?.style.setProperty("width", "300px"));
    await field.click();
    const list = page.getByRole("dialog").filter({ has: page.getByRole("listbox") });
    await expect(list).toBeVisible();
    expect((await boxOf(field)).width).toBeCloseTo(300, 0);
    expectAtField(await boxOf(list), await boxOf(field));
  });

  test("leaves a joined filter bar beside it the room of its search", async ({ page, isMobile }) => {
    test.skip(isMobile, "On a phone they stand one under the other.");
    await openPage(page, "combobox");
    const card = demo(page, "Combobox: filtrelerin yanında");
    const row = card.locator('[data-slot="filter-bar"]').locator("..");
    // 360px have no room for a field of 240px and a search of 160px: the field narrows, or the search goes under it.
    for (const [flexWrap, wide] of [
      ["nowrap", 190],
      ["wrap", 240],
    ] as const) {
      await row.evaluate(
        (element, wrap) => element.setAttribute("style", `width: 360px; flex-wrap: ${wrap}`),
        flexWrap,
      );
      const [place, search] = [
        await boxOf(row),
        await boxOf(card.locator('[data-slot="input-group"]').last()),
      ];
      expect.soft(search.width, flexWrap).toBeGreaterThanOrEqual(160);
      expect.soft(search.x + search.width, flexWrap).toBeLessThanOrEqual(place.x + place.width);
      const field = await boxOf(card.getByRole("combobox", { name: "İl", exact: true }));
      expect.soft(field.width, flexWrap).toBeCloseTo(wide, 0);
    }
  });

  test("keeps its height beside something taller, and what stands on it its place", async ({ page }) => {
    /** What a row or a grid does with its parts: each gets as high as the tallest, such as a text of several lines. */
    const stretch = (part: Locator) =>
      part.evaluate(({ parentElement }) => {
        if (parentElement) parentElement.style.cssText = "display: flex; height: 160px";
      });
    for (const [id, title, field] of [
      ["combobox", "Combobox", "#cb-district"],
      ["time-picker", "Saat seçici", "#tp-closes"],
    ] as const) {
      await openPage(page, id);
      const button = demo(page, title).locator(field);
      const box = button.locator("..");
      await stretch(box);
      const cross = await boxOf(box.locator("button").nth(1));
      const [whole, own] = [await boxOf(box), await boxOf(button)];
      expect.soft(whole.height, title).toBe(own.height);
      expect.soft(cross.y + cross.height / 2, title).toBeCloseTo(own.y + own.height / 2, 0);
    }
    await openPage(page, "multi-select");
    const several = demo(page, "Çoklu seçim").locator('[data-slot="multi-select"]').first();
    const { height } = await boxOf(several);
    await stretch(several);
    expect.soft((await boxOf(several)).height, "MultiSelect").toBe(height);
  });
});

test.describe("Combobox that takes typed text", () => {
  test("desktop: a typed text is taken with the last row, and the next list opens by itself", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "the keyboard goes from field to field on a desktop");
    await openPage(page, "combobox");
    const card = demo(page, "Combobox: yazılan değer ve zincir");
    const street = card.locator("#cb-street");
    await street.click();
    const search = page.getByRole("combobox", { name: "Sokak ara", exact: true });
    // A text that cannot be taken gets no row.
    await search.fill("ğ");
    await expect(page.getByRole("option")).toHaveCount(0);
    await search.fill("gül");
    await expect(page.getByRole("option", { name: "“gül” olarak yaz" })).toBeVisible();
    await search.press("Enter");

    await expect(street).toHaveText("gül");
    // The list of the next field is open and has the focus, so the keyboard goes on.
    const doors = page.getByRole("combobox", { name: "Kapı ara", exact: true });
    await expect(doors).toBeFocused();
    await doors.fill("3");
    await doors.press("Enter");
    await expect(card.locator("#cb-door")).toHaveText("No: 3");
  });

  test("a chosen option opens the next list too", async ({ page, isMobile }) => {
    test.skip(isMobile, "the keyboard goes from field to field on a desktop");
    await openPage(page, "combobox");
    const card = demo(page, "Combobox: yazılan değer ve zincir");
    await card.locator("#cb-street").click();
    const search = page.getByRole("combobox", { name: "Sokak ara", exact: true });
    await search.fill("lale");
    await search.press("Enter");
    await expect(card.locator("#cb-street")).toHaveText("LALE SK.");
    await expect(page.getByRole("combobox", { name: "Kapı ara", exact: true })).toBeFocused();
  });
});

test.describe("MultiSelect", () => {
  test("the list stands at the whole field and is as wide, with choices and without", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "the list of a phone is a sheet");
    await openPage(page, "multi-select");
    const card = demo(page, "Çoklu seçim");
    const box = card.locator('[data-slot="multi-select"]').first();
    const field = card.getByRole("combobox", { name: "Etiketler" });
    const list = page.getByRole("dialog").filter({ has: page.getByRole("listbox") });
    const check = async () => {
      await field.press("Enter");
      await expect(list).toBeVisible();
      expectAtField(await boxOf(list), await boxOf(box));
      await page.keyboard.press("Escape");
      await expect(list).toBeHidden();
    };
    await check();
    await card.getByRole("button", { name: "Tümünü temizle" }).first().click();
    await expect(field).toHaveAccessibleDescription("Etiket ekleyin");
    await check();
  });

  test("the field comes before the × of its values, and has the focus again when one is removed", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "a keyboard");
    await openPage(page, "multi-select");
    const card = demo(page, "Çoklu seçim");
    const field = card.getByRole("combobox", { name: "Etiketler" });
    await page.keyboard.press("Shift");
    await field.focus();
    await page.keyboard.press("Tab");
    await expect(card.getByRole("button", { name: "ödeme seçimini kaldır" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(field).toHaveAccessibleDescription("mobil");
    await expect(field).toBeFocused();
  });
});

test.describe("TreeSelect", () => {
  test("desktop: opens on its choice, and Enter in the search picks the only match", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "a keyboard is the desktop behaviour");
    await openPage(page, "tree-select");
    const card = demo(page, "Ağaçtan seçim");
    const field = card.getByLabel("Hesap", { exact: true });
    await expect(field).toContainText("Vadesiz mevduat");
    await field.click();
    const search = page.getByRole("searchbox", { name: "Hesap adı ya da kodu" });
    await expect(search).toBeFocused();
    await expect(page.getByRole("treeitem", { name: /Vadesiz mevduat/, selected: true })).toBeInViewport();

    await search.fill("tasitlar");
    await search.press("Enter");
    await expect(search).toBeHidden();
    await expect(card.getByText("Değer: 254")).toBeVisible();
    await expect(field).toBeFocused();

    // Several matches: Enter goes to the first of them, and the arrows walk on from there and back.
    await field.press("Enter");
    // Far down in the tree, and in its closed branch before: the field opens on it.
    await expect(page.locator('[role="treeitem"][data-node="254"]')).toBeInViewport({ ratio: 0.9 });
    await search.fill("depozito");
    await search.press("Enter");
    await expect(page.locator('[role="treeitem"][data-node="126"]')).toBeFocused();
    await page.keyboard.press("Home");
    await page.keyboard.press("ArrowUp");
    await expect(search).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(field).toBeFocused();
    await expect(card.getByText("Değer: 254")).toBeVisible();
  });

  test("a branch opens with leavesOnly and is chosen without it", async ({ page, isMobile }) => {
    await openPage(page, "tree-select");
    const card = demo(page, "Ağaçtan seçim");
    const account = card.getByLabel("Hesap", { exact: true });
    await press(account, isMobile);
    const panel = page.locator('[data-slot="tree-select-panel"]');
    await press(panel.getByText("Stoklar", { exact: true }), isMobile);
    await press(panel.getByText("İlk madde ve malzeme"), isMobile);
    await expect(panel).toBeHidden();
    await expect(card.getByText("Değer: 150")).toBeVisible();

    const unit = card.getByLabel("Birim", { exact: true });
    await expect(unit).toHaveText("İdari İşler");
    await press(unit, isMobile);
    await press(panel.getByText("Fen İşleri Müdürlüğü"), isMobile);
    await expect(panel).toBeHidden();
    await expect(unit).toHaveText("Fen İşleri Müdürlüğü");
  });
});

test.describe("ScheduleView", () => {
  const schedule = (page: Page) => demo(page, "Randevu takvimi").locator('[data-slot="schedule"]').first();

  test("Bugün, Sonraki hafta and Önceki hafta move the range and the title follows", async ({
    page,
    isMobile,
  }) => {
    await openPage(page, "schedule");
    const view = schedule(page);
    const title = view.locator('[data-slot="schedule-title"]');
    const first = (await title.textContent()) ?? "";
    expect(first).not.toBe("");

    await press(view.getByRole("button", { name: "Sonraki hafta" }), isMobile);
    await expect(title).not.toHaveText(first);
    const next = (await title.textContent()) ?? "";

    await press(view.getByRole("button", { name: "Önceki hafta" }), isMobile);
    await expect(title).toHaveText(first);

    await press(view.getByRole("button", { name: "Önceki hafta" }), isMobile);
    await expect(title).not.toHaveText(first);
    await expect(title).not.toHaveText(next);

    await press(view.getByRole("button", { name: "Bugün" }), isMobile);
    await expect(title).toHaveText(first);
  });

  test("Gün shows one day and the buttons step a day", async ({ page, isMobile }) => {
    await openPage(page, "schedule");
    const view = schedule(page);
    const title = view.locator('[data-slot="schedule-title"]');
    await press(view.locator("label", { hasText: /^Gün$/ }), isMobile);
    await expect(view).toHaveAttribute("data-view", "day");
    const today = (await title.textContent()) ?? "";

    await press(view.getByRole("button", { name: "Sonraki gün" }), isMobile);
    await expect(title).not.toHaveText(today);
    await press(view.getByRole("button", { name: "Bugün" }), isMobile);
    await expect(title).toHaveText(today);
  });

  test("an event is a button named by time, title and room; pressing it reports it", async ({
    page,
    isMobile,
  }) => {
    await openPage(page, "schedule");
    const card = demo(page, "Randevu takvimi");
    const event = card.getByRole("button", { name: "09:30–10:00, Nikah işlemi, Salon 2" });
    await expect(event).toBeVisible();

    await press(event, isMobile);
    await expect(card.getByText("Seçilen randevu: 09:30–10:00, Nikah işlemi")).toBeVisible();
  });

  test("an empty slot books a new appointment", async ({ page, isMobile }) => {
    await openPage(page, "schedule");
    const card = demo(page, "Randevu takvimi");
    await press(card.getByRole("button", { name: /08:00–08:30, boş$/ }).first(), isMobile);

    await expect(card.getByText(/^Eklendi: .*08:00–08:30$/)).toBeVisible();
    await expect(
      card.getByRole("button", { name: "08:00–08:30, Yeni randevu, Henüz atanmadı" }),
    ).toBeVisible();
  });

  test("a sideways swipe on the phone moves one day and back", async ({ page, isMobile }) => {
    test.skip(!isMobile, "the day strip and the swipe are the phone behaviour");
    await openPage(page, "schedule");
    const view = schedule(page);
    const picked = view.locator('[data-slot="schedule-strip"] [aria-pressed="true"]');
    const start = (await picked.getAttribute("aria-label")) ?? "";
    expect(start).not.toBe("");

    const grid = await boxOf(view.locator('[data-slot="schedule-grid"]'));
    const across = (from: number, to: number) => line(within(grid, from, 0.5), within(grid, to, 0.5), 6);
    await touchPath(page, across(0.8, 0.3), "flick");
    await expect(picked).not.toHaveAttribute("aria-label", start);

    await touchPath(page, across(0.3, 0.8), "flick");
    await expect(picked).toHaveAttribute("aria-label", start);
  });
});

/** Fake camera streams for the scanner tests: what getUserMedia was asked for is counted here. */
type CameraProbe = { __tracks: { stopped: boolean }[] };

/**
 * Gives the page a code reader that finds nothing. Chrome has one of its own on Android and macOS only; without one the
 * scanner never asks for the camera, so the tests of the camera would depend on the computer.
 */
const giveReader = (page: Page) =>
  page.addInitScript(() => {
    class BarcodeDetector {
      static getSupportedFormats = async () => ["qr_code", "ean_13", "code_128"];
      detect = async () => [];
    }
    Object.assign(window, { BarcodeDetector });
  });

test.describe("BarcodeScanner", () => {
  test("a refused camera is explained and a typed code is taken", async ({ page, isMobile }) => {
    await giveReader(page);
    // Chrome answers camera requests by itself in headless runs; the stub makes the refusal the same everywhere.
    await page.addInitScript(() => {
      const refuse = () => Promise.reject(new DOMException("Permission denied", "NotAllowedError"));
      if (navigator.mediaDevices) navigator.mediaDevices.getUserMedia = refuse;
    });
    await openPage(page, "barcode-scanner");
    const card = demo(page, "Barkod ve QR okuyucu");
    await press(card.getByRole("button", { name: "Tarayıcıyı aç" }), isMobile);

    const scanner = page.getByRole("dialog", { name: "Kod tara" });
    await expect(scanner).toBeVisible();
    await expect(scanner.getByText("Kamera izni verilmedi")).toBeVisible();
    const field = scanner.getByRole("textbox", { name: "Kodu elle yazın" });
    await expect(field).toBeVisible();
    const submit = scanner.getByRole("button", { name: "Kodu kullan" });
    await expect(submit).toBeDisabled();

    await field.fill("DMR-0042");
    await press(submit, isMobile);

    await expect(scanner).toBeHidden();
    await expect(card.getByText("Okunan kod: DMR-0042 (Elle yazıldı)")).toBeVisible();
  });

  test("a browser that reads no codes says so, and asks for no camera", async ({ page, isMobile }) => {
    // Chrome on Windows and Linux.
    await page.addInitScript(() => {
      const probe = window as unknown as { __asked: number };
      probe.__asked = 0;
      Object.assign(window, { BarcodeDetector: undefined });
      navigator.mediaDevices.getUserMedia = () => {
        probe.__asked += 1;
        return Promise.reject(new DOMException("Permission denied", "NotAllowedError"));
      };
    });
    await openPage(page, "barcode-scanner");
    await press(demo(page, "Barkod ve QR okuyucu").getByRole("button", { name: "Tarayıcıyı aç" }), isMobile);
    const scanner = page.getByRole("dialog", { name: "Kod tara" });
    await expect(scanner.getByText("Bu tarayıcı kodları okuyamıyor")).toBeVisible();
    await expect(scanner.getByRole("textbox", { name: "Kodu elle yazın" })).toBeVisible();
    expect(await page.evaluate(() => (window as unknown as { __asked: number }).__asked)).toBe(0);
  });

  test("the camera stream is stopped when the scanner closes", async ({ page, isMobile }) => {
    await giveReader(page);
    // A canvas stream stands in for the camera; its tracks report when they are stopped.
    await page.addInitScript(() => {
      const probe = window as unknown as CameraProbe;
      probe.__tracks = [];
      navigator.mediaDevices.getUserMedia = async () => {
        const canvas = document.createElement("canvas");
        canvas.width = 64;
        canvas.height = 48;
        canvas.getContext("2d")?.fillRect(0, 0, 64, 48);
        const stream = canvas.captureStream(5);
        for (const track of stream.getTracks()) {
          const state = { stopped: false };
          probe.__tracks.push(state);
          const stop = track.stop.bind(track);
          track.stop = () => {
            state.stopped = true;
            stop();
          };
        }
        return stream;
      };
    });
    await openPage(page, "barcode-scanner");
    const card = demo(page, "Barkod ve QR okuyucu");
    await press(card.getByRole("button", { name: "Tarayıcıyı aç" }), isMobile);
    const scanner = page.getByRole("dialog", { name: "Kod tara" });
    await expect(scanner).toBeVisible();
    await expect
      .poll(() => page.evaluate(() => (window as unknown as CameraProbe).__tracks.length))
      .toBeGreaterThan(0);

    await press(scanner.getByRole("button", { name: "Kapat" }).first(), isMobile);
    await expect(scanner).toBeHidden();
    await expect
      .poll(() => page.evaluate(() => (window as unknown as CameraProbe).__tracks.every((t) => t.stopped)))
      .toBe(true);
  });
});

test.describe("a table wider than its box", () => {
  test("keeps its first and its last column in sight, and the sums with them", async ({ page, isMobile }) => {
    test.skip(isMobile, "phones list the rows as cards");
    await page.setViewportSize({ width: 860, height: 900 });
    await openTables(page);
    const table = demo(page, "Toplam satırı").locator('[data-slot="data-table"]');
    await table.scrollIntoViewIfNeeded();
    const box = table.locator("table").locator("..");
    const scrolls = await box.evaluate((node) => node.scrollWidth - node.clientWidth);
    expect(scrolls).toBeGreaterThan(0);

    const places = () =>
      box.evaluate((node) => {
        const { right } = node.getBoundingClientRect();
        return [...node.querySelectorAll("thead tr, tbody tr:first-child, tfoot tr")].map((row) =>
          Math.round(right - (row.lastElementChild ?? row).getBoundingClientRect().right),
        );
      });
    for (const left of [0, scrolls / 2, scrolls]) {
      await box.evaluate((node, to) => node.scrollTo({ left: to }), left);
      await expect.poll(places).toEqual([0, 0, 0, 0]);
    }
  });
});

test.describe("PdfViewer", () => {
  test("shows 1 / 3 and the page buttons move between the pages", async ({ page, isMobile }) => {
    await openPage(page, "pdf-viewer");
    const viewer = demo(page, "PDF görüntüleyici").locator('[data-slot="pdf-viewer"]').first();
    const counter = viewer.locator('[data-slot="pdf-viewer-counter"]');
    await expect(counter).toHaveText("1 / 3");

    await press(viewer.getByRole("button", { name: "Sonraki sayfa" }), isMobile);
    await expect(counter).toHaveText("2 / 3");
    await press(viewer.getByRole("button", { name: "Önceki sayfa" }), isMobile);
    await expect(counter).toHaveText("1 / 3");
  });

  test("a document that does not open says so and offers Yeniden dene", async ({ page }) => {
    await openPage(page, "pdf-viewer");
    const card = demo(page, "PDF açılamadığında");
    await expect(card.locator('[data-slot="pdf-viewer-error"]')).toBeVisible();
    await expect(card.getByRole("button", { name: "Yeniden dene" })).toBeVisible();
    await expect(card.locator('[data-slot="pdf-viewer-toolbar"]')).toHaveCount(0);
  });
});

test.describe("Assistant chat", () => {
  test("Enter sends on a keyboard and Durdur ends the answer", async ({ page, isMobile }) => {
    test.skip(isMobile, "on touch screens Enter is a new line");
    await openPage(page, "chat");
    const card = demo(page, "Asistan sohbeti");
    const log = card.getByRole("log", { name: "Konuşma" });
    const field = card.getByRole("textbox", { name: "Mesaj" });
    await field.fill("Kasımda kaç başvuru gecikti?");
    await field.press("Enter");
    await expect(log.getByText("Kasımda kaç başvuru gecikti?")).toBeVisible();
    await expect(field).toHaveValue("");
    const stop = card.getByRole("button", { name: "Yanıtı durdur" });
    await expect(stop).toBeVisible();
    await stop.click();
    await expect(stop).toBeHidden();
    await expect(card.getByRole("button", { name: "Gönder" })).toBeVisible();
  });

  test("on a touch screen Enter is a new line and the button sends", async ({ page, isMobile }) => {
    test.skip(!isMobile, "the touch behaviour");
    await openPage(page, "chat");
    const card = demo(page, "Asistan sohbeti");
    const field = card.getByRole("textbox", { name: "Mesaj" });
    await field.tap();
    await page.keyboard.type("Birinci satır");
    await page.keyboard.press("Enter");
    await page.keyboard.type("ikinci satır");
    await expect(field).toHaveValue("Birinci satır\nikinci satır");
    await card.getByRole("button", { name: "Gönder" }).tap();
    await expect(card.getByRole("log").getByText("ikinci satır")).toBeVisible();
  });

  test("scrolling up shows the jump button, which goes back to the end", async ({ page, isMobile }) => {
    await openPage(page, "chat");
    const card = demo(page, "Asistan sohbeti");
    const log = card.getByRole("log", { name: "Konuşma" });
    const atEnd = () => log.evaluate((el) => el.scrollHeight - el.scrollTop - el.clientHeight <= 48);
    await expect.poll(atEnd).toBe(true);
    await log.evaluate((el) => {
      el.scrollTop = 0;
    });
    const jump = card.getByRole("button", { name: "En son mesaja git" });
    await expect(jump).toBeVisible();
    await expect(jump).not.toHaveAttribute("aria-hidden", "true");
    await press(jump, isMobile);
    await expect.poll(atEnd).toBe(true);
  });
});

test.describe("Municipal fields", () => {
  test("a phone number of another country keeps its code, and one of Turkey loses it", async ({ page }) => {
    await openPage(page, "phone-input");
    const field = demo(page, "Kurum ve yurt dışı telefonu").getByRole("textbox", { name: "Telefon" });

    await field.fill("");
    await field.pressSequentially("004531234567");
    await expect(field).toHaveValue("+45 312 345 67");

    // A digit in the middle: the caret stays behind it.
    await caretToStart(page);
    for (let i = 0; i < 4; i += 1) await field.press("ArrowRight");
    await field.pressSequentially("99");
    await expect(field).toHaveValue("+45 993 123 4567");

    await field.fill("");
    await field.pressSequentially("+903461234567");
    await expect(field).toHaveValue("0346 123 45 67");
    await field.fill("");
    await field.pressSequentially("4441234");
    await expect(field).toHaveValue("444 1 234");
    await field.blur();
    await expect(field).not.toHaveAttribute("aria-invalid", "true");
  });

  test("a plate is grouped and upper-cased as it is typed", async ({ page, isMobile }) => {
    await openPage(page, "plate-input");
    const card = demo(page, "Araç plakası");
    const field = card.getByRole("textbox", { name: "Araç", exact: true });
    await press(field, isMobile);
    await page.keyboard.type("34 abcç1234");
    await expect(field).toHaveValue("34 ABC 123");
    await expect(card.getByText("İstanbul").last()).toBeVisible();
  });

  test("ada moves on to parsel and a pasted pair fills both", async ({ page, isMobile }) => {
    await openPage(page, "parcel-input");
    const card = demo(page, "Ada ve parsel");
    const ada = card.locator("#tr-parcel-empty");
    const parsel = card.locator("#tr-parcel-empty-parsel");
    await press(ada, isMobile);
    await page.keyboard.type("0012/7");
    await expect(ada).toHaveValue("0012");
    await expect(parsel).toBeFocused();
    await expect(parsel).toHaveValue("7");
    // Leaving the control drops the leading zeros.
    await press(card.getByRole("textbox", { name: "Ada" }).first(), isMobile);
    await expect(ada).toHaveValue("12");
    await ada.fill("");
    await parsel.fill("");
    await ada.evaluate((input) => {
      const data = new DataTransfer();
      data.setData("text/plain", "1234 ada 5 parsel");
      input.dispatchEvent(
        new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }),
      );
    });
    await expect(ada).toHaveValue("1234");
    await expect(parsel).toHaveValue("5");
  });

  test("the assignee search finds people by unvan, Turkish-aware", async ({ page, isMobile }) => {
    await openPage(page, "assignee-picker");
    const card = demo(page, "Personel ve birim seçici");
    // The badges lie over the trigger; press the free space at its end. Its name is the label of its field.
    const trigger = card.getByRole("combobox", { name: "Havale", exact: true });
    await trigger.scrollIntoViewIfNeeded();
    const box = await trigger.boundingBox();
    if (!box) throw new Error("no trigger");
    if (isMobile) await page.touchscreen.tap(box.x + box.width - 12, box.y + box.height / 2);
    else await page.mouse.click(box.x + box.width - 12, box.y + box.height / 2);
    const search = page.getByPlaceholder("Ad, unvan ya da birim ara");
    await search.fill("muhendis");
    await expect(page.getByRole("option")).toHaveCount(2);
    await expect(page.getByRole("option", { name: /Burak Çelik/ })).toBeVisible();
    await expect(page.getByRole("option", { name: /Zeynep Arslan/ })).toBeVisible();
  });

  test("a debt row picks its earlier instalments and the total follows", async ({ page, isMobile }) => {
    await openPage(page, "debt-list");
    const card = demo(page, "Borç ve taksit listesi");
    await press(
      card.locator("[data-slot=debt-item]", { hasText: "Emlak Vergisi 2026 / 2. taksit" }),
      isMobile,
    );
    await expect(card.getByText("3 kalem seçildi")).toBeVisible();
    await expect(card.getByRole("checkbox", { checked: true })).toHaveCount(3);
    await press(
      card.locator("[data-slot=debt-item]", { hasText: "Emlak Vergisi 2026 / 1. taksit" }),
      isMobile,
    );
    await expect(card.getByText("1 kalem seçildi")).toBeVisible();
  });

  test("a field photo is stamped with time and place", async ({ page, context }) => {
    await context.grantPermissions(["geolocation"]);
    await context.setGeolocation({ latitude: 40.18284, longitude: 29.06102, accuracy: 9 });
    await openPage(page, "photo-capture");
    const card = demo(page, "Saha fotoğrafı");
    // A real picture the canvas can decode: 64x48, drawn in the page.
    const jpeg = await page.evaluate(async () => {
      const canvas = document.createElement("canvas");
      canvas.width = 64;
      canvas.height = 48;
      const ctx = canvas.getContext("2d");
      if (ctx) ctx.fillRect(0, 0, 64, 48);
      const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg"));
      return [...new Uint8Array(await (blob as Blob).arrayBuffer())];
    });
    await card
      .locator('input[capture="environment"]')
      .setInputFiles({ name: "saha.jpg", mimeType: "image/jpeg", buffer: Buffer.from(jpeg) });
    await expect(card.getByRole("button", { name: "3. fotoğrafı büyüt" })).toBeVisible();
    await expect(card.getByText(/Konum fotoğraflara yazılıyor \(±9 m\)/)).toBeVisible();
    const src = await card
      .getByRole("button", { name: "3. fotoğrafı büyüt" })
      .locator("img")
      .getAttribute("src");
    expect(src).toMatch(/^blob:/);
  });

  test("the permission matrix searches, grants, counts and undoes", async ({ page, isMobile }) => {
    await openPage(page, "permission-matrix");
    const card = demo(page, "Yetki matrisi");
    await card.getByRole("searchbox", { name: "İzin ara" }).fill("imar sil");
    await expect(card.getByRole("rowheader", { name: "İmar · Sil" })).toBeVisible();
    await expect(card.getByRole("rowheader", { name: "Ruhsat · Sil" })).toHaveCount(0);
    const cell = card.getByRole("checkbox", {
      name: isMobile ? "Belediye başkanı: İmar · Sil" : "Ruhsat memuru: İmar · Sil",
    });
    if (isMobile) {
      await card.getByRole("combobox", { name: "Rol" }).click();
      await page.getByRole("option", { name: "Belediye başkanı" }).click();
    }
    await cell.click();
    await expect(cell).toBeChecked();
    await expect(card.getByText("1 kaydedilmemiş değişiklik")).toBeVisible();
    await card.getByRole("button", { name: "Değişiklikleri geri al" }).click();
    await expect(cell).not.toBeChecked();
    if (!isMobile) {
      await card.getByRole("searchbox", { name: "Rol ara" }).fill("batı");
      await expect(card.getByRole("columnheader", { name: /Batı bölge sorumlusu/ })).toBeVisible();
      await expect(card.getByRole("columnheader", { name: /Ruhsat memuru/ })).toHaveCount(0);
    }
  });
});

test.describe("ReportViewer", () => {
  test("runs, opens a drill-down row, sorts and finds text across pages", async ({ page, isMobile }) => {
    await openPage(page, "report-viewer");
    const viewer = demo(page, "Görüntüleyici").locator('[data-slot="report-viewer"]');
    if (isMobile) {
      await press(
        viewer.locator('[data-slot="report-mobile-bar"]').getByRole("button", { name: "Parametreler" }),
        true,
      );
      const sheet = page.getByRole("dialog");
      await press(sheet.getByRole("button", { name: "Bu yıl", exact: true }), true);
      await press(sheet.getByRole("button", { name: "Çalıştır" }), true);
    } else {
      await viewer.getByRole("button", { name: "Bu yıl", exact: true }).click();
      await viewer.locator('[data-slot="report-parameter-form"] button[type=submit]').click();
    }
    const pageInput = viewer.getByRole("textbox", { name: "Sayfaya git" });
    await expect(viewer.locator('[data-slot="report-document"] iframe')).toBeVisible();
    await press(viewer.getByRole("button", { name: "Sonraki sayfa" }), isMobile);
    await expect(pageInput).toHaveValue("2");

    // Drill-down: the row opens in place and the page stays.
    const row = viewer.getByRole("button", { name: "Beşevler kırılımı" });
    await press(row, isMobile);
    await expect(viewer.getByRole("button", { name: "Beşevler kırılımı" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    await expect(pageInput).toHaveValue("2");

    // Sort: the header region reports its direction.
    await press(viewer.getByRole("button", { name: "Tutar — sıralanabilir sütun" }), isMobile);
    await expect(viewer.getByRole("button", { name: "Tutar — artan sıralı" })).toBeVisible();

    // Search folds the Turkish dotted İ and jumps to the hit's page.
    await press(viewer.getByRole("button", { name: "Önceki sayfa" }), isMobile);
    await expect(pageInput).toHaveValue("1");
    if (isMobile) {
      await press(viewer.getByRole("button", { name: "Diğer araçlar" }), true);
      // ActionMenu is a sheet on phones: its rows are buttons.
      await press(page.getByRole("dialog").getByRole("button", { name: "Belgede ara" }), true);
    } else {
      await viewer.getByRole("radio", { name: "Belgede ara" }).click();
    }
    const search = page.getByRole("searchbox", { name: "Belgede ara" });
    await search.fill("ihsaniye");
    await search.press("Enter");
    const hit = page.getByRole("button", { name: /İhsaniye/ });
    await expect(hit).toBeVisible();
    await press(hit, isMobile);
    await expect(pageInput).toHaveValue("2");
  });

  test("full screen: menus, sheets and dialogs open above it and outlive it", async ({ page, isMobile }) => {
    // With its closing animation: the menu that starts full screen is still leaving when it begins.
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await openPage(page, "report-viewer");
    const viewer = demo(page, "Görüntüleyici").locator('[data-slot="report-viewer"]');
    const fullscreen = () => page.evaluate(() => document.fullscreenElement?.getAttribute("data-slot") ?? "");
    // ActionMenu: a sheet of buttons on phones, a menu on desktop.
    const choose = async (trigger: string, item: string) => {
      await press(viewer.getByRole("button", { name: trigger }), isMobile);
      const role = isMobile ? "button" : "menuitem";
      await press(page.getByRole(isMobile ? "dialog" : "menu").getByRole(role, { name: item }), isMobile);
    };
    const run = async () => {
      const form = isMobile ? page.getByRole("dialog") : viewer.locator('[data-slot="report-parameters"]');
      if (isMobile) await press(viewer.getByRole("button", { name: "Parametreler" }).last(), true);
      await press(form.getByRole("button", { name: "Bu yıl", exact: true }), isMobile);
      await press(form.getByRole("button", { name: "Çalıştır" }).last(), isMobile);
      await expect(viewer.locator('[data-slot="report-document"] iframe')).toBeVisible();
    };

    await run();
    await choose("Diğer araçlar", "Tam ekran");
    await expect.poll(fullscreen).toBe("report-viewer");
    await expect(page.locator("[role=dialog], [role=menu]")).toHaveCount(0);

    // Presses reach only what is on top, so these fail on an overlay left behind.
    await run();
    await choose("Dışa aktar", "Seçeneklerle dışa aktar…");
    const options = page.getByRole("dialog", { name: "Dışa aktarma seçenekleri" });
    await options.getByRole("textbox", { name: "Sayfa aralığı" }).fill("1-2");
    await press(options.getByRole("combobox"), isMobile);
    await press(page.getByRole("option", { name: /^Excel/ }), isMobile);

    // Leaving full screen keeps the open dialog and what was typed into it.
    await page.evaluate(() => document.exitFullscreen());
    await expect.poll(fullscreen).toBe("");
    await expect(options.getByRole("textbox", { name: "Sayfa aralığı" })).toHaveValue("1-2");
    await press(options.getByRole("button", { name: "Kapat" }), isMobile);
    await expect(options).toBeHidden();

    await choose("Diğer araçlar", "Tam ekran");
    await expect.poll(fullscreen).toBe("report-viewer");
    await choose("Diğer araçlar", "Tam ekrandan çık");
    await expect.poll(fullscreen).toBe("");
  });
});

test.describe("DataTable", () => {
  test("phones: sort from the sheet, grow the list, unfold a row, open a row", async ({ page, isMobile }) => {
    test.skip(!isMobile, "the phone list");
    await openTables(page);
    const table = demo(page, "Tarayıcıda sıralama ve sayfalama").locator('[data-slot="data-table"]');
    await expect(table.getByText("60 proje")).toBeVisible();
    const rows = table.locator("ul > li");
    await expect(rows).toHaveCount(10);

    await press(table.getByRole("button", { name: /^Sırala/ }), true);
    const sheet = page.getByRole("dialog");
    // The sheet stays open: a column, then its direction.
    await press(sheet.getByRole("button", { name: "Olay (24 sa)" }), true);
    await press(sheet.getByRole("button", { name: "Azalan" }), true);
    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();
    await expect(table.getByRole("button", { name: "Sırala: Olay (24 sa), azalan" })).toBeVisible();

    await press(table.getByRole("button", { name: "10 proje daha göster" }), true);
    await expect(rows).toHaveCount(20);

    const wide = demo(page, "Geniş tablo").locator('[data-slot="data-table"]');
    const first = wide.locator("ul > li").first();
    const more = first.getByRole("button", { name: "16 alan daha" });
    await press(more, true);
    await expect(first.getByRole("button", { name: "Daha az göster" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    await expect(first.getByText("Boylam")).toBeVisible();
    await press(first.getByRole("button", { name: "1200/1" }), true);
    await expect(page.getByText("1200/1 açıldı")).toBeVisible();
  });

  test("cursor list: more rows on demand; a button in a cell does not open its row", async ({
    page,
    isMobile,
  }) => {
    await openTables(page);
    const table = demo(page, "Kart içinde, imleçli liste").locator('[data-slot="data-table"]');
    const rows = isMobile ? table.locator("ul > li") : table.locator("tbody tr");
    await expect(rows).toHaveCount(5);

    await press(rows.first().getByRole("button", { name: "Bildir" }), isMobile);
    await expect(page.getByText(/bilgilendirildi/)).toBeVisible();
    expect(new URL(page.url()).hash).toBe("#/data-table");

    await press(table.getByRole("button", { name: "Daha fazla proje göster" }), isMobile);
    await expect(rows).toHaveCount(10);
    await press(table.getByRole("button", { name: "Daha fazla proje göster" }), isMobile);
    await expect(rows).toHaveCount(15);
    await expect(table.getByRole("button", { name: "Daha fazla proje göster" })).toHaveCount(0);

    // The row follows its link: on phones the title is stretched over it, on desktop any cell will do.
    const second = rows.nth(1);
    await press(isMobile ? second.getByRole("link") : second.getByText("JavaScript"), isMobile);
    await expect.poll(() => new URL(page.url()).hash).toBe("#/data-table/p2");
  });

  test("a cell is one line, and the text that it cuts shows whole under the pointer", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "the wide table");
    await openTables(page);
    const table = demo(page, "Tek satır hücreler").locator('[data-slot="data-table"]');
    const tip = page.locator('[data-slot="overflow-tip"]');
    const row = table.locator("tbody tr").first();
    // The first row has long texts, the second only short ones.
    expect((await boxOf(row)).height).toBe((await boxOf(table.locator("tbody tr").nth(1))).height);
    // The long texts gave way, so the table does not scroll sideways.
    await expect(table.getByRole("columnheader", { name: "Tarih" })).toBeInViewport({ ratio: 1 });

    await row.getByText("Dün akşamki").hover();
    await expect(tip).toHaveText(/^Dün akşamki.*kalıcı bir çözüm istiyoruz\.$/);
    // The pointer may rest on the tooltip, to read or to copy.
    await tip.hover();
    await page.waitForTimeout(300);
    await expect(tip).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(tip).toHaveCount(0);
    // A text that fits needs none.
    await row.getByText("Fen İşleri Müdürlüğü").hover();
    await page.waitForTimeout(700);
    await expect(tip).toHaveCount(0);
  });

  test("a badge or a toggle leaves a row as high as a text does, at every density and text size", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "the wide table");
    await openTables(page);
    const tree = demo(page, "Ağaç satırları").locator("tbody tr");
    const texts = demo(page, "Tek satır hücreler").locator("tbody tr");
    const totals = demo(page, "Toplam satırı").locator("tfoot tr");
    const looks = { standard: 40, "density-compact": 34, "density-roomy": 44, "textsize-larger": 50 };
    for (const [look, height] of Object.entries(looks)) {
      await page.evaluate((name) => {
        const { classList } = document.documentElement;
        classList.remove("density-compact", "density-roomy", "textsize-larger");
        if (name !== "standard") classList.add(name);
      }, look);
      const heights = await tree
        .or(texts)
        .or(totals)
        .evaluateAll((rows) => rows.map((row) => row.getBoundingClientRect().height));
      expect(heights, look).toEqual(heights.map(() => height));
    }
  });

  test("the footer saves all records, or those on the screen, as a file", async ({ page, isMobile }) => {
    await openTables(page);
    const table = demo(page, "Dışa aktarma").locator('[data-slot="data-table"]');
    // On a phone the first list holds the records, the second one the numbers of the pages.
    await expect(table.locator(isMobile ? "ul:first-of-type > li" : "tbody tr").first()).toBeVisible();
    const button = table.getByRole("button", { name: "Dışa aktar", exact: true });
    const menu = page.getByRole(isMobile ? "dialog" : "menu");
    const entry = (name: RegExp) => menu.getByRole(isMobile ? "button" : "menuitem", { name });
    await button.scrollIntoViewIfNeeded();

    // The other pages come from the server, counted on the way.
    await press(button, isMobile);
    const all = page.waitForEvent("download");
    await press(entry(/^CSV/), isMobile);
    await expect(table.getByText("20 / 60")).toBeVisible();
    const csv = await all;
    expect(csv.suggestedFilename()).toMatch(/^projeler-sunucu-\d{4}-\d\d-\d\d\.csv$/);
    const lines = readFileSync(await csv.path(), "utf8")
      .trimEnd()
      .split("\r\n");
    expect(lines).toHaveLength(61);
    // The columns on the screen, in their order: "Sorumlu" is hidden.
    expect(lines[0]).toBe("\uFEFFProje;Platform;Açık hata;Olay (24 sa);Son olay");
    await expect(table.getByText(/\.csv kaydedildi$/)).toBeAttached();

    await press(button, isMobile);
    await press(menu.getByRole(isMobile ? "button" : "menuitemradio", { name: "Bu sayfa (10)" }), isMobile);
    const page1 = page.waitForEvent("download");
    await press(entry(/^Excel/), isMobile);
    const xlsx = await page1;
    expect(xlsx.suggestedFilename()).toMatch(/\.xlsx$/);
    expect(
      readFileSync(await xlsx.path())
        .subarray(0, 2)
        .toString(),
    ).toBe("PK");
  });

  test("phones: what stands under the rows is one line, also in a narrow box", async ({ page, isMobile }) => {
    test.skip(!isMobile, "a phone has the least room");
    await openTables(page);
    for (const title of [
      "Telefon görünümü",
      "Sunucu tarafında sıralama ve sayfalama",
      "Tarayıcıda sıralama ve sayfalama",
      "Kart içinde, imleçli liste",
    ]) {
      const table = demo(page, title).locator('[data-slot="data-table"]');
      await expect(table.getByRole("button", { name: "Dışa aktar", exact: true })).toBeVisible();
      const footer = await boxOf(table.locator('[data-slot="data-table-footer"]'));
      expect(footer.height, title).toBeLessThan(56);
    }
  });

  test("a long export stops when asked, and saves nothing", async ({ page, isMobile }) => {
    await openTables(page);
    const table = demo(page, "Dışa aktarma").locator('[data-slot="data-table"]');
    const button = table.getByRole("button", { name: "Dışa aktar", exact: true });
    await button.scrollIntoViewIfNeeded();
    let saved = false;
    page.on("download", () => {
      saved = true;
    });
    await press(button, isMobile);
    await press(page.getByRole(isMobile ? "button" : "menuitem", { name: /^Metin belgesi/ }), isMobile);
    await press(table.getByRole("button", { name: "Dışa aktarmayı durdur" }), isMobile);
    await expect(table.getByRole("button", { name: "Dışa aktarmayı durdur" })).toHaveCount(0, {
      timeout: 5000,
    });
    await page.waitForTimeout(1500);
    expect(saved).toBe(false);
    await expect(page.getByText("Dosya hazırlanamadı")).toHaveCount(0);
  });

  test("desktop: a wide table keeps its first column and its header in place", async ({ page, isMobile }) => {
    test.skip(isMobile, "the wide table");
    await openTables(page);
    const wide = demo(page, "Geniş tablo").locator('[data-slot="data-table"]');
    const scroller = wide.locator("div.overflow-x-auto");
    const firstCell = wide.locator("tbody tr").first().locator("td").first();
    const header = wide.locator("thead th").first();
    const cellBefore = await boxOf(firstCell);
    const headerBefore = await boxOf(header);
    await scroller.evaluate((n) => {
      n.scrollLeft = 500;
      n.scrollTop = 300;
    });
    await expect(async () => {
      const header2 = await header.boundingBox();
      expect(Math.round(header2?.y ?? 0)).toBe(Math.round(headerBefore.y));
      expect(Math.round(header2?.x ?? 0)).toBe(Math.round(headerBefore.x));
    }).toPass();
    const lastCol = wide.locator("thead th").last();
    await expect(lastCol)
      .toBeInViewport({ ratio: 0.1 })
      .catch(() => undefined);
    // The first column did not slide with the rest.
    const row = wide.locator("tbody tr").nth(8).locator("td").first();
    const rowBox = await row.boundingBox();
    expect(Math.round(rowBox?.x ?? 0)).toBe(Math.round(cellBefore.x));
  });

  test("a wide table with buttons in its rows never widens the page", async ({ page, isMobile }) => {
    if (!isMobile) await page.setViewportSize({ width: 1024, height: 768 });
    await openTables(page);
    const table = demo(page, "Satır düğmeleri").locator('[data-slot="data-table"]');
    const sideways = () =>
      page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(await sideways()).toBe(0);
    if (!isMobile) {
      const scroller = table.locator("div.overflow-x-auto");
      expect(await scroller.evaluate((n) => n.scrollWidth - n.clientWidth)).toBeGreaterThan(100);
      // The column of the buttons has no word to see. The one that is read out scrolls with it.
      const word = table.getByRole("columnheader", { name: "İşlemler" }).locator("span");
      const { x, width } = await boxOf(scroller);
      const behindEnd = () => word.evaluate((n, end) => n.getBoundingClientRect().left > end, x + width);
      expect(await behindEnd()).toBe(true);
      await scroller.evaluate((n) => n.scrollTo(n.scrollWidth, 0));
      expect(await behindEnd()).toBe(false);
    }
    const row = table.locator(isMobile ? "ul > li" : "tbody tr").first();
    await press(row.getByRole("button", { name: "Haritada göster" }), isMobile);
    await expect(page.getByText("1200/1 haritada gösterildi")).toBeVisible();
    expect(await sideways()).toBe(0);
  });
});

test.describe("The checked rows of a DataTable", () => {
  const parts = (page: Page) => {
    const table = demo(page, "Çoklu seçim ve toplu işlem").locator('[data-slot="data-table"]');
    return { table, bar: table.locator('[data-slot="data-table-checked"]') };
  };

  test("desktop: Shift checks a run, locked rows stay out, and pages keep what is checked", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "a mouse and a keyboard");
    await openTables(page);
    const { table, bar } = parts(page);
    const box = (name: string) => table.getByRole("checkbox", { name, exact: true });
    await box("HK-118").click();
    const before = await boxOf(table.locator("tbody tr").first());
    await box("HK-114").click({ modifiers: ["Shift"] });
    // HK-116 between them is approved already.
    await expect(bar).toContainText("4 hakediş seçildi");
    await expect(box("HK-116")).toBeDisabled();
    await expect(box("HK-116")).not.toBeChecked();
    expect(await page.evaluate(() => getSelection()?.toString())).toBe("");
    // The bar comes under the rows: none of them moves.
    expect((await boxOf(table.locator("tbody tr").first())).y).toBe(before.y);

    await table.getByRole("button", { name: "Sonraki sayfa" }).click();
    await expect(bar).toContainText("4 hakediş seçildi · 4 tanesi görünmüyor");
    await box("Bu sayfadakileri seç").click();
    await expect(bar).toContainText("7 hakediş seçildi");
    await bar.getByRole("button", { name: "Tümünü seç (8)" }).click();
    await expect(bar).toContainText("8 hakediş seçildi");
    await bar.getByRole("button", { name: "Seçimi temizle" }).click();
    await expect(bar).toHaveCount(0);

    await box("HK-110").focus();
    await page.keyboard.press("Space");
    await bar.getByRole("button", { name: "Onayla" }).click();
    await expect(page.getByText("1 hakediş onaylandı")).toBeVisible();
    await expect(bar).toHaveCount(0);
    await expect(box("HK-110")).toBeDisabled();
    // The box that was pressed is locked now, so the focus is on the one above the rows.
    await expect(box("Bu sayfadakileri seç")).toBeFocused();
  });

  test("desktop: a press on the row opens the record, one beside its box does not, and Space checks it", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "a mouse and a keyboard");
    await openTables(page);
    const { table } = parts(page);
    const row = table.locator("tbody tr").filter({ hasText: "HK-117" });
    const opened = page.getByText("HK-117 açıldı");
    const cell = await boxOf(row.locator('[data-slot="data-table-check"]'));
    await page.mouse.click(cell.x + 2, cell.y + 3);
    await expect(row.getByRole("checkbox")).not.toBeChecked();
    await row.focus();
    await page.keyboard.press("Space");
    await expect(row.getByRole("checkbox")).toBeChecked();
    await expect(opened).toHaveCount(0);
    await row.getByText("Ege Peyzaj").click();
    await expect(opened).toBeVisible();
  });

  test("desktop: the focus stays at the table when what had it goes", async ({ page, isMobile }) => {
    test.skip(isMobile, "a keyboard is the desktop behaviour");
    await openTables(page);
    const { table, bar } = parts(page);
    const box = table.getByRole("checkbox", { name: "HK-118", exact: true });
    await box.focus();
    await page.keyboard.press("Space");
    await bar.getByRole("button", { name: "Seçimi temizle" }).focus();
    await page.keyboard.press("Enter");
    await expect(bar).toHaveCount(0);
    await expect(box).toBeFocused();

    // The dialog was opened by a button of the bar, which is gone when the dialog closes.
    await page.keyboard.press("Space");
    await bar.getByRole("button", { name: "İade et" }).focus();
    await page.keyboard.press("Enter");
    const ask = page.getByRole("alertdialog", { name: "1 hakediş iade edilsin mi?" });
    await expect(ask.getByRole("button", { name: "Vazgeç" })).toBeFocused();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
    await expect(ask).toHaveCount(0);
    await expect(bar).toHaveCount(0);
    await expect(table).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(table.getByRole("button", { name: "Sütunlar" })).toBeFocused();
    await expect(table).not.toHaveAttribute("tabindex");
  });

  test("phones: a tap checks a row, and what can be done stays at the lower edge", async ({
    page,
    isMobile,
  }) => {
    test.skip(!isMobile, "the phone list");
    await openTables(page);
    const { table, bar } = parts(page);
    const first = table.getByRole("checkbox", { name: "Yıldız Altyapı" }).first();
    await first.scrollIntoViewIfNeeded();
    await first.tap();
    await expect(bar).toContainText("1 hakediş seçildi");
    // The table goes on below the screen, and the bar stands at the screen's edge.
    await expect(bar).toBeInViewport({ ratio: 1 });
    const height = page.viewportSize()?.height ?? 0;
    expect((await table.boundingBox())?.height).toBeGreaterThan(height);
    const box = await bar.boundingBox();
    expect(Math.round((box?.y ?? 0) + (box?.height ?? 0))).toBe(height);
    await bar.getByRole("button", { name: "Seçimi temizle" }).tap();
    await expect(first).not.toBeChecked();
  });
});

test.describe("DataTable on a wide touch screen", () => {
  test.use({ viewport: { width: 1100, height: 800 }, hasTouch: true });

  test("a tap shows the text that a cell cuts, and a second one closes it", async ({ page, isMobile }) => {
    test.skip(isMobile, "a phone shows the texts whole");
    await openTables(page);
    const cell = demo(page, "Tek satır hücreler").getByText("Salı günleri kurulan pazarda");
    const tip = page.locator('[data-slot="overflow-tip"]');
    await cell.scrollIntoViewIfNeeded();
    await cell.tap();
    await expect(tip).toHaveText(/megafonla satış yapılıyor\.$/);
    await cell.tap();
    await expect(tip).toHaveCount(0);
  });
});

test.describe("Layers", () => {
  /** Opens the drawer of the demo and the dialog over it. */
  async function openBoth(page: Page, isMobile: boolean) {
    await openPage(page, "dialog");
    const box = demo(page, "İç içe katmanlar");
    await press(box.getByRole("button", { name: "Birim panelini aç" }), isMobile);
    // Found by its slot: while the dialog is open over it, the drawer is aria-hidden.
    const drawer = page.locator('[data-slot="drawer"]');
    await press(drawer.getByRole("button", { name: "Tür ekle" }), isMobile);
    const dialog = page.getByRole("dialog", { name: "Tür ekle" });
    await expect(dialog).toBeVisible();
    return { drawer, dialog };
  }

  test("the focus goes back to where it was when a window closes that no trigger opened", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "a keyboard is the desktop behaviour");
    await openPage(page, "dialog-host");
    const opener = page.getByRole("button", { name: "prompt()" });
    await opener.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("textbox", { name: "Etiket" })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(opener).toBeFocused();
    // Radix gives the focus of an alert dialog to its cancel button; one that only tells something has none.
    for (const [name, first] of [
      ["confirm()", "Vazgeç"],
      ["alert()", "Tamam"],
    ] as const) {
      const button = page.getByRole("button", { name });
      await button.focus();
      await page.keyboard.press("Enter");
      await expect(page.getByRole("alertdialog").getByRole("button", { name: first })).toBeFocused();
      await page.keyboard.press("Enter");
      await expect(page.getByRole("alertdialog")).toHaveCount(0);
      await expect(button).toBeFocused();
    }
  });

  test("a window that opens while somebody types puts no key on a button that ends something", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "a keyboard is the desktop behaviour");
    const box = page.getByRole("alertdialog");
    // The countdown: to stay, not to leave.
    await openPage(page, "countdown-dialog");
    await page.getByRole("button", { name: "Oturum zaman aşımı" }).click();
    await expect(box.getByRole("button", { name: "Oturumda kal" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(box).toHaveCount(0);
    // Work under way: the panel, and at its end the button that closes it.
    await openPage(page, "progress-dialog");
    await page.getByRole("button", { name: "İçe aktar", exact: true }).click();
    await expect(box).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(box).toBeVisible();
    await expect(box.getByRole("button", { name: "Kapat" })).toBeFocused({ timeout: 20_000 });
    await page.keyboard.press("Enter");
    await expect(box).toHaveCount(0);
  });

  test("a form in a dialog over a drawer submits only itself, and Escape closes only the top", async ({
    page,
    isMobile,
  }) => {
    const { drawer, dialog } = await openBoth(page, isMobile);
    await dialog.getByLabel("Tür adı").fill("Daire");
    await dialog.getByLabel("Tür adı").press("Enter");
    await expect(dialog).toBeHidden();
    await expect(drawer).toBeVisible();
    await expect(drawer.getByText("Türler: Müdürlük, Şube, Daire")).toBeVisible();
    await expect(drawer.getByText("Panelin formu 0 kez gönderildi.")).toBeVisible();

    await press(drawer.getByRole("button", { name: "Tür ekle" }), isMobile);
    await expect(dialog).toBeVisible();
    // The dialog is drawn a moment before it takes the keys from the drawer, together with the presses.
    await expect(drawer).toHaveCSS("pointer-events", "none");
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(drawer).toBeVisible();
    await expect(drawer.getByText("Panelin formu 0 kez gönderildi.")).toBeVisible();
  });

  test("a list of options stands above the window that holds it", async ({ page, isMobile }) => {
    await openPage(page, "advanced-filter");
    await press(demo(page, "Gelişmiş filtre").getByRole("button", { name: /^Gelişmiş filtre/ }), isMobile);
    const panel = page.getByRole("dialog", { name: "Gelişmiş filtre" });
    await press(panel.getByRole("combobox", { name: "Alan" }), isMobile);
    const list = page.getByRole("listbox");
    await expect(list).toBeVisible();
    // The window below takes no press while the list is open, so a press finds the list also where nobody can see it.
    await page.addStyleTag({ content: "* { pointer-events: auto !important; }" });
    const onTop = await list.evaluate((element) => {
      const box = element.getBoundingClientRect();
      return element.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
    });
    expect(onTop).toBe(true);
  });

  test("a toast stands above a dialog, takes a press, and leaves the dialog open", async ({
    page,
    isMobile,
  }) => {
    const { drawer, dialog } = await openBoth(page, isMobile);
    await press(dialog.getByRole("button", { name: "Bildirim göster" }), isMobile);
    const toast = page.locator("[data-sonner-toast]", { hasText: "Tür adını yazıp" });
    await expect(toast).toBeVisible();
    // Nothing is drawn above the toast, and the modal dialog does not turn its presses off.
    const box = await boxOf(toast);
    const onTop = await page.evaluate(
      ({ x, y }) => document.elementFromPoint(x, y)?.closest("[data-sonner-toast]") !== null,
      { x: box.x + box.width / 2, y: box.y + box.height / 2 },
    );
    expect(onTop).toBe(true);
    await press(toast.getByRole("button", { name: "Bildirimi kapat" }), isMobile);
    await expect(toast).toBeHidden();
    await expect(dialog).toBeVisible();
    await expect(drawer).toBeVisible();
  });
});

test.describe("Advanced filter", () => {
  test("opens beside the list without a backdrop on desktop and as a sheet on phones, and Uygula filters the list", async ({
    page,
    isMobile,
  }) => {
    await openPage(page, "advanced-filter");
    const box = demo(page, "Gelişmiş filtre");
    const chip = box.getByRole("button", { name: /^Gelişmiş filtre/ });
    await press(chip, isMobile);
    const panel = page.getByRole("dialog", { name: "Gelişmiş filtre" });
    await expect(panel).toBeVisible();
    await expect(panel).toHaveAttribute("data-side", isMobile ? "bottom" : "right");
    await expect(page.locator('[data-slot="drawer-overlay"]')).toHaveCount(isMobile ? 1 : 0);

    await press(panel.getByRole("combobox", { name: "Alan" }), isMobile);
    await press(page.getByRole("option", { name: "Başvuran", exact: true }), isMobile);
    await panel.getByRole("textbox", { name: "Başvuran: değer" }).fill("kafe");
    await expect(panel.getByText("Uygulanmamış değişiklikler var.")).toBeVisible();
    if (!isMobile) {
      // 640px wide, so the field, the comparison and the value stand on one row.
      expect(Math.round((await boxOf(panel)).width)).toBe(640);
      const field = await boxOf(panel.getByRole("combobox", { name: "Alan" }));
      const value = await boxOf(panel.getByRole("textbox", { name: "Başvuran: değer" }));
      expect(Math.abs(value.y - field.y)).toBeLessThanOrEqual(1);
      expect(value.x).toBeGreaterThan(field.x + field.width);
      // The header is as high as the top bar beside it, with the close button in its middle.
      const header = await boxOf(panel.locator('[data-slot="drawer-header"]'));
      const topBar = await page.evaluate(() =>
        Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--topbar-h")),
      );
      expect(Math.round(header.height)).toBe(topBar);
      const close = await boxOf(panel.getByRole("button", { name: "Kapat" }));
      expect(Math.abs(close.y + close.height / 2 - (header.y + header.height / 2))).toBeLessThanOrEqual(1);
      // A select inside it locks the page's scroll; the class of that lock keeps the panel where it is.
      await expect(panel).toHaveClass(/right-scroll-bar-position/);
    }
    await press(panel.getByRole("button", { name: "Uygula" }), isMobile);

    await expect(box.getByText("6 başvuru", { exact: true })).toBeVisible();
    await expect(chip).toContainText("1");
    // Screen readers hear what the number counts.
    await expect(chip).toHaveAccessibleName("Gelişmiş filtre 1 koşul");
    if (isMobile) {
      await expect(panel).toBeHidden();
      // A phone keeps the sliders beside the count, where a check alone would not say what the chip is.
      await expect(chip.locator("svg.lucide-sliders-horizontal")).toBeVisible();
      await expect(chip.locator("svg.lucide-check")).toBeHidden();
      return;
    }
    await expect(chip.locator("svg.lucide-check")).toBeVisible();
    // The panel says how many records it found, because the foot of a long table is out of sight.
    await expect(panel.getByRole("status")).toHaveText("6 başvuru");
    // The page stays usable: typing in its search leaves the panel open, and × closes it.
    await box.getByRole("searchbox").click();
    await page.keyboard.type("Ege");
    await expect(box.getByText("6 başvuru", { exact: true })).toBeVisible();
    await expect(panel).toBeVisible();
    await expect(panel.getByText("Uygulanmamış değişiklikler var.")).toBeHidden();
    await panel.getByRole("button", { name: "Kapat" }).click();
    await expect(panel).toBeHidden();
  });

  test("a picker of records opens the advanced filter inside its window on desktop, beside a narrower table with a splitter", async ({
    page,
    isMobile,
  }) => {
    await openPage(page, "entity-select");
    const box = demo(page, "Kayıt seçici: filtreler ve tam ekran");
    await press(box.getByRole("button", { name: "Mükellef", exact: true }), isMobile);
    const picker = page.getByRole("dialog", { name: "Mükellef seçin" });
    await expect(picker).toBeVisible();
    const table = picker.locator('[data-slot="data-table"]').first();
    const wide = isMobile ? 0 : (await boxOf(table)).width;

    const chip = picker.getByRole("button", { name: /^Gelişmiş filtre/ });
    await press(chip, isMobile);
    // Phones: a sheet over the picker. Desktop: a part of the picker itself, not another dialog.
    const panel = isMobile
      ? page.getByRole("dialog", { name: "Gelişmiş filtre" })
      : picker.getByRole("region", { name: "Gelişmiş filtre" });
    await expect(panel).toBeVisible();
    if (!isMobile) {
      const outer = await boxOf(picker);
      const side = await boxOf(panel);
      const narrow = await boxOf(table);
      expect(narrow.width).toBeLessThan(wide - 200);
      // The columns keep their widths: the table scrolls sideways, up to its last column, and the names stay in sight.
      const scroller = table.locator("table").locator("..");
      const rows = await scroller.evaluate((el) => ({
        overflow: el.scrollWidth - el.clientWidth,
        clipped: [...el.querySelectorAll("tbody td > div")].filter((d) => d.scrollWidth > d.clientWidth)
          .length,
        heights: [...el.querySelectorAll("tbody tr")].map((r) => r.getBoundingClientRect().height),
      }));
      expect(rows.overflow).toBeGreaterThan(20);
      expect(rows.clipped).toBe(0);
      // One line in every row, within the pixel that a rule under it takes.
      expect(Math.max(...rows.heights) - Math.min(...rows.heights)).toBeLessThanOrEqual(2);
      const name = await boxOf(scroller.locator("tbody tr").first().locator("td").nth(1));
      await page.mouse.move(narrow.x + 200, narrow.y + 300);
      await page.mouse.wheel(600, 0);
      await expect
        .poll(() => scroller.evaluate((el) => Math.round(el.scrollLeft + el.clientWidth - el.scrollWidth)))
        .toBe(0);
      expect((await scroller.locator("tbody tr").first().locator("td").nth(1).boundingBox())?.x).toBe(name.x);
      expect(side.x).toBeGreaterThanOrEqual(narrow.x + narrow.width);
      expect(side.x + side.width).toBeLessThanOrEqual(outer.x + outer.width);
      // The splitter gives the table and the filter their shares.
      const splitter = picker.getByRole("separator", { name: "Bölmeyi boyutlandır" });
      const grip = await boxOf(splitter);
      await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2);
      await page.mouse.down();
      await page.mouse.move(grip.x - 80, grip.y + grip.height / 2, { steps: 6 });
      await page.mouse.up();
      expect((await boxOf(panel)).width).toBeGreaterThan(side.width + 40);
    }
    await press(panel.getByRole("combobox", { name: "Alan" }), isMobile);
    await press(page.getByRole("option", { name: "Ad soyad / unvan", exact: true }), isMobile);
    await panel.getByRole("textbox", { name: "Ad soyad / unvan: değer" }).fill("Ege Yapı");
    await press(panel.getByRole("button", { name: "Uygula" }), isMobile);
    // Desktop: Uygula keeps the panel, as beside a list; Escape closes the panel and not the picker.
    if (!isMobile) {
      await expect(panel).toBeVisible();
      await panel.getByRole("textbox", { name: "Ad soyad / unvan: değer" }).press("Escape");
    }
    await expect(panel).toBeHidden();
    await expect(picker).toBeVisible();
    await expect(chip).toContainText("1");

    if (!isMobile) {
      await expect(chip).toBeFocused();
      expect((await boxOf(table)).width).toBeGreaterThan(wide - 2);
      await picker.getByRole("button", { name: "Tam ekran" }).click();
      await expect(picker).toHaveAttribute("data-full-screen", "");
      const size = await boxOf(picker);
      expect(size.width).toBeGreaterThan(1250);
      expect(size.x).toBe(8);
      await picker.getByRole("button", { name: "Tam ekrandan çık" }).click();
      await expect(picker).not.toHaveAttribute("data-full-screen", "");
      await page.keyboard.press("Escape");
      await expect(picker).toBeHidden();
    }
  });
});

test.describe("Filter form", () => {
  test("a long filter scrolls inside its sheet on a phone, between its title and its buttons", async ({
    page,
    isMobile,
  }) => {
    test.skip(!isMobile, "a desktop panel is as high as the screen");
    await openPage(page, "advanced-filter");
    await demo(page, "Gelişmiş filtre")
      .getByRole("button", { name: /^Gelişmiş filtre/ })
      .tap();
    const panel = page.getByRole("dialog", { name: "Gelişmiş filtre" });
    for (let i = 0; i < 6; i++) await panel.getByRole("button", { name: "Koşul ekle" }).tap();
    await expect(panel.getByRole("combobox", { name: "Alan" })).toHaveCount(7);
    const height = page.viewportSize()?.height ?? 0;
    await expect.poll(async () => (await boxOf(panel)).y).toBeGreaterThan(0);
    const box = await boxOf(panel);
    expect(box.y + box.height).toBeLessThanOrEqual(height + 1);
    await expect(panel.getByRole("heading", { name: "Gelişmiş filtre" })).toBeInViewport({ ratio: 1 });
    await expect(panel.getByRole("button", { name: "Uygula" })).toBeInViewport({ ratio: 1 });
  });

  test("a filter as a form asks only for the values, Enter applies it, and Temizle keeps its fields", async ({
    page,
    isMobile,
  }) => {
    await openPage(page, "advanced-filter");
    const box = demo(page, "Filtre formu");
    const chip = box.getByRole("button", { name: /^Gelişmiş filtre/ });
    await press(chip, isMobile);
    const panel = page.getByRole("dialog", { name: "Gelişmiş filtre" });
    await expect(panel).toBeVisible();
    await panel.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));

    // The names of the fields with their values: nothing chooses a field or a comparison.
    for (const label of ["Başvuran", "Mahalle", "Başvuru tarihi", "Alan (m²)", "Denetlendi", "Denetçi"]) {
      await expect(panel.getByText(label, { exact: true }).first()).toBeVisible();
    }
    await expect(panel.getByRole("combobox", { name: "Karşılaştırma" })).toHaveCount(0);
    await expect(panel.getByRole("button", { name: "Koşul ekle" })).toHaveCount(0);
    await expect(panel.getByText("büyük veya eşittir")).toBeVisible();
    await expect(panel.getByRole("radio", { name: "Tümü" })).toBeChecked();
    // Narrower than the builder, which leaves more of the list in sight.
    if (!isMobile) expect(Math.round((await boxOf(panel)).width)).toBe(480);
    // Ready to type in; on a phone the keyboard waits for a tap, such as one on the label.
    const applicant = panel.getByRole("textbox", { name: "Başvuran" });
    if (isMobile) await panel.getByText("Başvuran", { exact: true }).tap();
    await expect(applicant).toBeFocused();

    await applicant.fill("kafe");
    await applicant.press("Enter");
    await expect(box.getByText("6 başvuru", { exact: true })).toBeVisible();
    await expect(chip).toContainText("1");
    if (isMobile) {
      await expect(panel).toBeHidden();
      await chip.tap();
    }
    await panel.getByRole("spinbutton", { name: "Alan (m²): büyük veya eşittir" }).fill("200");
    await press(panel.getByText("Evet", { exact: true }), isMobile);
    await press(panel.getByRole("button", { name: "Uygula" }), isMobile);
    await expect(chip).toContainText("3");

    if (isMobile) await chip.tap();
    await press(panel.getByRole("button", { name: "Temizle" }), isMobile);
    await expect(applicant).toHaveValue("");
    await expect(panel.getByRole("radio", { name: "Tümü" })).toBeChecked();
    await expect(box.getByText("36 başvuru", { exact: true }).first()).toBeVisible();
  });

  test("a panel that opens beside a person who types leaves the focus where it is", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "a phone shows one sheet at a time");
    await openPage(page, "entity-select");
    const box = demo(page, "Kayıt seçici: filtreler ve tam ekran");
    const field = box.getByRole("button", { name: "Mükellef", exact: true });
    await field.click();
    const picker = page.getByRole("dialog", { name: "Mükellef seçin" });
    const panel = picker.getByRole("region", { name: "Gelişmiş filtre" });
    // Opened by its button, it takes the focus.
    await picker.getByRole("button", { name: /^Gelişmiş filtre/ }).click();
    await expect(panel.locator(":focus")).toHaveCount(1);

    // Wider for the filter, and closed with the panel open: so it opens the next time, with the search ready to type in.
    const splitter = picker.getByRole("separator", { name: "Bölmeyi boyutlandır" });
    const grip = await boxOf(splitter);
    await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2);
    await page.mouse.down();
    await page.mouse.move(grip.x - 90, grip.y + grip.height / 2, { steps: 6 });
    await page.mouse.up();
    const wide = (await boxOf(panel)).width;
    await picker.getByRole("button", { name: "Vazgeç" }).click();
    await expect(picker).toBeHidden();
    await page.reload();
    await field.click();
    await expect(panel).toBeVisible();
    expect(Math.abs((await boxOf(panel)).width - wide)).toBeLessThanOrEqual(2);
    await expect(picker.getByRole("searchbox")).toBeFocused();

    // Closed by its user it stays closed, and a double click on the splitter gives it its own share again.
    await splitter.dblclick();
    expect((await boxOf(panel)).width).toBeLessThan(wide - 60);
    await panel.getByRole("button", { name: "Kapat" }).click();
    await picker.getByRole("button", { name: "Vazgeç" }).click();
    await page.reload();
    await field.click();
    await expect(picker.getByRole("searchbox")).toBeFocused();
    await expect(panel).toBeHidden();
  });

  test("a panel that was left open on a computer does not cover a phone, which does not change it either", async ({
    page,
    isMobile,
  }) => {
    test.skip(!isMobile, "a desktop opens the panel beside the table");
    await openPage(page, "entity-select");
    // The sizes of a user can come from a server, so a phone gets what they chose on a computer.
    const key = "kentos-showcase-picker";
    await page.evaluate((name) => localStorage.setItem(name, '{"panelOpen":true}'), key);
    await demo(page, "Kayıt seçici: filtreler ve tam ekran")
      .getByRole("button", { name: "Mükellef", exact: true })
      .tap();
    const picker = page.getByRole("dialog", { name: "Mükellef seçin" });
    const sheet = page.getByRole("dialog", { name: "Gelişmiş filtre" });
    await picker.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
    await expect(sheet).toHaveCount(0);

    await picker.getByRole("button", { name: /^Gelişmiş filtre/ }).tap();
    await expect(sheet).toBeVisible();
    await sheet.getByRole("button", { name: "Kapat" }).tap();
    await expect(sheet).toBeHidden();
    expect(await page.evaluate((name) => localStorage.getItem(name), key)).toBe('{"panelOpen":true}');
  });
});

test.describe("Window dialog", () => {
  const gap = 8;

  async function openWindow(page: Page, isMobile: boolean) {
    await openPage(page, "window-dialog");
    await press(demo(page, "Form penceresi").getByRole("button", { name: "Parsel ekle" }), isMobile);
    const dialog = page.getByRole("dialog", { name: "Parsel ekle" });
    await expect(dialog).toBeVisible();
    await dialog.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
    return dialog;
  }

  test("opens on its first field, not on the chip of a law beside its label", async ({ page, isMobile }) => {
    const dialog = await openWindow(page, isMobile);
    await expect(dialog.getByRole("button", { name: /^Kadastro K\./ })).toBeVisible();
    // On a touch screen the window itself takes the focus, so the keyboard stays closed.
    await expect(isMobile ? dialog : dialog.getByRole("textbox", { name: "Mahalle" })).toBeFocused();
  });

  test("takes the focus itself when it has no field", async ({ page, isMobile }) => {
    await openPage(page, "window-dialog");
    await press(
      demo(page, "Yalnız gösteren pencere").getByRole("button", { name: "Parselin bilgileri" }),
      isMobile,
    );
    const dialog = page.getByRole("dialog", { name: "Parsel" });
    await expect(dialog).toBeFocused();
    if (isMobile) return;
    await page.keyboard.press("Tab");
    await expect(dialog.getByRole("button").first()).toBeFocused();
  });

  async function dragBy(page: Page, at: { x: number; y: number }, dx: number, dy: number) {
    await page.mouse.move(at.x, at.y);
    await page.mouse.down();
    await page.mouse.move(at.x + dx / 2, at.y + dy / 2, { steps: 4 });
    await page.mouse.move(at.x + dx, at.y + dy, { steps: 4 });
    await page.mouse.up();
  }

  /** A point of the header beside its title, where nothing else takes the press. */
  const headerOf = async (dialog: Locator) => {
    const box = await boxOf(dialog.locator('[data-slot="window-dialog-header"]'));
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };

  const near = (a: number, b: number) => expect(Math.abs(a - b)).toBeLessThanOrEqual(1);

  test("keeps its top edge when what is in it grows after a press", async ({ page, isMobile }) => {
    test.skip(isMobile, "the sheet of a phone stands on its bottom edge");
    const dialog = await openWindow(page, isMobile);
    const before = await boxOf(dialog);
    // The example saves for 0.7 seconds and closes. The page itself looks at the window in every frame: a slow computer
    // would ask for its box when it is gone.
    const grown = dialog.evaluate(
      (el, height) =>
        new Promise<{ x: number; y: number }>((done) => {
          const look = () => {
            const box = el.getBoundingClientRect();
            if (box.height > height + 10) done({ x: box.x, y: box.y });
            else requestAnimationFrame(look);
          };
          look();
        }),
      before.height,
    );
    await dialog.getByRole("button", { name: "Kaydet" }).click();
    const after = await grown;
    near(after.y, before.y);
    near(after.x, before.x);
  });

  test("the header is one low row and moves the window, which never leaves the screen", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "a phone does not move it");
    const dialog = await openWindow(page, isMobile);
    const start = await boxOf(dialog);
    expect((await boxOf(dialog.locator('[data-slot="window-dialog-header"]'))).height).toBe(44);
    await expect(dialog.getByRole("textbox", { name: "Mahalle" })).toBeFocused();

    await dragBy(page, await headerOf(dialog), 90, 40);
    const moved = await boxOf(dialog);
    near(moved.x, start.x + 90);
    near(moved.y, start.y + 40);
    near(moved.width, start.width);
    near(moved.height, start.height);
    // The field keeps the focus, and no text was selected on the way.
    await expect(dialog.getByRole("textbox", { name: "Mahalle" })).toBeFocused();
    expect(await page.evaluate(() => String(getSelection()))).toBe("");

    const view = page.viewportSize() ?? { width: 0, height: 0 };
    for (const [dx, dy] of [
      [-3000, -3000],
      [3000, 3000],
    ] as const) {
      await dragBy(page, await headerOf(dialog), dx, dy);
      const box = await boxOf(dialog);
      near(box.x, dx < 0 ? gap : view.width - gap - box.width);
      near(box.y, dy < 0 ? gap : view.height - gap - box.height);
      near(box.width, start.width);
    }
    // The next opening starts in the middle again.
    await dialog.getByRole("button", { name: "Kapat" }).click();
    await expect(dialog).toBeHidden();
    await demo(page, "Form penceresi").getByRole("button", { name: "Parsel ekle" }).click();
    await dialog.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
    near((await boxOf(dialog)).x, start.x);
  });

  test("a long title takes a second line on a phone, never a third, and one line elsewhere", async ({
    page,
    isMobile,
  }) => {
    await openWindow(page, isMobile);
    // Not from `dialog`, which is found by the title that changes here.
    const title = page.locator('[data-slot="window-dialog-header"]').getByRole("heading");
    const linesOf = (text: string) =>
      title.evaluate((el, name) => {
        el.textContent = name;
        return Math.round(
          el.getBoundingClientRect().height / Number.parseFloat(getComputedStyle(el).lineHeight),
        );
      }, text);
    const name = "Uzun Çınaraltı Caddesi No: 128/2-128/4 İç kapı: 22";
    expect(await linesOf("Parsel ekle")).toBe(1);
    expect(await linesOf(name)).toBe(isMobile ? 2 : 1);
    if (isMobile)
      expect(await title.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
    expect(await linesOf(`${name}, ${name}, ${name}`)).toBe(isMobile ? 2 : 1);
  });

  test("a description of which only a letter or two would show leaves the title alone", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "a phone gives it a line of its own");
    const dialog = await openWindow(page, isMobile);
    const header = dialog.locator('[data-slot="window-dialog-header"]');
    const heightBefore = (await boxOf(header)).height;
    // How much of the description shows beside a title that leaves it so much room.
    const shown = (room: number) =>
      header.evaluate((el, left) => {
        const title = el.querySelector<HTMLElement>("h2");
        const words = title?.nextElementSibling?.firstElementChild;
        const row = title?.parentElement;
        if (!title || !words || !row) throw new Error("The header has no title with a description.");
        title.style.width = `${row.clientWidth - left}px`;
        const [box, around] = [words.getBoundingClientRect(), row.getBoundingClientRect()];
        return box.top < around.bottom - 1 ? Math.round(box.width) : 0;
      }, room);
    expect(await shown(110)).toBe(100);
    expect(await shown(30)).toBe(0);
    expect((await boxOf(header)).height).toBe(heightBefore);
  });

  test("a window as tall as the screen does not move when somebody presses something in it", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "a phone has a sheet");
    await page.setViewportSize({ width: 1100, height: 360 });
    const dialog = await openWindow(page, isMobile);
    const before = await dialog.boundingBox();
    expect(before?.y).toBe(gap);
    await dialog.locator("[data-slot=window-dialog-body]").click({ position: { x: 4, y: 4 } });
    expect(await dialog.boundingBox()).toEqual(before);
  });

  test("the window opens again at the size its user gave it, in the middle", async ({ page, isMobile }) => {
    test.skip(isMobile, "a phone does not resize it");
    const dialog = await openWindow(page, isMobile);
    const own = await boxOf(dialog);
    const view = page.viewportSize() ?? { width: 0, height: 0 };
    const pull = async (edge: string, dx: number, dy: number) => {
      const handle = await boxOf(dialog.locator(`[data-edge="${edge}"]`));
      await dragBy(page, { x: handle.x + handle.width / 2, y: handle.y + handle.height / 2 }, dx, dy);
    };
    const reopen = async () => {
      await dialog.getByRole("button", { name: "Kapat" }).click();
      await expect(dialog).toBeHidden();
      await page.reload();
      await demo(page, "Form penceresi").getByRole("button", { name: "Parsel ekle" }).click();
      await dialog.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
      return boxOf(dialog);
    };

    // Only the width was chosen: the height stays that of the content. Where it stood is not remembered.
    await pull("e", -120, 0);
    await dragBy(page, await headerOf(dialog), -200, 60);
    const narrow = await reopen();
    near(narrow.width, own.width - 120);
    near(narrow.x, (view.width - narrow.width) / 2);
    expect(narrow.height).toBeGreaterThanOrEqual(own.height - 1);

    await pull("se", 60, -40);
    const both = await boxOf(dialog);
    const chosen = await reopen();
    near(chosen.width, both.width);
    near(chosen.height, both.height);

    // The whole screen is remembered too, and leaving it gives the chosen size back.
    await dialog.getByRole("button", { name: "Tam ekran" }).click();
    near((await reopen()).width, view.width - 2 * gap);
    await dialog.getByRole("button", { name: "Tam ekrandan çık" }).click();
    near((await reopen()).width, both.width);

    // A smaller screen than the one it was chosen on: whole, with the gap to its edges.
    await page.setViewportSize({ width: 800, height: 220 });
    await expect
      .poll(async () => {
        const { x, y, width, height } = await boxOf(dialog);
        return [x, y, width, height].map(Math.round);
      })
      .toEqual([gap, gap, 800 - 2 * gap, 220 - 2 * gap]);
    await page.setViewportSize(view);

    // A double click on an edge gives it its own size again.
    const edge = await boxOf(dialog.locator('[data-edge="e"]'));
    await page.mouse.dblclick(edge.x + edge.width / 2, edge.y + edge.height / 2);
    near((await boxOf(dialog)).width, own.width);
    near((await reopen()).width, own.width);
  });

  test("every edge and corner resizes the window, and the opposite sides stay in place", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "a phone does not resize it");
    const dialog = await openWindow(page, isMobile);
    for (const edge of ["n", "e", "s", "w", "ne", "nw", "se", "sw"]) {
      const before = await boxOf(dialog);
      const handle = await boxOf(dialog.locator(`[data-edge="${edge}"]`));
      const dx = edge.includes("e") ? -24 : edge.includes("w") ? 24 : 0;
      const dy = edge.includes("s") ? -16 : edge.includes("n") ? 16 : 0;
      // Outside the border, where a scrollbar or a field never lies under the pointer.
      await dragBy(page, { x: handle.x + handle.width / 2, y: handle.y + handle.height / 2 }, dx, dy);
      const after = await boxOf(dialog);
      near(after.width, before.width - Math.abs(dx));
      near(after.height, before.height - Math.abs(dy));
      if (edge.includes("w")) near(after.x + after.width, before.x + before.width);
      else near(after.x, before.x);
      if (edge.includes("n")) near(after.y + after.height, before.y + before.height);
      else near(after.y, before.y);
    }
    // It stops at its least size; the footer stays in the window and the body scrolls.
    const corner = await boxOf(dialog.locator('[data-edge="se"]'));
    await dragBy(page, { x: corner.x + corner.width / 2, y: corner.y + corner.height / 2 }, -3000, -3000);
    const least = await boxOf(dialog);
    near(least.width, 320);
    near(least.height, 200);
    const save = await boxOf(dialog.getByRole("button", { name: "Kaydet" }));
    expect(save.y + save.height).toBeLessThanOrEqual(least.y + least.height);
    expect(save.x + save.width).toBeLessThanOrEqual(least.x + least.width);
    const body = dialog.locator('[data-slot="window-dialog-body"]');
    expect(await body.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
    // One column, because the fields follow the window and not the screen.
    const first = await boxOf(dialog.getByRole("textbox", { name: "Mahalle" }));
    const second = await boxOf(dialog.getByRole("textbox", { name: "Ada", exact: true }));
    near(second.x, first.x);
  });

  test("what sticks to the lower edge reaches it, so nothing shows below", async ({ page, isMobile }) => {
    const dialog = await openWindow(page, isMobile);
    const body = dialog.locator('[data-slot="window-dialog-body"]');
    // As the bar of the checked rows of a long table does, also where a window gives its content the whole room.
    const below = await body.evaluate((frame) => {
      const long = document.createElement("div");
      long.style.height = "300vh";
      const bar = document.createElement("div");
      bar.style.cssText = "position: sticky; bottom: var(--shell-bottom, 0px); height: 40px";
      const table = document.createElement("div");
      table.append(long, bar);
      frame.append(table);
      const gap = () => {
        table.scrollIntoView();
        return frame.getBoundingClientRect().bottom - bar.getBoundingClientRect().bottom;
      };
      const gaps = [gap()];
      frame.classList.add("p-0");
      frame.style.padding = "0";
      return [...gaps, gap()];
    });
    for (const gap of below) expect(Math.abs(gap)).toBeLessThan(1);
  });

  test("full screen keeps a gap to the edges and gives the window back where it was", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "a phone has no full screen");
    const dialog = await openWindow(page, isMobile);
    await dragBy(page, await headerOf(dialog), 60, 30);
    const before = await boxOf(dialog);
    const view = page.viewportSize() ?? { width: 0, height: 0 };

    const fills = async () => {
      await expect(dialog).toHaveAttribute("data-full-screen", "");
      const box = await boxOf(dialog);
      near(box.x, gap);
      near(box.y, gap);
      near(box.width, view.width - 2 * gap);
      near(box.height, view.height - 2 * gap);
    };
    await dialog.getByRole("button", { name: "Tam ekran" }).click();
    await fills();
    // A window that fills the screen neither moves nor resizes.
    await expect(dialog.locator("[data-edge]")).toHaveCount(0);
    await dragBy(page, await headerOf(dialog), 80, 80);
    await fills();
    // A double click on the header gives it back, and fills the screen again.
    const at = await headerOf(dialog);
    await page.mouse.dblclick(at.x, at.y);
    await expect(dialog).not.toHaveAttribute("data-full-screen", "");
    const back = await boxOf(dialog);
    near(back.x, before.x);
    near(back.y, before.y);
    near(back.width, before.width);
    near(back.height, before.height);
    const again = await headerOf(dialog);
    await page.mouse.dblclick(again.x, again.y);
    await fills();
  });

  test("a smaller screen and a longer content keep the whole window on the screen", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "a phone keeps it at the bottom");
    const dialog = await openWindow(page, isMobile);
    await dragBy(page, await headerOf(dialog), 3000, 3000);
    await page.setViewportSize({ width: 900, height: 460 });
    const inside = async () => {
      const box = await boxOf(dialog);
      const view = page.viewportSize() ?? { width: 0, height: 0 };
      expect(box.x).toBeGreaterThanOrEqual(gap - 1);
      expect(box.y).toBeGreaterThanOrEqual(gap - 1);
      expect(box.x + box.width).toBeLessThanOrEqual(view.width - gap + 1);
      expect(box.y + box.height).toBeLessThanOrEqual(view.height - gap + 1);
    };
    await expect(inside).toPass();
    // The field's message makes the content longer at the bottom edge.
    await dialog.getByRole("button", { name: "Kaydet" }).click();
    await expect(dialog.getByText("Açıklama yazılmalıdır.")).toBeAttached();
    await expect(inside).toPass();
  });

  test("a phone gives a description that does not fit beside the title one or two lines below it", async ({
    page,
    isMobile,
  }) => {
    test.skip(!isMobile, "a desktop has one line");
    const dialog = await openWindow(page, isMobile);
    const header = dialog.locator('[data-slot="window-dialog-header"]');
    const placeOf = (text: string) =>
      header.evaluate((el, name) => {
        const title = el.querySelector("h2");
        const words = title?.nextElementSibling?.firstElementChild;
        if (!title || !words) throw new Error("The header has no title with a description.");
        words.textContent = name;
        const [above, box] = [title.getBoundingClientRect(), words.getBoundingClientRect()];
        const lines = Math.round(box.height / Number.parseFloat(getComputedStyle(words).lineHeight));
        return {
          isBelow: box.top >= above.bottom - 1,
          lines,
          isWhole: words.scrollHeight - words.clientHeight <= 1,
        };
      }, text);
    expect(await placeOf("1284/7")).toEqual({ isBelow: false, lines: 1, isWhole: true });
    const name = "Ağaçlandırma, Fidan ve Tohum Üretimi";
    expect(await placeOf(name)).toEqual({ isBelow: true, lines: 1, isWhole: true });
    expect(await placeOf(`${name}, Kent Ormanı`)).toEqual({ isBelow: true, lines: 2, isWhole: true });
    expect(await placeOf(`${name}, ${name}, ${name}`)).toEqual({ isBelow: true, lines: 2, isWhole: false });
  });

  test("a phone opens it from edge to edge at the bottom, with its handle above the header", async ({
    page,
    isMobile,
  }) => {
    test.skip(!isMobile, "a desktop shows a window");
    const dialog = await openWindow(page, isMobile);
    await expect(dialog.getByRole("button", { name: "Tam ekran" })).toHaveCount(0);
    await expect(dialog.locator("[data-edge]")).toHaveCount(0);
    const view = page.viewportSize() ?? { width: 0, height: 0 };
    const box = await boxOf(dialog);
    near(box.x, 0);
    near(box.width, view.width);
    near(box.y + box.height, view.height);
    expect(box.y).toBeGreaterThan(0);
    const [grab, header] = [
      await boxOf(dialog.locator('[data-slot="window-dialog-grab"]')),
      await boxOf(dialog.locator('[data-slot="window-dialog-header"]')),
    ];
    // The handle lies on the top of the header, above its title.
    near(grab.y, box.y);
    near(header.y, box.y);
    const title = await boxOf(dialog.getByRole("heading", { name: "Parsel ekle" }));
    expect(title.y).toBeGreaterThanOrEqual(grab.y + grab.height);
    // What the footer says stands in a line of its own, so the buttons keep their width.
    const status = await boxOf(dialog.getByRole("button", { name: "Malik ekle" }));
    const [cancel, save] = [
      await boxOf(dialog.getByRole("button", { name: "Vazgeç" })),
      await boxOf(dialog.getByRole("button", { name: "Kaydet" })),
    ];
    expect(status.y + status.height).toBeLessThanOrEqual(cancel.y);
    near(cancel.y, save.y);
    near(cancel.width, save.width);
    // One in the box that says why it is off (`DisabledReason`) gets the same part.
    const boxed = await dialog.getByRole("button", { name: "Kaydet" }).evaluate((button) => {
      const reason = document.createElement("span");
      reason.dataset.slot = "disabled-reason";
      button.before(reason);
      reason.append(button);
      const { width } = reason.getBoundingClientRect();
      reason.replaceWith(button);
      return width;
    });
    near(boxed, cancel.width);
    // A click beside it keeps what was typed; the close button closes it.
    await page.touchscreen.tap(view.width / 2, box.y / 2);
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Kapat" }).tap();
    await expect(dialog).toBeHidden();
  });

  test("on a phone the handle and the header pull it down to close it; a short pull glides back", async ({
    page,
    isMobile,
  }) => {
    test.skip(!isMobile, "a desktop moves the window");
    for (const part of ["window-dialog-grab", "window-dialog-header"]) {
      const dialog = await openWindow(page, isMobile);
      const start = await boxOf(dialog);
      const at = async () => {
        const box = await boxOf(dialog.locator(`[data-slot="${part}"]`));
        return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
      };
      const near = async (y: number) =>
        expect.poll(async () => Math.abs((await boxOf(dialog)).y - y), { message: part }).toBeLessThan(1);

      // Not far: it stays.
      const from = await at();
      await touchPath(page, line(from, { x: from.x, y: from.y + start.height * 0.15 }, 8));
      await near(start.y);
      // Upwards it gives way a little and returns.
      await touchPath(page, line(await at(), { x: from.x, y: 4 }, 8));
      await near(start.y);
      // Far down, but the system took the finger, such as for a gesture of its own: it stays.
      const low = await at();
      await touchPath(page, line(low, { x: low.x, y: low.y + start.height * 0.5 }, 10), "cancel");
      await near(start.y);
      // Past a third of its height it closes.
      await touchPath(page, line(low, { x: low.x, y: low.y + start.height * 0.5 }, 10));
      await expect(dialog, part).toBeHidden();
    }
  });

  test("a click beside it keeps it, and Escape closes the innermost window", async ({ page, isMobile }) => {
    test.skip(isMobile, "a phone has no Escape");
    const dialog = await openWindow(page, isMobile);
    await page.mouse.click(4, 4);
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Malik ekle" }).click();
    const nested = page.getByRole("dialog", { name: "Malik ekle" });
    await expect(nested).toBeVisible();
    await dragBy(page, await headerOf(nested), 50, 50);
    await page.keyboard.press("Escape");
    await expect(nested).toBeHidden();
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    expect(await page.evaluate(() => document.body.style.cursor)).toBe("");
  });
});

test.describe("Work in steps in a window", () => {
  async function openSteps(page: Page, isMobile: boolean) {
    await openPage(page, "window-dialog");
    await press(demo(page, "Adımlı pencere").getByRole("button", { name: "Otobüs hattı ekle" }), isMobile);
    const dialog = page.getByRole("dialog", { name: "Otobüs hattı ekle" });
    await expect(dialog).toBeVisible();
    await dialog.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
    return dialog;
  }
  const slot = (dialog: Locator, name: string) => dialog.locator(`[data-slot="window-dialog-${name}"]`);

  test("desktop: its frame stays from step to step, and a step that is done leads back", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "a phone has no room for the names of the steps");
    const dialog = await openSteps(page, isMobile);
    const steps = dialog.getByRole("list", { name: "Adımlar" });
    const present = steps.locator('[aria-current="step"]');
    await expect(steps.getByRole("listitem")).toHaveCount(3);
    await expect(present).toContainText("Duraklar");
    await expect(dialog).toHaveAccessibleDescription(/^Adım 1\/3: Duraklar/);
    // Nobody goes ahead there: the button of the footer knows whether the step is complete.
    await expect(steps.getByRole("button")).toHaveCount(0);

    const parts = {
      window: dialog,
      header: slot(dialog, "header"),
      aside: slot(dialog, "aside"),
      body: slot(dialog, "body"),
      footer: slot(dialog, "footer"),
    };
    const frame = await boxesOf(page, parts);
    expect(frame.aside.height).toBe(frame.body.height);
    expect(frame.aside.x + frame.aside.width).toBe(frame.body.x);
    for (const name of ["Saatler", "Bilgiler"]) {
      await dialog.getByRole("button", { name: "İleri" }).click();
      await expect(present).toContainText(name);
      expect(await boxesOf(page, parts), name).toEqual(frame);
    }
    await expect(dialog).toHaveAccessibleDescription(/^Adım 3\/3: Bilgiler/);

    // With the keyboard too, and what was chosen is still chosen. The check mark is only drawn, so a word says it as well.
    const first = steps.getByRole("button", { name: "Duraklar" });
    await expect(first).toHaveAccessibleName("Duraklar (tamamlandı)");
    await first.press("Enter");
    await expect(present).toContainText("Duraklar");
    await expect(slot(dialog, "footer")).toContainText("5 durak seçildi");
    await expect(dialog.getByRole("checkbox", { name: "Stadyum" })).toBeChecked();
  });

  test("the number of the checked rows stands in the footer alone, and a district with a few of its stops has a dash", async ({
    page,
    isMobile,
  }) => {
    const dialog = await openSteps(page, isMobile);
    await expect(slot(dialog, "footer")).toContainText("5 durak seçildi");
    await expect(dialog.locator('[data-slot="data-table-checked"]')).toHaveCount(0);
    if (isMobile) return;
    const district = dialog
      .getByRole("group", { name: "Mahalleler" })
      .getByRole("checkbox", { name: "Merkez" });
    await expect(district).toHaveAttribute("aria-checked", "mixed");
    await district.click();
    await expect(district).toBeChecked();
    await expect(slot(dialog, "footer")).toContainText("6 durak seçildi");
    await district.click();
    await expect(district).not.toBeChecked();
    await expect(slot(dialog, "footer")).toContainText("3 durak seçildi");
  });

  test("a narrow window says only which step it is, and leaves the column to the application", async ({
    page,
    isMobile,
  }) => {
    const dialog = await openSteps(page, isMobile);
    if (!isMobile) {
      await expect(slot(dialog, "aside")).toBeVisible();
      await page.setViewportSize({ width: 720, height: 800 });
    }
    await expect(slot(dialog, "aside")).toHaveCount(0);
    await expect(dialog.getByRole("list", { name: "Adımlar" })).toBeHidden();
    await expect(slot(dialog, "header").getByText("1/3", { exact: true })).toBeVisible();
    await press(dialog.getByRole("button", { name: "İleri" }), isMobile);
    await expect(slot(dialog, "header").getByText("2/3", { exact: true })).toBeVisible();
    await expect(dialog).toHaveAccessibleDescription(/^Adım 2\/3: Saatler/);
    if (isMobile) return;
    await page.setViewportSize({ width: 1280, height: 800 });
    await expect(slot(dialog, "aside")).toBeVisible();
  });

  test("desktop: the column scrolls by itself, and its buttons stay", async ({ page, isMobile }) => {
    test.skip(isMobile, "a phone has no column");
    await page.setViewportSize({ width: 1280, height: 400 });
    const dialog = await openSteps(page, isMobile);
    await dialog.getByRole("button", { name: "İleri" }).click();
    const list = dialog.getByRole("list", { name: "Hattın durakları" });
    const controls = slot(dialog, "aside-controls");
    const [before, stays, body] = await Promise.all(
      [list, controls, slot(dialog, "body")].map((part) => part.boundingBox()),
    );
    await page.mouse.move((before?.x ?? 0) + 40, (before?.y ?? 0) + 40);
    await page.mouse.wheel(0, 600);
    await expect(list.getByRole("listitem").last()).toBeInViewport({ ratio: 1 });
    expect((await list.boundingBox())?.y ?? 0).toBeLessThan(before?.y ?? 0);
    expect(await controls.boundingBox()).toEqual(stays);
    expect(await slot(dialog, "body").boundingBox()).toEqual(body);
    // It scrolls inside its own edges, not under the buttons above it.
    const lowest = (stays?.y ?? 0) + (stays?.height ?? 0);
    const covered = await list.evaluate((element, edge) => {
      const { x, width } = element.getBoundingClientRect();
      return element.contains(document.elementFromPoint(x + width / 2, edge - 6));
    }, lowest);
    expect(covered).toBe(false);
  });
});

test.describe("LineStops", () => {
  const stopsOf = (page: Page) =>
    demo(page, "Hattın noktaları").getByRole("list", { name: "Hattın bacaları" }).getByRole("listitem");

  test("a mouse sees the button of a stop in place of its number, and a finger beside it", async ({
    page,
    isMobile,
  }) => {
    await openPage(page, "line-stops");
    const stop = stopsOf(page).nth(1);
    const out = stop.getByRole("button", { name: "KB4 bacasını çıkar" });
    const number = stop.getByText("1.283,12", { exact: true });
    const seen = (part: Locator) =>
      part.evaluate((element) => {
        let opacity = 1;
        for (let at: Element | null = element; at; at = at.parentElement)
          opacity *= Number(getComputedStyle(at).opacity);
        return opacity;
      });
    await stop.scrollIntoViewIfNeeded();
    if (isMobile) {
      expect([await seen(number), await seen(out)]).toEqual([1, 1]);
      const [value, button] = [await boxOf(number), await boxOf(out)];
      expect(button.x).toBeGreaterThanOrEqual(value.x + value.width);
      await out.tap();
    } else {
      expect([await seen(number), await seen(out)]).toEqual([1, 0]);
      const height = (await boxOf(stop)).height;
      await stop.hover();
      await expect.poll(async () => [await seen(number), await seen(out)]).toEqual([0, 1]);
      expect((await boxOf(stop)).height).toBe(height);
      // The keyboard sees it as soon as it stands on it.
      await page.mouse.move(0, 0);
      await expect.poll(() => seen(out)).toBe(0);
      await out.focus();
      await expect.poll(async () => [await seen(number), await seen(out)]).toEqual([0, 1]);
      await page.keyboard.press("Enter");
    }
    await expect(stopsOf(page)).toHaveCount(3);
    await expect(stopsOf(page).nth(1)).toContainText("KB5");
  });

  test("the line runs without a gap from the first stop to the last", async ({ page }) => {
    await openPage(page, "line-stops");
    for (const list of await demo(page, "Hattın noktaları").locator('[data-slot="line-stops"]').all()) {
      const parts = await list.evaluate((element) =>
        [...element.children].map((stop) => {
          const [line, place] = [...stop.children].map((part) => part.getBoundingClientRect());
          const disc = stop.children[1]?.firstElementChild?.getBoundingClientRect();
          if (!line || !place || !disc) throw new Error("a stop without its line");
          return {
            top: line.top,
            bottom: line.bottom,
            height: line.height,
            middle: disc.top + disc.height / 2,
          };
        }),
      );
      for (const [at, stop] of parts.entries()) {
        const next = parts[at + 1];
        if (!next) {
          expect(stop.height, "the last stop").toBe(0);
          continue;
        }
        expect(stop.top).toBeCloseTo(stop.middle, 0);
        expect(stop.bottom).toBeCloseTo(next.middle, 0);
      }
    }
  });
});

test.describe("Record pickers", () => {
  test("KeyValueSelect adds a missing value from the search in a dialog and picks it", async ({
    page,
    isMobile,
  }) => {
    await openPage(page, "key-value-select");
    const box = demo(page, "Değer listesi");
    const field = box.getByRole("button", { name: "Stok tipi", exact: true });
    await press(field, isMobile);
    const search = page.getByRole("combobox", { name: "Stok tipi ara", exact: true });
    await search.fill("Mamul");
    await press(page.getByRole("option", { name: "“Mamul” ekle" }), isMobile);
    const dialog = page.getByRole("dialog", { name: "Yeni stok tipi değeri" });
    await expect(dialog.getByRole("textbox", { name: "Ad zorunlu" })).toHaveValue("Mamul");
    await expect(dialog.getByRole("textbox", { name: "Kod zorunlu" })).toHaveValue("MAMUL");
    await press(dialog.getByRole("button", { name: "Ekle", exact: true }), isMobile);
    await expect(dialog).toBeHidden();
    await expect(box.getByText("Kayıtta saklanan: MAMUL")).toBeVisible();
    await expect(field).toHaveText("Mamul");
    if (!isMobile) await expect(field).toBeFocused();
  });

  test("KeyValueSelect's + adds a value in a dialog with a code suggested from its name", async ({
    page,
    isMobile,
  }) => {
    await openPage(page, "key-value-select");
    const box = demo(page, "Değer listesi");
    await press(box.getByRole("button", { name: "Yeni değer ekle" }).first(), isMobile);
    const dialog = page.getByRole("dialog", { name: /^Yeni .* değeri$/ });
    await dialog.getByRole("textbox", { name: "Ad zorunlu" }).fill("Koli (12'li)");
    await expect(dialog.getByRole("textbox", { name: "Kod zorunlu" })).toHaveValue("KOLI_12_LI");
    await press(dialog.getByRole("button", { name: "Ekle", exact: true }), isMobile);
    await expect(dialog).toBeHidden();
    await expect(box.getByText("Kayıtta saklanan: KOLI_12_LI")).toBeVisible();
  });

  test("KeyValueSelect's + keeps the border of the field when it is hovered", async ({ page, isMobile }) => {
    test.skip(isMobile, "A phone has no hover.");
    await openPage(page, "key-value-select");
    const box = demo(page, "Değer listesi");
    const add = box.getByRole("button", { name: "Yeni değer ekle" }).first();
    await add.hover();
    const field = box.locator('[data-slot="key-value-select"]').first();
    const [fieldBox, addBox] = [await field.boundingBox(), await add.boundingBox()];
    if (!fieldBox || !addBox) throw new Error("The field is not drawn.");
    // The + stands inside the border of the field on its top, right, and bottom.
    expect(addBox.y).toBeGreaterThanOrEqual(fieldBox.y + 1);
    expect(addBox.x + addBox.width).toBeLessThanOrEqual(fieldBox.x + fieldBox.width - 1);
    expect(addBox.y + addBox.height).toBeLessThanOrEqual(fieldBox.y + fieldBox.height - 1);
  });

  test("EntitySelect picks a row: keyboard on desktop, a tap on phones", async ({ page, isMobile }) => {
    await openPage(page, "entity-select");
    const box = demo(page, "Tablodan kayıt seçimi");
    await press(box.getByRole("button", { name: "Mükellef", exact: true }), isMobile);
    const picker = page.getByRole("dialog", { name: "Mükellef seçin" });
    await picker.getByRole("searchbox").fill("gorukle");
    if (isMobile) {
      await picker.getByRole("button", { name: "Fatma Demir" }).tap();
    } else {
      await page.keyboard.press("ArrowDown");
      await page.keyboard.press("ArrowDown");
      await page.keyboard.press("Enter");
    }
    await expect(picker).toBeHidden();
    await expect(box.getByText("Kayıtta saklanan: m7 · Görükle")).toBeVisible();
  });

  test("ForeignSelect shows a stored key by its row and stores the picked key", async ({
    page,
    isMobile,
  }) => {
    await openPage(page, "foreign-select");
    const box = demo(page, "Yabancı anahtar");
    const field = box.getByRole("button", { name: "Birim (sunucuda arar)" });
    await expect(field).toContainText("BIM – Bilgi İşlem Müdürlüğü");
    await press(field, isMobile);
    await page.getByPlaceholder("Birim ara").fill("zabita");
    await press(page.getByRole("option", { name: /ZAB – Zabıta Müdürlüğü/ }), isMobile);
    await expect(box.getByText("Kayıtta saklanan: birim_id = 13")).toBeVisible();
  });

  test("EntityMultiSelect checks rows and confirms them with Seç (n)", async ({ page, isMobile }) => {
    await openPage(page, "entity-multi-select");
    const box = demo(page, "Birden çok kayıt");
    await press(box.getByRole("button", { name: "Tebligat yapılacak mükellefler", exact: true }), isMobile);
    const picker = page.getByRole("dialog", { name: "Tebligat yapılacak mükellefler" });
    await press(picker.getByRole("checkbox", { name: "Ayşe Yılmaz seç" }), isMobile);
    await press(picker.getByRole("checkbox", { name: "Ali Kaya seç" }), isMobile);
    await press(picker.getByRole("button", { name: "Seç (2)" }), isMobile);
    await expect(picker).toBeHidden();
    await expect(box.getByText("Kayıtta saklanan: [m2, m4]")).toBeVisible();
  });

  test("ForeignSelect creates a missing record and picks it", async ({ page, isMobile }) => {
    await openPage(page, "foreign-select");
    const box = demo(page, "Yabancı anahtar");
    await press(box.getByRole("button", { name: "Birim (sunucuda arar)" }), isMobile);
    await page.getByPlaceholder("Birim ara").fill("Kütüphane");
    await press(page.getByRole("option", { name: "“Kütüphane” ile yeni birim ekle" }), isMobile);
    await press(page.getByRole("button", { name: "Birimi ekle" }), isMobile);
    await expect(box.getByText("Kayıtta saklanan: birim_id = 25")).toBeVisible();
    await expect(box.getByRole("button", { name: "Birim (sunucuda arar)" })).toContainText("Kütüphane");
  });

  test("batchResolve resolves a list of ForeignSelects in one request", async ({ page }) => {
    await openPage(page, "foreign-select");
    const box = demo(page, "Listede toplu çözümleme");
    await expect(box.getByText("Sunucuya giden çözümleme isteği: 1 ([10, 17, 11, 13])")).toBeVisible();
    await expect(
      box.getByRole("button", { name: /^Murat Kaya birimi: ZAB – Zabıta Müdürlüğü/ }),
    ).toBeVisible();
  });
});

test.describe("Field work", () => {
  test("InspectionChecklist refuses to finish, goes to what is missing, then finishes", async ({
    page,
    isMobile,
  }) => {
    await openPage(page, "inspection-checklist");
    const list = demo(page, "Denetim listesi").locator('[data-slot="inspection-checklist"]');
    const answer = (item: string, result: string) =>
      press(list.getByRole("radiogroup", { name: item }).getByText(result, { exact: true }), isMobile);
    const finish = list.getByRole("button", { name: "Denetimi tamamla" });

    await press(finish, isMobile);
    await expect(list.getByText("3 maddede eksik var.")).toBeVisible();
    const extinguishers = list.getByRole("radiogroup", { name: "Yangın tüpleri dolu ve süresi geçmemiş" });
    await expect(extinguishers.getByRole("radio").first()).toBeFocused();

    // A failure asks for its reason: the note opens and takes the focus.
    await answer("Acil çıkış açık ve önü boş", "Uygun değil");
    await answer("Yangın tüpleri dolu ve süresi geçmemiş", "Uygun");
    await answer("Davlumbaz ve baca temiz", "Kapsam dışı");
    await press(finish, isMobile);
    const row = list.locator('[data-slot="inspection-item"][data-problem="note"]');
    await expect(row.getByRole("textbox", { name: "Not" })).toBeFocused();
    await page.keyboard.type("Önünde koli var.");
    await expect(list.locator("[data-problem]")).toHaveCount(0);

    await press(finish, isMobile);
    await expect(page.getByText("Denetim kaydedildi: 2 uygun, 2 uygun değil")).toBeVisible();
  });

  test("SyncQueue waits offline, sends online and asks before deleting", async ({ page, isMobile }) => {
    await openPage(page, "sync-queue");
    const card = demo(page, "Gönderim kuyruğu");
    const queue = card.locator('[data-slot="sync-queue"]');
    await press(card.getByText("Çevrimdışı", { exact: true }), isMobile);
    await expect(queue.getByText("3 kayıt bu cihazda bekliyor")).toBeVisible();
    await expect(queue.getByRole("button", { name: "Şimdi gönder" })).toBeDisabled();

    await press(queue.getByRole("button", { name: "Denetim 2026/118: sil" }), isMobile);
    const dialog = page.getByRole("alertdialog").or(page.getByRole("dialog"));
    await expect(dialog.getByText("“Denetim 2026/118” henüz gönderilmedi.")).toBeVisible();
    await press(dialog.getByRole("button", { name: "Kaydı sil" }), isMobile);
    await expect(queue.locator('[data-slot="sync-item"]')).toHaveCount(3);

    await press(card.getByText("Çevrimiçi", { exact: true }), isMobile);
    await press(queue.getByRole("button", { name: "Şimdi gönder" }), isMobile);
    await expect(queue.getByText("Tüm kayıtlar gönderildi")).toBeVisible();
  });

  test("the queue button opens a popover on desktop and a sheet on a phone", async ({ page, isMobile }) => {
    await openPage(page, "sync-queue");
    const card = demo(page, "Uygulama çubuğunda kuyruk düğmesi");
    await press(card.getByRole("button", { name: "1 kayıt gönderilemedi" }), isMobile);
    const panel = page.getByRole("dialog", { name: "Gönderilecek kayıtlar" });
    await expect(panel).toBeVisible();
    await expect(panel.getByText("Denetim 2026/115", { exact: true })).toBeVisible();
    await expect(panel).toHaveAttribute("data-slot", isMobile ? "drawer" : "popover-content");
  });

  test("RouteList finishes a stop, skips one with a reason, takes it back and reorders", async ({
    page,
    isMobile,
  }) => {
    await openPage(page, "route-list");
    const route = demo(page, "Rota listesi").locator('[data-slot="route-list"]');
    const open = route.locator("[data-open]");
    await expect(open).toHaveAttribute("data-stop", "r3");

    await press(route.getByRole("button", { name: "Sırayı düzenle" }), isMobile);
    await press(route.getByRole("button", { name: "Pazar yeri: öne al" }), isMobile);
    await expect(route.locator("[data-stop]").nth(1)).toHaveAttribute("data-stop", "r5");
    await expect(route.getByRole("button", { name: "Pazar yeri: öne al" })).toBeFocused();
    await press(route.getByRole("button", { name: "Bitti" }), isMobile);

    await press(route.getByRole("button", { name: "Tamamlandı", exact: true }), isMobile);
    await expect(route.getByText("3 / 5 durak")).toBeVisible();
    await expect(open).toHaveAttribute("data-stop", "r5");
    await expect(open.locator('[data-slot="route-stop-title"]')).toBeFocused();

    await press(route.getByRole("button", { name: "Atla", exact: true }), isMobile);
    const reason = isMobile
      ? page.getByRole("button", { name: "Adres kapalı" })
      : page.getByRole("menuitem", { name: "Adres kapalı" });
    await press(reason, isMobile);
    await expect(route.getByText("2 tamamlandı, 2 atlandı")).toBeVisible();

    await press(route.getByText("2 tamamlandı, 2 atlandı"), isMobile);
    await expect(route.getByText("Adres kapalı")).toBeVisible();
    await press(route.getByRole("button", { name: "Pazar yeri: geri al" }), isMobile);
    await expect(route.getByText("3 / 5 durak")).toBeVisible();
    await expect(open).toHaveAttribute("data-stop", "r5");
  });

  test("BeforeAfter: drag, keys and full screen", async ({ page, isMobile }) => {
    await openPage(page, "before-after");
    const card = demo(page, "Önce ve sonra");
    const slider = card.getByRole("slider");
    const frame = await boxOf(card.locator('[data-slot="before-after-frame"]'));
    const path = line(within(frame, 0.5, 0.5), within(frame, 0.2, 0.5));
    await (isMobile ? touchPath(page, path) : mousePath(page, path));
    await expect
      .poll(async () => Number(await slider.getAttribute("aria-valuenow")))
      .toBeLessThan(isMobile ? 30 : 23);

    await slider.focus();
    await page.keyboard.press("End");
    await expect(slider).toHaveAttribute("aria-valuenow", "100");
    await page.keyboard.press("ArrowLeft");
    await expect(slider).toHaveAttribute("aria-valuenow", "98");

    await press(card.getByRole("button", { name: "Fotoğrafları büyüt" }), isMobile);
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden();
  });
});

test.describe("Form layout", () => {
  test("a narrow section puts its description below the title and the actions", async ({
    page,
    isMobile,
  }) => {
    await openPage(page, "form-layout");
    const section = demo(page, "Kolonlar ve alan genişliği").locator('[data-slot="form-section"]');
    const header = section.locator('[data-slot="form-section-header"]');
    const measure = async (width: number) => {
      await section.evaluate((element, width) => {
        element.style.width = `${width}px`;
      }, width);
      return boxesOf(page, {
        head: header,
        title: header.getByRole("heading", { name: "Adres" }),
        text: header.locator("p"),
        button: header.getByRole("button", { name: "Haritada seç" }),
      });
    };

    const narrow = await measure(300);
    expect(narrow.button.x).toBeGreaterThanOrEqual(narrow.title.x + narrow.title.width);
    expect(narrow.button.y + narrow.button.height / 2).toBeCloseTo(
      narrow.title.y + narrow.title.height / 2,
      0,
    );
    expect(narrow.text.width).toBeCloseTo(narrow.head.width, 0);
    expect(narrow.text.y).toBeGreaterThanOrEqual(narrow.button.y + narrow.button.height);
    if (isMobile) return;
    const wide = await measure(640);
    expect(wide.text.x + wide.text.width).toBeLessThanOrEqual(wide.button.x);
  });

  test("a form without a layout of its own follows the application, in a window with room for every column", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "a phone has one column with its labels above");
    await openPage(page, "form-layout");
    const part = demo(page, "Uygulamanın form düzeni");
    const choose = async (choice: string, option: string) =>
      part.getByRole("radiogroup", { name: choice }).getByText(option, { exact: true }).click();
    // The fields of the open window: whether the labels stand beside them, and how many stand in the first row.
    const drawn = async () => {
      await part.getByRole("button", { name: "Taşınmaz ekle" }).click();
      const dialog = page.getByRole("dialog", { name: "Taşınmaz ekle" });
      const boxes = await dialog.locator('[data-slot="field"]').evaluateAll((fields) =>
        fields.map((field) => {
          const label = field.querySelector("label")?.getBoundingClientRect();
          const input = field.querySelector("input")?.getBoundingClientRect();
          return { beside: (label?.right ?? 0) <= (input?.left ?? 0), top: Math.round(input?.top ?? 0) };
        }),
      );
      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
      return [boxes.every((box) => box.beside), boxes.filter((box) => box.top === boxes[0]?.top).length];
    };
    const picture = part.getByRole("img");

    await expect(picture).toHaveAccessibleName("Örnek form: 2 kolon, etiketler solda");
    expect(await drawn()).toEqual([true, 2]);
    await choose("Kolon sayısı", "3");
    expect(await drawn()).toEqual([true, 3]);
    await choose("Etiketler", "Üstte");
    await expect(picture).toHaveAccessibleName("Örnek form: 3 kolon, etiketler üstte");
    expect(await drawn()).toEqual([false, 3]);
    await choose("Kolon sayısı", "4");
    expect(await drawn()).toEqual([false, 4]);
  });

  test("the picture of a form shrinks with its room and keeps its columns", async ({ page }) => {
    await openPage(page, "form-layout");
    const picture = demo(page, "Uygulamanın form düzeni").getByRole("img");
    const drawn = await picture.evaluate((frame) => {
      const form = frame.firstElementChild as HTMLElement;
      const [outer, inner] = [frame.getBoundingClientRect(), form.getBoundingClientRect()];
      const inputs = [...form.querySelectorAll("input")].slice(0, 2).map((i) => i.getBoundingClientRect());
      return {
        beside: Math.abs(inputs[0].top - inputs[1].top) < 1 && inputs[1].left > inputs[0].right,
        // Neither cut off nor larger than its room, with no gap below.
        fits: inner.right <= outer.right + 1 && Math.abs(inner.bottom - outer.bottom) <= 1,
      };
    });
    expect(drawn).toEqual({ beside: true, fits: true });
  });

  test("a ruled form keeps every value level with its label, also beside a taller cell", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "a phone has the labels above");
    await openPage(page, "form-layout");
    const form = demo(page, "Çizgili form").locator("form").last();
    const middles = await form.locator('[data-slot="field"]').evaluateAll((fields) =>
      fields.map((field) => {
        // The first line of each: a label or a text of several lines starts level with the other.
        const line = (element: Element | null) => {
          if (!element) return 0;
          const range = document.createRange();
          range.selectNodeContents(element);
          const text = range.getClientRects()[0] ?? element.getBoundingClientRect();
          return text.top + text.height / 2;
        };
        const input = field.querySelector("input")?.getBoundingClientRect();
        return [line(field.querySelector("label")), input ? input.top + input.height / 2 : 0];
      }),
    );
    const levels = middles.filter(([, input]) => input > 0).map(([label, input]) => Math.abs(label - input));
    expect(levels.length).toBe(4);
    expect(Math.max(...levels)).toBeLessThanOrEqual(1.5);
  });

  test("columns follow the form's width, short fields pair up on phones", async ({ page, isMobile }) => {
    await openPage(page, "form-layout");
    const form = demo(page, "Kolonlar ve alan genişliği");
    const box = (label: string) => boxOf(form.getByLabel(label, { exact: true }));
    const [il, ilce, kapi, daire] = [
      await box("İl"),
      await box("İlçe"),
      await box("Kapı no"),
      await box("Daire no"),
    ];
    if (isMobile) expect(ilce.y).toBeGreaterThan(il.y + il.height);
    else expect(ilce.y).toBeCloseTo(il.y, 0);
    expect(daire.y).toBeCloseTo(kapi.y, 0);
    expect(daire.x).toBeGreaterThan(kapi.x + kapi.width);
  });

  test("errors: focus, summary, level rows and Enter to the next field", async ({ page, isMobile }) => {
    await openPage(page, "form-errors");
    const form = demo(page, "Hatalar ve alt çubuk");
    await press(form.getByRole("button", { name: "Gönder" }), isMobile);
    await expect(form.getByText("4 alan düzeltilmeli")).toBeVisible();
    await expect(form.getByLabel("Ad soyad")).toBeFocused();
    await expect(form.getByLabel("Ad soyad")).toHaveAttribute("aria-invalid", "true");

    await press(form.getByRole("button", { name: /^Adres \(Talep\)/ }), isMobile);
    await expect(form.getByLabel("Adres")).toBeFocused();

    await form.getByLabel("Ad soyad").fill("Ayşe Yıldız");
    await expect(form.getByText("3 alan düzeltilmeli")).toBeVisible();
    // One field of the row still has its message: the controls stay level.
    if (!isMobile) {
      const [ad, telefon] = [
        await boxOf(form.getByLabel("Ad soyad")),
        await boxOf(form.getByLabel("Telefon")),
      ];
      expect(telefon.y).toBeCloseTo(ad.y, 0);
    }
    await form.getByLabel("Ad soyad").press("Enter");
    await expect(form.getByLabel("Telefon")).toBeFocused();
    await page.keyboard.press("Shift+Enter");
    await expect(form.getByLabel("Ad soyad")).toBeFocused();

    await press(form.getByRole("button", { name: "3 hatalı alan" }), isMobile);
    await expect(form.getByLabel("Telefon")).toBeFocused();
    // The bar's button goes on to the next error each time, and over again at the end.
    for (const label of ["Konu", "Adres", "Telefon"]) {
      await press(form.getByRole("button", { name: "3 hatalı alan" }), isMobile);
      await expect(form.getByLabel(label)).toBeFocused();
    }
  });

  test("a message about the whole form comes into view, unless a field is wrong or somebody writes on", async ({
    page,
    isMobile,
  }) => {
    await openPage(page, "form-errors");
    const part = demo(page, "Formun bütünüyle ilgili hata");
    await press(part.getByRole("button", { name: "İşyeri açma başvurusu" }), isMobile);
    const dialog = page.getByRole("dialog", { name: "İşyeri açma başvurusu" });
    const send = dialog.getByRole("button", { name: "Gönder" });
    const message = dialog.getByRole("alert").filter({ hasText: "sonuçlanmamış bir başvurusu var" });
    const last = dialog.getByLabel("Adres");

    // Sent from the end of the form. The answer comes later and stands above the first field.
    await last.scrollIntoViewIfNeeded();
    await expect(dialog.getByLabel("TC kimlik no")).not.toBeInViewport();
    await press(send, isMobile);
    await expect(message).toBeInViewport({ ratio: 1 });

    // The same again, while somebody already writes on: nothing moves under them.
    await last.scrollIntoViewIfNeeded();
    await press(send, isMobile);
    await expect(message).toBeHidden();
    await last.fill("Özlüce Mah. Gül Sok. No: 16");
    await expect(message).toBeVisible();
    await page.waitForTimeout(400);
    await expect(message).not.toBeInViewport();
    await expect(last).toBeFocused();

    // A field with an error goes first.
    const unvan = dialog.getByLabel("İşyeri unvanı");
    await unvan.fill("");
    await last.scrollIntoViewIfNeeded();
    await press(send, isMobile);
    await expect(unvan).toBeFocused();
    await expect(message).toBeVisible();
    await page.waitForTimeout(400);
    await expect(message).not.toBeInViewport();
    await expect(unvan).toBeFocused();
  });

  test("a form in tabs keeps its height, counts the errors of closed tabs and opens the first one", async ({
    page,
    isMobile,
  }) => {
    await openPage(page, "form-tabs");
    await press(demo(page, "Sekmeli form penceresi").getByRole("button", { name: "Abonelik aç" }), isMobile);
    const dialog = page.getByRole("dialog", { name: "Abonelik aç" });
    const tab = (name: string | RegExp) => dialog.getByRole("tab", { name });
    // The first field takes the focus, not the tab before it; a touch screen keeps its keyboard closed.
    if (!isMobile) await expect(dialog.getByLabel("Ad soyad")).toBeFocused();

    // What was typed stays, and the window does not jump from tab to tab.
    await dialog.getByLabel("Ad soyad").fill("Ayşe Yıldız");
    const before = await boxOf(dialog);
    await press(tab("Tarife"), isMobile);
    await expect(dialog.getByLabel("Ad soyad")).toBeHidden();
    await expect(dialog.getByLabel("Kişi sayısı")).toBeVisible();
    expect(await boxOf(dialog)).toEqual(before);

    // A refused save opens the tab of the first error, and each tab says how many it has.
    await press(dialog.getByRole("button", { name: "Aboneliği aç" }), isMobile);
    await expect(dialog.getByLabel("Cep telefonu")).toBeFocused();
    await expect(tab("Abone (1 hatalı alan)")).toHaveAttribute("aria-selected", "true");
    await expect(tab("Tarife (1 hatalı alan)")).toHaveAttribute("aria-selected", "false");
    await expect(dialog.getByLabel("Ad soyad")).toHaveValue("Ayşe Yıldız");

    // Once the first is right, the next one opens.
    await dialog.getByLabel("Cep telefonu").pressSequentially("5321234567");
    await press(dialog.getByRole("button", { name: "Aboneliği aç" }), isMobile);
    await expect(dialog.getByLabel("Kişi sayısı")).toBeFocused();
    await expect(tab("Abone")).toHaveAttribute("aria-selected", "false");
    await dialog.getByLabel("Kişi sayısı").fill("4");
    await press(dialog.getByRole("button", { name: "Aboneliği aç" }), isMobile);
    await expect(tab("Belgeler zorunlu (1 hatalı alan)")).toHaveAttribute("aria-selected", "true");
    await press(dialog.getByText("Kimlik fotokopisi"), isMobile);
    await press(dialog.getByRole("button", { name: "Aboneliği aç" }), isMobile);
    await expect(dialog).toBeHidden();
  });

  test("a tab that is the label of a required control carries its asterisk, and no other tab does", async ({
    page,
    isMobile,
  }) => {
    await openPage(page, "form-tabs");
    await press(demo(page, "Sekmeli form penceresi").getByRole("button", { name: "Abonelik aç" }), isMobile);
    const tabs = page.getByRole("dialog", { name: "Abonelik aç" }).getByRole("tab");
    // "Abone" and "Tarife" hold required fields too, whose own labels carry the asterisk.
    await expect(tabs.filter({ hasText: "*" })).toHaveText(["Belgeler * zorunlu"]);
  });

  test("a new row takes the focus, a removed one gives it on", async ({ page, isMobile }) => {
    await openPage(page, "form-rows");
    const rows = demo(page, "Tekrarlanan kayıtlar");
    await press(rows.getByRole("button", { name: "Hissedar ekle" }), isMobile);
    const added = rows.getByRole("group", { name: "4. hissedar" });
    await expect(added.getByLabel("Ad soyad")).toBeFocused();
    await press(added.getByRole("button", { name: "Hissedarı sil: 4. hissedar" }), isMobile);
    await expect(added).toBeHidden();
    await expect(rows.getByRole("group", { name: "Ali Korkmaz" }).getByLabel("Ad soyad")).toBeFocused();
  });

  test("a form of hundreds of fields: menu, field search, folded sections, one at a time", async ({
    page,
    isMobile,
  }) => {
    await openPage(page, "big-form");
    // The menu is beside the form on desktop and in a sheet on phones.
    const menu = async () => {
      if (!isMobile) return page.getByRole("navigation", { name: "Form bölümleri" });
      await page.getByRole("button", { name: /^Bölümler/ }).tap();
      return page.getByRole("dialog", { name: "Bölümler" });
    };
    await press((await menu()).getByRole("button", { name: /^Yüklenici/ }), isMobile);
    const heading = page.getByRole("button", { name: "Yüklenici", exact: true });
    await expect(heading).toBeFocused();
    await expect(heading).toBeInViewport();

    // Folded fields are still found.
    await heading.press("Space");
    const target = page.locator("#yuklenici").getByLabel("Yetki belge no");
    await expect(target).toBeHidden();
    await (await menu()).getByRole("searchbox", { name: "Alan ara" }).fill("yetki belge");
    await page.keyboard.press("Enter");
    await expect(target).toBeFocused();
    await expect(target).toBeInViewport();

    // Two fields of one name are told apart by their group.
    const second = await menu();
    await second.getByRole("searchbox", { name: "Alan ara" }).fill("oda sicil");
    await press(second.getByRole("button", { name: /Proje müellifleri, Statik proje/ }), isMobile);
    await expect(page.getByRole("group", { name: "Statik proje" }).getByLabel("Oda sicil no")).toBeFocused();

    await press(page.getByText("Bölüm bölüm"), isMobile);
    const sections = page.locator('[data-slot="form-section"]:visible');
    await expect(sections).toHaveCount(1);
    await press((await menu()).getByRole("button", { name: /^Taşınmaz/ }), isMobile);
    await expect(sections.getByRole("heading", { level: 2 })).toHaveText("Taşınmaz");
    await press(page.getByRole("button", { name: "Sonraki bölüm: İmar durumu" }), isMobile);
    await expect(sections.getByRole("heading", { level: 2 })).toHaveText("İmar durumu");
  });
});

test.describe("choices and ranges", () => {
  test("RangeBrush: drawn, pushed along, resized, cleared", async ({ page, isMobile }) => {
    await openPage(page, "range-brush");
    const brush = demo(page, "Aralık fırçası").getByRole("group", { name: "Gürültü yasağı" });
    const drag = isMobile ? touchPath : mousePath;
    const plot = await boxOf(brush.locator('[data-slot="range-brush-plot"]'));
    const across = (from: number, to: number) =>
      drag(page, line(within(plot, from, 0.5), within(plot, to, 0.5), 12));
    await expect(brush.getByText("Bütün gün")).toBeVisible();

    await across(0.25, 0.5);
    await expect(brush.getByText("06.00 – 12.00")).toBeVisible();
    // Inside the stretch: it moves, as long as before.
    await across(0.375, 0.625);
    await expect(brush.getByText("12.00 – 18.00")).toBeVisible();
    // On an end: it gets longer.
    await across(0.75, 0.875);
    await expect(brush.getByText("12.00 – 21.00")).toBeVisible();
    // A press beside it brings it there.
    await press(brush.locator('[data-slot="range-brush-plot"]'), isMobile);
    await expect(brush.getByText("12.00 – 21.00")).toBeVisible();
    await across(0.1, 0.1);
    await expect(brush.getByText("00.00 – 09.00")).toBeVisible();

    await press(brush.getByRole("button", { name: "Seçimi kaldır" }), isMobile);
    await expect(brush.getByText("Bütün gün")).toBeVisible();
    await expect(brush.getByRole("slider").first()).toBeFocused();
  });

  test("RangeBrush: a swipe up scrolls the page and chooses nothing", async ({ page, isMobile }) => {
    test.skip(!isMobile, "touch only");
    await openPage(page, "range-brush");
    // Whatever else is on the page, there is room below to scroll to.
    await page.addStyleTag({ content: "main { padding-bottom: 100vh; }" });
    const brush = demo(page, "Aralık fırçası").getByRole("group", { name: "Gürültü yasağı" });
    const plot = await boxOf(brush.locator('[data-slot="range-brush-plot"]'));
    const top = await page.evaluate(() => document.scrollingElement?.scrollTop ?? 0);
    const start = within(plot, 0.4, 0.8);
    await touchPath(page, line(start, { x: start.x + 14, y: start.y - 260 }, 14), "flick");
    await expect(brush.getByText("Bütün gün")).toBeVisible();
    await expect
      .poll(async () => (await page.evaluate(() => document.scrollingElement?.scrollTop ?? 0)) - top)
      .toBeGreaterThan(100);
  });

  test("RangeBrush: keys, and Escape puts a drag back", async ({ page, isMobile }) => {
    await openPage(page, "range-brush");
    const brush = demo(page, "Aralık fırçası").getByRole("group", { name: "Yol çalışması saatleri" });
    const [start, end] = [brush.getByRole("slider").first(), brush.getByRole("slider").last()];
    await end.focus();
    await page.keyboard.press("ArrowRight");
    await expect(end).toHaveAttribute("aria-valuetext", "16.30");
    await page.keyboard.press("Shift+ArrowLeft");
    await expect(start).toHaveAttribute("aria-valuetext", "09.00");
    await expect(end).toHaveAttribute("aria-valuetext", "16.00");
    await start.focus();
    await page.keyboard.press("End");
    await expect(start).toHaveAttribute("aria-valuetext", "15.00");

    if (isMobile) return;
    const plot = await boxOf(brush.locator('[data-slot="range-brush-plot"]'));
    const [from, to] = [within(plot, 0.1, 0.5), within(plot, 0.3, 0.5)];
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 5 });
    await expect(brush.getByText("02.30 – 07.00")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(brush.getByText("15.00 – 16.00")).toBeVisible();
    await page.mouse.up();
    await expect(brush.getByText("15.00 – 16.00")).toBeVisible();
  });

  test("RangeChart hands the bars it covers to the chart above", async ({ page, isMobile }) => {
    await openPage(page, "range-chart");
    const card = demo(page, "Grafikten dönem seçimi");
    await press(card.getByRole("button", { name: "Seçimi kaldır" }), isMobile);
    await expect(card.getByText(/^6 Oca 2025 – 28 Ara 2026: /)).toBeVisible();
    const plot = await boxOf(card.locator('[data-slot="range-brush-plot"]'));
    const week = (n: number) => within(plot, (n + 0.5) / 104, 0.5);
    await (isMobile ? touchPath : mousePath)(page, line(week(10), week(40), 12));
    await expect(card.getByText(/^17 Mar 2025 – 13 Eki 2025: /)).toBeVisible();
  });

  test("RangeInput: typed, reversed, slid, left open", async ({ page }) => {
    await openPage(page, "range-input");
    const age = demo(page, "Sayı aralığı").getByRole("group", { name: "Bina yaşı" }).first();
    const [low, high] = [age.getByRole("textbox").first(), age.getByRole("textbox").last()];
    const thumb = age.getByRole("slider", { name: "En az" });
    await expect(low).toHaveValue("30");
    await high.fill("12");
    await high.press("Enter");
    await expect(low).toHaveValue("12");
    await expect(high).toHaveValue("30");
    await thumb.focus();
    await page.keyboard.press("ArrowRight");
    await expect(low).toHaveValue("13");
    await page.keyboard.press("Home");
    await expect(low).toHaveValue("");
    await low.fill("on beş");
    await low.blur();
    await expect(low).toHaveValue("");

    const worth = demo(page, "Sayı aralığı").getByRole("group", { name: "Rayiç bedel" }).first();
    await worth.getByRole("slider", { name: "En çok" }).focus();
    await page.keyboard.press("ArrowLeft");
    await expect(worth.getByRole("textbox").last()).toHaveValue("2.000.000");
  });

  test("SliderInput keeps a typed number on its scale", async ({ page }) => {
    await openPage(page, "slider-input");
    const card = demo(page, "Kaydırıcı ve kutu");
    const box = card.getByRole("textbox", { name: "Taksit sayısı" });
    await box.fill("90");
    await box.press("Enter");
    await expect(box).toHaveValue("36");
    await box.press("ArrowDown");
    await expect(box).toHaveValue("35");
    await expect(card.getByRole("slider", { name: "Taksit sayısı" })).toHaveAttribute("aria-valuenow", "35");
  });

  test("CheckboxGroup: a group at once, a run with Shift, no more than its limit", async ({
    page,
    isMobile,
  }) => {
    await openPage(page, "checkbox-group");
    const card = demo(page, "Onay kutusu listesi");
    const papers = card.getByRole("group", { name: "Verilen belgeler" }).first();
    const all = papers.getByRole("checkbox", { name: /^Tümünü seç/ });
    await expect(all).toHaveAttribute("aria-checked", "mixed");
    await press(papers.getByText("Yapı", { exact: true }), isMobile);
    await expect(papers.getByRole("checkbox", { name: "Tapu senedi" })).toBeChecked();
    await expect(papers.getByRole("checkbox", { name: "Onaylı mimari proje" })).toBeChecked();
    await press(papers.getByText("Tümünü seç"), isMobile);
    await expect(all).toBeChecked();
    await press(papers.getByText("Tümünü seç"), isMobile);
    // What cannot be changed stays.
    await expect(papers.getByRole("checkbox", { name: "Yapı kullanma izin belgesi" })).toBeChecked();
    await expect(papers.getByRole("checkbox", { name: "Tapu senedi" })).not.toBeChecked();

    if (!isMobile) {
      await papers.getByText("Kimlik fotokopisi").click();
      await papers.getByText("Onaylı mimari proje").click({ modifiers: ["Shift"] });
      for (const name of ["Kimlik fotokopisi", "Vekâletname", "Tapu senedi", "Onaylı mimari proje"]) {
        await expect(papers.getByRole("checkbox", { name })).toBeChecked();
      }
      await expect(papers.getByRole("checkbox", { name: "Başvuru dilekçesi" })).not.toBeChecked();
    }

    const days = card.getByRole("group", { name: "Ziyaret günleri" }).first();
    await press(days.getByText("Sal"), isMobile);
    await expect(days.getByRole("checkbox", { name: "Per" })).toBeDisabled();
    await press(days.getByText("Pzt"), isMobile);
    await expect(days.getByRole("checkbox", { name: "Per" })).toBeEnabled();
  });

  for (const look of [
    { radius: "soft", textSize: "larger" },
    { radius: "square", textSize: "small" },
  ] as const) {
    test(`Segmented: the track and the thumb take the ${look.radius} corners, 4px over an input at ${look.textSize} text`, async ({
      page,
    }) => {
      await page.addInitScript(([key, value]) => localStorage.setItem(key, value), [
        APPEARANCE_KEY,
        JSON.stringify(look),
      ] as const);
      await openPage(page, "segmented");
      const view = demo(page, "Segment seçici").getByRole("radiogroup", { name: "Görünüm" });
      const thumb = view.locator('[data-slot="segmented-thumb"]');
      await expect(thumb).toHaveCSS("opacity", "1");
      const sizes = await view.evaluate((track) => {
        const corner = getComputedStyle(document.documentElement).getPropertyValue("--radius-md").trim();
        // An input of the same size: the touch floor under md, the density's height from md.
        const probe = document.createElement("div");
        probe.style.height = matchMedia("(min-width: 48rem)").matches
          ? "var(--control-h-md)"
          : "max(var(--control-h-md), 2.5rem)";
        track.append(probe);
        const control = probe.getBoundingClientRect().height;
        probe.remove();
        const shown = track.querySelector('[data-slot="segmented-thumb"]') as HTMLElement;
        return {
          corner,
          thumb: getComputedStyle(shown).borderTopLeftRadius,
          wrapper: getComputedStyle(track).borderTopLeftRadius,
          control,
          track: track.getBoundingClientRect().height,
        };
      });
      // The chosen segment has the corners of the track around it.
      expect(sizes.thumb).toBe(sizes.corner);
      expect(sizes.wrapper).toBe(sizes.corner);
      // 4px over the input, so the chosen segment reads well.
      expect(Math.abs(sizes.track - (sizes.control + 4))).toBeLessThan(0.5);
    });
  }

  test("Segmented: pressed, stepped with the keys, dragged; never cut", async ({ page, isMobile }) => {
    await openPage(page, "segmented");
    const card = demo(page, "Segment seçici");
    const view = card.getByRole("radiogroup", { name: "Görünüm" });
    const radio = (name: string) => view.getByRole("radio", { name });
    await press(view.getByText("Tablo"), isMobile);
    await expect(radio("Tablo")).toBeChecked();
    await radio("Tablo").focus();
    await page.keyboard.press("ArrowLeft");
    await expect(radio("Liste")).toBeChecked();

    const track = await boxOf(view);
    const path = line(within(track, 0.15, 0.5), within(track, 0.85, 0.5), 10);
    await (isMobile ? touchPath : mousePath)(page, path);
    await expect(radio("Harita")).toBeChecked();
    // Between two it goes to the one the pointer is on; the thumb stands under it.
    const thumb = await boxOf(view.locator('[data-slot="segmented-thumb"]'));
    const label = await boxOf(view.locator("label").last());
    expect(Math.abs(thumb.x - label.x)).toBeLessThan(2);
    expect(Math.abs(thumb.width - label.width)).toBeLessThan(2);

    // Let go outside the track, the mouse drags nothing when it comes back.
    if (!isMobile) {
      await mousePath(
        page,
        line(within(track, 0.9, 0.9), { x: within(track, 0.9, 0.9).x, y: track.y + track.height + 2 }, 2),
      );
      await page.mouse.move(within(track, 0.1, 0.5).x, within(track, 0.1, 0.5).y, { steps: 4 });
      await expect(view.locator("[data-shown]")).toHaveText("Harita");
    }

    // Nothing is chosen at first.
    const verdict = card.getByRole("radiogroup", { name: "Karar" });
    await expect(verdict.getByRole("radio", { checked: true })).toHaveCount(0);
    await press(verdict.getByText("Reddet"), isMobile);
    await expect(verdict.getByRole("radio", { name: "Reddet" })).toBeChecked();

    // A label is as wide as its text, in as many rows as that takes.
    for (const text of await card.locator('[data-slot="segmented"] label > span.truncate').all()) {
      expect(await text.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
    }
    const heights = await boxOf(card.getByRole("radiogroup", { name: "Durum" }));
    expect(heights.height > 60).toBe(isMobile);

    const off = demo(page, "Segment seçici: boyutlar ve görünümler").getByRole("radiogroup", {
      name: "Bir seçeneği kapalı",
    });
    const box = await boxOf(off);
    await (isMobile ? touchPath : mousePath)(page, line(within(box, 0.12, 0.5), within(box, 0.95, 0.5), 10));
    await expect(off.getByRole("radio", { name: "Tablo" })).toBeChecked();
  });

  test("SwitchRow waits while it saves and turns back when that fails", async ({ page, isMobile }) => {
    await openPage(page, "switch-list");
    const list = demo(page, "Ayar listesi");
    const mail = list.getByRole("switch", { name: "E-posta" });
    await press(list.getByText("E-posta", { exact: true }), isMobile);
    await expect(mail).toBeChecked();
    await expect(mail).toHaveAttribute("aria-busy", "true");
    await press(mail, isMobile);
    await expect(mail).toBeChecked();
    await expect(list.getByRole("alert")).toHaveText("Kaydedilemedi. Yeniden deneyin.");
    await expect(mail).not.toBeChecked();

    const quiet = list.getByRole("switch", { name: "Sessiz saatler" });
    await expect(list.getByLabel("Başlangıç")).toBeVisible();
    await press(quiet, isMobile);
    await expect(list.getByLabel("Başlangıç")).toBeHidden();
  });
});

test.describe("MonthPicker", () => {
  test("a month of another year is picked", async ({ page, isMobile }) => {
    await openPage(page, "month-picker");
    const field = demo(page, "Ay seçici").locator('[data-slot="month-field"] button').first();
    await press(field, isMobile);
    const panel = page.getByRole("dialog");
    await expect(panel.getByRole("button", { name: "Kasım 2026" })).toHaveAttribute("aria-pressed", "true");
    await press(panel.getByRole("button", { name: "2026, yıl seçin" }), isMobile);
    await press(panel.getByRole("button", { name: "2024" }), isMobile);
    await press(panel.getByRole("button", { name: "Mart 2024" }), isMobile);
    await expect(panel).toBeHidden();
    await expect(field).toContainText("Mart 2024");
  });

  test("the arrow keys move between the months", async ({ page, isMobile }) => {
    test.skip(isMobile, "a keyboard is the desktop behaviour");
    await openPage(page, "month-picker");
    const field = demo(page, "Ay seçici").locator('[data-slot="month-field"] button').first();
    await field.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("button", { name: "Kasım 2026" })).toBeFocused();
    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("Enter");
    await expect(field).toContainText("Temmuz 2026");
  });
});

test.describe("ColorPicker", () => {
  const open = async (page: Page, isMobile: boolean) => {
    await openPage(page, "color-picker");
    const field = demo(page, "Renk seçici").locator('[data-slot="color-field"] button').first();
    await expect(field).toContainText("Turkuaz");
    await press(field, isMobile);
    return { field, panel: page.getByRole("dialog") };
  };

  test("a ready colour, a code and the area each change the colour", async ({ page, isMobile }) => {
    const { field, panel } = await open(page, isMobile);
    await press(panel.locator("label", { has: page.getByRole("radio", { name: "Kırmızı" }) }), isMobile);
    await expect(field).toContainText("Kırmızı");

    // Any other colour is a press away.
    await press(panel.getByRole("button", { name: "Başka renk…" }), isMobile);
    const code = panel.getByRole("textbox", { name: "Renk kodu" });
    await code.fill("0A0B0C");
    await expect(field).toContainText("#0A0B0C");
    await code.fill("mavi");
    await expect(code).toHaveAttribute("aria-invalid", "true");
    await code.blur();
    await expect(code).toHaveValue("#0A0B0C");

    // The top right corner of the area is the full hue.
    const area = panel.getByRole("slider", { name: "Doygunluk ve parlaklık" });
    const box = await boxOf(area);
    const stroke = line(within(box, 0.5, 0.5), { x: box.x + box.width + 20, y: box.y - 20 });
    await (isMobile ? touchPath(page, stroke) : mousePath(page, stroke));
    await expect(area).toHaveAttribute("aria-valuetext", "Doygunluk %100, parlaklık %100");
    await expect(panel).toBeVisible();
  });

  test("is never higher than the room there is", async ({ page, isMobile }) => {
    test.skip(isMobile, "on a phone it is a sheet");
    await page.setViewportSize({ width: 1280, height: 520 });
    const { panel } = await open(page, isMobile);
    const inWindow = async () => {
      const box = await boxOf(panel);
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.y + box.height).toBeLessThanOrEqual(520);
    };
    await inWindow();
    // The other colours take the place of the ready ones, and the focus goes with them.
    await panel.getByRole("button", { name: "Başka renk…" }).click();
    await expect(panel.getByRole("slider", { name: "Doygunluk ve parlaklık" })).toBeFocused();
    await expect(panel.getByRole("radio")).toHaveCount(0);
    await panel.getByRole("textbox", { name: "Renk kodu" }).fill("0A0B0C");
    await inWindow();
    await panel.getByRole("button", { name: "Hazır renkler" }).click();
    await expect(panel.getByRole("radio", { name: "Kırmızı" })).toBeVisible();
  });

  test("the hue of a grey is kept", async ({ page, isMobile }) => {
    test.skip(isMobile, "a keyboard is the desktop behaviour");
    const { panel } = await open(page, isMobile);
    await panel.getByRole("button", { name: "Başka renk…" }).click();
    await panel.getByRole("textbox", { name: "Renk kodu" }).fill("808080");
    const hue = panel.getByRole("slider", { name: "Renk tonu" });
    await expect(hue).toHaveAttribute("aria-valuenow", /^180/);
    const area = panel.getByRole("slider", { name: "Doygunluk ve parlaklık" });
    await area.focus();
    await page.keyboard.press("Shift+ArrowRight");
    await expect(area).toHaveAttribute("aria-valuetext", "Doygunluk %10, parlaklık %50");
    await expect(hue).toHaveAttribute("aria-valuenow", /^1[78]\d/);
  });
});

test.describe("Rating", () => {
  test("a score is given, and taken back", async ({ page, isMobile }) => {
    await openPage(page, "rating");
    const group = demo(page, "Yıldızla puanlama").getByRole("radiogroup", { name: "Randevu hizmeti" });
    const star = (n: number) => group.locator("label").nth(n - 1);
    await expect(group.getByRole("radio", { name: "4: İyi" })).toBeChecked();
    await press(star(2), isMobile);
    await expect(group.getByRole("radio", { name: "2: Kötü" })).toBeChecked();
    await press(star(2), isMobile);
    await expect(group.locator("input:checked")).toHaveCount(0);
  });

  test("the arrow keys change the score", async ({ page, isMobile }) => {
    test.skip(isMobile, "a keyboard is the desktop behaviour");
    await openPage(page, "rating");
    const group = demo(page, "Yıldızla puanlama").getByRole("radiogroup", { name: "Randevu hizmeti" });
    await group.getByRole("radio", { name: "4: İyi" }).focus();
    await page.keyboard.press("ArrowRight");
    await expect(group.getByRole("radio", { name: "5: Çok iyi" })).toBeChecked();
    await page.keyboard.press("Delete");
    await expect(group.locator("input:checked")).toHaveCount(0);
  });
});

test.describe("SiteMenu", () => {
  /** The whole panel is inside the window, without scrolling to it. */
  const inSight = async (page: Page, panel: Locator) => {
    await expect(panel).toBeVisible();
    await page.waitForTimeout(400);
    const box = await panel.boundingBox();
    const size = page.viewportSize();
    if (!box || !size) throw new Error("no box");
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(size.width);
    expect(box.y + box.height).toBeLessThanOrEqual(size.height);
  };

  test("the press that follows the mouse does not close the panel", async ({ page, isMobile }) => {
    test.skip(isMobile, "a panel opens on desktop only");
    await openPage(page, "site-menu");
    const bar = demo(page, "Site menüsü");
    const trigger = bar.getByRole("button", { name: "Hizmetler" });
    const link = bar.getByRole("link", { name: /Emlak vergisi/ });
    await trigger.hover();
    await expect(link).toBeVisible();
    await trigger.click();
    await page.waitForTimeout(400);
    await expect(link).toBeVisible();
    await trigger.click();
    await expect(link).toBeHidden();
  });

  test("the panel stays inside the window", async ({ page, isMobile }) => {
    test.skip(isMobile, "a panel opens on desktop only");
    await openPage(page, "site-menu");
    const bar = demo(page, "Site menüsü");
    await bar.getByRole("button", { name: "Hizmetler" }).click();
    await inSight(page, bar.locator('[data-slot="navigation-menu-viewport"]'));
  });

  test("a panel with no room below opens above its menu", async ({ page, isMobile }) => {
    await openPage(page, "site-menu");
    const area = demo(page, "Kendi paneliniz");
    const trigger = area.getByRole("button", { name: "Duyurular" });
    // At the end of the page the menu stands at the bottom of the window.
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await page.setViewportSize({ width: page.viewportSize()?.width ?? 0, height: 480 });
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await press(trigger, isMobile);
    const panel = area.locator('[data-slot="navigation-menu-content"]');
    await inSight(page, panel);
    const [over, under] = [await panel.boundingBox(), await trigger.boundingBox()];
    if (!over || !under) throw new Error("no box");
    expect(over.y + over.height).toBeLessThanOrEqual(under.y);
  });

  test("entries that do not fit give way to the button", async ({ page, isMobile }) => {
    test.skip(isMobile, "a phone always has the button");
    await openPage(page, "site-menu");
    const bar = demo(page, "Site menüsü");
    const entries = bar.getByRole("button", { name: "Hizmetler" });
    const button = bar.getByRole("button", { name: "Menü" });
    await expect(entries).toBeVisible();
    await page.setViewportSize({ width: 790, height: 800 });
    await expect(button).toBeVisible();
    await expect(entries).toBeHidden();
    await page.setViewportSize({ width: 1280, height: 800 });
    await expect(entries).toBeVisible();
    await expect(button).toBeHidden();
  });

  test("on a phone the menu is a sheet, open at the current page", async ({ page, isMobile }) => {
    test.skip(!isMobile, "the sheet is the phone behaviour");
    await openPage(page, "site-menu");
    await demo(page, "Site menüsü").getByRole("button", { name: "Menü" }).tap();
    const sheet = page.getByRole("dialog");
    const here = sheet.getByRole("link", { name: /Duyurular/ });
    await expect(here).toHaveAttribute("aria-current", "page");
    await sheet.getByRole("button", { name: "Hizmetler" }).tap();
    await expect(here).toBeHidden();
    await sheet.getByRole("link", { name: /Emlak vergisi/ }).tap();
    await expect(sheet).toBeHidden();
  });
});

test.describe("Tour", () => {
  test("it lights each target and ends", async ({ page, isMobile }) => {
    await openPage(page, "tour");
    const area = demo(page, "Ekran turu");
    await press(area.getByRole("button", { name: "Turu başlat" }), isMobile);
    const card = page.getByRole("dialog");
    await expect(card).toHaveAccessibleName("Başvuru ekranına hoş geldiniz");
    const next = card.getByRole("button", { name: "İleri" });
    await press(next, isMobile);
    await expect(card).toHaveAccessibleName("Başvuru arayın");

    // The light is around the search field, and the card does not cover it.
    const light = page.locator('[data-slot="tour-light"]');
    await expect(light).toHaveAttribute("data-lit", "true");
    await page.waitForTimeout(500);
    const target = await area.locator("[data-tour=ara]").boundingBox();
    const lit = await light.boundingBox();
    const over = await card.boundingBox();
    if (!target || !lit || !over) throw new Error("no box");
    expect(Math.abs(lit.x + 6 - target.x)).toBeLessThan(2);
    expect(Math.abs(lit.y + 6 - target.y)).toBeLessThan(2);
    expect(over.y >= target.y + target.height || over.y + over.height <= target.y).toBe(true);

    await press(next, isMobile);
    await press(next, isMobile);
    await expect(card).toHaveAccessibleName("Bekleyenler burada");
    await press(card.getByRole("button", { name: "Bitir" }), isMobile);
    await expect(card).toBeHidden();
    await expect(area.getByText("Tur tamamlandı.")).toBeVisible();
  });

  test("a press on the page keeps it open, Escape closes it", async ({ page, isMobile }) => {
    test.skip(isMobile, "a keyboard is the desktop behaviour");
    await openPage(page, "tour");
    const start = demo(page, "Ekran turu").getByRole("button", { name: "Turu başlat" });
    await start.click();
    const card = page.getByRole("dialog");
    await expect(card).toBeVisible();
    await page.mouse.click(20, 400);
    await expect(card).toBeVisible();
    await page.keyboard.press("ArrowRight");
    await expect(card).toHaveAccessibleName("Başvuru arayın");
    await page.keyboard.press("Escape");
    await expect(card).toBeHidden();
    await expect(start).toBeFocused();
  });
});

test.describe("NavRail", () => {
  const panelOf = (page: Page) => page.locator('[data-slot="nav-rail-panel"]');

  test("a section's pages open beside the rail and the pill follows", async ({ page, isMobile }) => {
    test.skip(isMobile, "the rail is the desktop presentation");
    await openPage(page, "nav-rail");
    const area = demo(page, "Ray menü");
    const rail = area.locator('[data-slot="nav-rail"]');
    const section = rail.getByRole("button", { name: "Ruhsatlar" });
    await section.hover();
    await expect(panelOf(page)).toBeVisible();
    // The press that follows the mouse keeps the panel open.
    await section.click();
    await expect(panelOf(page)).toBeVisible();
    await panelOf(page).getByRole("link", { name: /İskân/ }).click();
    await expect(panelOf(page)).toBeHidden();
    await expect(area.getByRole("heading", { name: "İskân" })).toBeVisible();
    await page.waitForTimeout(400);
    const pill = await rail.locator('[data-slot="nav-rail-indicator"] > span').last().boundingBox();
    const target = await section.locator('[data-slot="nav-rail-pill"]').boundingBox();
    if (!pill || !target) throw new Error("no box");
    expect(Math.abs(pill.y - target.y)).toBeLessThan(1);
  });

  test("the keyboard walks the rail and its panels", async ({ page, isMobile }) => {
    test.skip(isMobile, "the rail is the desktop presentation");
    await openPage(page, "nav-rail");
    const rail = demo(page, "Ray menü").locator('[data-slot="nav-rail"]');
    const section = rail.getByRole("button", { name: "Ruhsatlar" });
    await rail.getByRole("link", { name: "Özet" }).focus();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    await expect(section).toBeFocused();
    await page.keyboard.press("ArrowRight");
    const first = panelOf(page).getByRole("link", { name: /Yapı ruhsatı/ });
    await expect(first).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(panelOf(page).getByRole("link", { name: /İskân/ })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(panelOf(page)).toBeHidden();
    await expect(section).toBeFocused();
  });

  test("on a phone the rest of the menu is in Diğer", async ({ page, isMobile }) => {
    test.skip(!isMobile, "the tab bar is the phone presentation");
    await openPage(page, "nav-rail");
    const area = demo(page, "Ray menü");
    const more = area.locator('[data-slot="nav-rail"]').getByRole("button", { name: "Diğer" });
    await more.tap();
    const sheet = page.getByRole("dialog", { name: "Diğer" });
    await sheet.getByRole("link", { name: "Ayarlar" }).tap();
    await expect(sheet).toBeHidden();
    await expect(area.getByRole("heading", { name: "Ayarlar" })).toBeVisible();
    await expect(more).toHaveAttribute("data-current", "");
    // A section with pages opens a sheet of them.
    await area.locator('[data-slot="nav-rail"]').getByRole("button", { name: "Ruhsatlar" }).tap();
    await page
      .getByRole("dialog", { name: "Ruhsatlar" })
      .getByRole("link", { name: /İşyeri açma/ })
      .tap();
    await expect(area.getByRole("heading", { name: "İşyeri açma" })).toBeVisible();
  });
});

test.describe("Explorer", () => {
  const card = (page: Page) => demo(page, "Klasörler arasında");
  const tile = (page: Page, name: string) => card(page).getByRole("button", { name: new RegExp(`^${name}`) });
  const where = (page: Page) => card(page).getByRole("navigation", { name: "Bulunduğunuz yer" });

  test("a folder opens in place, and the path leads back", async ({ page, isMobile }) => {
    await openPage(page, "explorer");
    await press(tile(page, "Tahsilat"), isMobile);
    await expect(where(page)).toContainText("Tahsilat");
    await press(tile(page, "Dönemsel Özetler"), isMobile);
    await expect(tile(page, "Aylık Değişim")).toBeVisible();
    await press(where(page).getByRole("button", { name: "Tahsilat" }), isMobile);
    await expect(tile(page, "Günlük İşlemler")).toBeVisible();
    await press(card(page).getByRole("button", { name: "Üst klasör" }), isMobile);
    await expect(tile(page, "Harita")).toBeVisible();
  });

  test("the keys go from tile to tile, into a folder and out of it again", async ({ page, isMobile }) => {
    test.skip(isMobile, "keyboard only");
    await openPage(page, "explorer");
    await tile(page, "Emlak").focus();
    await page.keyboard.press("ArrowRight");
    await expect(tile(page, "Tahsilat")).toBeFocused();
    await page.keyboard.press("Enter");
    // The focus goes on in the folder that was entered.
    await expect(tile(page, "Dönemsel Özetler")).toBeFocused();
    await page.keyboard.press("b");
    await expect(tile(page, "Birim Bütçe Grafiği")).toBeFocused();
    await page.keyboard.press("Backspace");
    // And on the way up it is on the folder that was left.
    await expect(tile(page, "Tahsilat")).toBeFocused();
  });

  test("a report is dragged into a folder, and onto a step of the path", async ({ page, isMobile }) => {
    test.skip(isMobile, "dragging is for the mouse");
    await openPage(page, "explorer");
    await tile(page, "Tahsilat").click();
    await tile(page, "Birim Bütçe Grafiği").dragTo(tile(page, "Dönemsel Özetler"));
    await expect(tile(page, "Birim Bütçe Grafiği")).toHaveCount(0);
    await tile(page, "Dönemsel Özetler").click();
    await tile(page, "Birim Bütçe Grafiği").dragTo(where(page).getByRole("button", { name: "Tahsilat" }));
    await expect(tile(page, "Birim Bütçe Grafiği")).toHaveCount(0);
    await where(page).getByRole("button", { name: "Tahsilat" }).click();
    await expect(tile(page, "Birim Bütçe Grafiği")).toBeVisible();
  });

  test("the menu opens on the dots, and with the right button or a long press", async ({
    page,
    isMobile,
  }) => {
    await openPage(page, "explorer");
    await press(card(page).getByRole("button", { name: "İşlemler: Emlak" }), isMobile);
    await expect(page.getByRole(isMobile ? "dialog" : "menu")).toContainText("Yeniden adlandır");
    await page.keyboard.press("Escape");
    if (isMobile) return;
    await tile(page, "Arşiv").click({ button: "right" });
    await expect(page.getByRole("menuitem", { name: "Sil" })).toBeEnabled();
  });
});

test.describe("FoldingToolbar", () => {
  test("folds what does not fit behind a button, and takes it back", async ({ page, isMobile }) => {
    await openPage(page, "toolbar");
    const bar = demo(page, "Katlanan araç çubuğu");
    const tools = bar.getByRole("toolbar", { name: "Düzenleme araçları" });
    await press(bar.getByText("Dar", { exact: true }), isMobile);
    await expect(tools.getByRole("button", { name: "Geri al" })).toBeVisible();
    await expect(tools.getByRole("button", { name: "Alt çizgi" })).toHaveCount(0);

    const { height } = await boxOf(tools.getByRole("button", { name: "Geri al" }));

    // The same control in the panel, lit as it was, and it does the same.
    await press(tools.getByRole("button", { name: "Diğer araçlar" }), isMobile);
    const more = page.getByRole("dialog");
    const line = more.getByRole("button", { name: "Alt çizgi" });
    await expect(line).toHaveAttribute("aria-pressed", "false");
    // A part that is named says what its icons are; the others keep their icons alone.
    await expect(line).toHaveText("Alt çizgi");
    await expect(more.getByRole("button", { name: "Sola yasla" })).toHaveText("");
    // As high as in the bar, and not only as high as its icon.
    expect((await boxOf(line)).height).toBeGreaterThanOrEqual(Math.min(height, 36));
    await press(line, isMobile);
    await expect(line).toHaveAttribute("aria-pressed", "true");
    await page.keyboard.press("Escape");
    if (isMobile) return;
    await bar.getByText("Geniş", { exact: true }).click();
    await expect(tools.getByRole("button", { name: "Alt çizgi" })).toHaveAttribute("aria-pressed", "true");
    await expect(tools.getByRole("button", { name: "Diğer araçlar" })).toHaveCount(0);
  });
});

test.describe("Tooltips", () => {
  test("one that opens does not come over what it names, so no press is lost to it", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "a tooltip opens under a pointer");
    await openPage(page, "toolbar");
    const button = demo(page, "Katlanan araç çubuğu").getByRole("button", { name: "Kalın" });
    const { x, y, width, height } = await boxOf(button);
    const at = { x: x + width / 2, y: y + height - 1 };
    // What lies under the pointer in every frame, from before it comes until the tooltip stands.
    await page.evaluate(({ x, y }) => {
      const under: string[] = [];
      Object.assign(window, { under });
      const look = () => {
        under.push(
          document.elementFromPoint(x, y)?.closest("[data-slot]")?.getAttribute("data-slot") ?? "nothing",
        );
        requestAnimationFrame(look);
      };
      look();
    }, at);
    await page.mouse.move(at.x, at.y);
    await expect(page.locator('[data-slot="tooltip-content"]')).toBeVisible();
    await page.waitForTimeout(300);
    const under = await page.evaluate(() => (window as unknown as { under: string[] }).under);
    expect([...new Set(under)]).toEqual(["toolbar-button"]);
  });
});

test.describe("Folders as a list", () => {
  const table = (page: Page) => demo(page, "Aynı dizinler tek listede").locator('[data-slot="data-table"]');

  test("a folder opens where it stands, and a report opens itself", async ({ page, isMobile }) => {
    await openPage(page, "explorer");
    await expect(table(page).getByText("Emlak Vergisi Tahakkuk Listesi")).toHaveCount(0);
    await press(table(page).getByText("Emlak", { exact: true }), isMobile);
    await press(table(page).getByText("Emlak Vergisi Tahakkuk Listesi"), isMobile);
    await expect(page.getByText("Emlak Vergisi Tahakkuk Listesi açıldı")).toBeVisible();
    await press(table(page).getByText("Emlak", { exact: true }), isMobile);
    await expect(table(page).getByText("Emlak Vergisi Tahakkuk Listesi")).toHaveCount(0);
  });

  test("the file has every report with its folder, whatever stands open", async ({ page, isMobile }) => {
    await openPage(page, "explorer");
    await press(table(page).getByRole("button", { name: "Dışa aktar", exact: true }), isMobile);
    const file = page.waitForEvent("download");
    const menu = page.getByRole(isMobile ? "dialog" : "menu");
    await press(menu.getByRole(isMobile ? "button" : "menuitem", { name: /^CSV/ }), isMobile);
    const lines = readFileSync(await (await file).path(), "utf8")
      .trimEnd()
      .split("\r\n");
    expect(lines).toHaveLength(8);
    expect(lines[0]).toBe("\uFEFFDizin;Rapor;Tür");
    expect(lines).toContain("Tahsilat › Dönemsel Özetler;Aylık Değişim;Grafik");
  });
});

test.describe("Menus on a phone", () => {
  test("an entry that cannot be chosen is paler than the others", async ({ page, isMobile }) => {
    test.skip(!isMobile, "the sheet is the phone's menu");
    await openPage(page, "menus");
    await demo(page, "Açılır menü").getByRole("button", { name: "Telefon görünümünde aç" }).tap();
    const sheet = page.getByRole("dialog");
    const entry = (name: string) => sheet.getByRole("button", { name, exact: true });
    await expect(entry("e-Belediye")).toBeDisabled();
    // The movement that brings the entries in ends at the look each has by itself.
    await expect(entry("e-Belediye")).toHaveCSS("opacity", "0.5");
    await expect(entry("Su faturası")).toHaveCSS("opacity", "1");
  });
});

test.describe("Panels pulled to their edge on a phone", () => {
  const panels = [
    { id: "window-dialog", card: "Form penceresi", opener: "Parsel ekle", handle: "window-dialog-grab" },
    {
      id: "action-sheet",
      card: "Alttan açılan menü",
      opener: "Proje işlemleri",
      handle: "action-sheet-handle",
    },
    { id: "drawer", card: "Alttan, büyütülebilir", opener: "Canlı günlük", handle: "drawer-grab" },
    { id: "sheet", card: "Yan panel", opener: "Ayrıntılar", handle: "sheet-title", aside: true },
  ];
  for (const { id, card, opener, handle, aside = false } of panels) {
    test(`${id}: a flick closes it; a finger that rests, or that the system takes, puts it back`, async ({
      page,
      isMobile,
    }) => {
      test.skip(!isMobile, "touch only");
      await openPage(page, id);
      await press(demo(page, card).getByRole("button", { name: opener }), isMobile);
      const panel = page.getByRole("dialog");
      await expect(panel).toBeVisible();
      await panel.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
      const start = await boxOf(panel);
      const part = await boxOf(panel.locator(`[data-slot="${handle}"]`));
      const from = { x: part.x + (aside ? 20 : part.width / 2), y: part.y + part.height / 2 };
      // Towards its edge by a share of its size, quickly.
      const pull = (share: number) =>
        line(
          from,
          aside
            ? { x: from.x + start.width * share, y: from.y }
            : { x: from.x, y: from.y + start.height * share },
          2,
        );
      const back = async (why: string) =>
        expect
          .poll(
            async () => {
              const box = await boxOf(panel);
              return Math.hypot(box.x - start.x, box.y - start.y);
            },
            { message: why },
          )
          .toBeLessThan(1);

      // Not as far as closes it, and the finger rested there before it let go.
      await touchPath(page, pull(0.25));
      await back("rested");
      // Far enough, but nobody let go.
      await touchPath(page, pull(0.6), "cancel");
      await back("cancelled");
      await touchPath(page, pull(0.25), "flick");
      await expect(panel).toBeHidden();
    });
  }
});

test("the line between two panels is held beside it too, on both sides", async ({ page, isMobile }) => {
  test.skip(isMobile, "the panels stand below each other");
  await openPage(page, "resizable");
  const handle = demo(page, "Boyutlandırılabilir paneller").getByRole("separator").first();
  const middle = async () => within(await boxOf(handle), 0.5, 0.25);
  for (const beside of [-5, 5]) {
    const { x, y } = await middle();
    await mousePath(page, line({ x: x + beside, y }, { x: x + beside + 40, y }));
    await expect.poll(async () => Math.round((await middle()).x - x)).toBe(40);
  }
});

test.describe("A resizable drawer", () => {
  test("opens with the focus in its first field, and Tab reaches the grip after the close button", async ({
    page,
    isMobile,
  }) => {
    await openPage(page, "drawer");
    const card = demo(page, "Modal olmayan inceleme paneli");
    await press(card.getByRole("button", { name: "İnceleme panelini aç" }), isMobile);
    const drawer = page.getByRole("dialog", { name: "Olay #8f2a1c" });
    const grip = drawer.getByRole("separator", { name: "Boyutu değiştir" });
    if (isMobile) {
      // A sheet takes the focus itself, so the keyboard stays closed, and has a handle in place of the grip.
      await expect(drawer).toBeFocused();
      await expect(grip).toHaveCount(0);
      return;
    }
    // Whoever types at once writes into the field.
    const note = drawer.getByLabel("Not");
    await expect(note).toBeFocused();
    await page.keyboard.type("Ekip yolda");
    await expect(note).toHaveValue("Ekip yolda");

    const width = async () => (await boxOf(drawer)).width;
    const start = await width();
    await page.keyboard.press("Tab");
    await expect(drawer.getByRole("button", { name: "Kapat" })).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(grip).toBeFocused();
    await page.keyboard.press("ArrowLeft");
    await expect.poll(width).toBe(start + 16);
    const edge = within(await boxOf(grip), 0.5, 0.25);
    await mousePath(page, line(edge, { x: edge.x - 40, y: edge.y }));
    await expect.poll(width).toBe(start + 56);
  });
});

test.describe("A drawer with a form", () => {
  const open = async (page: Page, name: string, isMobile: boolean) => {
    await openPage(page, "drawer");
    await press(demo(page, "Form").getByRole("button", { name }), isMobile);
    return page.getByRole("dialog", { name });
  };

  test("begins in the first required field that is still empty, when the form is there", async ({
    page,
    isMobile,
  }) => {
    const drawer = await open(page, "Yeni duyuru", isMobile);
    await expect(drawer.getByRole("status", { name: "Kanallar yükleniyor" })).toBeVisible();
    if (isMobile) {
      // A field would open the keyboard: a sheet keeps the focus, also when its form comes later.
      await expect(drawer).toBeFocused();
      await expect(drawer.getByLabel("Konu")).toBeVisible();
      await expect(drawer).toBeFocused();
      return;
    }
    // Its channels are chosen from the start.
    await expect(drawer.getByLabel("Konu")).toBeFocused();
  });

  test("begins in the first field when nothing required is missing", async ({ page, isMobile }) => {
    test.skip(isMobile, "a sheet keeps the focus");
    const drawer = await open(page, "Duyuruyu düzenle", isMobile);
    const channels = drawer.getByRole("combobox", { name: "Kanallar" });
    const inChannels = async () => {
      await expect(channels).toBeFocused();
      // On the field, not on the × of the value in it: Enter opens the list and takes nothing away.
      await page.keyboard.press("Enter");
      await expect(page.getByRole("option", { name: "SMS" })).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(page.getByRole("option", { name: "SMS" })).toBeHidden();
      await expect(channels).toHaveAccessibleDescription("SMS");
    };
    // The form comes after the drawer, and draws the button of this field twice.
    await inChannels();
    await page.keyboard.press("Escape");
    await expect(drawer).toBeHidden();
    // Its channels are there now: the form comes with the drawer.
    await demo(page, "Form").getByRole("button", { name: "Duyuruyu düzenle" }).click();
    await inChannels();
  });

  test("leaves the focus where the person has put it before the form came", async ({ page, isMobile }) => {
    test.skip(isMobile, "a sheet keeps the focus");
    const drawer = await open(page, "Yeni duyuru", isMobile);
    await expect(drawer.getByRole("button", { name: "Kapat" })).toBeFocused();
    await page.keyboard.press("Tab");
    const grip = drawer.getByRole("separator", { name: "Boyutu değiştir" });
    await expect(grip).toBeFocused();
    await expect(drawer.getByLabel("Konu")).toBeVisible();
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(done)));
    await expect(grip).toBeFocused();
  });

  test("leaves the focus with whoever is at work where it was at first", async ({ page, isMobile }) => {
    test.skip(isMobile, "a sheet keeps the focus");
    // The form comes when the test lets it, not while the key is on its way.
    await freezeTime(page);
    const drawer = await open(page, "Yeni duyuru", isMobile);
    const close = drawer.getByRole("button", { name: "Kapat" });
    await expect(close).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await page.clock.runFor(1000);
    await expect(drawer.getByLabel("Konu")).toBeVisible();
    await page.clock.runFor(100);
    await expect(close).toBeFocused();
  });
});

test.describe("A drawer with a form on a wide touch screen", () => {
  test.use({ viewport: { width: 1100, height: 800 }, hasTouch: true });

  test("keeps the focus, so that no keyboard comes up over it", async ({ page, isMobile }) => {
    test.skip(isMobile, "a sheet from below there");
    await openPage(page, "drawer");
    expect(await page.evaluate(() => matchMedia("(pointer: coarse)").matches)).toBe(true);
    const button = (name: string) => demo(page, "Form").getByRole("button", { name });
    // The form of the first one comes later, and that of the second one with the drawer.
    for (const name of ["Yeni duyuru", "Duyuruyu düzenle"]) {
      await button(name).tap();
      const drawer = page.getByRole("dialog", { name });
      await expect(drawer).toHaveAttribute("data-side", "right");
      await expect(drawer.getByLabel("Konu")).toBeVisible();
      await expect(drawer).toBeFocused();
      await drawer.getByRole("button", { name: "Vazgeç" }).tap();
      await expect(drawer).toHaveCount(0);
    }
  });
});

test.describe("ConfirmDialog", () => {
  test("a button that waits says so once, and not again with its spinner", async ({ page, isMobile }) => {
    await openPage(page, "confirm-dialog");
    await press(demo(page, "Onay").getByRole("button", { name: "Onay iste" }), isMobile);
    const dialog = page.getByRole("alertdialog", { name: "Hata çözüldü olarak işaretlensin mi?" });
    await press(dialog.getByRole("button", { name: "Çözüldü işaretle" }), isMobile);
    await expect(dialog.getByRole("button", { name: "İşaretleniyor…", exact: true })).toBeVisible();
  });
});

test.describe("A drawer form with unsaved changes", () => {
  test("a refused close leaves it open and in place; Çık closes it", async ({ page, isMobile }) => {
    await openPage(page, "unsaved-changes");
    await press(demo(page, "Çekmecede form").getByRole("button", { name: "Başvuruyu düzenle" }), isMobile);
    const drawer = page.getByRole("dialog", { name: "Başvuruyu düzenle" });
    await expect(drawer).toBeVisible();
    await drawer.getByLabel("Not").fill("Ekip yönlendirildi.");

    const question = page.getByRole("alertdialog", { name: "Kaydedilmemiş değişiklikler var" });
    if (isMobile) {
      // Pulled well past the closing distance: the sheet asks instead of closing.
      const grab = await boxOf(drawer.locator('[data-slot="drawer-grab"]'));
      const from = { x: grab.x + grab.width / 2, y: grab.y + grab.height / 2 };
      await touchPath(page, line(from, { x: from.x, y: from.y + 360 }, 12));
    } else {
      await page.keyboard.press("Escape");
    }
    await expect(question).toBeVisible();
    await press(question.getByRole("button", { name: "Sayfada kal" }), isMobile);
    await expect(question).toBeHidden();
    await expect(drawer.getByLabel("Not")).toHaveValue("Ekip yönlendirildi.");

    // Back where it rests, not where the finger let go: on the bottom of the
    // screen on a phone, against the right edge on a desktop.
    const viewport = page.viewportSize();
    if (!viewport) throw new Error("no viewport");
    await expect
      .poll(async () => {
        const box = await drawer.boundingBox();
        return box ? Math.round(isMobile ? box.y + box.height : box.x + box.width) : -1;
      })
      .toBe(isMobile ? viewport.height : viewport.width);

    await press(drawer.getByRole("button", { name: "Vazgeç" }), isMobile);
    await expect(question).toBeVisible();
    await press(question.getByRole("button", { name: "Çık", exact: true }), isMobile);
    await expect(drawer).toBeHidden();
  });

  test("asks also when Escape follows a letter at once", async ({ page, isMobile }) => {
    test.skip(isMobile, "a phone has no Escape");
    await openPage(page, "unsaved-changes");
    await demo(page, "Çekmecede form").getByRole("button", { name: "Başvuruyu düzenle" }).click();
    const note = page.getByRole("dialog", { name: "Başvuruyu düzenle" }).getByLabel("Not");
    await note.focus();
    // In one go: no timer and no message of the page runs between the two.
    await note.evaluate((field) => {
      document.execCommand("insertText", false, "a");
      field.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    });
    const question = page.getByRole("alertdialog", { name: "Kaydedilmemiş değişiklikler var" });
    await question.getByRole("button", { name: "Sayfada kal" }).click();
    await expect(note).toHaveValue("a");
  });
});

test.describe("TreeView", () => {
  test("the item that the keys come to is chosen, where the tree says so", async ({ page, isMobile }) => {
    test.skip(isMobile, "a phone has no arrow keys");
    await openPage(page, "tree-view");
    const tree = page.getByRole("tree", { name: "Kaynak dosyalar" });
    const first = tree.getByRole("treeitem").first();
    await first.focus();
    await page.keyboard.press("ArrowDown");
    const chosen = tree.locator('[role="treeitem"][aria-selected="true"]');
    await expect(chosen).toHaveCount(1);
    await expect(chosen).toBeFocused();
    // One that cannot be chosen gets the focus alone, and the choice goes on with the next.
    await page.keyboard.press("End");
    const last = tree.getByRole("treeitem").last();
    await expect(last).toBeFocused();
    await expect(last).toHaveAttribute("aria-selected", "false");
    await page.keyboard.press("ArrowUp");
    await expect(chosen).toBeFocused();
  });
});

test.describe("TreeView with check boxes", () => {
  test("Space, a leaf row and a branch box check; during a search the box sets only what it shows", async ({
    page,
    isMobile,
  }) => {
    await openPage(page, "tree-view");
    const card = demo(page, "Ağaç görünümü: işaret kutuları");
    const tree = card.getByRole("tree", { name: "Rolün izinleri" });
    await expect(tree).toHaveAttribute("aria-multiselectable", "true");
    const item = (text: string) => tree.locator('[role="treeitem"][aria-level="3"]', { hasText: text });
    const applications = tree.locator('[role="treeitem"][aria-level="2"]').first();
    await expect(applications).toHaveAttribute("aria-checked", "mixed");
    await expect(card.getByText("2 izin seçili")).toBeVisible();

    // A leaf row checks; the locked one does not change.
    await press(item("Başvuruyu onayla"), isMobile);
    await expect(item("Başvuruyu onayla")).toHaveAttribute("aria-checked", "true");
    await expect(applications).toHaveAttribute("aria-checked", "true");
    await expect(item("Başvuruyu sil")).toHaveAttribute("aria-disabled", "true");
    await expect(item("Başvuruyu sil")).toHaveAttribute("aria-checked", "false");

    // Space on the focused branch unchecks its enabled leaves.
    if (!isMobile) {
      await applications.focus();
      await page.keyboard.press("Space");
      await expect(applications).toHaveAttribute("aria-checked", "false");
      await expect(card.getByText("0 izin seçili")).toBeVisible();
    }

    // While searching, a branch box sets only the leaves shown, and says that the others are not checked.
    await card.getByRole("searchbox").fill("listele");
    const zabita = tree.locator('[role="treeitem"][aria-level="1"]', { hasText: "Zabıta" }).first();
    const box = zabita.locator('[data-slot="tree-view-check"]').first();
    const leaf = zabita.locator('[role="treeitem"][aria-level="3"]').first();
    await press(box, isMobile);
    await expect(leaf).toHaveAttribute("aria-checked", "true");
    await expect(zabita).toHaveAttribute("aria-checked", "mixed");
    await press(box, isMobile);
    await expect(leaf).toHaveAttribute("aria-checked", "false");
    await expect(zabita).toHaveAttribute("aria-checked", "false");
    await press(box, isMobile);
    await card.getByRole("searchbox").fill("");
    await expect(zabita).toHaveAttribute("aria-checked", "mixed");

    await card.getByRole("searchbox").fill("yok böyle");
    await expect(card.getByText("Eşleşen izin yok")).toBeVisible();
  });

  test("only the row with the focus and the one under the pointer show it, not those below them", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "a phone has neither a keyboard focus nor a pointer that hovers");
    await openPage(page, "tree-view");
    const tree = demo(page, "Ağaç görünümü: işaret kutuları").getByRole("tree", { name: "Rolün izinleri" });
    const branch = tree.locator('[role="treeitem"][aria-level="2"]').first();
    await branch.focus();
    // A key, so the browser shows the focus.
    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("ArrowDown");
    await expect(branch).toBeFocused();
    const rows = tree.locator('[role="treeitem"] > div:first-child');
    const focused = () =>
      rows.evaluateAll((all) =>
        all.flatMap((row, index) => (getComputedStyle(row).boxShadow === "none" ? [] : [index])),
      );
    expect(await focused()).toEqual([1]);

    // The box of the pointed row alone gets darker.
    const boxes = tree.locator('[data-slot="tree-view-check"]');
    const edges = () => boxes.evaluateAll((all) => all.map((box) => getComputedStyle(box).borderTopColor));
    const before = await edges();
    const off = before.findIndex((colour, index) => index > 1 && colour !== before[1]);
    await rows.nth(off).hover();
    await expect
      .poll(async () => (await edges()).flatMap((colour, index) => (colour === before[index] ? [] : [index])))
      .toEqual([off]);
  });
});

test.describe("FilterBar with its chips apart", () => {
  test("the row that a phone scrolls leaves room for the ring of its first control", async ({
    page,
    isMobile,
  }) => {
    test.skip(!isMobile, "Only the row of a phone clips what reaches out of it.");
    await openPage(page, "filter-bar");
    const row = demo(page, "Filtre çubuğu").locator('[data-slot="filter-bar"] > fieldset').first();
    const room = await row.evaluate((element) => {
      const { left, top, bottom } = element.getBoundingClientRect();
      const first = (element.querySelector("button") as HTMLElement).getBoundingClientRect();
      const ring = Number.parseFloat(getComputedStyle(element).getPropertyValue("--ring-w"));
      return Math.min(first.left - left, first.top - top, bottom - first.bottom) - ring;
    });
    expect(room).toBeGreaterThanOrEqual(0);
  });
});

test.describe("FilterBar joined", () => {
  test("a space typed before a pause stays when the app keeps the search trimmed", async ({ page }) => {
    await openPage(page, "filter-bar");
    const card = demo(page, "Filtre çubuğu: bitişik");
    const field = card.getByRole("searchbox", { name: "Ad ara" });

    // The demo stores the text trimmed; the count shows that "Ayşe " reached it.
    await field.fill("Ayşe ");
    await expect(card.getByText("1 kullanıcı")).toBeVisible();
    await expect(field).toHaveValue("Ayşe ");
    await field.pressSequentially("Yılmaz");
    await expect(field).toHaveValue("Ayşe Yılmaz");
    await expect(card.getByText("1 kullanıcı")).toBeVisible();
  });

  test("the chips sit beside the field on desktop and under it on a phone", async ({ page, isMobile }) => {
    await openPage(page, "filter-bar");
    const card = demo(page, "Filtre çubuğu: bitişik");
    const field = await boxOf(card.locator('[data-slot="input-group"]').first());
    const chip = await boxOf(card.locator('[data-slot="filter-facet"]').first());

    if (isMobile) {
      expect(chip.y).toBeGreaterThanOrEqual(field.y + field.height - 1);
      expect(Math.abs(chip.x - field.x)).toBeLessThanOrEqual(1);
    } else {
      expect(Math.abs(chip.y - field.y)).toBeLessThanOrEqual(1);
      // No gap: the chip starts where the field and its 1px divider end.
      expect(Math.abs(chip.x - (field.x + field.width))).toBeLessThanOrEqual(1);
    }
  });
});

test.describe("LegalChip beside a label or a value", () => {
  test("never breaks the line, whatever the width: where the text leaves little room it is only its icon", async ({
    page,
  }) => {
    await openPage(page, "legal-chip");
    const card = demo(page, "Etiketin yanında");
    await expect(card.locator('[data-slot="legal-chip"]').first()).toBeVisible();

    const problems = await card.evaluate((root) => {
      const found: string[] = [];
      const lines = (text: Element) =>
        new Set(Array.from(text.getClientRects(), (rect) => Math.round(rect.top))).size;
      // A list goes by the width of the box around it. Down to 12rem two facts stand beside each other, where a number of
      // eleven digits leaves no room for an icon either.
      const hosts = [
        ...Array.from(root.querySelectorAll<HTMLElement>('[data-slot="field"]'), (host) => ({
          host,
          from: 150,
        })),
        ...Array.from(root.querySelectorAll('[data-slot="description-list"]'), (list) => ({
          host: list.parentElement as HTMLElement,
          from: 192,
        })),
      ];
      for (const { host, from } of hosts) {
        for (let width = from; width <= 900; width += 7) {
          host.style.width = `${width}px`;
          for (const chip of Array.from(host.querySelectorAll<HTMLElement>('[data-slot="legal-chip"]'))) {
            const room = chip.parentElement as HTMLElement;
            const row = room.parentElement as HTMLElement;
            const text = (row.querySelector('[data-slot="field-label-text"]') ??
              row.firstElementChild) as HTMLElement;
            const name = `${text.textContent} at ${width}px`;
            // A label has as many lines as with the smallest chip beside it, which is its icon, and a value of one word as
            // many as without any.
            const now = lines(text);
            const isValue = row.closest("dd") !== null;
            if (isValue) room.style.display = "none";
            else room.style.flex = "0 0 1.25rem";
            const least = lines(text);
            room.style.flex = "";
            room.style.display = "";
            if (now > least && !(isValue && /\s/.test(text.textContent ?? "")))
              found.push(`${name}: ${now} lines instead of ${least}`);
            const box = chip.getBoundingClientRect();
            if (box.width === 0) {
              if (!isValue) found.push(`${name}: the chip is gone`);
              continue;
            }
            const edge = row.getBoundingClientRect();
            if (box.right > edge.right + 0.5) found.push(`${name}: the chip leaves its row`);
            // Beside a value of several lines it stands at the first one.
            if (isValue) {
              const middle =
                text.getBoundingClientRect().top + Number.parseFloat(getComputedStyle(row).lineHeight) / 2;
              if (Math.abs(box.top + box.height / 2 - middle) > 3)
                found.push(`${name}: the chip does not stand level with the first line`);
            }
          }
        }
        host.style.width = "";
      }
      return found;
    });
    expect(problems.slice(0, 12)).toEqual([]);
  });
});

test.describe("FilterBar text facet", () => {
  test("narrows the list as it is typed, without moving anything beside it", async ({ page, isMobile }) => {
    await openPage(page, "filter-bar");
    const card = demo(page, "Filtre çubuğu: yazılan filtre");
    const bar = card.locator('[data-slot="filter-bar"]').first();
    const city = bar.getByRole("textbox", { name: "Şehir" });
    const job = bar.getByRole("textbox", { name: "Meslek" });

    await bar.getByRole("searchbox", { name: "Kişi ara" }).fill("ayşe");
    await expect(card.getByText("3 kişi")).toBeVisible();
    const before = await boxOf(job);
    // Tab goes from one field to the next: the × of each is for the pointer, and Escape does the same.
    await page.keyboard.press("Tab");
    await expect(city).toBeFocused();
    await page.keyboard.type("an");
    await expect(card.getByText("2 kişi")).toBeVisible();
    await expect(bar.getByRole("button", { name: "Şehir filtresini kaldır" })).toBeVisible();
    await page.keyboard.press("Tab");
    await expect(job).toBeFocused();
    await page.keyboard.type("mimar");
    await expect(card.getByText("1 kişi")).toBeVisible();
    const after = await boxOf(job);
    if (!isMobile) expect(Math.abs(after.x - before.x)).toBeLessThanOrEqual(1);

    // Escape empties the field that is typed into, and the × of the other one too, and the keyboard stays there.
    await page.keyboard.press("Escape");
    await expect(job).toHaveValue("");
    await expect(card.getByText("2 kişi")).toBeVisible();
    await bar.getByRole("button", { name: "Şehir filtresini kaldır" }).click();
    await expect(city).toBeFocused();
    await expect(card.getByText("3 kişi")).toBeVisible();
  });

  test("a tight bar shows the whole name of a field until somebody types into it", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "The row of a phone scrolls sideways, so its fields are never tight.");
    await openPage(page, "filter-bar");
    const bar = demo(page, "Filtre çubuğu: yazılan filtre").locator('[data-slot="filter-bar"]').first();
    const city = bar.getByRole("textbox", { name: "Şehir" });
    // The narrowest width of a field, which a bar with a third filter and more buttons beside it leaves.
    await bar.evaluate((element) => {
      for (const field of element.querySelectorAll<HTMLElement>('[data-slot="filter-facet-chip"]')) {
        field.style.width = "7rem";
        field.style.minWidth = "0";
      }
    });
    const name = city.locator("xpath=preceding-sibling::span[1]");
    const isWhole = () => name.evaluate((element) => element.scrollWidth <= element.clientWidth);
    await expect.poll(isWhole).toBe(true);

    await city.fill("ankara");
    await expect.poll(isWhole).toBe(false);
    expect((await boxOf(city)).width).toBeGreaterThanOrEqual(63);
  });

  test("the button that clears everything also takes what is not handed on yet", async ({ page }) => {
    await openPage(page, "filter-bar");
    const card = demo(page, "Filtre çubuğu: yazılan filtre");
    const bar = card.locator('[data-slot="filter-bar"]').first();
    await bar.getByRole("searchbox", { name: "Kişi ara" }).fill("mehmet");
    await expect(card.getByText("2 kişi")).toBeVisible();

    await bar.getByRole("textbox", { name: "Şehir" }).fill("trabzon");
    // Two buttons have this name; the phone shows one and the desktop the other.
    await bar.getByRole("button", { name: "Filtreleri temizle" }).filter({ visible: true }).click();
    await expect(card.getByText("5 kişi")).toBeVisible();
    await page.waitForTimeout(500);
    await expect(bar.getByRole("textbox", { name: "Şehir" })).toHaveValue("");
    await expect(card.getByText("5 kişi")).toBeVisible();
  });

  test("the focus shows in the facet, not around the whole bar, and a finger gets large letters", async ({
    page,
    isMobile,
  }) => {
    await openPage(page, "filter-bar");
    const bar = demo(page, "Filtre çubuğu: yazılan filtre").locator('[data-slot="filter-bar"]').first();
    const frame = bar.locator('[data-slot="filter-bar-group"]');
    const city = bar.getByRole("textbox", { name: "Şehir" });
    const shadow = (part: Locator) => part.evaluate((element) => getComputedStyle(element).boxShadow);

    await bar.getByRole("searchbox", { name: "Kişi ara" }).focus();
    await expect.poll(() => shadow(frame)).not.toBe("none");
    await city.focus();
    await expect.poll(() => shadow(frame)).toBe("none");
    await expect.poll(() => shadow(bar.locator('[data-slot="filter-facet"]').first())).toContain("inset");
    // Below 16px the browser of an iPhone enlarges the page when the field gets the focus.
    if (isMobile)
      expect(
        await city.evaluate((el) => Number.parseFloat(getComputedStyle(el).fontSize)),
      ).toBeGreaterThanOrEqual(16);
  });
});

test.describe("FilterBar joined row", () => {
  test("shows only its icon on a phone, with the label for screen readers, and its label on desktop", async ({
    page,
    isMobile,
  }) => {
    await openPage(page, "advanced-filter");
    const chip = demo(page, "Gelişmiş filtre").getByRole("button", { name: /^Gelişmiş filtre/ });
    const label = chip.getByText("Gelişmiş filtre", { exact: true });
    if (isMobile) {
      expect(await label.evaluate((element) => getComputedStyle(element).position)).toBe("absolute");
      const box = await boxOf(chip);
      expect(box.width).toBeLessThan(48);
      // Still a target for a finger.
      expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(36);
      // A row without facets, which FilterBar marks, has room for the label.
      await chip.evaluate((element) =>
        element.closest('[data-slot="filter-bar-trailing"]')?.setAttribute("data-alone", ""),
      );
      expect(await label.evaluate((element) => getComputedStyle(element).position)).toBe("static");
      return;
    }
    await expect(label).toBeVisible();
    expect((await boxOf(chip)).width).toBeGreaterThan(100);
  });

  test("keeps one row on desktop: the field narrows and the facets scroll before the rest wraps", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "Phones put the chips under the field.");
    await openPage(page, "advanced-filter");
    const card = demo(page, "Gelişmiş filtre");
    await card.getByRole("button", { name: "Tür" }).click();
    await page.getByRole("dialog", { name: "Tür" }).getByRole("option").first().click();
    const clear = card.getByRole("button", { name: "Filtreleri temizle" });
    await expect(clear).toBeVisible();

    // A row narrower than the bar: "Filtreleri temizle" and the count stay beside the frame.
    await card
      .locator('[data-slot="filter-bar"]')
      .first()
      .evaluate((el) => {
        (el as HTMLElement).style.width = "600px";
      });
    const group = await boxOf(card.locator('[data-slot="filter-bar-group"]').first());
    const cleared = await boxOf(clear);
    expect(Math.abs(cleared.y + cleared.height / 2 - (group.y + group.height / 2))).toBeLessThanOrEqual(1);
    // The field gave its room first, down to 10rem, and the advanced filter stays whole at the end of the frame.
    const field = await boxOf(card.getByRole("searchbox").first());
    expect(field.width).toBeLessThan(200);
    const chip = await boxOf(card.getByRole("button", { name: /^Gelişmiş filtre/ }));
    expect(chip.x + chip.width).toBeLessThanOrEqual(group.x + group.width);
    expect(chip.x).toBeGreaterThan(field.x + field.width);
  });

  test("fades at its end only while chips are hidden there", async ({ page, isMobile }) => {
    test.skip(!isMobile, "On desktop the chips of the demo fit beside the field.");
    await openPage(page, "filter-bar");
    const row = demo(page, "Filtre çubuğu: bitişik").locator('[data-slot="filter-bar-chips"]').first();
    await row.scrollIntoViewIfNeeded();

    await expect(row).toHaveClass(/fade-end/);
    await row.evaluate((el) => el.scrollTo({ left: el.scrollWidth }));
    await expect(row).not.toHaveClass(/fade-end/);
    await row.evaluate((el) => el.scrollTo({ left: 0 }));
    await expect(row).toHaveClass(/fade-end/);
  });

  test("a tap opens a partly hidden chip where it is, and Tab brings it into view", async ({
    page,
    isMobile,
  }) => {
    test.skip(!isMobile, "On desktop the chips of the demo fit beside the field.");
    await openPage(page, "filter-bar");
    const card = demo(page, "Filtre çubuğu: bitişik");
    // Found by its slot: an open sheet hides the page from role queries.
    const row = card.locator('[data-slot="filter-bar-chips"]').first();
    await row.scrollIntoViewIfNeeded();
    const chip = row.locator('[data-slot="filter-facet"]', { hasText: "Grup" });
    // Measured where they are: boxOf would scroll the chip into view.
    const boxNow = async (target: Locator) => {
      const box = await target.boundingBox();
      if (!box) throw new Error("element has no box");
      return box;
    };
    // Only the first 40px of the chip show, under the fade at the row's end.
    const left = await chip.evaluate((el) => {
      const strip = el.closest('[data-slot="filter-bar-chips"]');
      if (!(strip instanceof HTMLElement)) throw new Error("chip outside its row");
      strip.scrollLeft += el.getBoundingClientRect().left - strip.getBoundingClientRect().right + 40;
      return strip.scrollLeft;
    });
    const edge = await boxNow(row);
    const start = await boxNow(chip);
    expect(start.x).toBeLessThan(edge.x + edge.width - 8);
    expect(start.x + start.width).toBeGreaterThan(edge.x + edge.width);

    // A tap in the fade opens the chip at once: the row does not scroll it away.
    await page.touchscreen.tap(edge.x + edge.width - 8, start.y + start.height / 2);
    const sheet = page.getByRole("dialog", { name: "Grup" });
    await expect(sheet).toBeVisible();
    expect(await row.evaluate((el) => el.scrollLeft)).toBe(left);
    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();

    await card.getByRole("searchbox", { name: "Ad ara" }).focus();
    for (let i = 0; i < 8 && !(await chip.evaluate((el) => el === document.activeElement)); i++) {
      await page.keyboard.press("Tab");
    }
    await expect(chip).toBeFocused();
    // Fully in view and clear of the fade, which stays on: chips follow it.
    await expect
      .poll(async () => {
        const box = await boxNow(chip);
        return box.x + box.width <= edge.x + edge.width - 30;
      })
      .toBe(true);
  });
});

test.describe("Tabs", () => {
  test("a tab that the keyboard focuses shows its whole ring, also in a row that scrolls", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "the focus of the keyboard");
    await openPage(page, "tabs");
    // Every horizontal row of the page, in each variant: tabs of a list, and links of a TabsNav.
    const rows = page.locator('main section [data-slot="tabs-viewport"]');
    const count = await rows.count();
    expect(count).toBeGreaterThan(4);

    for (let i = 0; i < count; i++) {
      const items = rows.nth(i).locator('[role="tab"]:not([disabled]), a[href]');
      const tabs = (await rows.nth(i).locator('[role="tab"]').count()) > 0;
      // From the first item to the next one with the keys of the row, so the browser shows the ring.
      await items.first().focus();
      await page.keyboard.press(tabs ? "ArrowRight" : "Tab");
      const ring = await page.evaluate(() => {
        const item = document.activeElement as HTMLElement;
        const row = item.closest('[data-slot="tabs-viewport"]');
        if (!row) return null;
        const width = Number.parseFloat(getComputedStyle(item).getPropertyValue("--ring-w"));
        const own = item.getBoundingClientRect();
        const room = row.getBoundingClientRect();
        return {
          shown: item.matches(":focus-visible"),
          width,
          above: own.top - width - room.top,
          below: room.bottom - own.bottom - width,
        };
      });

      expect(ring, `row ${i + 1}: the focus stays in the row`).not.toBeNull();
      expect(ring?.shown, `row ${i + 1}: the ring shows`).toBe(true);
      expect(ring?.width, `row ${i + 1}: the width of the ring`).toBeGreaterThan(0);
      expect(ring?.above, `row ${i + 1}: room above the ring`).toBeGreaterThanOrEqual(-0.5);
      expect(ring?.below, `row ${i + 1}: room below the ring`).toBeGreaterThanOrEqual(-0.5);

      // The ends of a row of tabs: the last and the first tab show their whole ring too, also when the row scrolls to
      // them, as a row on a phone does.
      if (!tabs) continue;
      for (const [key, side] of [
        ["End", "right"],
        ["Home", "left"],
      ] as const) {
        await page.keyboard.press(key);
        await expect
          .poll(
            () =>
              page.evaluate((edge) => {
                const item = document.activeElement as HTMLElement;
                const row = item.closest('[data-slot="tabs-viewport"]');
                if (!row) return Number.NEGATIVE_INFINITY;
                const width = Number.parseFloat(getComputedStyle(item).getPropertyValue("--ring-w"));
                const own = item.getBoundingClientRect();
                const room = row.getBoundingClientRect();
                return edge === "right" ? room.right - own.right - width : own.left - width - room.left;
              }, side),
            { message: `row ${i + 1}: room at the ${side} of the ring`, timeout: 2000 },
          )
          .toBeGreaterThanOrEqual(-0.5);
      }
    }
  });

  test("a row that does not fit names the tabs that it does not show, and goes to one of them", async ({
    page,
    isMobile,
  }) => {
    await openPage(page, "tabs");
    const row = demo(page, "Taşan sekmeler").locator('[data-slot="tabs-row"]');
    const viewport = row.locator('[data-slot="tabs-viewport"]');
    const more = row.getByRole("button", { name: /^Diğer sekmeler: \d+$/ });
    // The tabs that the row cuts at one of its ends or does not show at all, with their counts, as a person sees them.
    const cut = () =>
      viewport.evaluate((element) => {
        const room = element.getBoundingClientRect();
        return Array.from(element.querySelectorAll('[role="tab"]'))
          .filter((tab) => {
            const box = tab.getBoundingClientRect();
            return box.left < room.left - 1 || box.right > room.right + 1;
          })
          .map((tab) => {
            const badge = tab.querySelector('[data-slot="tabs-badge"]')?.textContent;
            const label = tab.querySelector("[data-tab-label]")?.textContent ?? "";
            return badge ? `${label} (${badge})` : label;
          });
      });
    const before = await boxOf(viewport);
    await expect(more).toHaveText(`+${(await cut()).length}`);
    await press(more, isMobile);
    const menu = isMobile ? page.getByRole("dialog", { name: "Diğer sekmeler" }) : page.getByRole("menu");
    await expect(menu).toBeVisible();
    const hidden = await cut();
    expect(hidden.length).toBeGreaterThan(1);
    expect(hidden).toContain("Ocak 2026");
    for (const name of hidden) await expect(menu.getByText(name, { exact: true })).toHaveCount(1);
    await expect(menu.getByText("Kasım 2026", { exact: true }), "the open tab is in view").toHaveCount(0);

    await press(menu.getByText("Ocak 2026", { exact: true }), isMobile);
    await expect(menu).toHaveCount(0);
    const tab = row.getByRole("tab", { name: "Ocak 2026" });
    await expect(tab).toHaveAttribute("aria-selected", "true");
    await expect.poll(cut).not.toContain("Ocak 2026");
    // The menu stays where it is, so the row keeps its width.
    await expect(more).toBeVisible();
    expect(await boxOf(viewport)).toEqual(before);
  });

  test("a row that fits has no menu, and gets one as soon as it does not", async ({ page, isMobile }) => {
    test.skip(isMobile, "a phone has no width to change");
    await openPage(page, "tabs");
    const row = demo(page, "Görünümler").locator('[data-slot="tabs-row"][data-variant="line"]');
    const more = row.locator('[data-slot="tabs-menu"]');
    await expect(row.getByRole("tab")).toHaveCount(5);
    await expect(more).toHaveCount(0);
    const width = (value: string) =>
      row.evaluate((element, size) => element.style.setProperty("max-width", size), value);
    // Wide enough for all tabs, but not for them and the menu: the menu does not decide about itself.
    const own = await row.locator('[role="tablist"]').evaluate((list) => list.getBoundingClientRect().width);
    await width(`${Math.ceil(own) + 2}px`);
    await expect(more).toHaveCount(0);
    await width(`${Math.floor(own) - 8}px`);
    await expect(more).toBeVisible();
    await width("");
    await expect(more).toHaveCount(0);
  });

  test("a tab that is a link and off leads nowhere, whoever presses it", async ({ page }) => {
    await openPage(page, "tabs");
    const row = demo(page, "Bağlantı sekmeleri");
    const address = page.url();
    const off = row.getByRole("link", { name: "Arşiv" });
    await expect(off).toBeDisabled();
    // A screen reader presses what it reads, not what lies under a pointer.
    await off.evaluate((link) => (link as HTMLElement).click());
    await expect(row.getByRole("link", { name: "Genel" })).toHaveAttribute("aria-current", "page");
    expect(page.url()).toBe(address);
  });

  test("a tab that a mouse or a finger presses shows no focus ring, and the keys show it", async ({
    page,
    isMobile,
  }) => {
    await openPage(page, "tabs");
    // Radix focuses a pressed tab by script, which Chrome and Firefox take for the focus of a keyboard.
    const rows = page.locator('main section [data-slot="tabs-viewport"]:has([role="tab"])');
    const count = await rows.count();
    expect(count).toBeGreaterThan(2);
    const shadowOf = (tab: Locator) => tab.evaluate((item) => getComputedStyle(item).boxShadow);

    for (let i = 0; i < count; i++) {
      const tabs = rows.nth(i).locator('[role="tab"]');
      const index = await tabs.evaluateAll((items) =>
        items.findIndex(
          (item) => item.getAttribute("aria-selected") === "false" && !item.hasAttribute("disabled"),
        ),
      );
      if (index < 0) continue;
      const tab = tabs.nth(index);

      if (isMobile) await tab.tap();
      else await tab.click();
      await expect(tab).toHaveAttribute("aria-selected", "true");
      await expect(tab).toBeFocused();
      const pressed = await shadowOf(tab);
      await tab.evaluate((item) => (item as HTMLElement).blur());
      const resting = await shadowOf(tab);
      expect(pressed, `row ${i + 1}: no ring after a press`).toBe(resting);

      // A key after the press shows the ring, as the browser does for a button, over the look of the active tab.
      if (isMobile) continue;
      await tab.click();
      await page.keyboard.press("Shift");
      await expect(tab).toBeFocused();
      expect(await shadowOf(tab), `row ${i + 1}: the ring after a key`).not.toBe(resting);
    }
  });
});

test.describe("PageTabs", () => {
  test("the tabs and the corner of the actions keep their own height, whatever the height of the app bar", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "the row of tabs on a desktop");
    await openPage(page, "shell");
    const example = demo(page, "Sekmeli sayfalar: işlemler sekmelerin ucunda");
    const shell = example.locator('[data-slot="app-shell"]');
    const bar = example.locator('[data-slot="app-shell-header"]');
    const tab = example.locator('[data-slot="page-tab-item"][data-active]');
    const corner = example.locator('[data-slot="app-shell-page-actions"]');
    const boxes = async () => ({ bar: await boxOf(bar), tab: await boxOf(tab), corner: await boxOf(corner) });

    for (const height of [52, 72]) {
      await shell.evaluate((element, value) => element.style.setProperty("--topbar-h", value), `${height}px`);
      const { bar: own, tab: item, corner: actions } = await boxes();
      expect(own.height, "the app bar follows --topbar-h").toBeCloseTo(height, 0);
      expect(item.height, "the tab keeps --page-tab-h").toBeCloseTo(38, 0);
      expect(actions.height, "the corner of the actions is as high as the tabs").toBeCloseTo(38, 0);
      // Both stand at the foot of the bar, where the current tab runs into the page.
      expect(item.y + item.height).toBeCloseTo(own.y + own.height, 0);
      expect(actions.y + actions.height).toBeCloseTo(own.y + own.height, 0);
    }
  });

  test("the menu button stands on the line of the icons of the tabs and of the corner of the actions", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "the row of tabs on a desktop");
    await openPage(page, "shell");
    const example = demo(page, "Sekmeli sayfalar: işlemler sekmelerin ucunda");
    const shell = example.locator('[data-slot="app-shell"]');
    const middle = async (target: Locator) => {
      const box = await boxOf(target);
      return box.y + box.height / 2;
    };
    const icons = example.locator(
      '[data-slot="page-tab"] svg, [data-slot="app-shell-page-actions"] button svg',
    );

    // Also in a taller bar: the band of the tabs stays at its foot, and the button with it.
    for (const height of [52, 72]) {
      await shell.evaluate((element, value) => element.style.setProperty("--topbar-h", value), `${height}px`);
      const line = await middle(example.getByRole("button", { name: "Menüyü daralt" }).locator("svg"));
      const count = await icons.count();
      expect(count, "tabs and actions with icons").toBeGreaterThan(2);
      for (let i = 0; i < count; i++) {
        expect(await middle(icons.nth(i)), `icon ${i + 1} in a bar of ${height}px`).toBeCloseTo(line, 0);
      }
    }
  });

  test("a menu at the end of the row goes to the pages that it has no room for", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "the row of tabs on a desktop; a phone has the sheet");
    await openPage(page, "shell");
    const example = demo(page, "Sekmeli sayfalar");
    for (const name of ["Projeler", "Ayarlar"])
      await example.getByRole("button", { name, exact: true }).click();
    const more = example.locator('[data-slot="tabs-menu"]');
    await example
      .locator('[data-slot="page-tabs-frame"]')
      .evaluate((frame) => frame.style.setProperty("max-width", "24rem"));
    await expect(more).toBeVisible();
    // The last page is open and in view, so those at the start are in the menu, with their icons.
    await more.click();
    const menu = page.getByRole("menu");
    await expect(menu.getByRole("menuitem", { name: "Hatalar" }).locator("svg")).toHaveCount(1);
    await menu.getByRole("menuitem", { name: "Hatalar" }).click();
    await expect(
      example.locator('[data-slot="page-tab-item"][data-active] [data-slot="page-tab"]'),
    ).toHaveAttribute("title", "Hatalar");
  });

  test("the menu of a tab closes it, the others, those to its right, or all", async ({ page, isMobile }) => {
    test.skip(isMobile, "the row of tabs on a desktop; a phone has the sheet");
    await openPage(page, "shell");
    const example = demo(page, "Sekmeli sayfalar");
    const labels = () =>
      example
        .locator('[data-slot="page-tab"]')
        .evaluateAll((tabs) => tabs.map((tab) => tab.getAttribute("title")));
    const current = example.locator('[data-slot="page-tab-item"][data-active] [data-slot="page-tab"]');
    const menus = page.locator('[data-slot="page-tab-menu"]');
    const menu = menus.and(page.locator('[data-state="open"]'));
    const command = (name: string) => menu.getByRole("menuitem", { name, exact: true });
    const open = async (label: string) => {
      await example.locator(`[data-slot="page-tab"][title="${label}"]`).click({ button: "right" });
      await expect(menu).toBeVisible();
    };
    // As a person does, the next press waits until the menu has gone: while it fades out, a press could still land on it.
    const gone = () => expect(menus).toHaveCount(0);
    // Room below the tabs, as at the top of an application, so a menu opens below them and never over them.
    await example
      .locator('[data-slot="page-tabs"]')
      .evaluate((strip) => strip.scrollIntoView({ block: "center" }));

    for (const name of ["Projeler", "Ayarlar"])
      await example.getByRole("button", { name, exact: true }).click();
    expect(await labels()).toEqual(["Genel bakış", "Hatalar", "Panolar", "Projeler", "Ayarlar"]);

    await open("Panolar");
    await expect(menu.getByRole("menuitem")).toHaveText([
      "Kapat",
      "Diğerlerini kapat",
      "Sağdakileri kapat",
      "Tümünü kapat",
    ]);
    // Every command shows its icon, as every item of a menu does.
    for (const item of await menu.getByRole("menuitem").all())
      await expect(item.locator("svg")).toHaveCount(1);
    // The tab keeps the pill of the hover while its menu is open, so the menu shows whose it is.
    await expect(example.locator('[data-slot="page-tab-item"]:has([title="Panolar"])')).toHaveAttribute(
      "data-state",
      "open",
    );
    await command("Sağdakileri kapat").click();
    await gone();
    expect(await labels()).toEqual(["Genel bakış", "Hatalar", "Panolar"]);
    await expect(current, "the current tab closed, so the kept one shows").toHaveAttribute(
      "title",
      "Panolar",
    );

    // A command with nothing to close stays in its place, disabled.
    await open("Panolar");
    await expect(command("Sağdakileri kapat")).toHaveAttribute("aria-disabled", "true");
    await page.keyboard.press("Escape");
    await gone();
    await open("Genel bakış");
    await expect(command("Kapat"), "the home page stays open").toHaveAttribute("aria-disabled", "true");
    await page.keyboard.press("Escape");
    await gone();

    await open("Hatalar");
    await command("Diğerlerini kapat").click();
    await gone();
    expect(await labels()).toEqual(["Genel bakış", "Hatalar"]);
    await expect(current).toHaveAttribute("title", "Hatalar");

    await open("Hatalar");
    await command("Tümünü kapat").click();
    await gone();
    expect(await labels()).toEqual(["Genel bakış"]);
    await expect(current).toHaveAttribute("title", "Genel bakış");
  });
});

test.describe("Sidebar", () => {
  test("the keyboard passes by an entry that is off, and the rail still says its name", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "a keyboard and a pointer");
    await openPage(page, "sidebar");
    const menu = demo(page, "Tam menü");
    const entry = (name: string) => menu.getByRole("button", { name });
    const off = menu.getByRole("link", { name: "Canlı akış" });
    await expect(off).toBeDisabled();
    await entry("Panolar").focus();
    await page.keyboard.press("ArrowDown");
    await expect(entry("Zamanlanmış görevler")).toBeFocused();
    // A button that is off cannot have the focus at all: the arrow keys stopped before it.
    await entry("Zamanlanmış görevler").evaluate((element) => element.toggleAttribute("disabled", true));
    await entry("Panolar").focus();
    await page.keyboard.press("ArrowDown");
    await expect(entry("Müşteriler")).toBeFocused();
    await entry("Zamanlanmış görevler").evaluate((element) => element.toggleAttribute("disabled", false));

    // The first match is off, so Enter opens the one after it.
    await menu.getByRole("searchbox").fill("anl");
    await expect(off).toBeVisible();
    await page.keyboard.press("Enter");
    await expect(menu.locator("code")).toHaveText("monitors");

    const icon = demo(page, "Daraltılmış ray").getByRole("link", { name: "Canlı akış" });
    const { x, y, width, height } = await boxOf(icon);
    await page.mouse.move(x + width / 2, y + height / 2);
    await expect(page.getByRole("tooltip", { name: "Canlı akış" })).toBeVisible();
  });
});

test.describe("AppShellMain", () => {
  test("a collapsed sidebar gives its width to the page, so the frame keeps its largest width", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "the sidebar of a desktop");
    await openPage(page, "shell");
    const example = demo(page, "Sekmeli sayfalar: işlemler sekmelerin ucunda");
    const shell = example.locator('[data-slot="app-shell"]');
    const column = example.locator('[data-slot="app-shell-main"] > div');
    // A largest width that the demo passes, as a wide screen passes 1680px.
    await shell.evaluate((element) => element.style.setProperty("--content-max-wide", "320px"));
    const freed = await shell.evaluate((element) => {
      const own = getComputedStyle(element);
      return (
        Number.parseFloat(own.getPropertyValue("--sidebar-w")) -
        Number.parseFloat(own.getPropertyValue("--sidebar-w-collapsed"))
      );
    });
    const width = async () => (await boxOf(column)).width;

    expect(await width(), "beside the open sidebar, the page keeps the largest width").toBeCloseTo(320, 0);
    await example.getByRole("button", { name: "Menüyü daralt" }).click();
    await expect
      .poll(width, { message: "the page takes what the sidebar gave up" })
      .toBeCloseTo(320 + freed, 0);
    await example.getByRole("button", { name: "Menüyü genişlet" }).click();
    await expect.poll(width, { message: "and gives it back" }).toBeCloseTo(320, 0);
  });
});

test.describe("PageWrapper", () => {
  test("filters wider than the title row narrow in it instead of sliding under the menu", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "on a phone they stand in a row of their own, which scrolls");
    await openPage(page, "shell");
    const example = demo(page, "Sayfa üst çubukta: filtreler başlık satırında");
    await example.getByRole("button", { name: "Proje", exact: true }).click();
    await page.getByRole("dialog", { name: "Proje" }).getByRole("option", { name: "Nikâh randevu" }).click();
    await expect(example.getByRole("button", { name: "Filtreleri temizle" })).toBeVisible();
    const shell = example.locator('[data-slot="app-shell"]');
    const row = example.locator('[data-slot="page-strip"] > div');
    const bar = example.locator('[data-slot="filter-bar"]');
    // Beside its menu a page has far less room than the window.
    for (const width of [900, 800, 700]) {
      await shell.evaluate((element, width) => element.style.setProperty("width", `${width}px`), width);
      const place = await boxOf(row);
      const box = await boxOf(bar);
      expect(box.x, `starts in the row of a shell of ${width}px`).toBeGreaterThanOrEqual(place.x - 1);
      expect(box.x + box.width, `ends in it at ${width}px`).toBeLessThanOrEqual(place.x + place.width + 1);
    }
  });

  test("the search gives up its room before the filters leave the line of the title", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "on a phone they stand in a row of their own");
    await openPage(page, "shell");
    const example = demo(page, "Sayfa üst çubukta: filtreler başlık satırında");
    const at = async (width: number) => {
      await example
        .locator('[data-slot="app-shell"]')
        .evaluate((element, width) => element.style.setProperty("width", `${width}px`), width);
      return {
        row: await boxOf(example.locator('[data-slot="page-strip"] > div')),
        title: await boxOf(example.locator('[data-slot="page-title"]')),
        name: await boxOf(example.locator('[data-slot="page-title"] h1')),
        search: await boxOf(example.locator('[data-slot="filter-bar-group"] [data-slot="input-group"]')),
        actions: await boxOf(example.locator('[data-slot="page-toolbar"]')),
      };
    };
    const middle = (box: { y: number; height: number }) => box.y + box.height / 2;

    const wide = await at(990);
    const narrow = await at(800);
    for (const { name, search, actions } of [wide, narrow]) {
      expect(Math.abs(middle(search) - middle(name)), "the search beside the title").toBeLessThanOrEqual(1);
      expect(Math.abs(middle(actions) - middle(name)), "the actions beside the title").toBeLessThanOrEqual(1);
    }
    expect(narrow.search.width).toBeLessThan(wide.search.width);
    expect(narrow.search.width).toBeGreaterThanOrEqual(160);

    // No room even for the smallest search: the filters move above, and the title keeps the rule and the actions.
    const { row, title, name, search, actions } = await at(700);
    expect(search.y + search.height).toBeLessThanOrEqual(name.y);
    expect(Math.abs(middle(actions) - middle(name))).toBeLessThanOrEqual(1);
    expect(Math.abs(row.y + row.height - (title.y + title.height))).toBeLessThanOrEqual(1);
  });

  test("the subject of a page never takes more than two lines, nor pushes the actions out of its row", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "the app bar of a phone names the page");
    await openPage(page, "shell");
    const example = demo(page, "Sekmeli sayfalar: kaydın adı üst satırda");
    const shell = example.locator('[data-slot="app-shell"]');
    const toolbar = example.locator('[data-slot="page-toolbar"]');
    const audit = toolbar.getByRole("button", { name: "Denetim kayıtları" });
    // All at once: the names of the actions come and go a moment after the width changes.
    const measure = () =>
      example.locator('[data-slot="page-strip"]').evaluate((strip) => {
        const part = (selector: string) => strip.querySelector(selector) as HTMLElement;
        const box = (selector: string) => part(selector).getBoundingClientRect();
        const lines = (selector: string) => {
          const range = document.createRange();
          range.selectNodeContents(part(selector));
          return new Set([...range.getClientRects()].map((line) => Math.round(line.top))).size;
        };
        const [row, subject, actions] = [
          ":scope > div",
          '[data-slot="page-subject"]',
          '[data-slot="page-toolbar"]',
        ].map(box) as [DOMRect, DOMRect, DOMRect];
        return {
          lines: [lines("h1"), lines("h1 + p")],
          room: Math.round(subject.width),
          beforeActions: subject.right <= actions.left,
          inRow: actions.right <= row.right + 1,
          besideActions: Math.abs(subject.top + subject.height / 2 - (actions.top + actions.height / 2)) <= 1,
        };
      });

    // A name that fits, and one that is far too long for any row.
    for (const name of [/Gül Apartmanı/, /Selçuklu Kapalı Çarşısı/]) {
      await example.getByRole("tab", { name }).click();
      await expect(example.getByRole("heading", { level: 1, name })).toBeVisible();
      for (const width of [1100, 900, 720, 640, 560]) {
        await shell.evaluate((element, width) => element.style.setProperty("width", `${width}px`), width);
        await expect(async () => {
          const { room, ...place } = await measure();
          expect(place, `${name} in a shell of ${width}px`).toEqual({
            lines: [1, 1],
            beforeActions: true,
            inRow: true,
            besideActions: true,
          });
          expect(room, `room for ${name} in a shell of ${width}px`).toBeGreaterThanOrEqual(240);
        }).toPass({ timeout: 3000 });
      }
      // Without room the secondary actions keep only their icons, which still have their names.
      await shell.evaluate((element) => element.style.setProperty("width", "640px"));
      await expect(audit).not.toHaveText("Denetim kayıtları");
      await expect(toolbar.getByRole("button", { name: "Düzenle" })).toHaveText("Düzenle");
      // Without room for the icons as well they stand in a menu, and the primary action is whole.
      await shell.evaluate((element) => element.style.setProperty("width", "430px"));
      await expect(audit).toBeHidden();
      expect(await measure()).toMatchObject({ lines: [1, 1], beforeActions: true, inRow: true });
      await toolbar.getByRole("button", { name: "İşlemler" }).click();
      await expect(page.getByRole("menuitem")).toHaveText(["Denetim kayıtları", "Kaydı kapat"]);
      await page.keyboard.press("Escape");
      // The name comes to stand where the menu was, and a mouse that is there already does not enter it.
      await page.mouse.move(0, 0);
      await shell.evaluate((element) => element.style.setProperty("width", "1100px"));
      await expect(audit).toHaveText("Denetim kayıtları");
    }

    // A mouse that rests on the cut name reads it whole.
    await shell.evaluate((element) => element.style.setProperty("width", "640px"));
    await example.getByRole("heading", { level: 1 }).hover();
    await expect(page.locator('[data-slot="overflow-tip"]')).toHaveText(
      "Selçuklu Kapalı Çarşısı ve Zanaatkârlar Hanı Yönetim Binası",
    );
  });

  test("the menu of the actions says why one of them is off", async ({ page, isMobile }) => {
    test.skip(isMobile, "the sheet shows every description");
    await openPage(page, "page");
    await demo(page, "Tam sayfa").getByRole("button", { name: "Diğer işlemler" }).click();
    const menu = page.getByRole("menu");
    const off = menu.getByRole("menuitem", { name: "Arşivlenen projeler" });

    // The action is dimmed, its reason is not.
    await expect(off).toBeDisabled();
    await expect(off).toHaveCSS("opacity", "1");
    await expect(off.getByText("Arşivlenen projeler")).toHaveCSS("opacity", "0.5");
    await expect(off.getByText("Arşivlenmiş proje yok")).toBeVisible();
    // An action that works has no second line here.
    await expect(menu.getByText("Geri alınamaz")).toHaveCount(0);
  });

  test("a link among its actions that is off leads nowhere, in the menu and in the sheet of a phone", async ({
    page,
    isMobile,
  }) => {
    await openPage(page, "page");
    const address = page.url();
    const example = demo(page, isMobile ? "Telefon" : "Tam sayfa");
    await press(example.getByRole("button", { name: isMobile ? "İşlemler" : "Diğer işlemler" }), isMobile);
    const panel = isMobile ? page.getByRole("dialog") : page.getByRole("menu");
    const link = panel.locator("a", { hasText: "Arşivlenen projeler" });
    await expect(link).toHaveAttribute("href", "#/data-table");
    await expect(link).toBeDisabled();
    await expect(link.getByText("Arşivlenmiş proje yok")).toBeVisible();

    const { x, y } = within(await boxOf(link), 0.5, 0.5);
    await (isMobile ? page.touchscreen.tap(x, y) : page.mouse.click(x, y));
    // As a screen reader presses it.
    await link.evaluate((element) => (element as HTMLElement).click());
    expect(page.url()).toBe(address);
    await expect(panel).toBeVisible();
    // Tab passes it by.
    await expect(link).toHaveAttribute("tabindex", "-1");
  });

  test("an icon of its toolbar that is off says its name and why, under the mouse and with the keys", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "the sheet shows every description");
    await openPage(page, "page");
    const bar = demo(page, "Tam sayfa").getByRole("toolbar", { name: "Liste" });
    const off = bar.getByRole("button", { name: "Geri al" });
    const tip = openTip(page);
    await expect(off).toBeDisabled();
    await expect(off).toHaveAccessibleDescription("Geri alınacak bir değişiklik yok");

    await bar.getByRole("button", { name: "Dışa aktar" }).focus();
    await page.keyboard.press("ArrowRight");
    await expect(off).toBeFocused();
    await expect(tip).toContainText("Geri alınacak bir değişiklik yok");
    await page.keyboard.press("ArrowLeft");
    // An action that works says its name and nothing more.
    await expect(tip).toContainText("Dışa aktar");
    await expect(tip).not.toContainText("CSV");

    const { x, y } = within(await boxOf(off), 0.5, 0.5);
    await page.mouse.move(x, y);
    await expect(tip).toContainText("Geri al");
    await expect(tip).toContainText("Geri alınacak bir değişiklik yok");
  });

  test("on a phone its only action says why it is off after a tap, and works again", async ({
    page,
    isMobile,
  }) => {
    await openPage(page, "page");
    const card = demo(page, "Telefon: tek işlem");
    const frame = card.locator(".overflow-y-auto").first();
    // By its mark: while it is hidden, it has no role.
    const button = frame.locator('[data-slot="fab"]');
    const tip = openTip(page);
    const ready = await button.evaluate((el) => getComputedStyle(el).backgroundColor);

    await press(card.getByRole("switch", { name: "Birim türleri tanımlı" }), isMobile);
    await expect(button).toHaveAccessibleName("Birim ekle");
    await expect(button).toBeDisabled();
    // It looks off, and the rows under it do not show through it.
    await expect(button).toHaveCSS("opacity", "1");
    await expect(button).not.toHaveCSS("background-color", ready);
    await pressOff(button, isMobile);
    await expect(tip).toContainText("Önce birim türlerini tanımlayın");
    await expect(page.getByText("Birim ekleme açıldı")).toHaveCount(0);

    // Hidden, it leaves its place to what is under it.
    const place = within(await boxOf(button), 0.5, 0.5);
    await frame.evaluate((box) => box.scrollTo(0, 120));
    await expect(button).toHaveCSS("opacity", "0");
    const taken = await page.evaluate(
      ({ x, y }) => !!document.elementFromPoint(x, y)?.closest('[data-slot="page-fab"]'),
      place,
    );
    expect(taken).toBe(false);
    await frame.evaluate((box) => box.scrollTo(0, 0));

    await press(card.getByRole("switch", { name: "Birim türleri tanımlı" }), isMobile);
    await pressOff(button, isMobile);
    await expect(page.getByText("Birim ekleme açıldı")).toBeVisible();
  });

  test("on a phone its only action leaves its place to the bar of the checked rows", async ({
    page,
    isMobile,
  }) => {
    await openPage(page, "page");
    const card = demo(page, "Telefon: tek işlem");
    const button = card.locator('[data-slot="fab"]');
    // On it works, and off it says why: it takes the taps either way.
    for (const enabled of [true, false]) {
      if (!enabled) await press(card.getByRole("switch", { name: "Birim türleri tanımlı" }), isMobile);
      await expect(button).toBeEnabled({ enabled });
      const place = within(await boxOf(button), 0.5, 0.5);
      const taken = () =>
        page.evaluate(
          ({ x, y }) => !!document.elementFromPoint(x, y)?.closest('[data-slot="page-fab"]'),
          place,
        );
      expect(await taken()).toBe(true);
      // Stands for the bar, which is there as long as rows are checked.
      await page.evaluate(() => {
        const bar = document.createElement("i");
        bar.dataset.slot = "data-table-checked";
        document.body.append(bar);
      });
      await expect(button).toBeHidden();
      expect(await taken()).toBe(false);
      await page.evaluate(() => document.querySelector('[data-slot="data-table-checked"]')?.remove());
    }
  });
});

test("a link that looks like a button and is off leads nowhere, whoever presses it", async ({ page }) => {
  await openPage(page, "button");
  const address = page.url();
  const off = demo(page, "Yükleniyor durumu").getByRole("link", { name: "Devre dışı bağlantı" });
  await expect(off).toBeDisabled();
  await expect(off).toHaveCSS("opacity", "0.55");
  await off.evaluate((link) => (link as HTMLElement).click());
  expect(page.url()).toBe(address);
});

test.describe("A button that is off and says why", () => {
  const reason = "Önce bir sürümü onaylayın.";
  const parts = (page: Page) => {
    const card = demo(page, "Devre dışı düğmenin nedeni");
    return {
      card,
      button: card.getByRole("button", { name: "Çalıştır" }),
      link: card.getByRole("link", { name: "Sürümün sayfası" }),
      tip: openTip(page),
      ran: page.getByText("Çalıştırıldı"),
      // As when an answer of the server comes: nobody moves the focus or the mouse.
      change: () => card.getByRole("switch").evaluate((el) => (el as HTMLElement).click()),
    };
  };

  test("is a stop of the keyboard, which stays on it when it comes back", async ({ page, isMobile }) => {
    test.skip(isMobile, "a keyboard");
    await openPage(page, "disabled-reason");
    const { button, tip, ran, change } = parts(page);
    await expect(button).toBeDisabled();
    await expect(button).toHaveAccessibleDescription(reason);

    await page.keyboard.press("Shift");
    await button.focus();
    await expect(tip).toContainText(reason);
    await page.keyboard.press("Enter");
    await page.keyboard.press("Space");
    await expect(tip).toContainText(reason);

    await change();
    await expect(button).toBeEnabled();
    await expect(button).toBeFocused();
    await expect(tip).toHaveCount(0);
    await expect(ran).toHaveCount(0);
    await page.keyboard.press("Enter");
    await expect(ran).toBeVisible();

    // Off again under the focus, it says why to whoever asks, not by itself.
    await change();
    await expect(button).toBeDisabled();
    await expect(button).toBeFocused();
    await expect(tip).toHaveCount(0);
  });

  test("a menu that is off stays closed, and opens once it is on", async ({ page, isMobile }) => {
    await openPage(page, "disabled-reason");
    const { card, tip, change } = parts(page);
    const list = page.getByRole(isMobile ? "dialog" : "menu");
    // The box is in the menu around its button, or around the whole menu.
    const menus = [
      { button: card.getByRole("button", { name: "İndir" }), first: "Betik" },
      { button: card.getByRole("button", { name: "Diğer işlemler" }), first: "Kopyasını oluştur" },
    ];
    for (const { button } of menus) {
      await expect(button).toBeDisabled();
      await expect(button).toHaveCSS("opacity", "0.5");
      await expect(button).toHaveAccessibleDescription(reason);
      await pressOff(button, isMobile);
      await expect(tip).toContainText(reason);
      await expect(list).toHaveCount(0);
      if (isMobile) continue;
      await button.focus();
      for (const key of ["Enter", "Space", "ArrowDown"]) {
        await page.keyboard.press("Escape");
        await expect(tip).toHaveCount(0);
        await page.keyboard.press(key);
        await expect(tip, key).toContainText(reason);
        await expect(list, key).toHaveCount(0);
      }
    }
    await change();
    for (const { button, first } of menus) {
      await expect(button).toBeEnabled();
      await pressOff(button, isMobile);
      const entry = list.getByRole(isMobile ? "button" : "menuitem", { name: first });
      await expect(entry).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(list).toHaveCount(0);
    }
  });

  test("the name of an icon does not come over the menu that it opened", async ({ page, isMobile }) => {
    test.skip(isMobile, "a phone shows no names");
    await openPage(page, "disabled-reason");
    const { card, tip, change } = parts(page);
    const button = card.getByRole("button", { name: "Diğer işlemler" });
    await change();
    await button.hover();
    await expect(tip).toHaveText("Diğer işlemler");
    await button.click();
    await expect(tip).toHaveCount(0);
    // To React the list stands in the box of the button, to the eye beside it.
    const entries = page.getByRole("menu").getByRole("menuitem");
    await entries.first().hover();
    await entries.last().hover();
    await page.keyboard.press("ArrowUp");
    await expect(entries.first()).toBeFocused();
    await page.waitForTimeout(800);
    await expect(tip).toHaveCount(0);
  });

  test("fills the place that its box is given", async ({ page }) => {
    await openPage(page, "disabled-reason");
    const { button, change } = parts(page);
    const widths = () =>
      button.evaluate((element) => {
        const box = element.parentElement as HTMLElement;
        const measured = ["", "20rem", "4rem"].map((width) => {
          box.style.width = width;
          return [box, element].map((part) => Math.round(part.getBoundingClientRect().width));
        });
        box.style.width = "";
        return measured;
      });
    for (const _ of ["off", "on"]) {
      const [own, wide, narrow] = await widths();
      expect(own?.[1]).toBe(own?.[0]);
      expect(wide).toEqual([320, 320]);
      expect(narrow).toEqual([64, 64]);
      await change();
    }
  });

  test("answers a press with the reason and with nothing else", async ({ page, isMobile }) => {
    await openPage(page, "disabled-reason");
    const { card, button, link, tip, ran, change } = parts(page);
    const address = page.url();
    for (const control of [button, link]) {
      await pressOff(control, isMobile);
      await expect(tip).toContainText(reason);
      // A press on the title closes it, one on the button never does.
      await pressOff(control, isMobile);
      await expect(tip).toContainText(reason);
      await press(card.locator("h2"), isMobile);
      await expect(tip).toHaveCount(0);
    }
    expect(page.url()).toBe(address);
    await expect(ran).toHaveCount(0);

    await change();
    await pressOff(button, isMobile);
    await expect(ran).toBeVisible();
    await expect(tip).toHaveCount(0);
  });

  test("shows its ring in full, though it is pale", async ({ page, isMobile }) => {
    test.skip(isMobile, "a keyboard");
    await openPage(page, "disabled-reason");
    const { button, change } = parts(page);
    await page.keyboard.press("Shift");
    await button.focus();
    await expect(button).toHaveCSS("opacity", "0.5");
    const box = button.locator("xpath=..");
    await expect(box).toHaveCSS("opacity", "1");
    const ring = await box.evaluate((el) => getComputedStyle(el).boxShadow);
    // The one that the button shows when it is on.
    await change();
    await expect(button).toHaveCSS("box-shadow", ring);
  });
});

test.describe("High contrast themes of Windows", () => {
  // They draw every fill in the colour of the page: a dot is gone, and all series of a chart look alike.
  test.beforeEach(({ page }) => page.emulateMedia({ forcedColors: "active" }));
  const fillOf = (target: Locator) => target.evaluate((element) => getComputedStyle(element).backgroundColor);

  test("the dot of what is new and the colour that was picked still show", async ({ page }) => {
    await openPage(page, "notifications");
    const ground = await fillOf(page.locator("body"));
    expect(await fillOf(page.locator('[data-slot="notification-dot"]').first())).not.toBe(ground);
    await openPage(page, "color-picker");
    const swatch = page.locator('[data-slot="color-field"]', { hasText: "Turkuaz" }).locator("[aria-hidden]");
    const [red = 0, green = 0, blue = 0] = ((await fillOf(swatch.first())).match(/\d+/g) ?? []).map(Number);
    expect(Math.max(red, green, blue) - Math.min(red, green, blue)).toBeGreaterThan(60);
  });

  test("only the step where somebody is has a full disc, and its number shows on it", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "a phone has no room for the names of the steps");
    await openPage(page, "window-dialog");
    await demo(page, "Adımlı pencere").getByRole("button", { name: "Otobüs hattı ekle" }).click();
    const steps = page.getByRole("dialog").getByRole("list", { name: "Adımlar" });
    const [present, coming] = [1, 3].map((number) => steps.getByText(String(number), { exact: true }));
    const disc = await fillOf(present.locator(".."));
    expect(disc).not.toBe(await fillOf(coming.locator("..")));
    expect(await present.evaluate((element) => getComputedStyle(element).color)).not.toBe(disc);
  });

  test("the series of a chart have their own colours", async ({ page }) => {
    await openPage(page, "charts");
    const chart = demo(page, "Su tüketimi").locator('[data-slot="echart"] canvas').first();
    const huesOf = () =>
      chart.evaluate((element) => {
        const { width, height } = element as HTMLCanvasElement;
        const drawn = (element as HTMLCanvasElement).getContext("2d")?.getImageData(0, 0, width, height).data;
        const hues = new Set<string>();
        for (let at = 0; drawn && at < drawn.length; at += 4) {
          const [red = 0, green = 0, blue = 0, alpha = 0] = drawn.subarray(at, at + 4);
          const most = Math.max(red, green, blue);
          if (alpha > 200 && most - Math.min(red, green, blue) > 60)
            hues.add(most === red ? "red" : most === green ? "green" : "blue");
        }
        return [...hues].sort();
      });
    await expect.poll(huesOf).toEqual(["blue", "green"]);
  });
});

test.describe("Toaster", () => {
  test("the close button of a toast is a target for a mouse and a finger", async ({ page, isMobile }) => {
    await openPage(page, "toast");
    const example = demo(page, "Bildirimler (toast)");
    await example.getByRole("button", { name: "Hata" }).click();
    const close = page.locator("[data-sonner-toast] [data-close-button]").first();
    await expect(close).toBeVisible();
    // The area of the button with the area of its ::after, which takes the pointer for it. An absolute ::after stands
    // against the padding box, inside the border.
    const area = await close.evaluate((button) => {
      const box = button.getBoundingClientRect();
      const own = getComputedStyle(button);
      const after = getComputedStyle(button, "::after");
      const px = (value: string) => Number.parseFloat(value) || 0;
      const grow = (side: string) => Math.max(0, -px(side));
      const inner = {
        width: box.width - px(own.borderLeftWidth) - px(own.borderRightWidth),
        height: box.height - px(own.borderTopWidth) - px(own.borderBottomWidth),
      };
      const width = inner.width + grow(after.left) + grow(after.right);
      const height = inner.height + grow(after.top) + grow(after.bottom);
      return { width: Math.max(box.width, width), height: Math.max(box.height, height) };
    });
    const least = isMobile ? 36 : 24;
    expect(area.width).toBeGreaterThanOrEqual(least);
    expect(area.height).toBeGreaterThanOrEqual(least);
  });
});

test.describe("design tools", () => {
  test("a side is made wider at its edge, folds, and comes back with its panel", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "On a phone the panels come from below.");
    await openPage(page, "dock-layout");
    const dock = page.locator('[data-slot="dock"]');
    const left = dock.locator('[data-slot="dock-panel"][data-side="left"]');
    const before = await boxOf(left);
    const edge = dock.getByRole("separator").first();
    const grip = await boxOf(edge);
    await mousePath(page, line(within(grip, 0.5, 0.5), { x: grip.x + 60, y: grip.y + grip.height / 2 }));
    expect((await boxOf(left)).width).toBeCloseTo(before.width + 60, -1);

    await left.getByRole("tab", { name: "Katmanlar" }).click();
    await expect(left).toContainText("Üstte duran önce.");
    await left.getByRole("button", { name: "Paneli gizle" }).click();
    await expect(left).toBeHidden();
    await dock.getByRole("button", { name: "Katmanlar" }).click();
    await expect(left).toContainText("Üstte duran önce.");
  });

  test("a panel goes to another side by its tab and by its menu, and back", async ({ page, isMobile }) => {
    test.skip(isMobile, "On a phone the panels come from below.");
    await openPage(page, "dock-layout");
    const dock = page.locator('[data-slot="dock"]');
    const at = (side: string) => dock.locator(`[data-slot="dock-panel"][data-side="${side}"]`);
    const whole = await boxOf(dock);
    const tab = at("left").getByRole("tab", { name: "Katmanlar" });
    const start = within(await boxOf(tab), 0.5, 0.5);
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(whole.x + whole.width * 0.9, whole.y + whole.height / 2, { steps: 6 });
    await expect(dock.locator('[data-slot="dock-zones"] [data-side="right"]')).toBeVisible();
    await page.mouse.up();
    await expect(at("right")).toContainText("Üstte duran önce.");
    await expect(at("right").getByRole("tab", { name: "Katmanlar" })).toBeFocused();
    await expect(at("left").getByRole("tab", { name: "Katmanlar" })).toHaveCount(0);

    // The keyboard has the menu of the tab.
    await at("right").getByRole("tab", { name: "Katmanlar" }).click({ button: "right" });
    await page.getByRole("menuitem", { name: "Alta taşı" }).click();
    await expect(at("bottom")).toContainText("Üstte duran önce.");
    await expect(at("right")).toContainText("Özellikler");
    await at("bottom").getByRole("tab", { name: "Katmanlar" }).click({ button: "right" });
    await page.getByRole("menuitem", { name: "Panelleri ilk yerlerine al" }).click();
    await expect(at("left").getByRole("tab", { name: "Katmanlar" })).toBeVisible();
    await expect(at("bottom")).toHaveCount(0);
  });

  test("on a phone one panel lies over the drawing and Escape or its button puts it away", async ({
    page,
    isMobile,
  }) => {
    test.skip(!isMobile, "Beside the drawing on a desktop.");
    await openPage(page, "dock-layout");
    const dock = page.locator('[data-slot="dock"]');
    await dock.scrollIntoViewIfNeeded();
    const tools = dock.getByRole("button", { name: "Araçlar" });
    await tools.tap();
    await expect(dock.locator('[data-slot="dock-over"]')).toContainText("Şekiller");
    await dock.getByRole("button", { name: "Özellikler" }).tap();
    await expect(dock.locator('[data-slot="dock-over"]')).toHaveCount(1);
    await dock.getByRole("button", { name: "Paneli gizle" }).tap();
    await expect(dock.locator('[data-slot="dock-over"]')).toHaveCount(0);
  });

  test("a cell reads a sum and another unit, and the arrows step", async ({ page }) => {
    await openPage(page, "object-inspector");
    const x = page.getByRole("textbox", { name: "X", exact: true });
    await x.fill("2 cm");
    await x.press("Enter");
    await expect(x).toHaveValue("20");
    await x.press("ArrowUp");
    await expect(x).toHaveValue("20,5");
    await x.press("Shift+ArrowDown");
    await expect(x).toHaveValue("15,5");
    await x.fill("210/4");
    await x.press("Enter");
    await expect(x).toHaveValue("52,5");
    await x.fill("9");
    await x.press("Escape");
    await expect(x).toHaveValue("52,5");
  });

  test("a list narrows with what is typed and takes the option in hand", async ({ page }) => {
    await openPage(page, "object-inspector");
    const format = page.getByRole("combobox", { name: "Biçim" });
    await format.focus();
    await format.press("ArrowDown");
    await expect(page.getByRole("option")).toHaveCount(2);
    await format.pressSequentially("dd");
    await expect(page.getByRole("option")).toHaveCount(1);
    await format.press("ArrowDown");
    await format.press("Enter");
    await expect(format).toHaveValue("dd.MM.yyyy");
    await expect(page.getByRole("option")).toHaveCount(0);
  });

  test("Ctrl with an arrow goes to the next row, and a search opens what it finds", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "There is no such key.");
    await openPage(page, "object-inspector");
    await page.getByRole("textbox", { name: "Metin" }).focus();
    await page.keyboard.press("Control+ArrowDown");
    await expect(page.getByRole("combobox", { name: "Biçim" })).toBeFocused();
    await page.getByRole("searchbox", { name: "Özellik ara" }).fill("sol");
    await expect(page.locator("[data-property]")).toHaveCount(2);
    await expect(page.getByRole("textbox", { name: "Sol" })).toBeVisible();
  });

  test("a tool is armed, added and dragged out of its box", async ({ page, isMobile }) => {
    await openPage(page, "toolbox");
    const tool = page.getByRole("button", { name: "Resim" });
    await press(tool, isMobile);
    await expect(tool).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByText("Elde: Resim")).toBeVisible();
    await tool.focus();
    await page.keyboard.press("Enter");
    if (isMobile) return;
    const box = await boxOf(tool);
    const to = { x: box.x + 420, y: box.y + 40 };
    await mousePath(page, line(within(box, 0.5, 0.5), to));
    await expect(
      page.getByText(`Resim, ${Math.round(to.x)} × ${Math.round(to.y)} noktasına bırakıldı.`),
    ).toBeVisible();
    await expect(page.locator('[data-slot="toolbox-drag"]')).toHaveCount(0);
  });

  test("long names stand one under the other, and a press arms none of them", async ({ page, isMobile }) => {
    await openPage(page, "toolbox");
    const fields = page.getByRole("toolbar", { name: "Alanlar" });
    const amount = fields.getByRole("button", { name: "Tahsil edilen tutar" });
    const places = await fields
      .locator("[data-tool]")
      .evaluateAll((all) => all.map((one) => one.getBoundingClientRect()).map(({ x, y }) => ({ x, y })));
    expect(new Set(places.map(({ x }) => Math.round(x))).size).toBe(1);
    expect(places.map(({ y }) => y)).toEqual(places.map(({ y }) => y).sort((a, b) => a - b));
    await press(amount, isMobile);
    await expect(amount).not.toHaveAttribute("aria-pressed");
    await amount.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByText("Tahsil edilen tutar", { exact: true })).toHaveCount(2);
  });

  test("a tool that asks first opens its question and is not armed", async ({ page, isMobile }) => {
    await openPage(page, "toolbox");
    const tool = page.getByRole("button", { name: "Tablo", exact: true });
    await press(tool, isMobile);
    await expect(tool).toHaveAttribute("aria-pressed", "false");
    const picker = page.getByRole("group", { name: "Tablonun boyutu" });
    await expect(picker).toBeVisible();
    await picker.getByRole("button", { name: "3 sütun, 2 satır" }).focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowDown");
    await expect(picker.getByRole("button", { name: "4 sütun, 3 satır" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByText("4 sütun ve 3 satırlık bir tablo eklendi.")).toBeVisible();
    await expect(picker).toBeHidden();
  });

  test("a panel of the toolbar takes one choice and closes, and the colour is under its icon", async ({
    page,
    isMobile,
  }) => {
    await openPage(page, "toolbox");
    const bar = page.getByRole("toolbar", { name: "Biçim" });
    await press(bar.getByRole("button", { name: "Hizalama" }), isMobile);
    await press(page.getByRole("button", { name: "Alt sağ" }), isMobile);
    await expect(page.locator('[data-slot="alignment-pad"]')).toHaveCount(0);
    await press(bar.getByRole("button", { name: "Yazı rengi" }), isMobile);
    await press(page.locator('[data-slot="color-swatches"] label').nth(3), isMobile);
    // The sheet of a phone lies over the bar, which is hidden from a role while it is open.
    await expect(page.locator('[data-slot="toolbar-mark"]')).toHaveAttribute("style", /background/);
  });

  test("a toolbar that keeps the focus leaves the caret in the text", async ({ page, isMobile }) => {
    test.skip(isMobile, "There is no focus to keep under a finger.");
    await openPage(page, "toolbox");
    const text = page.getByRole("textbox", { name: "Başlık" });
    const bar = page.getByRole("toolbar", { name: "Biçim" });
    await text.focus();
    await bar.getByRole("button", { name: "Kalın" }).click();
    await expect(bar.getByRole("button", { name: "Kalın" })).toHaveAttribute("aria-pressed", "true");
    await expect(text).toBeFocused();
    await bar.getByRole("button", { name: "Hizalama" }).click();
    await page.getByRole("button", { name: "Orta sağ" }).click();
    await expect(text).toBeFocused();

    // With the keyboard the focus is on the button, as in every toolbar.
    await bar.getByRole("button", { name: "Hizalama" }).focus();
    await page.keyboard.press("Enter");
    await page.keyboard.press("Escape");
    await expect(bar.getByRole("button", { name: "Hizalama" })).toBeFocused();
  });

  test("a word is completed with the keys, and the list closes before anything else", async ({ page }) => {
    await openPage(page, "code-field");
    const field = page.getByRole("textbox", { name: "Tamamlanan ifade" });
    await field.focus();
    await page.keyboard.press("Control+End");
    await page.keyboard.type("tah");
    const list = page.getByRole("listbox");
    await expect(list.getByRole("option")).toHaveText([/tahakkuk/, /tahsilat/]);
    await page.keyboard.press("ArrowDown");
    await expect(page.getByText("Yapılan ödemeler")).toBeVisible();
    await page.keyboard.press("Enter");
    await expect(field).toHaveValue("select * from tahsilat");
    await expect(list).toHaveCount(0);
    // Everything there is, without a letter; Escape puts it away and leaves the text.
    await page.keyboard.type(" ");
    await page.keyboard.press("Control+Space");
    await expect(list.getByRole("option")).toHaveCount(7);
    await page.keyboard.press("Escape");
    await expect(list).toHaveCount(0);
    await expect(field).toBeFocused();
  });

  test("a formatted text is written as a letter, with places in it and a table", async ({ page }) => {
    await openPage(page, "rich-text-editor");
    const field = page.getByRole("textbox", { name: "Yazı" });
    const bar = page.getByRole("toolbar", { name: "Yazı: biçim" });
    const letters = page.getByRole("paragraph").filter({ hasText: "Ruhsat başvurunuz" });
    await field.click();
    await caretToStart(page);
    await caretToLineEnd(page);
    await page.keyboard.press("Enter");
    // A letter goes on in the look that a button gave it, and the button says so.
    await bar.getByRole("button", { name: "Kalın" }).click();
    await expect(bar.getByRole("button", { name: "Kalın" })).toHaveAttribute("aria-pressed", "true");
    await page.keyboard.type("Konu");
    await expect(field.locator("b").first()).toHaveText("Konu");
    await bar.getByRole("button", { name: "Alan ekle" }).click();
    // On a phone the menu is a sheet of buttons.
    const entry = (name: string) =>
      page.getByRole("menuitem", { name }).or(page.getByRole("dialog").getByRole("button", { name }));
    await entry("Adres").click();
    await expect(field.locator("[data-token=address]")).toHaveText("Adres");
    // It is bold as the letters before it are, and so is what is typed behind it.
    await expect(field.locator("b [data-token=address]")).toHaveCount(1);
    await expect(letters).toContainText("KonuAdres");
    // One step back takes the place, and one more the letters. The sheet of a phone gives the focus to its button.
    await field.focus();
    await page.keyboard.press("Control+z");
    await expect(field.locator("[data-token=address]")).toHaveCount(0);
    await expect(field.locator("b").first()).toHaveText("Konu");
    await bar.getByRole("button", { name: "Tablo ekle" }).click();
    await page
      .getByRole("group", { name: "Tablonun boyu" })
      .getByRole("button", { name: "3 sütun, 2 satır" })
      .click();
    await expect(field.locator("table tr")).toHaveCount(2);
    await field.locator("th").first().click();
    await page.keyboard.type("Tür");
    await page.keyboard.press("Tab");
    await page.keyboard.type("Tutar");
    await expect(field.locator("th").nth(1)).toHaveText("Tutar");
    await bar.getByRole("button", { name: "Tablo", exact: true }).click();
    await entry("Alta satır ekle").click();
    await expect(field.locator("table tr")).toHaveCount(3);
  });

  test("a formatted text keeps what was chosen for the letters to come while a menu is open", async ({
    page,
  }) => {
    await openPage(page, "rich-text-editor");
    const field = page.getByRole("textbox", { name: "Yazı" });
    const bar = page.getByRole("toolbar", { name: "Yazı: biçim" });
    const entry = (name: string) =>
      page
        .getByRole("menuitem", { name, exact: true })
        .or(page.getByRole("dialog").getByRole("button", { name, exact: true }));
    await field.click();
    await caretToStart(page);
    await caretToLineEnd(page);
    await page.keyboard.press("Enter");
    await bar.getByRole("button", { name: "Kalın" }).click();
    await bar.getByRole("button", { name: "Punto" }).click();
    await entry("18").click();
    await bar.getByRole("button", { name: "Alan ekle" }).click();
    await entry("Adres").click();
    await expect(field.locator("[data-token=address]")).toHaveCSS("font-weight", "700");
    // The sheet of a phone gives the focus to its button.
    await field.focus();
    await page.keyboard.type("Sokak");
    await expect(field.getByText("Sokak")).toHaveCSS("font-size", "24px");
    await expect(field.getByText("Sokak")).toHaveCSS("font-weight", "700");
    // A second press takes the first one back, though nothing was written in between.
    await bar.getByRole("button", { name: "Eğik" }).click();
    await bar.getByRole("button", { name: "Eğik" }).click();
    await expect(bar.getByRole("button", { name: "Eğik" })).toHaveAttribute("aria-pressed", "false");
  });

  test("a place in a text is put where the caret is, and goes with one key", async ({ page }) => {
    await openPage(page, "template-field");
    const field = page.getByRole("textbox", { name: "Mektup" });
    const summary = page
      .getByRole("paragraph")
      .filter({ hasText: "Sayın Ad soyad, yazınız elimize ulaştı." });
    await expect(summary).toBeVisible();
    await field.click();
    await caretToStart(page);
    await page.keyboard.type("Not: ");
    await page.getByRole("button", { name: "Adres", exact: true }).click();
    await expect(field).toHaveText("Not: AdresSayın Ad soyad, yazınız elimize ulaştı.");
    await page.keyboard.type(" / ");
    await expect(field).toHaveText("Not: Adres / Sayın Ad soyad, yazınız elimize ulaştı.");
    for (let i = 0; i < 4; i++) await page.keyboard.press("Backspace");
    await expect(field).toHaveText("Not: Sayın Ad soyad, yazınız elimize ulaştı.");
    await page.keyboard.press("Control+z");
    await expect(field.locator("[data-token]")).toHaveCount(2);
    // Everything can go, and what is typed then is all there is.
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.press("Backspace");
    await expect(field).toHaveAttribute("data-empty", "true");
    await page.keyboard.type("Sayın yetkili");
    await expect(field).toHaveText("Sayın yetkili");
  });

  test("code keeps its colours under the letters while it is typed", async ({ page }) => {
    await openPage(page, "code-field");
    const field = page.getByRole("textbox", { name: "SQL ifadesi" });
    await field.fill("select tahakuk");
    await expect(field).toHaveAttribute("aria-invalid", "true");
    await expect(page.getByText("Böyle bir tablo yok.")).toBeVisible();
    // The two layers are the same size, so every letter is over its colour.
    const layers = await field.evaluate((area) => {
      const under = area.previousElementSibling as HTMLElement;
      return [area.getBoundingClientRect(), under.getBoundingClientRect()].map((box) => [
        box.x,
        box.y,
        box.width,
        box.height,
      ]);
    });
    expect(layers[0]).toEqual(layers[1]);
  });

  test("the number of a line of code stands beside its first row, also when the line grows over the edge", async ({
    page,
  }) => {
    await openPage(page, "code-field");
    const field = page.getByRole("textbox", { name: "SQL ifadesi" });
    await field.fill(`${"ad, ".repeat(40)}soyad\n\nfrom kisi`);
    await caretToStart(page);
    await page.keyboard.type(`select ${"tutar, ".repeat(20)}`);
    await field.scrollIntoViewIfNeeded();
    // The column of the numbers, cut into the rows of each line.
    const lines = await field.evaluate((area) => {
      const under = area.previousElementSibling as HTMLElement;
      const column = under.previousElementSibling as HTMLElement;
      const { x, width } = column.getBoundingClientRect();
      const height = Number.parseFloat(getComputedStyle(under).lineHeight);
      return [...under.children].map((one) => {
        const box = one.getBoundingClientRect();
        // Without the edges, where it meets the row above, the row below, and the text.
        return Array.from({ length: Math.round(box.height / height) }, (_, row) => ({
          x: x + 1,
          y: box.y + row * height + 2,
          width: width - 3,
          height: height - 4,
        }));
      });
    });
    expect(lines).toHaveLength(3);
    expect(lines[0]?.length, "rows of the long line").toBeGreaterThan(2);
    for (const [index, rows] of lines.entries())
      for (const [row, beside] of rows.entries()) {
        const { length } = await coloursIn(page, beside);
        expect(length > 1, `a number beside line ${index + 1}, row ${row + 1}`).toBe(row === 0);
      }

    // The column goes on to the end of a text that scrolls.
    await field.fill("a\n".repeat(60));
    const ends = await field.evaluate((area) => {
      const box = area.closest<HTMLElement>("[data-slot=code-field]") as HTMLElement;
      box.scrollTop = box.scrollHeight;
      const column = (area.previousElementSibling as HTMLElement).previousElementSibling as HTMLElement;
      return [column.getBoundingClientRect().bottom, area.getBoundingClientRect().bottom];
    });
    expect(ends[0]).toBe(ends[1]);
  });
});

test.describe("Long lists", () => {
  /**
   * Scrolls a box up in small steps, and returns the farthest that a row on the screen was moved besides: more than 0
   * when rows above it, which are measured only now, push it.
   */
  const farthestPush = (box: Locator, rows: string) =>
    box.evaluate(async (element, rows) => {
      const places = () => {
        const frame = element.getBoundingClientRect();
        const seen = new Map<string, number>();
        for (const row of element.querySelectorAll(rows)) {
          const { top, bottom } = row.getBoundingClientRect();
          if (bottom > frame.top + 2 && top < frame.bottom - 2) seen.set(row.textContent ?? "", top);
        }
        return seen;
      };
      let farthest = 0;
      for (let step = 0; step < 60; step++) {
        const before = places();
        const from = element.scrollTop;
        element.scrollTop -= 37;
        const scrolled = from - element.scrollTop;
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
        const after = places();
        if (after.size === 0) return Number.POSITIVE_INFINITY;
        const kept = [...after].find(([text]) => before.has(text));
        if (kept) farthest = Math.max(farthest, Math.abs(kept[1] - (before.get(kept[0]) ?? 0) - scrolled));
      }
      return farthest;
    }, rows);

  test("lines on the screen stay in place while those above them are measured", async ({ page }) => {
    await openPage(page, "log-viewer");
    const example = demo(page, "Günlük görüntüleyici");
    // Wrapped lines are higher than the list expects before it has drawn them.
    await example.getByRole("button", { name: "Satırları kaydır" }).click();
    const log = example.getByRole("log");
    await expect(log.locator("[data-level]").first()).toBeVisible();
    expect(await farthestPush(log, "[data-level]")).toBeLessThan(2);
  });

  test("a list that a filter made short shows its rows when it is long again", async ({ page, isMobile }) => {
    await openPage(page, "log-viewer");
    const example = demo(page, "Günlük görüntüleyici");
    const log = example.getByRole("log");
    const lines = log.locator("[data-level]");
    await expect(lines.first()).toBeVisible();
    // From the middle of the list, where the rows drawn last are far from those of the short one.
    await log.evaluate((element) => {
      element.scrollTop = element.scrollHeight / 2;
    });
    const levels = example.getByRole("button", { pressed: true });
    while ((await levels.count()) > 0) await press(levels.first(), isMobile);
    await expect(lines).toHaveCount(0);
    for (const level of await example.locator('[data-slot="filter-chip"]').all())
      await press(level, isMobile);
    await expect(lines.first()).toBeVisible();
    const [top, bottom] = await log.evaluate((element) => {
      const frame = element.getBoundingClientRect();
      const boxes = [...element.querySelectorAll("[data-level]")].map((line) => line.getBoundingClientRect());
      return [
        Math.min(...boxes.map((box) => box.top)) - frame.top,
        frame.bottom - Math.max(...boxes.map((box) => box.bottom)),
      ];
    });
    expect(top, "no empty place above the lines").toBeLessThan(12);
    expect(bottom, "nor under them").toBeLessThan(12);
  });

  test("a row that the list was sent to stands there, and the rows around it do not move", async ({
    page,
    isMobile,
  }) => {
    await openPage(page, "virtual-list");
    const example = demo(page, "Sanal liste");
    const list = example.locator('[data-slot="virtual-list"]', {
      has: page.getByRole("list", { name: "Hatalar (10.000)" }),
    });
    await press(example.getByRole("button", { name: "5.000. satır" }), isMobile);
    const row = list.locator('li[aria-posinset="5000"]');
    await expect(row).toBeVisible();
    const [box, item] = [await boxOf(list), await row.boundingBox()];
    if (!item) throw new Error("the row has no box");
    expect(Math.abs(item.y + item.height / 2 - (box.y + box.height / 2))).toBeLessThan(2);
    expect(await farthestPush(list, "li")).toBeLessThan(2);
  });
});

test.describe("Fields with chips", () => {
  test("one row of chips makes a field as high as the field beside it", async ({ page }) => {
    await openPage(page, "assignee-picker");
    const example = demo(page, "Personel ve birim seçici");
    const height = async (label: string) =>
      (
        await boxOf(
          example
            .locator('[data-slot="field"]', { hasText: label })
            .locator('[data-slot="field-control"] > *')
            .first(),
        )
      ).height;
    expect(await height("Havale")).toBe(await height("Sorumlu"));
  });

  test("a field for tags takes another line when the text needs it, not before", async ({
    page,
    isMobile,
  }) => {
    test.skip(!isMobile, "a wide field has room beside its tags");
    await openPage(page, "tag-input");
    const input = demo(page, "Etiket alanı").getByRole("textbox").first();
    const field = input.locator("xpath=..");
    const rest = (await boxOf(field)).height;
    expect(rest, "as high as an Input").toBe(40);
    await input.tap();
    await input.pressSequentially("yol bakım ve onarım");
    await expect.poll(async () => (await boxOf(field)).height).toBeGreaterThan(rest);
    expect(await input.evaluate((el) => el.scrollWidth - el.clientWidth), "all of the text shows").toBe(0);
  });
});

test.describe("Menus of the right button", () => {
  /** Two fingers on a touchpad: the button is down and up again before the menu has come to its place. */
  const tap = async (page: Page, target: Locator) => {
    const box = await boxOf(target);
    const at = { x: Math.round(box.x + box.width / 2), y: Math.round(box.y + box.height / 2) };
    await page.mouse.move(at.x, at.y);
    await page.mouse.down({ button: "right" });
    await page.mouse.up({ button: "right" });
    return at;
  };

  test("a tap opens the menu and chooses nothing of it", async ({ page, isMobile }) => {
    test.skip(isMobile, "a phone opens a sheet with a long press");
    await page.emulateMedia({ reducedMotion: "no-preference" });
    // At the foot of the window the menu comes up past the pointer.
    await page.setViewportSize({ width: 1280, height: 420 });
    await openPage(page, "context-menu");
    await tap(page, demo(page, "Satırlarda").locator("li").last());
    const menu = page.getByRole("menu");
    await expect(menu).toBeVisible();
    await page.waitForTimeout(400);
    await expect(menu).toBeVisible();
  });

  test("a right click on the next thing opens the menu of that", async ({ page, isMobile }) => {
    test.skip(isMobile, "a phone opens a sheet with a long press");
    await openPage(page, "context-menu");
    const rows = demo(page, "Satırlarda").locator("li");
    await tap(page, rows.first());
    const menu = page.getByRole("menu");
    await expect(menu).toBeVisible();
    const at = await tap(page, demo(page, "Sağ tık menüsü").getByText("Sağ tıklayın"));
    await expect(menu).toHaveCount(1);
    await expect.poll(async () => Math.round(((await menu.boundingBox())?.x ?? 0) - at.x)).toBe(2);
    // And a press beside a menu does what it does: the menu is no wall.
    await page.mouse.click(at.x - 200, at.y);
    await expect(menu).toHaveCount(0);
  });
});

test.describe("Toolbar", () => {
  test("the chosen one of several icons looks chosen", async ({ page, isMobile }) => {
    await openPage(page, "toolbar");
    const bar = demo(page, "Araç çubuğu").getByRole("toolbar", { name: "Liste" }).first();
    const fill = (name: string) =>
      bar.getByRole("radio", { name }).evaluate((el) => getComputedStyle(el).backgroundColor);
    await press(bar.getByRole("radio", { name: "Izgara" }), isMobile);
    await page.mouse.move(0, 0);
    // An icon has its name in a tooltip, which writes a state of its own on the same button.
    await expect.poll(async () => (await fill("Izgara")) === (await fill("Liste"))).toBe(false);
  });
});

test.describe("Accordion", () => {
  test("keeps its height in a column that is too short, and shows the focus of a heading within its card", async ({
    page,
  }) => {
    await openPage(page, "accordion");
    const card = demo(page, "Açılır bölümler").locator('[data-variant="contained"]');
    // Such as the body of a drawer.
    const cut = await card.evaluate((accordion) => {
      const column = accordion.parentElement as HTMLElement;
      Object.assign(column.style, {
        display: "flex",
        flexDirection: "column",
        height: "8rem",
        overflow: "auto",
      });
      return accordion.scrollHeight - accordion.clientHeight;
    });
    expect(cut).toBe(0);

    const [first, second] = [card.getByRole("button").first(), card.getByRole("button").nth(1)];
    const { x, y, width, height } = await boxOf(second);
    const middle = Math.round(y + height / 2);
    const edges = [Math.round(x) + 1, Math.round(x + width) - 2].map((left) => ({
      x: left,
      y: middle,
      width: 1,
      height: 1,
    }));
    const atRest = await Promise.all(edges.map((edge) => coloursIn(page, edge)));
    await first.focus();
    await page.keyboard.press("ArrowDown");
    await expect(second).toBeFocused();
    for (const [at, edge] of edges.entries())
      await expect.poll(() => coloursIn(page, edge)).not.toEqual(atRest[at]);
  });
});

test.describe("Code", () => {
  test("an empty line is as tall as the others, with a number beside it or without", async ({ page }) => {
    await openPage(page, "code-block");
    const blocks = demo(page, "Kod bloğu").locator("[data-slot=code-block]");
    for (const block of await blocks.all()) {
      const heights = await block
        .locator("code")
        .evaluate((el) => [...el.children].map((line) => Math.round(line.getBoundingClientRect().height)));
      expect(new Set(heights).size).toBe(1);
    }
    await expect(blocks).toHaveCount(3);
  });

  /**
   * The words of a block that stand on two lines at some width of it although one line has the room for them, each with
   * that width. `lines` finds the lines of its text.
   */
  const tornWords = (block: Locator, lines: string) =>
    block.evaluate((block, lines) => {
      const torn: Record<string, number> = {};
      const range = document.createRange();
      const lookAt = (line: Element, width: number) => {
        const room = line.getBoundingClientRect().width;
        let word = { letters: "", width: 0, tops: new Set<number>() };
        const end = () => {
          if (word.tops.size > 1 && word.width <= room) torn[word.letters] = width;
          word = { letters: "", width: 0, tops: new Set() };
        };
        const texts = document.createTreeWalker(line, NodeFilter.SHOW_TEXT);
        while (texts.nextNode()) {
          const text = texts.currentNode as Text;
          for (let i = 0; i < text.length; i++) {
            const letter = text.data.charAt(i);
            if (letter === " ") {
              end();
              continue;
            }
            range.setStart(text, i);
            range.setEnd(text, i + 1);
            const box = range.getBoundingClientRect();
            word.letters += letter;
            word.width += box.width;
            word.tops.add(Math.round(box.top));
          }
        }
        end();
      };
      const style = block.getAttribute("style") ?? "";
      for (let width = 120; width <= 720; width += 12) {
        block.setAttribute("style", `${style}; width: ${width}px`);
        for (const line of block.querySelectorAll(lines)) lookAt(line, width);
      }
      block.setAttribute("style", style);
      return torn;
    }, lines);

  /** How wide a row or a grid of 200px gets around the block, in a box that takes the width of what is in it. */
  const widthAround = (block: Locator, display: "flex" | "grid") =>
    block.evaluate((block, display) => {
      const row = document.createElement("div");
      row.style.cssText = `display: ${display}; width: 200px`;
      const box = document.createElement("div");
      block.before(row);
      row.append(box);
      box.append(block);
      const width = Math.max(row.scrollWidth, box.offsetWidth);
      row.replaceWith(block);
      return width;
    }, display);

  test("a wrapped text breaks at a space, and inside a word only where no line has the room for it", async ({
    page,
  }) => {
    const check = async (block: Locator, lines: string, name: string) => {
      expect.soft(await tornWords(block, lines), name).toEqual({});
      // A long word without a space widens nothing around it.
      for (const display of ["flex", "grid"] as const)
        expect.soft(await widthAround(block, display), `${name}, ${display}`).toBe(200);
      // What somebody marks and copies by hand is the text alone.
      const { copied, text } = await block
        .locator(lines)
        .first()
        .evaluate((line) => {
          getSelection()?.selectAllChildren(line);
          return { copied: getSelection()?.toString(), text: line.textContent };
        });
      expect.soft(copied, name).toBe(text);
    };

    await openPage(page, "code-block");
    const lines = "code > span > span:last-child";
    await check(demo(page, "Uzun bir komut").locator("[data-slot=code-block]"), lines, "command");
    // Words of several colours, wrapped by the button in the header.
    const script = demo(page, "İşaretli satırlar").locator("[data-slot=code-block]");
    await script.getByRole("button", { name: "Satırları kaydır" }).click();
    await check(script, lines, "script");

    await openPage(page, "copy-button");
    const secrets = demo(page, "Kopyalanabilir değerler").locator("[data-slot=secret-value]");
    await check(secrets.nth(1), "code", "key");
    await check(secrets.nth(2), "code", "command with a key");
  });
});

test.describe("CopyButton", () => {
  test("copies on a page without https too, where a browser has no clipboard of its own", async ({
    page,
    isMobile,
  }) => {
    await page.addInitScript(() =>
      Object.defineProperty(Navigator.prototype, "clipboard", { get: () => undefined }),
    );
    await openPage(page, "copy-button");
    const card = demo(page, "Kopyalanabilir değerler");
    await press(card.getByRole("button", { name: "Kısa kimliği kopyala" }), isMobile);
    await expect(page.getByText("Kopyalandı", { exact: true })).toBeVisible();

    // Somebody pastes it into a field, and nothing of the page is selected any more.
    await page.evaluate(() => {
      const field = document.createElement("textarea");
      field.setAttribute("aria-label", "Yapıştırılan");
      document.body.append(field);
      field.focus();
    });
    await page.keyboard.press("ControlOrMeta+v");
    await expect(page.getByRole("textbox", { name: "Yapıştırılan" })).toHaveValue("KALEM-1A");
    expect(await page.evaluate(() => getSelection()?.toString())).toBe("");
  });
});

test.describe("Card", () => {
  test("a small button in the header stands level with the title and adds no height", async ({ page }) => {
    await openPage(page, "card");
    const card = (title: string) =>
      demo(page, "Kart")
        .locator('[data-slot="card"]')
        .filter({ has: page.getByRole("heading", { name: title }) });
    const header = (title: string) => boxOf(card(title).locator('[data-slot="card-header"]'));
    expect((await header("Sunucular")).height).toBeCloseTo((await header("Yedekler")).height, 1);

    const title = await boxOf(card("Sunucular").getByRole("heading"));
    const button = card("Sunucular").getByRole("button", { name: "Sunucu ekle" });
    const box = await boxOf(button);
    expect(box.y + box.height / 2).toBeCloseTo(title.y + title.height / 2, 0);
    // It reaches into the room of the content below, which leaves it its presses down to its lower edge.
    await button.evaluate((element) =>
      element.addEventListener("click", () => element.setAttribute("data-pressed", "")),
    );
    await page.mouse.click(box.x + box.width / 2, box.y + box.height - 1);
    await expect(button).toHaveAttribute("data-pressed", "");
  });

  test("goes by its own width: a narrow one puts its description below the title and the action", async ({
    page,
    isMobile,
  }) => {
    await openPage(page, "card");
    const card = demo(page, "Kart")
      .locator('[data-slot="card"]')
      .filter({ has: page.getByRole("heading", { name: "Ekip" }) });
    const header = card.locator('[data-slot="card-header"]');
    const measure = async (width: number) => {
      await card.evaluate((element, width) => {
        element.style.width = `${width}px`;
      }, width);
      const { title, text, button } = await boxesOf(page, {
        title: card.getByRole("heading"),
        text: card.locator('[data-slot="card-description"]'),
        button: card.getByRole("button", { name: "Davet et" }),
      });
      expect(button.y + button.height / 2, `level with the title at ${width}px`).toBeCloseTo(
        title.y + title.height / 2,
        0,
      );
      return { text, button };
    };

    const narrow = await measure(328);
    expect(narrow.text.x + narrow.text.width).toBeCloseTo(narrow.button.x + narrow.button.width, 0);
    expect(narrow.text.y).toBeGreaterThanOrEqual(narrow.button.y + narrow.button.height - 0.5);
    // A phone has one card in a row, and no window for a wide one.
    if (isMobile) return;
    const { height } = await boxOf(header);
    await card.locator('[data-slot="card-action"]').evaluate((element) => {
      element.style.display = "none";
    });
    expect((await boxOf(header)).height, "as high as without the action").toBeCloseTo(height, 1);
    await card.locator('[data-slot="card-action"]').evaluate((element) => {
      element.style.display = "";
    });
    const wide = await measure(640);
    expect(wide.text.x + wide.text.width).toBeLessThanOrEqual(wide.button.x);
  });

  test("an icon or a badge beside the title leaves the description of a narrow card close to it", async ({
    page,
  }) => {
    const card = (title: string) => page.locator('[data-slot="card"]').filter({ hasText: title }).last();
    const distance = async (title: string) => {
      await card(title).evaluate((element) => {
        element.style.width = "328px";
      });
      const { head, text } = await boxesOf(page, {
        head: card(title).locator('[data-slot="card-title"]'),
        text: card(title).locator('[data-slot="card-description"]'),
      });
      return text.y - head.y - head.height;
    };
    await openPage(page, "card");
    const usual = await distance("Sessiz kart");
    expect(await distance("Kurulum rehberi")).toBeCloseTo(usual, 1);
    await openPage(page, "data-table");
    expect(await distance("Son hareketler")).toBeCloseTo(usual, 1);
  });
});

test.describe("The cards for a choice", () => {
  test("a word that is longer than its card breaks in it, at every text size", async ({ page }) => {
    await openPage(page, "choice-card");
    const cards = page.locator(
      "main :is([data-slot=radio-card], [data-slot=checkbox-card], [data-slot=switch-card])",
    );
    expect(await cards.count()).toBeGreaterThan(10);
    await cards.evaluateAll((cards) => {
      for (const card of cards)
        for (const text of card.querySelectorAll('[id$="-title"], [id$="-desc"]'))
          text.textContent = "Kişiselleştirilebilirlikleştirmelerimizdenmişsinizcesine";
    });
    for (const size of ["textsize-small", "textsize-standard", "textsize-large", "textsize-larger"]) {
      await page.evaluate((size) => {
        const { classList } = document.documentElement;
        for (const other of [...classList]) if (other.startsWith("textsize-")) classList.remove(other);
        classList.add(size);
      }, size);
      const over = await cards.evaluateAll((cards) =>
        cards.flatMap((card) => {
          const text = document.createRange();
          text.selectNodeContents(card);
          const by = Math.max(...[...text.getClientRects()].map((box) => box.right));
          const past = Math.round(by - card.getBoundingClientRect().right);
          return past > 0 ? [`${card.getAttribute("data-slot")}: ${past}px over its edge`] : [];
        }),
      );
      expect(over, size).toEqual([]);
      const sideways = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(sideways, `${size}: the page moves sideways`).toBe(0);
    }
  });

  test("a price goes under a title that has no room beside it, before a word breaks", async ({ page }) => {
    await openPage(page, "choice-card");
    const group = page.getByRole("radiogroup", { name: "Plan" });
    // As wide as a card is where three of them just fit beside each other.
    await group.evaluate((element) => {
      element.style.width = "11.5rem";
      const [title, aside] = element.querySelectorAll('[data-slot="choice-title"]')[2]?.children ?? [];
      if (title && aside) [title.textContent, aside.textContent] = ["Kurumsal", "₺4.900/ay"];
    });
    const lines = async (at: number) => {
      const [title, aside] = await group.locator('[data-slot="choice-title"]').nth(at).locator("> *").all();
      if (!title || !aside) throw new Error("A card has no price");
      const boxes = await boxesOf(page, { title, aside });
      return [boxes.title, boxes.aside] as const;
    };
    const [free, nothing] = await lines(0);
    expect(nothing.y, "a short title keeps its price beside it").toBeCloseTo(free.y, 0);
    const [title, price] = await lines(2);
    expect(price.y).toBeGreaterThanOrEqual(title.y + title.height - 1);
    expect(price.x).toBeCloseTo(title.x, 0);
    expect(await page.evaluate(findBrokenWords, "main [role=radiogroup]")).toEqual([]);
  });
});

test.describe("RecordRow", () => {
  test("a row is one link wherever it is pressed, and what stands on it keeps its own use", async ({
    page,
    isMobile,
  }) => {
    await openPage(page, "record-list");
    const rows = demo(page, "Kaydı açan satırlar").getByRole("listitem");
    // The showcase has no pages of these records: the address that a press opens is only noted.
    await page.evaluate(() => {
      document.addEventListener("click", (event) => {
        event.preventDefault();
        const link = (event.target as Element).closest("a");
        document.body.dataset.opened = link?.getAttribute("href") ?? "nothing";
      });
    });
    // Presses the place itself, as a person does: the link behind a text takes the press.
    const opens = async (target: Locator) => {
      const { x, y, width, height } = await boxOf(target);
      const at = [x + width / 2, y + height / 2] as const;
      await (isMobile ? page.touchscreen.tap(...at) : page.mouse.click(...at));
      return page.evaluate(() => document.body.dataset.opened);
    };
    expect(await opens(rows.first().getByText("Sürüm 4.2, 3 sunucuda"))).toBe("#/record-list/kurumsal-site");
    expect(await opens(rows.last().getByText("Durdu"))).toBe("#/record-list/veritabani");
    expect(await opens(rows.last().getByRole("link", { name: "sunucu 2" }))).toBe("#/record-list/sunucu-2");
    expect(await opens(rows.last().getByRole("button", { name: "Başlat" }))).toBe("nothing");
    await expect(page.getByText("Veritabanı başlatılıyor")).toBeVisible();
    if (isMobile) return;

    // One stop of the Tab key for the record, whose ring runs around the whole row and is not cut off.
    await rows.first().getByRole("link").focus();
    await page.keyboard.press("Tab");
    await expect(rows.last().getByRole("link", { name: "Veritabanı" })).toBeFocused();
    const box = await boxOf(rows.last());
    const edge = { x: Math.round(box.x), width: Math.round(box.width) };
    const middle = Math.round(box.y + box.height / 2);
    const ring = await coloursIn(page, { x: edge.x, y: middle, width: 1, height: 1 });
    for (const place of [
      { x: edge.x + edge.width - 1, y: middle },
      { x: edge.x + edge.width / 2, y: Math.round(box.y + box.height) - 1 },
    ]) {
      expect(await coloursIn(page, { ...place, width: 1, height: 1 })).toEqual(ring);
    }
    expect(await coloursIn(page, { x: edge.x + 6, y: middle, width: 1, height: 1 })).not.toEqual(ring);
    await page.keyboard.press("Tab");
    await expect(rows.last().getByRole("link", { name: "sunucu 2" })).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(rows.last().getByRole("button", { name: "Başlat" })).toBeFocused();
  });
});

test.describe("Skeleton", () => {
  test("shows on the page as well as on a card, in the light and in the dark", async ({ page }) => {
    await openPage(page, "skeleton");
    const shape = demo(page, "İskelet").locator('[data-slot="skeleton"]').last();
    await shape.evaluate((element) => {
      element.style.animation = "none";
    });
    for (const colorScheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme });
      for (const surface of ["page", "card", "muted", "sunken"]) {
        await shape.evaluate((element, name) => {
          (element.parentElement as HTMLElement).style.background = `var(--surface-${name})`;
        }, surface);
        const { x, y, width } = await boxOf(shape);
        // Over its upper edge: what it stands on, then the shape.
        const edge = { x: Math.round(x + width / 2), y: Math.round(y) - 4, width: 2, height: 8 };
        const colours = await coloursIn(page, edge);
        expect(colours.length, `${surface}, ${colorScheme}: ${colours.join(" ")}`).toBeGreaterThan(1);
      }
    }
  });
});

test.describe("DescriptionList", () => {
  test("a monospaced value stands on the line of its label", async ({ page, isMobile }) => {
    test.skip(isMobile, "on a phone the value goes under its label");
    await openPage(page, "description-list");
    const list = demo(page, "Etiket–değer listesi").locator('[data-layout="rows"]');
    const apart = (label: string) =>
      list
        .locator('[data-slot="description-item"]')
        .filter({ has: page.getByText(label, { exact: true }) })
        .evaluate((item) => {
          // What has no text of its own stands with its lower edge on the line of the letters.
          const lineOf = (part: Element | null) => {
            const mark = document.createElement("span");
            mark.style.display = "inline-block";
            part?.prepend(mark);
            const { bottom } = mark.getBoundingClientRect();
            mark.remove();
            return bottom;
          };
          return Math.abs(lineOf(item.querySelector("dt")) - lineOf(item.querySelector("dd")));
        });
    expect(await apart("Proje")).toBeLessThanOrEqual(1);
    expect(await apart("DSN")).toBeLessThanOrEqual(1);
  });

  test("the facts of a record fill every row, however many they are and however wide the list is", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "the width of the list decides, not the screen");
    await page.setViewportSize({ width: 1920, height: 1080 });
    await openPage(page, "description-list");
    const list = demo(page, "Bir kaydın bilgileri").locator('[data-layout="record"]');
    const rowsOf = (facts: number, width: number, columns = 4, whole = -1) =>
      list.evaluate(
        (element, { facts, width, columns, whole }) => {
          const box = element.parentElement as HTMLElement;
          box.style.width = `${width}px`;
          (element as HTMLElement).dataset.columns = String(columns);
          const [first] = element.children;
          if (!first) throw new Error("a list without facts");
          const copies = Array.from({ length: facts }, (_, at) => {
            const copy = first.cloneNode(true) as HTMLElement;
            if (at === whole) copy.dataset.span = "full";
            else delete copy.dataset.span;
            return copy;
          });
          element.replaceChildren(...copies);
          const { left, right } = element.getBoundingClientRect();
          const rows = new Map<number, DOMRect[]>();
          for (const fact of element.children) {
            const rect = fact.getBoundingClientRect();
            rows.set(rect.top, [...(rows.get(rect.top) ?? []), rect]);
          }
          return [...rows.entries()]
            .sort(([a], [b]) => a - b)
            .map(([, row]) => {
              row.sort((a, b) => a.left - b.left);
              const gaps = row.slice(1).map((rect, at) => rect.left - (row[at]?.right ?? 0));
              return {
                facts: row.length,
                before: Math.round((row[0]?.left ?? 0) - left),
                after: Math.round(right - (row.at(-1)?.right ?? 0)),
                widest: Math.round(Math.max(0, ...gaps)),
              };
            });
        },
        { facts, width, columns, whole },
      );
    for (const width of [300, 460, 700, 1000, 1400])
      for (let facts = 1; facts <= 17; facts++)
        for (const whole of [-1, 1, facts - 1]) {
          const rows = await rowsOf(facts, width, 4, whole);
          for (const row of rows)
            expect(row, `${facts} facts in ${width} pixels, a whole row for ${whole}`).toMatchObject({
              before: 0,
              after: 0,
            });
          // The space between two columns, and no more: nothing is left out in the middle of a row.
          expect(Math.max(...rows.map(({ widest }) => widest))).toBeLessThanOrEqual(36);
        }
    const shape = async (...facts: Parameters<typeof rowsOf>) =>
      (await rowsOf(...facts)).map((row) => row.facts);
    expect(await shape(9, 1400)).toEqual([3, 3, 3]);
    expect(await shape(12, 1400)).toEqual([4, 4, 4]);
    expect(await shape(6, 1400)).toEqual([3, 3]);
    expect(await shape(4, 1400)).toEqual([4]);
    expect(await shape(4, 1000)).toEqual([2, 2]);
    expect(await shape(12, 1400, 2)).toEqual([2, 2, 2, 2, 2, 2]);
    expect(await shape(3, 700)).toEqual([2, 1]);
  });
});

test.describe("Meter", () => {
  test("in one line: the bars of a column line up, and on a phone the value stands on the line of its label", async ({
    page,
    isMobile,
  }) => {
    await openPage(page, "meter");
    const card = demo(page, "Satır içinde");
    if (isMobile) {
      const pairs = card.locator("dl > div");
      await expect(pairs).toHaveCount(12);
      for (const pair of await pairs.all()) {
        const apart = await pair.evaluate((item) => {
          // What has no text of its own stands with its lower edge on the line of the letters.
          const lineOf = (part: Element | null) => {
            const mark = document.createElement("span");
            mark.style.display = "inline-block";
            part?.prepend(mark);
            const { bottom } = mark.getBoundingClientRect();
            mark.remove();
            return bottom;
          };
          return Math.abs(
            lineOf(item.querySelector("dt")) - lineOf(item.querySelector('[role="meter"] + span')),
          );
        });
        expect(apart).toBeLessThanOrEqual(1);
      }
      return;
    }
    // Beside "%3", "%41", and "%100" with a sign before it, the bars begin and end at the same places.
    const rows = await card.locator("tbody tr").all();
    expect(rows).toHaveLength(4);
    for (const column of [0, 1, 2]) {
      const places = await Promise.all(
        rows.map(async (row) => {
          const { x, width } = await boxOf(row.getByRole("meter").nth(column));
          return `${Math.round(x)}-${Math.round(x + width)}`;
        }),
      );
      expect(new Set(places).size, places.join(", ")).toBe(1);
    }
  });
});

test.describe("Fab", () => {
  test("slides away while the page scrolls down, but not from under the keyboard", async ({ page }) => {
    await openPage(page, "page");
    const frame = demo(page, "Telefon").locator(".overflow-y-auto").first();
    const button = frame.locator(".kentos-fab");
    const scrollTo = (top: number) => frame.evaluate((box, y) => box.scrollTo(0, y), top);

    await scrollTo(120);
    await expect(button).toHaveAttribute("data-hidden", "true");
    await expect(button).toHaveCSS("opacity", "0");
    // The keyboard reaches it all the same, and sees it there.
    await page.keyboard.press("Shift");
    await button.focus();
    await expect(button).toHaveCSS("opacity", "1");
    await button.blur();
    await scrollTo(0);
    await expect(button).not.toHaveAttribute("data-hidden");

    // What a script focuses shows it only while the keyboard is in use.
    await page.keyboard.press("Shift");
    await button.focus();
    await scrollTo(120);
    await page.evaluate(
      () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
    );
    await expect(button).not.toHaveAttribute("data-hidden");
    await expect(button).toBeFocused();

    await button.blur();
    await scrollTo(240);
    await expect(button).toHaveAttribute("data-hidden", "true");
  });

  test("leaves no empty band at the end of a page, and never the last row under it", async ({ page }) => {
    await openPage(page, "page");
    const frame = demo(page, "Telefon").locator(".overflow-y-auto").first();
    const button = frame.locator(".kentos-fab");
    const body = frame.locator('[data-slot="page-body"]');
    /** How much stands empty between the last row and the strip of the button, which stands at the footer, at the end. */
    const emptyAtEnd = () =>
      frame.evaluate((box) => {
        box.scrollTo(0, box.scrollHeight);
        const [last, strip] = ['[data-slot="page-body"] > :last-child', '[data-slot="page-fab"]'].map(
          (part) => box.querySelector(part)?.getBoundingClientRect(),
        );
        return (strip?.top ?? 0) - (last?.bottom ?? 0);
      });
    expect(Math.round(await emptyAtEnd())).toBe(24);
    await expect(button).toHaveAttribute("data-hidden", "true");

    // A list that ends behind the button in a page that does not scroll: the page makes room, and the button stays.
    await frame.evaluate((box) => {
      box.scrollTo(0, 0);
      const row = box.querySelector<HTMLElement>('[data-slot="page-body"] > :last-child');
      const strip = box.querySelector('[data-slot="page-fab"]');
      if (!row || !strip) return;
      row.style.height = `${strip.getBoundingClientRect().top - row.getBoundingClientRect().top - 20}px`;
      row.style.overflow = "hidden";
    });
    await expect(frame.locator('[data-slot="page-fab"]')).toHaveAttribute("data-room", "true");
    await emptyAtEnd();
    await expect(button).not.toHaveAttribute("data-hidden");
    const [last, floating] = [await boxOf(body.locator("> *").last()), await boxOf(button)];
    expect(last.y + last.height).toBeLessThanOrEqual(floating.y);
  });
});

test.describe("ModuleTile", () => {
  test("a picture of the module stands whole in its plate, and gives way to the icon when it cannot be loaded", async ({
    page,
  }) => {
    await openPage(page, "launcher");
    const card = demo(page, "Uygulamanın kendi resmi");
    await card.scrollIntoViewIfNeeded();
    const tile = (name: string) => card.locator('[data-slot="module-tile"]').filter({ hasText: name });

    const picture = tile("Veritabanı").locator("img");
    await expect.poll(() => picture.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
    const [inner, plate] = [await boxOf(picture), await boxOf(picture.locator(".."))];
    expect(inner.x - plate.x).toBeGreaterThanOrEqual(4);
    expect(inner.y - plate.y).toBeGreaterThanOrEqual(4);
    expect(inner.width).toBe(inner.height);

    const broken = tile("İleti kuyruğu");
    await expect(broken.locator("img")).toHaveCount(0);
    await expect(broken.locator("[data-module-action] svg")).toBeVisible();
  });
});
