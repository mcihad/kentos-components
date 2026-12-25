import { expect, type Locator, test } from "@playwright/test";
import { findCellProblems } from "./cells";
import { demo, openPage } from "./support";

// Every control of the kit in one form (the page "Formda alanlar"): whatever stands in a form must fit into it.

const states = ["Boş", "Dolu", "Hatalı", "Kapalı"];

test("every control fits into the cells of a ruled form", async ({ page }) => {
  await openPage(page, "form-fields");
  const part = demo(page, "Bütün alanlar bir formda");
  const form = part.locator("form").last();
  await expect(form.locator('[data-slot="field"]').first()).toBeVisible();
  for (const state of states) {
    await part
      .getByRole("radiogroup", { name: "Alanların durumu" })
      .getByText(state, { exact: true })
      .click();
    await expect.soft(form, state).toBeVisible();
    expect.soft(await form.evaluate(findCellProblems), state).toEqual([]);
  }
});

test("what stands after a label stays in its cell in every layout", async ({ page, isMobile }) => {
  await openPage(page, "form-fields");
  const part = demo(page, "Bütün alanlar bir formda");
  const form = part.locator("form").last();
  const choose = (setting: string, option: string) =>
    part.getByRole("radiogroup", { name: setting }).getByText(option, { exact: true }).click();
  for (const variant of ["Sade", "Çizgili"]) {
    await choose("Görünüm", variant);
    // A phone has one column with the labels above.
    for (const labels of isMobile ? [""] : ["Üstte", "Solda", "Sağa yaslı"]) {
      if (labels) await choose("Etiketler", labels);
      for (const columns of isMobile ? [""] : ["1", "2", "3", "4"]) {
        if (columns) await choose("Kolon sayısı", columns);
        const problems = await form.evaluate(findCellProblems);
        expect
          .soft(
            problems.filter((problem) => problem.includes("after the label")),
            `${variant}, ${labels}, ${columns}`,
          )
          .toEqual([]);
      }
    }
  }
});

test("what is chosen has an outline in the high contrast themes of Windows", async ({ page }) => {
  // There every element gets a few colours of the system: a choice that only a fill tells cannot be seen.
  await page.emulateMedia({ forcedColors: "active" });
  await openPage(page, "form-fields");
  const part = demo(page, "Bütün alanlar bir formda");
  await part.getByRole("radiogroup", { name: "Alanların durumu" }).getByText("Dolu", { exact: true }).click();
  const outlineOf = (label: string, option: string) =>
    part
      .locator('[data-slot="field"]', { has: page.getByText(label, { exact: true }) })
      .last()
      .getByText(option, { exact: true })
      .first()
      .evaluate((text) => {
        const system = document.createElement("i");
        system.style.color = "Highlight";
        document.body.append(system);
        const highlight = getComputedStyle(system).color;
        system.remove();
        for (let at: Element | null = text; at; at = at.parentElement) {
          const { outlineStyle, outlineColor } = getComputedStyle(at);
          if (outlineStyle !== "none") return outlineColor === highlight ? "the system's" : outlineColor;
          if (at.getAttribute("data-slot") === "field-control") break;
        }
        return "none";
      });
  for (const [label, chosen, other] of [
    ["Görev türü", "Vekil", "Asil"],
    ["Günler", "Pzt", "Sal"],
    ["Roller", "Tapu senedi", "Mimari proje"],
    ["Hizalama", "Sol", "Orta"],
    ["Tarife", "Konut", "Ticari"],
  ] as const) {
    await expect.soft.poll(() => outlineOf(label, chosen), `${label}: ${chosen}`).toBe("the system's");
    expect.soft(await outlineOf(label, other), `${label}: ${other}`).toBe("none");
  }
});

test("the focus of every control shows in a ruled form", async ({ page, isMobile }) => {
  test.skip(isMobile, "a phone has no focus of a keyboard");
  await openPage(page, "form-fields");
  const part = demo(page, "Bütün alanlar bir formda");
  const form = part.locator("form").last();
  await part.getByRole("radiogroup", { name: "Alanların durumu" }).getByText("Dolu", { exact: true }).click();
  // From here on the browser shows the focus as for a keyboard.
  await page.keyboard.press("Tab");
  const hidden = await form.evaluate(async (root) => {
    const look = (element: Element, cell: Element) => {
      const parts: string[] = [getComputedStyle(cell, "::after").boxShadow];
      for (let at: Element | null = element; at && at !== cell; at = at.parentElement) {
        const { boxShadow, outline, borderColor, backgroundColor, color } = getComputedStyle(at);
        parts.push(boxShadow, outline, borderColor, backgroundColor, color);
      }
      // A check box draws its focus on the box beside the input.
      const beside = element.nextElementSibling;
      if (beside) parts.push(getComputedStyle(beside).boxShadow, getComputedStyle(beside).outline);
      return parts.join("|");
    };
    // The tests run without motion, so the next frame shows how it stays.
    const settled = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    const problems: string[] = [];
    const elements = [
      ...root.querySelectorAll<HTMLElement>(
        '[data-slot="field-control"] :is(input, textarea, button, [role="slider"], [tabindex="0"])',
      ),
    ].filter(
      (element) => element.tabIndex >= 0 && !element.matches(":disabled") && element.checkVisibility(),
    );
    for (const element of elements) {
      const cell = element.closest('.form-grid > [data-slot="field"]');
      if (!cell) continue;
      (document.activeElement as HTMLElement | null)?.blur();
      await settled();
      const before = look(element, cell);
      element.focus({ preventScroll: true });
      await settled();
      if (document.activeElement === element && look(element, cell) === before) {
        const label = cell.querySelector('[data-slot="field-label-text"]')?.textContent;
        problems.push(`${label}: ${element.getAttribute("aria-label") ?? element.tagName.toLowerCase()}`);
      }
    }
    return problems;
  });
  expect(hidden).toEqual([]);
});

test("the buttons at the foot of a form are equally wide on a phone, also one that says why it is off", async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, "a desktop has them as wide as their texts");
  await openPage(page, "form-errors");
  const foot = demo(page, "Hatalar ve alt çubuk").locator('[data-slot="form-actions"]');
  const send = foot.getByRole("button", { name: "Gönder" });
  const widthOf = (part: Locator) => part.evaluate((element) => element.getBoundingClientRect().width);
  const cancel = await widthOf(foot.getByRole("button", { name: "Vazgeç" }));
  expect(await widthOf(send)).toBeCloseTo(cancel, 0);
  // The box of a `DisabledReason` stands in the row in its place, and has not the padding of a button.
  await send.evaluate((button) => {
    const reason = document.createElement("span");
    reason.dataset.slot = "disabled-reason";
    button.before(reason);
    reason.append(button);
  });
  expect(await widthOf(foot.locator('[data-slot="disabled-reason"]'))).toBeCloseTo(cancel, 0);
});
