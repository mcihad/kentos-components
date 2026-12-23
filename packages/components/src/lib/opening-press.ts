// A menu opens while the button that asked for it is still down, and slides
// into its place past the pointer. A tap of a touchpad lets go in that very
// moment, and the release would choose whatever entry is passing by. So the
// release that ends the press which opened a menu chooses nothing; one that
// comes later, after a drag onto an entry, does.
import { createContext, type RefObject } from "react";

/** A release this soon after the press, in milliseconds, still belongs to it. */
const TAP = 250;

/** When the press came that opened the menu around, as the browser counts. */
export const OpeningPress = createContext<RefObject<number>>({ current: Number.NEGATIVE_INFINITY });

/** Whether a release over a menu only ends the press that opened it. */
export function endsOpeningPress(opened: RefObject<number>, event: { timeStamp: number }): boolean {
  return event.timeStamp - opened.current < TAP;
}
