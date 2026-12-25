/**
 * Finds what a person cannot see or reach because its box has no room for it. Runs in the page, so it uses nothing from
 * outside itself.
 *
 * - Text, a control or a framed box that an element around it cuts off at the side, with no way to scroll there. Text
 *   that ends in "…" or fades out on purpose is no problem.
 * - A label wider than its button.
 * - A box that is made to scroll down and also moves sideways, because something in it is too wide, and a row that is
 *   made to scroll sideways and also moves up and down.
 * - A page that scrolls sideways.
 */
export function findCutContent(scope = "main"): string[] {
  const slack = 2;
  const clips = (style: CSSStyleDeclaration) => /hidden|clip/.test(style.overflowX);
  const scrolls = (element: Element) =>
    /auto|scroll/.test(getComputedStyle(element).overflowX) && element.scrollWidth > element.clientWidth + 1;
  const name = (element: Element) => {
    const slot = element.closest("[data-slot]");
    return `${element.tagName.toLowerCase()}${slot ? `[data-slot=${slot.getAttribute("data-slot")}]` : ""}`;
  };
  const words = (text: string | null | undefined) =>
    `"${(text ?? "").trim().replace(/\s+/g, " ").slice(0, 40)}"`;
  const shown = (element: Element) => {
    const style = getComputedStyle(element);
    return (
      style.visibility !== "hidden" &&
      style.display !== "none" &&
      style.opacity !== "0" &&
      !element.closest("svg, script, style, [aria-hidden=true], [hidden]")
    );
  };
  // A part of a line of text: it has no box of its own that could cut anything, and its `clientWidth` is 0.
  const inline = (style: CSSStyleDeclaration) => style.display === "inline" || style.display === "contents";
  // Read aloud only, or made to end where it does.
  const meant = (style: CSSStyleDeclaration, element: Element) =>
    (element.clientWidth <= 1 && !inline(style)) ||
    style.clipPath !== "none" ||
    style.maskImage !== "none" ||
    style.webkitLineClamp !== "none" ||
    (style.textOverflow === "ellipsis" && clips(style));

  const problems = new Set<string>();
  const root = document.querySelector(scope);
  if (!root) return [`There is no ${scope}`];

  const check = (box: DOMRect, from: Element, what: string) => {
    if (box.width < 2 || box.height < 2) return;
    for (let around: Element | null = from; around && around !== document.documentElement; ) {
      const style = getComputedStyle(around);
      if (scrolls(around) || meant(style, around)) return;
      if (clips(style) && !inline(style)) {
        const limit = around.getBoundingClientRect();
        const right = limit.right - Number.parseFloat(style.borderRightWidth);
        const left = limit.left + Number.parseFloat(style.borderLeftWidth);
        const over = Math.max(box.right - right, left - box.left);
        if (over > slack) {
          problems.add(`${name(around)} cuts ${Math.round(over)}px of ${what}`);
          return;
        }
      }
      around = around.parentElement;
    }
  };

  const texts = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (texts.nextNode()) {
    const text = texts.currentNode;
    const element = text.parentElement;
    if (!text.textContent?.trim() || !element || !shown(element)) continue;
    const range = document.createRange();
    range.selectNodeContents(text);
    for (const box of range.getClientRects())
      check(box, element, `${name(element)} ${words(text.textContent)}`);

    // A label that stands out of its button, though nothing cuts it.
    const button = element.closest("button, a[data-slot=button]");
    if (!button) continue;
    let free = true;
    for (let up: Element | null = element; up && free; up = up === button ? null : up.parentElement) {
      const style = getComputedStyle(up);
      free = style.overflowX === "visible" && !meant(style, up);
    }
    const label = range.getBoundingClientRect();
    const frame = button.getBoundingClientRect();
    const over = Math.max(label.right - frame.right, frame.left - label.left);
    if (free && over > slack)
      problems.add(`${name(button)} is ${Math.round(over)}px narrower than ${words(text.textContent)}`);
  }

  for (const element of root.querySelectorAll("*")) {
    const control = element.matches("button, input, select, textarea, a, [role=checkbox], [role=switch]");
    const { borderLeftWidth, borderRightWidth } = getComputedStyle(element);
    const framed = Number.parseFloat(borderLeftWidth) >= 1 && Number.parseFloat(borderRightWidth) >= 1;
    if ((!control && !framed) || !shown(element)) continue;
    const label = element.getAttribute("aria-label") ?? element.textContent;
    check(
      element.getBoundingClientRect(),
      element.parentElement ?? element,
      `${name(element)} ${words(label)}`,
    );
  }

  // `overflow: auto` in one direction lets a box scroll in the other too; one that is made for both says so.
  const madeFor = (element: Element, axis: "x" | "y") =>
    new RegExp(`overflow-(${axis}-)?(auto|scroll)\\b`).test(element.getAttribute("class") ?? "");
  for (const element of [root, ...root.querySelectorAll("*")]) {
    if (element.clientWidth < 40) continue;
    if (scrolls(element) && !madeFor(element, "x"))
      problems.add(`${name(element)} moves ${element.scrollWidth - element.clientWidth}px sideways`);
    const down = element.scrollHeight - element.clientHeight;
    if (down > 0 && madeFor(element, "x") && !madeFor(element, "y"))
      if (/auto|scroll/.test(getComputedStyle(element).overflowY))
        problems.add(`${name(element)} moves ${down}px up and down`);
  }

  const page = document.documentElement;
  if (page.scrollWidth > page.clientWidth)
    problems.add(`The page scrolls ${page.scrollWidth - page.clientWidth}px sideways`);
  return [...problems];
}

