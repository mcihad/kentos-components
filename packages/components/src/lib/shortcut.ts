import { useEffect } from "react";

/** True for a target that takes typing: a field or an editable element. */
export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName);
}

/**
 * Calls onKey when `key` is pressed anywhere on the page without a modifier
 * and outside a field, e.g. "/" to jump to a search box. Nothing happens
 * while `key` is undefined.
 */
export function useShortcutFocus(key: string | undefined, onKey: () => void) {
  useEffect(() => {
    if (!key) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key !== key || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
      if (isTypingTarget(e.target)) return;
      e.preventDefault();
      onKey();
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [key, onKey]);
}
