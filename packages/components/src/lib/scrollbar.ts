import { useLayoutEffect } from "react";

/*
 * The room of a scroll bar. Where it stands beside the page and not over it, everything moves sideways when it comes or
 * goes: with another tab, a longer list, an error under a field. What scrolls keeps that room free, also without a bar,
 * and takes it from the space at its edge, so nobody sees it.
 */

/** How wide a scroll bar is, in pixels: 0 where it lies over what it scrolls, as on phones. */
export function scrollbarWidth(): number {
  const box = document.createElement("div");
  box.style.cssText = "position:absolute;top:-100px;width:50px;height:50px;overflow:scroll;visibility:hidden";
  const inside = box.appendChild(document.createElement("div"));
  document.body.append(box);
  // With the fraction that a zoom or the scale of the screen gives it, which `clientWidth` leaves out.
  const width = box.getBoundingClientRect().width - inside.getBoundingClientRect().width;
  box.remove();
  return width;
}

let users = 0;
let zoom = 0;

function measure() {
  // Its width in the pixels of the page changes with the zoom alone, and measuring lays out the page.
  if (zoom === window.devicePixelRatio) return;
  zoom = window.devicePixelRatio;
  document.documentElement.style.setProperty("--scrollbar-w", `${scrollbarWidth()}px`);
}

/** Tells the styles how wide a scroll bar is, as `--scrollbar-w`, also after the user zoomed. Measured once for all. */
export function useScrollbarWidth(): void {
  useLayoutEffect(() => {
    users += 1;
    if (users === 1) {
      measure();
      window.addEventListener("resize", measure);
    }
    return () => {
      users -= 1;
      if (users === 0) window.removeEventListener("resize", measure);
    };
  }, []);
}
