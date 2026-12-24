/**
 * The nearest box around `element` that scrolls it up and down, or the page. None in a box that is fixed on the screen,
 * such as a window: the page behind it may be scrolled, but does not move it.
 */
function scrollerOf(element: HTMLElement): HTMLElement | null {
  for (let box = element.parentElement; box && box !== document.body; box = box.parentElement) {
    const { overflowY, position } = getComputedStyle(box);
    if (box.scrollHeight > box.clientHeight && /auto|scroll/.test(overflowY)) return box;
    if (position === "fixed") return null;
  }
  return document.documentElement;
}

/**
 * Call it before the content of `element` changes to a shorter one, such as another tab. Somebody who has scrolled down
 * would otherwise be thrown up by what the page loses, and everything would jump. The element keeps the height that ends
 * at the lower edge of what shows now, so the scroll position holds; at the top of the page it needs none.
 */
export function holdPlace(element: HTMLElement | null): void {
  if (!element) return;
  const scroller = scrollerOf(element);
  const page = scroller === document.documentElement;
  const bottom = page || !scroller ? window.innerHeight : scroller.getBoundingClientRect().bottom;
  const height = Math.ceil(bottom - element.getBoundingClientRect().top);
  element.style.minHeight = scroller && scroller.scrollTop > 0 && height > 0 ? `${height}px` : "";
}
