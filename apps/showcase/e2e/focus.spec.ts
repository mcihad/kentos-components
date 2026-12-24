import { expect, test } from "@playwright/test";
import { unseenFocus } from "./focus";

// Proves that unseenFocus, which a11y.spec.ts runs on every page, finds the controls that hide their focus and accepts
// every way to show it.

const style = `<style>
  body { font: 16px sans-serif }
  * { outline: none }
  .ring:focus-visible, .frame:has(:focus-visible) { box-shadow: 0 0 0 2px #2e63b0 }
  .none { box-shadow: 0 0 0 0 transparent !important }
  .fill:focus-visible { background: #f4f6f9 }
  .inside:focus-visible { box-shadow: inset 0 0 0 2px #2e63b0 }
  .box { overflow: hidden; width: fit-content }
</style>`;

const cases: [name: string, html: string, expected: string[]][] = [
  ["a ring", '<button class="ring">Kaydet</button>', []],
  [
    "a ring that another class takes away",
    '<button data-slot="toggle" class="ring none">Kalın</button>',
    ['button[data-slot=toggle] "Kalın"'],
  ],
  ["a fill alone", '<a href="#" class="fill">Kayıt 12</a>', ['a "Kayıt 12"']],
  ["a frame around the control that shows it", '<div class="frame"><input aria-label="Ara"></div>', []],
  [
    "an outline that is taken away for good",
    '<style>.late:focus-visible { outline-width: 2px; outline-color: #2e63b0 }</style><button class="late">08:00</button>',
    ['button "08:00"'],
  ],
  [
    "an edge to drag that changes its colour",
    '<div role="separator" tabindex="0" class="fill" aria-label="Boyutlandır" style="height: 40px; width: 1px"></div>',
    [],
  ],
  [
    "a row of buttons that is one tab stop",
    '<div tabindex="0" onfocus="this.firstChild.focus()"><button tabindex="-1" class="ring none">Sol</button></div>',
    ['button "Sol"'],
  ],
  [
    "a control that nobody reaches with the keyboard",
    '<button tabindex="-1">Kapat</button><button disabled>Sil</button><button hidden>Ekle</button>',
    [],
  ],
  [
    "a ring that a box cuts off",
    '<div class="box" style="padding: 4px 4px 4px 0"><button class="ring">Geri al</button></div>',
    ['button "Geri al": cut off at the left by div'],
  ],
  [
    "a ring inside such a box, or with room around it",
    '<div class="box"><button class="inside">Ad</button></div><div class="box" style="padding: 2px"><button class="ring">Kaydet</button></div>',
    [],
  ],
  [
    "a control that is wider than the box that cuts it off",
    '<div class="box" style="width: 60px; padding: 4px"><button class="ring" style="width: 90px">Raporla</button></div>',
    ['button "Raporla": cut off at the right by div'],
  ],
  [
    "a box that hides more than its edge shows",
    '<div class="box" style="width: 100px; padding: 4px 4px 4px 0"><button class="ring">Ekle</button><div style="width: 300px">…</div></div>',
    ['button "Ekle": cut off at the left by div'],
  ],
  [
    "a list that scrolls on where its edge cuts the ring",
    '<div style="overflow: auto; height: 40px; padding: 4px" onfocusin="this.scrollTop = 4"><button class="ring" style="height: 80px">Satır</button></div>',
    [],
  ],
  [
    "a control that is scrolled out of view, level with the edge of an outer box",
    '<div class="box"><div style="overflow: auto; height: 40px"><div style="height: 100px"></div><button class="ring">Dönem</button></div><div style="height: 80px"></div></div>',
    [],
  ],
  [
    "a tab that the arrow keys go to",
    '<div role="tablist"><button role="tab" class="ring">Genel</button><button role="tab" tabindex="-1" class="ring none">Belgeler</button></div>',
    ['button "Belgeler"'],
  ],
  [
    "a control in a panel that goes when the arrow keys open another tab",
    '<div role="tablist"><button role="tab" class="ring">Genel</button><button role="tab" tabindex="-1" class="ring" onfocus="document.getElementById(\'genel\').remove()">Belgeler</button></div><div id="genel"><button>Kaydet</button></div>',
    ['button "Kaydet"'],
  ],
  [
    "a ring over a box that does not hold the control",
    '<div style="position: relative; padding: 4px"><div class="box"><button class="ring" style="position: absolute; top: 4px; left: 4px">Kapat</button></div></div>',
    [],
  ],
];

for (const [name, html, expected] of cases)
  test(name, async ({ page }) => {
    await page.setContent(`${style}<main>${html}</main>`);
    expect(await unseenFocus(page.locator("main"))).toEqual(expected);
  });
