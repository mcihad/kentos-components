import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { canJumpTo, clampStep, runCheck, settleCheck, Wizard, WizardStep, wizardNav } from "./wizard";

describe("clampStep", () => {
  it("keeps the index inside the steps", () => {
    expect(clampStep(2, 4)).toBe(2);
    expect(clampStep(-1, 4)).toBe(0);
    expect(clampStep(9, 4)).toBe(3);
    expect(clampStep(1.7, 4)).toBe(1);
  });

  it("falls back to the first step for nothing sensible", () => {
    expect(clampStep(Number.NaN, 4)).toBe(0);
    expect(clampStep(3, 0)).toBe(0);
  });
});

describe("wizardNav", () => {
  it("on the first step cannot go back and counts the current step in the progress", () => {
    expect(wizardNav(0, 4)).toEqual({
      current: 0,
      first: true,
      last: false,
      back: null,
      next: 1,
      progress: 25,
    });
  });

  it("in the middle goes both ways", () => {
    expect(wizardNav(1, 4)).toMatchObject({ first: false, last: false, back: 0, next: 2, progress: 50 });
  });

  it("on the last step completes instead of going on", () => {
    expect(wizardNav(3, 4)).toMatchObject({ first: false, last: true, back: 2, next: null, progress: 100 });
  });

  it("a single step is both first and last", () => {
    expect(wizardNav(0, 1)).toMatchObject({ first: true, last: true, back: null, next: null, progress: 100 });
  });

  it("clamps a step out of range", () => {
    expect(wizardNav(7, 3).current).toBe(2);
    expect(wizardNav(-2, 3).current).toBe(0);
  });

  it("copes with no steps", () => {
    expect(wizardNav(0, 0)).toMatchObject({ current: 0, back: null, next: null, progress: 0 });
  });
});

describe("canJumpTo", () => {
  it("lets the stepper go back to a passed step only", () => {
    expect(canJumpTo(0, 2, 4)).toBe(true);
    expect(canJumpTo(1, 2, 4)).toBe(true);
    expect(canJumpTo(2, 2, 4)).toBe(false);
    expect(canJumpTo(3, 2, 4)).toBe(false);
  });

  it("refuses indexes that are not steps", () => {
    expect(canJumpTo(-1, 2, 4)).toBe(false);
    expect(canJumpTo(0.5, 2, 4)).toBe(false);
  });
});

describe("settleCheck", () => {
  it("blocks with the message a check returns", () => {
    expect(settleCheck("Adınızı yazın.")).toEqual({ ok: false, message: "Adınızı yazın." });
  });

  it("blocks silently on false", () => {
    expect(settleCheck(false)).toEqual({ ok: false });
  });

  it("passes on nothing, true, null or a blank string", () => {
    for (const result of [undefined, true, null, "", "  "]) expect(settleCheck(result)).toEqual({ ok: true });
  });
});

describe("runCheck", () => {
  it("passes a step without a check", () => {
    expect(runCheck(undefined, "x")).toEqual({ ok: true });
  });

  it("settles a sync check at once, without a promise", () => {
    expect(runCheck(() => "Eksik.", "x")).toEqual({ ok: false, message: "Eksik." });
    expect(runCheck(() => undefined, "x")).toEqual({ ok: true });
  });

  it("returns a promise for an async check", async () => {
    const fail = runCheck(async () => "Vergi numarası bulunamadı.", "x");
    expect(fail).toBeInstanceOf(Promise);
    await expect(fail).resolves.toEqual({ ok: false, message: "Vergi numarası bulunamadı." });
    await expect(runCheck(async () => true, "x")).resolves.toEqual({ ok: true });
  });

  it("blocks with the fallback message when a check throws or rejects", async () => {
    expect(
      runCheck(() => {
        throw new Error("boom");
      }, "Yeniden deneyin."),
    ).toEqual({ ok: false, message: "Yeniden deneyin." });
    await expect(runCheck(() => Promise.reject(new Error("boom")), "Yeniden deneyin.")).resolves.toEqual({
      ok: false,
      message: "Yeniden deneyin.",
    });
  });
});

const render = (props: Partial<Parameters<typeof Wizard>[0]> = {}) =>
  renderToStaticMarkup(
    <Wizard {...props}>
      <WizardStep title="Başvuran" description="Kimlik bilgileriniz.">
        <p>Ad alanı</p>
      </WizardStep>
      <WizardStep title="İşyeri">
        <p>İşyeri alanı</p>
      </WizardStep>
      <WizardStep title="Onay">
        <p>Onay alanı</p>
      </WizardStep>
    </Wizard>,
  );

describe("Wizard", () => {
  it("starts on the first step: its heading and fields only, no Geri", () => {
    const html = render();
    expect(html).toContain("Adım 1 / 3");
    expect(html).toMatch(/<h2[^>]*>Başvuran<\/h2>/);
    expect(html).toContain("Kimlik bilgileriniz.");
    expect(html).toContain("Ad alanı");
    expect(html).not.toContain("İşyeri alanı");
    expect(html).not.toContain(">Geri<");
    expect(html).toContain(">İleri<");
  });

  it("shows the whole stepper with the current step marked", () => {
    const html = render({ defaultValue: 1 });
    expect(html).toContain('aria-label="Adımlar"');
    expect(html).toMatch(/aria-current="step"/);
    expect(html).toContain("Adım 2 / 3");
  });

  it("goes back from the middle and offers the passed step in the stepper as a button", () => {
    const html = render({ defaultValue: 1 });
    expect(html).toContain(">Geri<");
    expect(html).toContain(">İleri<");
    // The stepper's step buttons carry no data-slot: only the passed first step is one.
    expect(html.match(/<button type="button"(?! data-slot)/g)).toHaveLength(1);
  });

  it("ends with the completion label on the last step", () => {
    const html = render({ value: 2 });
    expect(html).toContain("Adım 3 / 3");
    expect(html).toContain(">Gönder<");
    expect(html).not.toContain(">İleri<");
  });

  it("takes its texts as props", () => {
    const html = render({
      value: 2,
      completeLabel: "Başvuruyu gönder",
      backLabel: "Önceki",
      progressLabel: (n, total) => `${n}. adım (${total})`,
    });
    expect(html).toContain(">Başvuruyu gönder<");
    expect(html).toContain(">Önceki<");
    expect(html).toContain("3. adım (3)");
  });

  it("clamps a step out of range and keeps className and native props on the form", () => {
    const html = render({ value: 9, className: "max-w-2xl", id: "form" });
    expect(html).toContain("Adım 3 / 3");
    expect(html).toMatch(/<form[^>]*class="[^"]*max-w-2xl/);
    expect(html).toContain('id="form"');
  });
});