/**
 * Finds text that something else is drawn over, such as a title under the circle of the next step. Only what stands in
 * the viewport is looked at. Text that scrolls out from under a button floating over its box is no problem.
 */
export function findCoveredText(scope = "main"): string[] {
  const opaque = (colour: string) => {
    if (colour === "transparent") return false;
    const alpha = /(?:rgba\(.*,|\/)\s*([\d.]+)(%?)\s*\)$/.exec(colour);
    return !alpha || Number(alpha[1]) / (alpha[2] ? 100 : 1) > 0.3;
  };
  const contains = (box: DOMRect, x: number, y: number) =>
    x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
  const boxesOf = (text: Node) => {
    const range = document.createRange();
    range.selectNodeContents(text);
    return [...range.getClientRects()];
  };
  // Whether the element itself puts something on this point: its surface or its text, not a hit area around it.
  const draws = (element: Element, x: number, y: number) => {
    if (![...element.getClientRects()].some((box) => contains(box, x, y))) return false;
    const style = getComputedStyle(element);
    if (style.opacity === "0") return false;
    if (opaque(style.backgroundColor) || style.backgroundImage !== "none") return true;
    if (element.matches("img, canvas, video, input, textarea")) return true;
    return [...element.childNodes].some(
      (node) =>
        node.nodeType === Node.TEXT_NODE &&
        !!node.textContent?.trim() &&
        boxesOf(node).some((box) => contains(box, x, y)),
    );
  };
  const stays = (element: Element) => {
    for (let up: Element | null = element; up; up = up.parentElement)
      if (/sticky|fixed/.test(getComputedStyle(up).position)) return true;
    return false;
  };
  const name = (element: Element) => {
    const slot = element.closest("[data-slot]");
    return `${element.tagName.toLowerCase()}${slot ? `[data-slot=${slot.getAttribute("data-slot")}]` : ""}`;
  };
  const words = (element: { textContent: string | null }) =>
    `"${(element.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 40)}"`;

  const problems = new Set<string>();
  const root = document.querySelector(scope);
  if (!root) return [`There is no ${scope}`];
  const texts = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (texts.nextNode()) {
    const text = texts.currentNode;
    const element = text.parentElement;
    if (!text.textContent?.trim() || !element) continue;
    if (element.closest("svg, script, style, [aria-hidden=true], [hidden], .sr-only")) continue;
    const style = getComputedStyle(element);
    // A press goes through a caption on a picture, so the picture would be found first.
    if (style.visibility === "hidden" || style.opacity === "0" || style.pointerEvents === "none") continue;

    for (const box of boxesOf(text)) {
      // The part of the text that the boxes around it show.
      let { left, right, top, bottom } = box;
      const scrollers: Element[] = [];
      for (let up: Element | null = element; up && up !== document.documentElement; up = up.parentElement) {
        const { overflowX, overflowY } = getComputedStyle(up);
        if (overflowX === "visible" && overflowY === "visible") continue;
        const window = up.getBoundingClientRect();
        left = Math.max(left, window.left);
        right = Math.min(right, window.right);
        top = Math.max(top, window.top);
        bottom = Math.min(bottom, window.bottom);
        if (up.scrollHeight > up.clientHeight + 1 || up.scrollWidth > up.clientWidth + 1) scrollers.push(up);
      }
      if (right - left < 3 || bottom - top < 6) continue;
      for (const y of [0.3, 0.7].map((part) => top + (bottom - top) * part)) {
        for (const x of [left + 2, (left + right) / 2, right - 2]) {
          for (const over of document.elementsFromPoint(x, y)) {
            if (over === element || element.contains(over) || over.contains(element)) break;
            if (!draws(over, x, y)) continue;
            // A heading that stays in place while the rest scrolls, or a button over a box that scrolls.
            if (!stays(over) && !scrollers.some((scroller) => !scroller.contains(over)))
              problems.add(`${name(over)} ${words(over)} covers ${words(text)} of ${name(element)}`);
            break;
          }
        }
      }
    }
  }
  return [...problems];
}

