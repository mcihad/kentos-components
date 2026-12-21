/**
 * Finds frames that spoil each other, which a person sees as a doubled line or a broken corner. Runs in the page, so it
 * uses nothing from outside itself.
 *
 * - Two frames side by side: a part with a frame and round corners of its own whose edge lies on the edge of the frame
 *   around it, such as a table with its own card in a card without padding. The part takes `flush`, or the frame padding.
 * - A covered corner: a part with a background and square corners on the round corner of the frame around it, which does
 *   not cut it. The frame takes `overflow-hidden`, or the part the corners of the frame.
 */
export function findFrameProblems(scope = "main"): string[] {
  const sides = ["Left", "Right", "Top", "Bottom"] as const;
  type Side = (typeof sides)[number];
  const corners = [
    ["Top", "Left"],
    ["Top", "Right"],
    ["Bottom", "Left"],
    ["Bottom", "Right"],
  ] as const;

  const seen = (colour: string) => {
    const alpha = /(?:rgba\(.*,|\/)\s*([\d.]+)(%?)\s*\)$/.exec(colour);
    if (colour === "transparent") return false;
    return !alpha || Number(alpha[1]) / (alpha[2] ? 100 : 1) > 0.02;
  };
  const lined = (style: CSSStyleDeclaration, side: Side) =>
    Number.parseFloat(style[`border${side}Width`]) > 0 &&
    style[`border${side}Style`] !== "none" &&
    seen(style[`border${side}Color`]);
  const radius = (style: CSSStyleDeclaration, [y, x]: readonly ["Top" | "Bottom", "Left" | "Right"]) =>
    Number.parseFloat(style[`border${y}${x}Radius`]);
  const gaps = (inner: DOMRect, outer: DOMRect): Record<Side, number> => ({
    Left: inner.left - outer.left,
    Right: outer.right - inner.right,
    Top: inner.top - outer.top,
    Bottom: outer.bottom - inner.bottom,
  });
  const touches = (gap: number) => gap > -0.5 && gap < 4;
  const name = (element: Element) => {
    const slot = element.closest("[data-slot]");
    const own = slot === element ? `[data-slot=${slot.getAttribute("data-slot")}]` : "";
    const near = !own && slot ? ` in [data-slot=${slot.getAttribute("data-slot")}]` : "";
    const text = (element.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 40);
    return `${element.tagName.toLowerCase()}${own}${near} "${text}"`;
  };

  const problems = new Set<string>();
  const root = document.querySelector(scope);
  for (const element of root?.querySelectorAll<HTMLElement>("*") ?? []) {
    const style = getComputedStyle(element);
    const box = element.getBoundingClientRect();
    // Badges, chips and buttons are too small to be a frame of something.
    if (box.width < 60 || box.height < 30 || style.visibility === "hidden") continue;
    if (style.position === "absolute" || style.position === "fixed") continue;
    const framed =
      lined(style, "Left") && lined(style, "Right") && corners.some((at) => radius(style, at) >= 3);
    const filled = seen(style.backgroundColor);
    if (!framed && !filled) continue;

    for (let around = element.parentElement; around && around !== root; around = around.parentElement) {
      const outer = getComputedStyle(around);
      const frame = around.getBoundingClientRect();
      const gap = gaps(box, frame);
      const round = corners.filter((at) => radius(outer, at) >= 3);
      const isFrame =
        round.length > 0 && (sides.some((side) => lined(outer, side)) || seen(outer.backgroundColor));

      if (framed && isFrame) {
        const touching = sides.filter(
          (side) => touches(gap[side]) && lined(style, side) && lined(outer, side),
        );
        // One side may lie on the frame, as a tab on its panel does; two make a frame in a frame.
        if (touching.length > 1) {
          problems.add(
            `Two frames: ${name(element)} lies on the ${touching.join(", ").toLowerCase()} of ${name(around)}.`,
          );
        }
      }
      if (outer.overflowX !== "visible" || outer.clipPath !== "none") break;
      if (filled && isFrame) {
        for (const at of round) {
          const covers = gap[at[0]] < 2 && gap[at[1]] < 2 && radius(style, at) < radius(outer, at) - 2;
          if (covers && radius(outer, at) < Math.min(frame.width, frame.height) / 2) {
            problems.add(
              `Covered corner: ${name(element)} covers the ${at.join(" ").toLowerCase()} corner of ${name(around)}.`,
            );
          }
        }
      }
      if (isFrame) break;
    }
  }
  return [...problems];
}

/**
 * Finds letters that are cut at the top or the bottom, such as the dots of "Ö" and the tails of "ş", "ç", "ğ" and "y":
 * a box that hides what overflows and is lower than its letters. Runs in the page.
 */
export function findCutLetters(scope = "main"): string[] {
  const problems = new Set<string>();
  const context = document.createElement("canvas").getContext("2d");
  if (!context) return ["This browser has no canvas to measure letters with."];
  for (const element of document.querySelectorAll<HTMLElement>(`${scope} *`)) {
    const texts = [...element.childNodes].filter(
      (node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim(),
    );
    if (texts.length === 0 || !element.checkVisibility({ visibilityProperty: true })) continue;
    // The box that hides what overflows: this one, or the one that its line stands in.
    let box: HTMLElement = element;
    while (getComputedStyle(box).display === "inline" && box.parentElement) box = box.parentElement;
    const style = getComputedStyle(box);
    if (style.overflowY !== "hidden" && style.overflowY !== "clip") continue;
    const edge = box.getBoundingClientRect();
    // A text for screen readers only.
    if (edge.width <= 2 || edge.height <= 2 || style.clipPath !== "none") continue;
    // Measured large, because a canvas rounds to whole pixels. The shorthand `font` is empty for some features of a font.
    const { fontStyle, fontWeight, fontSize, fontFamily } = getComputedStyle(element);
    context.font = `${fontStyle} ${fontWeight} 200px ${fontFamily}`;
    const size = Number.parseFloat(fontSize) / 200;
    for (const node of texts) {
      const letters = context.measureText(node.textContent ?? "");
      const { fontBoundingBoxAscent: up, fontBoundingBoxDescent: down } = letters;
      const range = document.createRange();
      range.selectNodeContents(node);
      for (const line of range.getClientRects()) {
        // Lines beyond the last one that shows are hidden on purpose.
        const middle = line.top + line.height / 2;
        if (line.width === 0 || middle < edge.top || middle > edge.bottom) continue;
        const base = line.top + (line.height * up) / (up + down);
        const cut = Math.max(
          edge.top - (base - letters.actualBoundingBoxAscent * size),
          base + letters.actualBoundingBoxDescent * size - edge.bottom,
        );
        if (cut > 0.6) {
          const text = (node.textContent ?? "").trim().slice(0, 40);
          problems.add(`Cut letters: "${text}" loses ${cut.toFixed(1)}px in ${box.tagName.toLowerCase()}.`);
        }
      }
    }
  }
  return [...problems];
}
