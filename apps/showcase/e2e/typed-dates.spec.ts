import { expect, type Locator, type Page, test } from "@playwright/test";
import { demo, freezeTime, openPage } from "./support";

// Days and times that are typed (lib/typed-value): a form is not sent with a text that says no value, so it cannot store
// something else than what its fields show.

const press = (target: Locator, isMobile: boolean) => (isMobile ? target.tap() : target.click());

/** Types in place of what stands in a field. */
async function typeOver(field: Locator, text: string) {
  await field.click();
  await field.press("ControlOrMeta+a");
  if (text) await field.pressSequentially(text);
  else await field.press("Delete");
}

const noTime = "Geçerli bir saat yazın (SS:DD).";
const noDay = "Geçerli bir tarih yazın (GG.AA.YYYY).";
const outside = "08:00 – 17:30 arasında bir saat yazın.";

test.describe("A form with typed days and times", () => {
  const card = (page: Page) => demo(page, "Formda yazılan tarih ve saat");
  const day = (page: Page) => card(page).locator("#tf-from");
  const time = (page: Page) => card(page).locator("#tf-from-time");
  const remind = (page: Page) => card(page).locator("#tf-remind");
  const until = (page: Page) => card(page).locator("#tf-until");
  const save = (page: Page) => card(page).getByRole("button", { name: "Kaydet" });
  const alert = (page: Page) => card(page).getByRole("alert");
  const expectSaved = (page: Page, text: string) =>
    expect(card(page).getByRole("status")).toHaveText(`Kaydedilen: ${text}`);
  const expectNothingSaved = (page: Page) =>
    expect(card(page).getByRole("status")).toHaveText("Henüz kaydedilmedi.");

  test.beforeEach(({ page }) => openPage(page, "date-time-picker"));

  test("is not sent while a text says no value, also straight from its field", async ({ page, isMobile }) => {
    const cases: [field: Locator, typed: string, shown: string, message: string][] = [
      [remind(page), "9:3", "09:3", noTime],
      [remind(page), "18", "18", outside],
      [remind(page), "1845", "18:45", outside],
      // An empty one would do here, so nothing but the text can tell that it is wrong.
      [until(page), "12.0", "12.0", noDay],
      [until(page), "31022026", "31.02.2026", noDay],
      [day(page), "31022026", "31.02.2026", noDay],
      [time(page), "2:5", "02:5", noTime],
    ];
    for (const [field, typed, shown, message] of cases) {
      const before = await field.inputValue();
      await typeOver(field, typed);
      await press(save(page), isMobile);
      await expect(alert(page)).toHaveText(message);
      await expect(field).toBeFocused();
      await expect(field).toHaveValue(shown);
      await expect(field).toHaveAttribute("aria-invalid", "true");
      await expect(field).toHaveAccessibleDescription(new RegExp(message.slice(0, 20)));
      await expectNothingSaved(page);
      // Escape brings the last value back, and the message goes with the text.
      await field.press("Escape");
      await expect(field).toHaveValue(before);
      await expect(alert(page)).toHaveCount(0);
    }
    await press(save(page), isMobile);
    await expectSaved(page, "26 Kas 2026 14:45, hatırlatma 09:00, süresiz");
  });

  test("reads what is still being typed before it is sent", async ({ page }) => {
    // As a key of the application does it: the focus is still in the field.
    const send = () =>
      card(page)
        .locator("form")
        .evaluate((form: HTMLFormElement) => form.requestSubmit());
    await typeOver(remind(page), "9:3");
    await send();
    await expect(alert(page)).toHaveText(noTime);
    await expect(remind(page)).toBeFocused();
    await expectNothingSaved(page);

    await typeOver(remind(page), "10");
    await send();
    await expectSaved(page, "26 Kas 2026 14:45, hatırlatma 10:00, süresiz");
    await expect(remind(page)).toHaveValue("10:00");

    await typeOver(until(page), "5.3.27");
    await send();
    await expectSaved(page, "26 Kas 2026 14:45, hatırlatma 10:00, bitiş 5 Mar 2027");

    await typeOver(remind(page), "");
    await send();
    await expectSaved(page, "26 Kas 2026 14:45, hatırlatma yok, bitiş 5 Mar 2027");
  });

  test("Enter reads the text, and sends the form only after that", async ({ page }) => {
    await typeOver(remind(page), "9:3");
    await remind(page).press("Enter");
    await expect(alert(page)).toHaveText(noTime);
    await remind(page).press("Enter");
    await expect(remind(page)).toHaveValue("09:3");
    await expectNothingSaved(page);

    await typeOver(remind(page), "10");
    await remind(page).press("Enter");
    await expect(remind(page)).toHaveValue("10:00");
    await expectNothingSaved(page);
    await remind(page).press("Enter");
    await expectSaved(page, "26 Kas 2026 14:45, hatırlatma 10:00, süresiz");
  });

  test("goes from one wrong text to the next, and × takes one away", async ({ page, isMobile }) => {
    await typeOver(until(page), "31022026");
    await typeOver(time(page), "2:5");
    await press(save(page), isMobile);
    // The first one on the page, and in its field the half that is wrong.
    await expect(time(page)).toBeFocused();
    await expect(alert(page)).toHaveText([noTime, noDay]);

    await typeOver(time(page), "0830");
    await press(save(page), isMobile);
    await expect(until(page)).toBeFocused();
    await expect(until(page)).toHaveValue("31.02.2026");
    await expectNothingSaved(page);

    await press(card(page).getByRole("button", { name: "Tarihi temizle" }), isMobile);
    await expect(until(page)).toHaveValue("");
    await press(save(page), isMobile);
    await expectSaved(page, "26 Kas 2026 08:30, hatırlatma 09:00, süresiz");
  });

  test("shows the value again where the application has not taken what was typed", async ({
    page,
    isMobile,
  }) => {
    // The start of the example is never empty.
    await typeOver(day(page), "");
    await press(save(page), isMobile);
    await expectSaved(page, "26 Kas 2026 14:45, hatırlatma 09:00, süresiz");
    await expect(day(page)).toHaveValue("26.11.2026");
  });

  test("a wrong day outlives a change of the time beside it, and what follows the value hears of it", async ({
    page,
    isMobile,
  }) => {
    const moment = (text: string) => card(page).getByText(text, { exact: true });
    await expect(moment("26 Kasım 2026 Perşembe, saat 14:45")).toBeVisible();
    await typeOver(day(page), "31022026");
    await expect(moment("26 Kasım 2026 Perşembe, saat 14:45")).toBeHidden();
    // The time is right and the day is not: there is still no moment to show.
    await typeOver(time(page), "0830");
    await expect(moment("26 Kasım 2026 Perşembe, saat 08:30")).toBeHidden();
    await expect(day(page)).toHaveValue("31.02.2026");
    await expect(alert(page)).toHaveText(noDay);
    await typeOver(day(page), "27112026");
    await expect(moment("27 Kasım 2026 Cuma, saat 08:30")).toBeVisible();

    // A field that is drawn anew takes the wrong text with it, and says so.
    await typeOver(time(page), "2:5");
    await press(card(page).getByRole("button", { name: "Geri al" }), isMobile);
    await expect(time(page)).toHaveValue("14:45");
    await expect(alert(page)).toHaveCount(0);
    await expect(moment("26 Kasım 2026 Perşembe, saat 14:45")).toBeVisible();
  });

  test("a text is read as the focus leaves the field with its buttons", async ({ page, isMobile }) => {
    test.skip(isMobile, "a phone has no Tab");
    const picker = card(page).locator('[data-slot="time-picker"]', { has: page.locator("#tf-remind") });
    await typeOver(remind(page), "10");
    // The × stands after the text, the clock before it.
    await page.keyboard.press("Tab");
    await expect(picker.getByRole("button", { name: "Saati temizle" })).toBeFocused();
    await expect(remind(page)).toHaveValue("10");
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Shift+Tab");
    await expect(picker.getByRole("button", { name: "Saat listesini aç" })).toBeFocused();
    await expect(remind(page)).toHaveValue("10");
    await page.keyboard.press("Shift+Tab");
    await expect(remind(page)).toHaveValue("10:00");
  });

  test("a field is left from its open list too, with Tab or a press on another one", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "a phone opens a sheet");
    // The list goes slowly, and is still there when the next field has the focus.
    await page.emulateMedia({ reducedMotion: "no-preference" });
    const open = page.locator("[data-radix-popper-content-wrapper]");
    const list = page.getByRole("listbox", { name: "Saat seçin" });
    await typeOver(remind(page), "10");
    await page.keyboard.press("Alt+ArrowDown");
    await expect(list.getByRole("option", { name: "09:00" })).toBeFocused();
    await page.keyboard.press("Tab");
    // The × is the next stop of this field, which is not left yet.
    await expect(open).toHaveCount(0);
    await expect(card(page).getByRole("button", { name: "Saati temizle" })).toBeFocused();
    await expect(remind(page)).toHaveValue("10");
    await page.keyboard.press("Tab");
    await expect(remind(page)).toHaveValue("10:00");

    await typeOver(remind(page), "11");
    await page.keyboard.press("Alt+ArrowDown");
    await expect(list.getByRole("option", { name: "10:00" })).toBeFocused();
    await until(page).click();
    await expect(open).toHaveCount(0);
    await expect(remind(page)).toHaveValue("11:00");
    // What is typed now goes into the field that was pressed.
    await page.keyboard.type("05032027");
    await expect(until(page)).toHaveValue("05.03.2027");

    // The same from a calendar.
    await typeOver(until(page), "6.3.27");
    await page.keyboard.press("Alt+ArrowDown");
    await expect(page.locator('[data-slot="calendar"]')).toBeVisible();
    await remind(page).click();
    await expect(open).toHaveCount(0);
    await expect(until(page)).toHaveValue("06.03.2027");
    await expect(remind(page)).toBeFocused();
  });
});

