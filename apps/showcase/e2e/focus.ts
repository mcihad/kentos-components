import type { Locator } from "@playwright/test";

/**
 * The controls in an element that do not show that they have the focus, or not all around (DESIGN.md §8), one of each
 * kind; axe does not look at this.
 *
 * - A line shows it: the ring, an outline, or the border, of the control or of what stands around it.
 * - An edge to drag (`role="separator"`) is a line itself, so there a change of its colour is enough.
 * - A fill alone does not count: it is too faint against its ground.
 * - A box that hides its overflow cuts off a ring at its edge: there the ring belongs inside (`--focus-shadow-inset`).
 *
 * It reads styles and places, so it does not see that something covers a ring.
 */
export async function unseenFocus(within: Locator): Promise<string[]> {
  // What a script focuses shows it only while the keyboard is in use.
  await within.page().keyboard.press("Shift");
  return within.evaluate(findUnseenFocus);
}

/** Runs in the page, so it uses nothing from outside itself. */
async function findUnseenFocus(root: Element): Promise<string[]> {
  const nextFrame = () => new Promise(requestAnimationFrame);
  /** Tailwind fills a shadow up with empty layers, and a form empties the ring of what stands in its cells. */
  const layers = (shadow: string) =>
    shadow
      .split(/,(?![^(]*\))/)
      .map((layer) => layer.trim())
      .filter((layer) => layer !== "none" && !layer.includes("0px 0px 0px 0px"));
  const lines = (part: Element, pseudo: string, fill: boolean) => {
    const style = getComputedStyle(part, pseudo);
    return [
      layers(style.boxShadow).join(),
      style.outlineStyle === "none" ? "" : `${style.outlineWidth} ${style.outlineColor}`,
      ...["Top", "Right", "Bottom", "Left"].map((side) =>
        style.getPropertyValue(`border-${side.toLowerCase()}-width`) === "0px"
          ? ""
          : style.getPropertyValue(`border-${side.toLowerCase()}-color`),
      ),
      fill ? style.backgroundColor : "",
    ].join("|");
  };
  /** The control with what belongs to it: all of a small part of the page, and the frames around that. */
  const around = (control: Element) => {
    let part = control;
    while (part.parentElement && part !== root && part.parentElement.querySelectorAll("*").length < 60)
      part = part.parentElement;
    const parts = [part, ...part.querySelectorAll("*")];
    for (let frame = part.parentElement; frame && frame !== root; frame = frame.parentElement)
      parts.push(frame);
    return parts;
  };
  const look = (parts: Element[], fill: boolean) => {
    for (const animation of document.getAnimations())
      if (animation instanceof CSSTransition) animation.finish();
    return parts.map((part) => ["", "::before", "::after"].map((pseudo) => lines(part, pseudo, fill)).join());
  };
  const same = (one: string[], other: string[]) => one.every((part, i) => part === other[i]);

  const tag = (part: Element) => {
    const slot = part.getAttribute("data-slot");
    return `${part.tagName.toLowerCase()}${slot ? `[data-slot=${slot}]` : ""}`;
  };
  /** The boxes that cut off what reaches out of them, as far as the part stands in them. */
  const cutters = (part: Element) => {
    const found: Element[] = [];
    let { position } = getComputedStyle(part);
    for (let box = part.parentElement; box; box = box.parentElement) {
      const style = getComputedStyle(box);
      const holds = style.transform !== "none" || style.contain.includes("paint");
      if (position === "fixed" && !holds) continue;
      if (position === "absolute" && style.position === "static" && !holds) continue;
      if (style.overflowX !== "visible" || style.overflowY !== "visible") found.push(box);
      position = style.position;
    }
    return found;
  };
  /** The sides where a box cuts off the new line around a part; a list that can scroll on shows it when it does. */
  const cutSides = (part: Element, before: string) => {
    const style = getComputedStyle(part);
    const ring = layers(style.boxShadow).find(
      (layer) => /\) 0px 0px 0px [\d.]+px$/.test(layer) && !before.includes(layer),
    );
    const outline = style.outlineStyle === "none" || before.includes(style.outlineColor) ? 0 : 1;
    const reach = ring
      ? Number.parseFloat(ring.split(" ").at(-1) ?? "")
      : outline * (Number.parseFloat(style.outlineWidth) + Number.parseFloat(style.outlineOffset));
    if (!(reach > 0)) return "";
    const edge = part.getBoundingClientRect();
    const sides: string[] = [];
    for (const box of cutters(part)) {
      const { overflowX, overflowY, overflowClipMargin } = getComputedStyle(box);
      const more =
        overflowX === "clip" && overflowY === "clip" ? Number.parseFloat(overflowClipMargin) || 0 : 0;
      const frame = box.getBoundingClientRect();
      const [left, top] = [frame.left + box.clientLeft, frame.top + box.clientTop];
      const [right, bottom] = [left + box.clientWidth, top + box.clientHeight];
      const rest = {
        x: box.scrollWidth - box.clientWidth - Math.abs(box.scrollLeft),
        y: box.scrollHeight - box.clientHeight - box.scrollTop,
      };
      // The room between the control and each edge that cuts, and how far the box can scroll on there.
      const rooms: [side: string, room: number, scrolls: boolean, on: number][] = [];
      if (overflowX !== "visible") {
        const scrolls = overflowX === "auto" || overflowX === "scroll";
        rooms.push(["left", edge.left - left, scrolls, Math.abs(box.scrollLeft)]);
        rooms.push(["right", right - edge.right, scrolls, rest.x]);
      }
      if (overflowY !== "visible") {
        const scrolls = overflowY === "auto" || overflowY === "scroll";
        rooms.push(["top", edge.top - top, scrolls, box.scrollTop]);
        rooms.push(["bottom", bottom - edge.bottom, scrolls, rest.y]);
      }
      // The control itself is scrolled out of view.
      if (rooms.some(([, room, scrolls]) => scrolls && room < -0.5)) return "";
      for (const [side, room, scrolls, on] of rooms)
        if (room + more < reach - 0.5 && !(scrolls && on >= 1)) sides.push(side);
      if (sides.length > 0) return `${sides.join(", ")} by ${tag(box)}`;
    }
    return "";
  };

  /** One stop of the Tab key; the arrow keys go to the others. */
  const byArrows =
    '[role="tab"], [role="radio"], [role="treeitem"], [role="gridcell"], [role="toolbar"] button';
  const problems: string[] = [];
  const kinds = new Set<string>();
  const controls = [
    ...root.querySelectorAll<HTMLElement>(
      'a[href], button, input, textarea, select, summary, [tabindex], [contenteditable="true"]',
    ),
  ];
  // Last what the arrow keys go to: a tab opens its panel as it gets the focus, and the controls of the other one go.
  const stops = controls.filter((control) => control.tabIndex >= 0);
  const others = controls.filter((control) => control.tabIndex < 0 && control.matches(byArrows));
  for (const control of [...stops, ...others]) {
    if (!control.isConnected || control.matches(":disabled")) continue;
    if (!control.checkVisibility({ visibilityProperty: true })) continue;
    // One of each kind; a dark rail and the cell of a form around a control decide as well.
    const field = control.closest('[data-slot="field"]');
    const kind = [control, control.parentElement]
      .map((element) => `${element?.tagName} ${element?.getAttribute("data-slot")} ${element?.className}`)
      .concat(
        field?.textContent ?? "",
        control.closest(".on-dark") ? "on dark" : "",
        control.tabIndex < 0 ? "by arrows" : "",
      )
      .join();
    if (kinds.has(kind)) continue;
    kinds.add(kind);

    control.focus({ preventScroll: true });
    // A group hands the focus on to the item it stands on.
    const focused = document.activeElement;
    if (!(focused instanceof HTMLElement) || !control.contains(focused)) continue;
    focused.blur();
    await nextFrame();
    const parts = around(focused);
    const fill = focused.getAttribute("role") === "separator";
    const before = look(parts, fill);
    control.focus({ preventScroll: true });
    // Some draw it a moment later: the boxes of a code follow what is selected.
    for (let i = 0; i < 10 && same(look(parts, fill), before); i++) await nextFrame();
    const unseen = same(look(parts, fill), before);
    const cut = parts.map((part, i) => cutSides(part, before[i] ?? "")).find(Boolean);
    if (document.activeElement === focused && (unseen || cut)) {
      const name = focused.getAttribute("aria-label") ?? focused.textContent ?? "";
      problems.push(
        `${tag(focused)} "${name.trim().slice(0, 40)}"${
          field ? ` in the field "${field.textContent?.slice(0, 30)}"` : ""
        }${unseen ? "" : `: cut off at the ${cut}`}`,
      );
    }
    focused.blur();
  }
  return problems;
}