/**
 * Finds what stands in a box that scrolls or cuts off, but does not belong to it. An absolutely positioned part, such as
 * a hidden text (`sr-only`), belongs to the nearest positioned box around it. If the box that scrolls is not positioned,
 * the part does not scroll with the rest, and far down or to the right it stretches the page. A box that only cuts off
 * is a problem once such a part stands below it or to the right of it: what stands on the other sides stretches nothing.
 */
export function findLooseContent(scope = "main"): string[] {
  const slack = 2;
  /** Whether a box holds what is absolutely positioned in it. */
  const holds = (s: CSSStyleDeclaration) =>
    s.position !== "static" ||
    [s.transform, s.translate, s.scale, s.rotate, s.perspective, s.filter, s.backdropFilter].some(
      (value) => value !== "none",
    ) ||
    /layout|paint|strict|content/.test(s.contain) ||
    /transform|translate|scale|rotate|perspective|filter/.test(s.willChange) ||
    s.contentVisibility === "auto";
  const name = (element: Element) => {
    const slot = element.closest("[data-slot]");
    return `${element.tagName.toLowerCase()}${slot ? `[data-slot=${slot.getAttribute("data-slot")}]` : ""}`;
  };

  const problems = new Set<string>();
  const root = document.querySelector(scope);
  if (!root) return [`There is no ${scope}`];

  const look = (element: Element, part?: "::before" | "::after") => {
    const text = (element.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 40);
    const what = `${part ? `${part} of ` : ""}${name(element)} "${text}"`;
    const box = element.getBoundingClientRect();
    for (let around = part ? element : element.parentElement; around; around = around.parentElement) {
      const style = getComputedStyle(around);
      if (around === document.body || holds(style)) return;
      if (style.display === "inline" || style.display === "contents") continue;
      if (/auto|scroll/.test(`${style.overflowX} ${style.overflowY}`)) {
        problems.add(`${name(around)} scrolls without ${what}`);
      } else if (!part && box.width) {
        const edge = around.getBoundingClientRect();
        const over = Math.max(
          style.overflowX === "visible" ? 0 : box.right - edge.right,
          style.overflowY === "visible" ? 0 : box.bottom - edge.bottom,
        );
        if (over > slack)
          problems.add(`${name(around)} does not cut off ${what}, ${Math.round(over)}px beyond it`);
      }
    }
  };
  for (const element of root.querySelectorAll("*")) {
    if (!element.getClientRects().length) continue;
    if (getComputedStyle(element).position === "absolute") look(element);
    for (const part of ["::before", "::after"] as const) {
      const { content, position } = getComputedStyle(element, part);
      if (content !== "none" && position === "absolute") look(element, part);
    }
  }
  return [...problems];
}

/**
 * Finds words that a place too narrow for them breaks in the middle, such as "e-Bele|diye" in a column of 25px. What
 * is long and has no space, such as an address, has to break somewhere.
 */
export function findBrokenWords(scope = "main"): string[] {
  const problems = new Set<string>();
  const root = document.querySelector(scope);
  if (!root) return [`There is no ${scope}`];
  const texts = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (texts.nextNode()) {
    const text = texts.currentNode;
    const element = text.parentElement;
    if (!element || element.closest("svg, script, style, pre, code, [aria-hidden=true], [hidden], .sr-only"))
      continue;
    const style = getComputedStyle(element);
    if (style.visibility === "hidden" || style.wordBreak === "break-all") continue;
    for (const { 0: whole, index } of (text.textContent ?? "").matchAll(/\S+/g)) {
      if (whole.length > 20) continue;
      // A line may end after a hyphen or a slash.
      for (const { 0: word, index: at } of whole.matchAll(/[\p{L}\p{N}]{4,}/gu)) {
        const range = document.createRange();
        range.setStart(text, index + at);
        range.setEnd(text, index + at + word.length);
        const lines = new Set(
          [...range.getClientRects()].filter((box) => box.width > 0.5).map((box) => box.top),
        );
        if (lines.size < 2) continue;
        const slot = element.closest("[data-slot]")?.getAttribute("data-slot");
        const width = Math.round(element.getBoundingClientRect().width);
        problems.add(`"${word}" stands on ${lines.size} lines in ${width}px (${slot ?? element.tagName})`);
      }
    }
  }
  return [...problems];
}