test("a drawer stays open over a text that is no time, and the first Escape belongs to the text", async ({
  page,
  isMobile,
}) => {
  await openPage(page, "drawer");
  const open = demo(page, "Form").getByRole("button", { name: "Duyuruyu düzenle" });
  await press(open, isMobile);
  const drawer = page.getByRole("dialog", { name: "Duyuruyu düzenle" });
  const time = drawer.getByRole("textbox", { name: "Gönderim saati" });
  await expect(time).toHaveValue("14:30");
  await typeOver(time, "2:5");
  await press(drawer.getByRole("button", { name: "Kaydet" }), isMobile);
  await expect(drawer.getByRole("alert")).toHaveText(noTime);
  await expect(time).toBeFocused();
  await expect(drawer).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(time).toHaveValue("14:30");
  await expect(drawer.getByRole("alert")).toHaveCount(0);
  await time.press("End");
  await page.keyboard.press("Backspace");
  await expect(time).toHaveValue("14:3");
  await page.keyboard.press("Escape");
  await expect(time).toHaveValue("14:30");
  await expect(drawer).toBeVisible();

  await typeOver(time, "1545");
  await press(drawer.getByRole("button", { name: "Kaydet" }), isMobile);
  await expect(page.getByText("Duyuru 15:45 için kaydedildi")).toBeVisible();
  await expect(drawer).toBeHidden();

  await press(open, isMobile);
  await expect(time).toHaveValue("14:30");
  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();
});

