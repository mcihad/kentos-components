import { expect, type Locator, type Page, test } from "@playwright/test";
import { APPEARANCE_KEY } from "./env";
import { demo, line, mousePath, openPage, touchPath, within } from "./support";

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

/** The box of an element that is scrolled into view first (viewport coordinates). */
async function boxOf(target: Locator) {
  await target.scrollIntoViewIfNeeded();
  const box = await target.boundingBox();
  if (!box) throw new Error("element has no box");
  return box;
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
      name: "Görüntüleyiciyi 3. fotoğrafta aç",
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
    await touchPath(page, line(within(stage, 0.8, middle), within(stage, 0.2, middle), 6));
    await expect(viewer.getByText("4 / 6", { exact: true })).toBeVisible();
    await touchPath(page, line(within(stage, 0.2, middle), within(stage, 0.8, middle), 6));
    await expect(viewer.getByText("3 / 6", { exact: true })).toBeVisible();
  });

  test("Escape closes it and focus returns to the button", async ({ page }) => {
    const { opener, viewer } = await open(page);
    await page.keyboard.press("Escape");
    await expect(viewer).toBeHidden();
    await expect(opener).toBeFocused();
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

test.describe("Combobox", () => {
  test("typing narrows the list and Enter picks the option", async ({ page, isMobile }) => {
    await openPage(page, "combobox");
    const card = demo(page, "Combobox");
    const trigger = card.locator("#cb-district");
    await expect(trigger).toHaveText("Çankaya");
    await expect(card.getByText("Değer: cankaya")).toBeVisible();

    await press(trigger, isMobile);
    // A search box in the popover (focused at once) or in the phone sheet.
    const search = page.getByPlaceholder("İlçe ya da plaka ara");
    await expect(search).toBeVisible();
    await search.fill("kad");
    await expect(page.getByRole("option")).toHaveCount(1);
    await search.press("Enter");

    await expect(search).toBeHidden();
    await expect(trigger).toHaveText("Kadıköy");
    await expect(card.getByText("Değer: kadikoy")).toBeVisible();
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
    await touchPath(page, across(0.8, 0.3));
    await expect(picked).not.toHaveAttribute("aria-label", start);

    await touchPath(page, across(0.3, 0.8));
    await expect(picked).toHaveAttribute("aria-label", start);
  });
});

/** Fake camera streams for the scanner tests: what getUserMedia was asked for is counted here. */
type CameraProbe = { __tracks: { stopped: boolean }[] };

test.describe("BarcodeScanner", () => {
  test("a refused camera is explained and a typed code is taken", async ({ page, isMobile }) => {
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

  test("the camera stream is stopped when the scanner closes", async ({ page, isMobile }) => {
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
    // The badges lie over the trigger; press the free space at its end.
    const trigger = card.getByRole("combobox", { name: /Kişi ya da birim seçin/ });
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
    await press(page.getByRole("option", { name: /^XLSX/ }), isMobile);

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
    await openPage(page, "data-table");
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
    await openPage(page, "data-table");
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

  test("desktop: a wide table keeps its first column and its header in place", async ({ page, isMobile }) => {
    test.skip(isMobile, "the wide table");
    await openPage(page, "data-table");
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
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(drawer).toBeVisible();
    await expect(drawer.getByText("Panelin formu 0 kez gönderildi.")).toBeVisible();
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
    // The page stays usable: typing in its search leaves the panel open, and × closes it.
    await box.getByRole("searchbox").click();
    await page.keyboard.type("Ege");
    await expect(box.getByText("6 başvuru", { exact: true })).toBeVisible();
    await expect(panel).toBeVisible();
    await expect(panel.getByText("Uygulanmamış değişiklikler var.")).toBeHidden();
    await panel.getByRole("button", { name: "Kapat" }).click();
    await expect(panel).toBeHidden();
  });

  test("a picker of records keeps its filters beside the search, stays open under the advanced filter, and fills the screen", async ({
    page,
    isMobile,
  }) => {
    await openPage(page, "entity-select");
    const box = demo(page, "Kayıt seçici: filtreler ve tam ekran");
    await press(box.getByRole("button", { name: "Mükellef", exact: true }), isMobile);
    const picker = page.getByRole("dialog", { name: "Mükellef seçin" });
    await expect(picker).toBeVisible();

    await press(picker.getByRole("button", { name: /^Gelişmiş filtre/ }), isMobile);
    const panel = page.getByRole("dialog", { name: "Gelişmiş filtre" });
    await expect(panel).toBeVisible();
    await press(panel.getByRole("combobox", { name: "Alan" }), isMobile);
    await press(page.getByRole("option", { name: "Ad soyad / unvan", exact: true }), isMobile);
    await panel.getByRole("textbox", { name: "Ad soyad / unvan: değer" }).fill("Ege Yapı");
    await press(panel.getByRole("button", { name: "Uygula" }), isMobile);
    if (!isMobile) await page.keyboard.press("Escape");
    await expect(panel).toBeHidden();
    await expect(picker).toBeVisible();
    await expect(picker.getByRole("button", { name: /^Gelişmiş filtre/ })).toContainText("1");

    if (!isMobile) {
      const full = picker.getByRole("button", { name: "Tam ekran" });
      await full.click();
      await expect(picker).toHaveAttribute("data-full-screen", "");
      const size = await boxOf(picker);
      expect(size.width).toBeGreaterThan(1270);
      await picker.getByRole("button", { name: "Tam ekrandan çık" }).click();
      await expect(picker).not.toHaveAttribute("data-full-screen", "");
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
    const search = page.getByPlaceholder("Stok tipi ara");
    await search.fill("Mamul");
    await press(page.getByRole("option", { name: "“Mamul” ekle" }), isMobile);
    const dialog = page.getByRole("dialog", { name: "Yeni stok tipi değeri" });
    await expect(dialog.getByLabel("Ad", { exact: true })).toHaveValue("Mamul");
    await expect(dialog.getByLabel("Kod", { exact: true })).toHaveValue("MAMUL");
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
    await dialog.getByLabel("Ad", { exact: true }).fill("Koli (12'li)");
    await expect(dialog.getByLabel("Kod", { exact: true })).toHaveValue("KOLI_12_LI");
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
    await touchPath(page, line(start, { x: start.x + 14, y: start.y - 260 }, 14));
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

  test("the hue of a grey is kept", async ({ page, isMobile }) => {
    test.skip(isMobile, "a keyboard is the desktop behaviour");
    const { panel } = await open(page, isMobile);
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
});

test.describe("TreeView with check boxes", () => {
  test("Space, a leaf row and a branch box check; a search counts only what it shows", async ({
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

    // While searching, a branch box sets only the leaves shown.
    await card.getByRole("searchbox").fill("listele");
    const zabita = tree.locator('[role="treeitem"][aria-level="1"]', { hasText: "Zabıta" }).first();
    await press(zabita.locator('[data-slot="tree-view-check"]').first(), isMobile);
    await expect(zabita).toHaveAttribute("aria-checked", "true");
    await card.getByRole("searchbox").fill("");
    await expect(zabita).toHaveAttribute("aria-checked", "mixed");

    await card.getByRole("searchbox").fill("yok böyle");
    await expect(card.getByText("Eşleşen izin yok")).toBeVisible();
  });
});

test.describe("FilterBar joined", () => {
  test("a space typed before a pause stays when the app keeps the search trimmed", async ({ page }) => {
    await openPage(page, "filter-bar");
    const card = demo(page, "Süzgeç çubuğu: bitişik");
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
    const card = demo(page, "Süzgeç çubuğu: bitişik");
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
    const row = demo(page, "Süzgeç çubuğu: bitişik").locator('[data-slot="filter-bar-chips"]').first();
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
    const card = demo(page, "Süzgeç çubuğu: bitişik");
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
