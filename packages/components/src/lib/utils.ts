import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

/** Merges class names with Tailwind-aware conflict resolution. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Whether an `aria-*` state that a component was given is on: `true`, or the word "true". */
export function ariaOn(state: unknown): boolean {
  return state === true || state === "true";
}

/**
 * Switches an element off that knows no `disabled`, such as a link: it would look ready, and still lead away. Spread it
 * after its other props.
 */
export const switchedOff = {
  "aria-disabled": true,
  tabIndex: -1,
  // On its way down: neither the element nor what closes with it hears of the click.
  onClickCapture: (event: { preventDefault: () => void; stopPropagation: () => void }) => {
    event.preventDefault();
    event.stopPropagation();
  },
};

/** The ids of an `aria-describedby` or `aria-labelledby` of several parts; those that are not there are left out. */
export function idRefs(
  ...ids: (string | number | bigint | boolean | null | undefined)[]
): string | undefined {
  return ids.filter((id) => typeof id === "string" && id !== "").join(" ") || undefined;
}