test("the list of times has the focus in a drawer too, and Tab never leads out of the drawer", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "a phone opens a sheet");
  await openPage(page, "drawer");
  await demo(page, "Form").getByRole("button", { name: "Duyuruyu düzenle" }).click();
  const drawer = page.getByRole("dialog", { name: "Duyuruyu düzenle" });
  const time = drawer.getByRole("textbox", { name: "Gönderim saati" });
  const list = page.locator('[data-slot="time-list"]');
  const chosen = list.getByText("14:30", { exact: true });
  const mounts = await page.evaluateHandle(() => {
    const lists = { count: 0 };
    const which = '[data-slot="time-list"]';
    new MutationObserver((changes) => {
      for (const node of changes.flatMap(({ addedNodes }) => [...addedNodes]))
        if (node instanceof Element && (node.matches(which) || node.querySelector(which))) lists.count += 1;
    }).observe(document.body, { childList: true, subtree: true });
    return lists;
  });
  await time.press("Alt+ArrowDown");
  await expect(chosen).toBeFocused();
  // Once, though the drawer took the first focus back: what mounts may ask a server.
  expect(await mounts.evaluate(({ count }) => count)).toBe(1);
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(list).toHaveCount(0);
  await expect(time).toHaveValue("14:45");
  await expect(time).toBeFocused();

  await time.press("Alt+ArrowDown");
  await expect(list.getByText("14:45", { exact: true })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(list).toHaveCount(0);
  await expect(drawer.getByRole("button", { name: "Saati temizle" })).toBeFocused();

  // As the last control: the page goes on behind the drawer, but not for the keyboard.
  await drawer.locator("button, textarea, [tabindex]").evaluateAll((controls) => {
    const field = controls.findIndex((control) => control.getAttribute("aria-label") === "Saati temizle");
    for (const next of controls.slice(field)) next.setAttribute("tabindex", "-1");
  });
  await time.press("Alt+ArrowDown");
  await expect(list.getByText("14:45", { exact: true })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(list).toHaveCount(0);
  await expect(time).toBeFocused();
});

