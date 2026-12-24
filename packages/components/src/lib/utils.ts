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

/** The ids of an `aria-describedby` or `aria-labelledby` of several parts; those that are not there are left out. */
export function idRefs(
  ...ids: (string | number | bigint | boolean | null | undefined)[]
): string | undefined {
  return ids.filter((id) => typeof id === "string" && id !== "").join(" ") || undefined;
}
