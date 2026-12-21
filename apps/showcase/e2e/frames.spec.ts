import { expect, test } from "@playwright/test";
import { findCutLetters, findFrameProblems } from "./frames";

// Proves that findFrameProblems and findCutLetters, which visual.spec.ts runs on every page, find frames that spoil each
// other and letters that are cut, and accept what is meant.

const style = `<style>
  body { margin: 0; font: 16px sans-serif }
  main { padding: 20px }
  .card { width: 300px; border: 1px solid #d4d4d8; border-radius: 10px; background: #fff }
  .cut { overflow: hidden }
  .part { width: auto; padding: 12px }
  .line { border-top: 1px solid #d4d4d8 }
  .band { padding: 8px 12px; background: #eef2f7 }
</style>`;

const cases: [name: string, html: string, expected: RegExp | null][] = [
  [
    "a table with a frame of its own in a card without padding, above the last row of the card",
    '<div class="card cut"><div class="card part" data-slot="data-table">Dışa aktar</div><div class="part line">Kodu göster</div></div>',
    /^Two frames: div\[data-slot=data-table\] "Dışa aktar" lies on the left, right, top of div/,
  ],
  [
    "the same table without a frame",
    '<div class="card cut"><div class="part" data-slot="data-table">Dışa aktar</div><div class="part line">Kodu göster</div></div>',
    null,
  ],
  [
    "a table with a frame and room around it",
    '<div class="card"><div style="padding:16px"><div class="card part">Dışa aktar</div></div></div>',
    null,
  ],
  [
    "a table with a frame at the bottom of a card that has room on the other sides",
    '<div class="card"><div style="padding:16px 0 0"><div class="card part">Dışa aktar</div></div></div>',
    /^Two frames: .* lies on the left, right, bottom of div/,
  ],
  [
    "a band that covers the round corners of its card",
    '<div class="card"><div class="part">Projeler</div><div class="band">60 proje</div></div>',
    /^Covered corner: div "60 proje" covers the bottom left corner of div/,
  ],
  [
    "a band whose card cuts it to its corners",
    '<div class="card cut"><div class="part">Projeler</div><div class="band">60 proje</div></div>',
    null,
  ],
  [
    "a band with the corners of its card",
    '<div class="card"><div class="part">Projeler</div><div class="band" style="border-radius:0 0 9px 9px">60 proje</div></div>',
    null,
  ],
];

for (const [name, html, expected] of cases) {
  test(`frames: ${name}`, async ({ page }) => {
    await page.setContent(`${style}<main>${html}</main>`);
    const problems = await page.evaluate(findFrameProblems, "main");
    if (expected) expect(problems.join("\n")).toMatch(expected);
    else expect(problems).toEqual([]);
  });
}

const word = "Özlüce yolu, Şişli geçidi";
const letters: [name: string, html: string, expected: RegExp | null][] = [
  [
    "a line as high as its font in a box that hides what overflows",
    `<div style="overflow:hidden;line-height:1">${word}</div>`,
    /^Cut letters: "Özlüce yolu, Şişli geçidi" loses [\d.]+px in div/,
  ],
  [
    "the same line inside a span of that box",
    `<div style="overflow:hidden;line-height:1"><span>${word}</span></div>`,
    /^Cut letters/,
  ],
  ["a line with room for its letters", `<div style="overflow:hidden;line-height:1.5">${word}</div>`, null],
  ["a low line that nothing cuts", `<div style="line-height:1">${word}</div>`, null],
  [
    "the lines after the last one that shows",
    `<div style="width:90px;height:3em;overflow:hidden;line-height:1.5">${word}, ${word}</div>`,
    null,
  ],
  [
    "a text for screen readers",
    `<span style="position:absolute;width:1px;height:1px;overflow:hidden">${word}</span>`,
    null,
  ],
];

for (const [name, html, expected] of letters) {
  test(`letters: ${name}`, async ({ page }) => {
    await page.setContent(`${style}<main>${html}</main>`);
    const problems = await page.evaluate(findCutLetters, "main");
    if (expected) expect(problems.join("\n")).toMatch(expected);
    else expect(problems).toEqual([]);
  });
}