test("a form with sections opens the one with the wrong text", async ({ page, isMobile }) => {
  await openPage(page, "big-form");
  const section = page.locator("#basvuru");
  const date = section.getByRole("textbox", { name: "Başvuru tarihi" });
  const save = page.locator('[data-slot="form-layout"]').getByRole("button", { name: "Kaydet", exact: true });
  await typeOver(date, "31022026");
  await expect(section.getByRole("alert")).toHaveText(noDay);

  // Folded away.
  await press(section.getByRole("button", { name: "Başvuru", exact: true }), isMobile);
  await expect(date).toBeHidden();
  await press(save, isMobile);
  await expect(date).toBeFocused();
  await expect(date).toBeInViewport();
  // The form was not asked to save: it would have marked what is missing.
  await expect(page.locator('[data-slot="form-layout"] [role="alert"]')).toHaveText([noDay]);

  // On a page of the form that is not open.
  await press(page.getByText("Bölüm bölüm"), isMobile);
  await expect(date).toHaveValue("31.02.2026");
  await press(page.getByRole("button", { name: /^Sonraki bölüm/ }), isMobile);
  await expect(date).toBeHidden();
  await press(save, isMobile);
  await expect(date).toBeFocused();
});

test.describe("The parameters of a report", () => {
  /** The form alone, whose service answers when the test lets it. */
  const openSlowForm = async (page: Page) => {
    await freezeTime(page);
    await openPage(page, "report-parameter-form");
    const card = demo(page, "Parametre formu tek başına");
    const form = card.locator('[data-slot="report-parameter-form"]');
    await expect(async () => {
      await page.clock.runFor(100);
      await expect(form.getByRole("textbox", { name: "Veri günü" })).toBeVisible({ timeout: 100 });
    }).toPass();
    return {
      card,
      form,
      /** The values that a run would take now. */
      values: async (): Promise<Record<string, unknown>> => JSON.parse(await card.locator("pre").innerText()),
      answer: () => page.clock.runFor(1000),
    };
  };

  test("a report does not run with a day that is none", async ({ page, isMobile }) => {
    await openPage(page, "report-viewer");
    const viewer = demo(page, "Görüntüleyici").locator('[data-slot="report-viewer"]');
    const parameters = isMobile
      ? page.getByRole("dialog")
      : viewer.locator('[data-slot="report-parameters"]');
    if (isMobile) await press(viewer.getByRole("button", { name: "Parametreler" }).last(), true);
    // On a phone it stands at the foot of the sheet, outside of the form.
    const run = parameters.getByRole("button", { name: "Çalıştır" }).last();
    const day = parameters.getByRole("textbox", { name: "Veri günü" });
    await press(parameters.getByRole("button", { name: "Bu yıl", exact: true }), isMobile);
    await typeOver(day, "31022026");
    await press(run, isMobile);
    await expect(parameters.getByRole("alert")).toHaveText(noDay);
    await expect(day).toBeFocused();
    await expect(viewer.locator('[data-slot="report-document"] iframe')).toHaveCount(0);

    // Not finished, but a day: it is read before the report runs.
    await typeOver(day, "5.3.26");
    await press(run, isMobile);
    const document = viewer.locator('[data-slot="report-document"] iframe');
    await expect(document.contentFrame().getByText("Veri günü: 2026-03-05").first()).toBeAttached();
  });

  test("a run that failed is not tried again with a day that is none", async ({ page, isMobile }) => {
    await openPage(page, "report-viewer");
    // Its document cannot be made, once.
    await page.evaluate(() => {
      const make = URL.createObjectURL;
      URL.createObjectURL = () => {
        URL.createObjectURL = make;
        throw new Error("Belge üretilemedi");
      };
    });
    const viewer = demo(page, "Görüntüleyici").locator('[data-slot="report-viewer"]');
    const document = viewer.locator('[data-slot="report-document"] iframe');
    const again = viewer.getByRole("button", { name: "Yeniden dene" });
    if (isMobile) {
      // The form is in a sheet that is closed: the run takes the values that it left.
      await press(viewer.getByRole("button", { name: "Parametreler" }).last(), true);
      const sheet = page.getByRole("dialog");
      await press(sheet.getByRole("button", { name: "Bu yıl", exact: true }), true);
      await press(sheet.getByRole("button", { name: "Çalıştır" }).last(), true);
      await press(again, true);
      await expect(document).toHaveCount(1);
      return;
    }
    const parameters = viewer.locator('[data-slot="report-parameters"]');
    const day = parameters.getByRole("textbox", { name: "Veri günü" });
    await parameters.getByRole("button", { name: "Bu yıl", exact: true }).click();
    await parameters.getByRole("button", { name: "Çalıştır" }).click();
    await expect(again).toBeVisible();
    await typeOver(day, "31022026");
    await again.click();
    await expect(parameters.getByRole("alert")).toHaveText(noDay);
    await expect(day).toBeFocused();
    await expect(again).toBeVisible();

    await typeOver(day, "05032026");
    await again.click();
    await expect(document.contentFrame().getByText("Veri günü: 2026-03-05").first()).toBeAttached();
  });

  test("values are not saved with a day that is none, nor without the one that is typed", async ({
    page,
    isMobile,
  }) => {
    await openPage(page, "report-parameter-form");
    const form = demo(page, "Parametre formu tek başına").locator('[data-slot="report-parameter-form"]');
    const day = form.getByRole("textbox", { name: "Veri günü" });
    const save = form.getByRole("button", { name: "Bu değerleri kaydet" });
    const naming = page.getByRole("dialog", { name: "Bu değerleri kaydet" });
    await typeOver(day, "31022026");
    await press(save, isMobile);
    await expect(day).toBeFocused();
    await expect(form.getByRole("alert")).toHaveText(noDay);
    await expect(naming).toHaveCount(0);

    // Not finished, but a day: it is read before the window opens.
    await typeOver(day, "5.3.26");
    await press(save, isMobile);
    await naming.getByRole("textbox", { name: "Adı" }).fill("Mart başı");
    await press(naming.getByRole("button", { name: "Kaydet", exact: true }), isMobile);
    await expect(naming).toHaveCount(0);
    await press(form.getByRole("button", { name: "Sıfırla" }), isMobile);
    await expect(day).toHaveValue("");
    await press(form.getByRole("button", { name: "Mart başı", exact: true }), isMobile);
    await expect(day).toHaveValue("05.03.2026");
  });

  test("a set has the value of a period that was chosen a moment before", async ({ page, isMobile }) => {
    const { form, values, answer } = await openSlowForm(page);
    await press(form.getByRole("button", { name: "Dün", exact: true }), isMobile);
    await press(form.getByRole("button", { name: "Bu değerleri kaydet" }), isMobile);
    const naming = page.getByRole("dialog", { name: "Bu değerleri kaydet" });
    await naming.getByRole("textbox", { name: "Adı" }).fill("Dün");
    await naming.getByRole("textbox", { name: "Adı" }).press("Enter");
    // The service says which day that is.
    expect(await values()).toEqual({});
    await answer();
    await expect(naming).toHaveCount(0);
    const day = form.getByRole("textbox", { name: "Veri günü" });
    const yesterday = await day.inputValue();
    expect(yesterday).toMatch(/^\d\d\.\d\d\.\d{4}$/);
    await press(form.getByRole("button", { name: "Sıfırla" }), isMobile);
    await answer();
    await expect(day).toHaveValue("");
    await press(form.getByRole("button", { name: "Dün", exact: true }).first(), isMobile);
    await answer();
    await expect(day).toHaveValue(yesterday);
  });

  test("the field shows the day that the report runs with, before the service has answered it", async ({
    page,
  }) => {
    const { card, form, answer } = await openSlowForm(page);
    const day = form.getByRole("textbox", { name: "Veri günü" });
    await typeOver(day, "05032026");
    await day.press("Enter");
    await expect(card.locator("pre")).toContainText('"gun": "2026-03-05"');
    await expect(day).toHaveValue("05.03.2026");
    await answer();
    await expect(day).toHaveValue("05.03.2026");

    // Emptied, it is empty at once too.
    await typeOver(day, "");
    await day.press("Enter");
    await expect(card.locator("pre")).not.toContainText('"gun"');
    await expect(day).toHaveValue("");
    await answer();
    await expect(day).toHaveValue("");
  });

  test("a second choice comes to the first one before the service has answered that", async ({
    page,
    isMobile,
  }) => {
    const { form, values, answer } = await openSlowForm(page);
    // Ticks: both count, and both stand there at once. A third press takes the first one back.
    const box = (name: string) => form.getByRole("checkbox", { name });
    for (const name of ["Vezne", "Banka"]) await press(box(name), isMobile);
    expect(await values()).toEqual({ kanal: ["vezne", "banka"] });
    for (const name of ["Vezne", "Banka"]) await expect(box(name)).toBeChecked();
    await press(box("Vezne"), isMobile);
    expect(await values()).toEqual({ kanal: ["banka"] });
    await answer();
    await expect(box("Vezne")).not.toBeChecked();
    await expect(box("Banka")).toBeChecked();

    // The branches of a tree.
    const open = async (name: string) => {
      await press(form.getByRole("button", { name }), isMobile);
      return page.getByRole("dialog", { name });
    };
    const tree = await open("Gelir türü");
    const leaf = (name: string) => tree.getByRole("checkbox", { name });
    await press(tree.getByRole("button", { name: "Alt dalları göster" }).first(), isMobile);
    const [first = "", second = ""] = await tree
      .locator('[data-slot="report-tree-row"]')
      .evaluateAll((rows) => rows.slice(1, 3).map((row) => row.textContent ?? ""));
    for (const name of [first, second]) await press(leaf(name), isMobile);
    for (const name of [first, second]) await expect(leaf(name)).toBeChecked();
    expect((await values()).gelir).toHaveLength(2);
    await answer();
    for (const name of [first, second]) await expect(leaf(name)).toBeChecked();
    expect((await values()).gelir).toHaveLength(2);
  });

  test("a period that only the service can tell comes, whatever is chosen before it has told", async ({
    page,
    isMobile,
  }) => {
    const { form, values, answer } = await openSlowForm(page);
    const preset = (name: string) => press(form.getByRole("button", { name, exact: true }), isMobile);
    const day = form.getByRole("textbox", { name: "Veri günü" });
    const desk = form.getByRole("checkbox", { name: "Vezne" });
    // A second period and a tick: nothing of the three is lost.
    await preset("Dün");
    await preset("Bu yıl");
    await press(desk, isMobile);
    await answer();
    const year = new Date(await page.evaluate(() => Date.now())).getFullYear();
    const wholeYear = { from: `${year}-01-01`, to: `${year}-12-31` };
    expect(await values()).toEqual({ gun: expect.any(String), donem: wholeYear, kanal: ["vezne"] });
    await expect(day).not.toHaveValue("");
    await expect(desk).toBeChecked();

    // Everything is taken back: also what the service has not told yet.
    await preset("Bugün");
    await preset("Geçen yıl");
    await preset("Sıfırla");
    await answer();
    expect(await values()).toEqual({});
    await expect(day).toHaveValue("");

    // A day of one's own takes the place of the one that is asked for. The report runs with it, and with the period.
    await preset("Dün");
    await preset("Geçen yıl");
    await typeOver(day, "05032026");
    await day.press("Enter");
    await answer();
    const yearBefore = { from: `${year - 1}-01-01`, to: `${year - 1}-12-31` };
    await expect(day).toHaveValue("05.03.2026");
    expect(await values()).toEqual({ gun: "2026-03-05", donem: yearBefore });
  });

  test("what was chosen stands there at once, and a text that is being typed outlives the answer", async ({
    page,
    isMobile,
  }) => {
    const { form, values, answer } = await openSlowForm(page);
    // On and off again: the second press starts from the first.
    const open = form.getByRole("switch", { name: "Gelir türü kırılımı açık gelsin" });
    await press(open, isMobile);
    await expect(open).toBeChecked();
    await press(open, isMobile);
    await expect(open).not.toBeChecked();
    expect(await values()).toEqual({ detay: false });
    await answer();
    await expect(open).not.toBeChecked();

    // A month has its name without the service.
    const month = form.getByRole("button", { name: /^Karşılaştırma ayı/ });
    await press(month, isMobile);
    await press(page.getByRole("dialog").getByRole("button", { name: "Mart", exact: true }), isMobile);
    const year = new Date(await page.evaluate(() => Date.now())).getFullYear();
    await expect(month).toHaveText(`Mart ${year}`);
    await answer();
    await expect(month).toHaveText(`Mart ${year}`);

    // The answer to the first amount does not take what is typed for the second one.
    const [from, to] = [form.getByLabel("Başlangıç"), form.getByLabel("Bitiş")];
    await typeOver(from, "100");
    await typeOver(to, "90");
    expect(await values()).toMatchObject({ tutar: { from: "100", to: null } });
    await answer();
    await expect(from).toHaveValue("100");
    await expect(to).toHaveValue("90");
    await to.press("0");
    await to.blur();
    expect(await values()).toMatchObject({ tutar: { from: "100", to: "900" } });
    // Taken back before it is answered: that is an edit too.
    await typeOver(to, "");
    await to.blur();
    expect(await values()).toMatchObject({ tutar: { from: "100", to: null } });
    await answer();
    await expect(to).toHaveValue("");
  });

  test("a text that the service refuses stays with the reason, until it is taken away", async ({
    page,
    isMobile,
  }) => {
    const { form, values, answer } = await openSlowForm(page);
    const [from, to] = [form.getByLabel("Başlangıç"), form.getByLabel("Bitiş")];
    await typeOver(from, "100");
    await typeOver(to, "900");
    await to.blur();
    await answer();
    await typeOver(from, "yüz");
    await from.blur();
    await answer();
    await expect(form.getByRole("alert")).toHaveText("Bir sayı yazın.");
    await expect(from).toHaveValue("yüz");
    await expect(to).toHaveValue("900");
    // The answer to another field does not take it away.
    await press(form.getByRole("checkbox", { name: "Vezne" }), isMobile);
    await answer();
    await expect(from).toHaveValue("yüz");
    expect(await values()).toEqual({ kanal: ["vezne"], tutar: { from: "yüz", to: "900" } });

    await press(form.getByRole("button", { name: "Sıfırla" }), isMobile);
    await answer();
    for (const box of [from, to]) await expect(box).toHaveValue("");
    await expect(form.getByRole("alert")).toHaveCount(0);
  });

  test("an amount that is still being typed is one of the values of the report that Enter runs", async ({
    page,
    isMobile,
  }) => {
    await openPage(page, "report-parameter-form");
    const card = demo(page, "Parametre formu tek başına");
    const form = card.locator('[data-slot="report-parameter-form"]');
    await press(form.getByRole("button", { name: "Bu yıl", exact: true }), isMobile);
    await expect(card.locator("pre")).toContainText('"donem"');
    const from = form.getByLabel("Başlangıç");
    await typeOver(from, "250");
    await from.press("Enter");
    await expect(card.locator("pre")).toContainText('"from": "250"');
    await expect(from).toBeFocused();
    // One of money too, which the service asks for with the breakdown.
    await press(form.getByRole("switch", { name: "Gelir türü kırılımı açık gelsin" }), isMobile);
    const least = form.getByRole("textbox", { name: "Kırılımda en az tutar" });
    await typeOver(least, "1500");
    await least.press("Enter");
    await expect(card.locator("pre")).toContainText('"enaz": 1500');
    await expect(least).toBeFocused();
  });

  test("what is being typed stays when the application makes its service anew", async ({ page }) => {
    await openPage(page, "report-parameter-form");
    const card = demo(page, "Parametre formu tek başına");
    const form = card.locator('[data-slot="report-parameter-form"]');
    const day = form.getByRole("textbox", { name: "Veri günü" });
    await typeOver(day, "12.0");
    // As when a session is renewed: nobody moves the focus or the mouse.
    await card
      .getByRole("button", { name: "Oturumu yenile" })
      .evaluate((button) => (button as HTMLElement).click());
    await expect(form).toHaveAttribute("aria-busy", "true");
    await expect(form).not.toHaveAttribute("aria-busy");
    await expect(day).toBeFocused();
    await expect(day).toHaveValue("12.0");
  });

  test("a value that is given anew takes a wrong text away", async ({ page, isMobile }) => {
    await openPage(page, "report-parameter-form");
    const form = demo(page, "Parametre formu tek başına").locator('[data-slot="report-parameter-form"]');
    const day = form.getByRole("textbox", { name: "Veri günü" });
    await expect(day).toHaveValue("");
    await typeOver(day, "31022026");
    await expect(form.getByRole("alert")).toHaveText(noDay);
    // It was empty and is so again: the value stays the same.
    await press(form.getByRole("button", { name: "Sıfırla" }), isMobile);
    await expect(day).toHaveValue("");
    await expect(form.getByRole("alert")).toHaveCount(0);

    const today = form.getByRole("button", { name: "Bugün", exact: true });
    await press(today, isMobile);
    await expect(day).toHaveValue(/^\d\d\.\d\d\.\d{4}$/);
    const text = await day.inputValue();
    await typeOver(day, "31022026");
    await expect(form.getByRole("alert")).toHaveText(noDay);
    await press(today, isMobile);
    await expect(day).toHaveValue(text);
    await expect(form.getByRole("alert")).toHaveCount(0);
  });
});
