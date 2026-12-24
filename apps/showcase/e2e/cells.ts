/**
 * Finds what does not fit into a cell of a ruled form (`FormLayout variant="ruled"`), whose lines are the frames of its
 * controls. Runs in the page, so it uses nothing from outside itself.
 *
 * - A control fills its cell, or it keeps clear of the lines: a gap of a few pixels looks like a mistake.
 * - What fills a cell has square corners: a round frame on the lines is a frame in a frame.
 * - The label beside a control is level with its first line: its text, its first box to tick, its slider.
 * - A label and what stands after it, such as a chip, stay in their cell, apart from each other.
 */
export function findCellProblems(form: Element): string[] {
  const problems: string[] = [];
  const seen = (colour: string) => {
    const alpha = /(?:rgba\(.*,|\/)\s*([\d.]+)(%?)\s*\)$/.exec(colour);
    return colour !== "transparent" && (!alpha || Number(alpha[1]) / (alpha[2] ? 100 : 1) > 0.02);
  };
  const shown = (element: Element) =>
    element.checkVisibility({ visibilityProperty: true }) && element.getBoundingClientRect().height > 2;
  const firstLine = (element: Element) => {
    const range = document.createRange();
    range.selectNodeContents(element);
    const line = [...range.getClientRects()].find((rect) => rect.width > 1 && rect.height > 4);
    return line ? line.top + line.height / 2 : null;
  };
  const middle = (element: Element) => {
    const box = element.getBoundingClientRect();
    return box.top + box.height / 2;
  };

  for (const field of form.querySelectorAll<HTMLElement>('.form-grid > [data-slot="field"]')) {
    const label = field.querySelector<HTMLElement>('[data-slot="field-label-text"]');
    const cell = field.querySelector<HTMLElement>(':scope > [data-slot="field-control"]');
    if (!cell || !label) continue;
    const name = (label.textContent ?? "").trim();
    const lines = cell.getBoundingClientRect();

    // A label that draws the box it hides, such as a chip, is one too: the tick stands in the chosen one, not the first.
    const first = [
      ...cell.querySelectorAll<HTMLElement>(
        'input:not([type="hidden"]), textarea, [role="slider"], [role="radio"], [role="checkbox"], [role="combobox"], button, img, svg, label:has(> .sr-only)',
      ),
    ].find((element) => shown(element) && element.getBoundingClientRect().width > 8);

    const row = field.hasAttribute("data-check") ? cell : field.querySelector('[data-slot="field-label"]');
    const after = row && !row.classList.contains("sr-only") ? row.lastElementChild : null;
    if (row && after && !after.contains(label) && !after.contains(first ?? null) && shown(after)) {
      const [around, chip, text] = [row, after, label].map((part) => part.getBoundingClientRect());
      const out = Math.max(around.left - text.left, chip.right - around.right, text.right - chip.left);
      if (out > 0.5)
        problems.push(`${name}: what stands after the label is ${Math.round(out)}px out of its place`);
    }

    const control = [...cell.children].find(shown);
    if (control && !field.hasAttribute("data-check")) {
      const box = control.getBoundingClientRect();
      const { borderTopWidth, backgroundColor } = getComputedStyle(control);
      const painted = Number.parseFloat(borderTopWidth) > 0 || seen(backgroundColor);
      const [left, top, right] = [box.left - lines.left, box.top - lines.top, lines.right - box.right];
      // Of a control that draws nothing itself, its first part counts: a list of check boxes brings its own room.
      const room = painted || !first ? top : first.getBoundingClientRect().top - lines.top;
      const fills = left <= 1 && top <= 1 && right <= 1;
      const clear = left >= 5 && room >= 5 && right >= 5;
      if (!fills && !clear) {
        const gaps = [left, room, right].map((gap) => Math.round(gap * 10) / 10).join(", ");
        problems.push(
          `${name}: neither fills its cell nor keeps clear of its lines (left, top, right: ${gaps})`,
        );
      }
    }

    for (const part of cell.querySelectorAll<HTMLElement>("*")) {
      if (!shown(part)) continue;
      const style = getComputedStyle(part);
      const box = part.getBoundingClientRect();
      if (box.width < 40) continue;
      const framed = Number.parseFloat(style.borderLeftWidth) > 0 && seen(style.borderLeftColor);
      if (!framed && !seen(style.backgroundColor)) continue;
      const onLeft = Math.abs(box.left - lines.left) < 2;
      const onRight = Math.abs(lines.right - box.right) < 2;
      const onTop = Math.abs(box.top - lines.top) < 2;
      const round = [
        onLeft && onTop && style.borderTopLeftRadius,
        onRight && onTop && style.borderTopRightRadius,
      ].some((radius) => radius && Number.parseFloat(radius) >= 3);
      if (round)
        problems.push(
          `${name}: ${part.dataset.slot ?? part.tagName.toLowerCase()} has round corners on the lines`,
        );
    }

    // Beside the control, not above it.
    const beside = label.getBoundingClientRect().right <= lines.left + 1;
    if (!beside || field.hasAttribute("data-check")) continue;
    const inner = cell.querySelector<HTMLElement>('[data-slot="field-label-text"]');
    // The caption of the first part of an address stands level with the label, not its value.
    const at = inner
      ? firstLine(inner)
      : first?.matches("textarea")
        ? first.getBoundingClientRect().top +
          Number.parseFloat(getComputedStyle(first).borderTopWidth) +
          Number.parseFloat(getComputedStyle(first).paddingTop) +
          Number.parseFloat(getComputedStyle(first).lineHeight) / 2
        : first
          ? middle(first)
          : null;
    const own = firstLine(label);
    // A box to drop files or to sign in has no first line: its label stands at the top.
    if (cell.querySelector('[data-slot="file-upload"], [data-slot="signature-pad"]')) continue;
    if (at !== null && own !== null && Math.abs(at - own) > 2) {
      problems.push(
        `${name}: its label is ${Math.round(Math.abs(at - own) * 10) / 10}px off the first line of its control`,
      );
    }
  }
  return problems;
}
