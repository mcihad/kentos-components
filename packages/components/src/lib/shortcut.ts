import { type RefObject, useEffect, useRef } from "react";

/*
 * Shortcuts are written "key" or "modifier+…+key": "/", "enter", "escape",
 * "mod+k", "shift+mod+c", "alt+n". `mod` is ⌘ or Ctrl.
 */

type Combo = { key: string; mod: boolean; alt: boolean; shift: boolean };

type KeyInput = Pick<KeyboardEvent, "key" | "code" | "ctrlKey" | "metaKey" | "altKey" | "shiftKey">;

const keyAliases: Record<string, string> = {
  esc: "escape",
  return: "enter",
  space: " ",
  del: "delete",
  up: "arrowup",
  down: "arrowdown",
  left: "arrowleft",
  right: "arrowright",
};

const keyCaps: Record<string, string> = {
  " ": "Boşluk",
  enter: "↵",
  escape: "Esc",
  delete: "Del",
  backspace: "⌫",
  arrowup: "↑",
  arrowdown: "↓",
  arrowleft: "←",
  arrowright: "→",
};

// KeyboardEvent.key spellings that capitalising the first letter would get wrong.
const ariaKeys: Record<string, string> = {
  " ": "Space",
  "+": "Plus",
  arrowup: "ArrowUp",
  arrowdown: "ArrowDown",
  arrowleft: "ArrowLeft",
  arrowright: "ArrowRight",
  pageup: "PageUp",
  pagedown: "PageDown",
};

// Turkish keyboards send "İ" for Shift+i; toLowerCase would add a combining dot.
const lowerKey = (key: string) => (key === "İ" ? "i" : key.toLowerCase());

const capitalise = (key: string) => key.charAt(0).toUpperCase() + key.slice(1);

function parseShortcut(shortcut: string): Combo {
  // A trailing "+" is the plus key itself: "+", "mod++".
  const plus = shortcut === "+" || shortcut.endsWith("++");
  const words = (plus ? shortcut.slice(0, -1) : shortcut)
    .split("+")
    .map((word) => lowerKey(word.trim()))
    .filter(Boolean);
  const key = plus ? "+" : (words.pop() ?? "");
  return {
    key: keyAliases[key] ?? key,
    mod: words.some((word) => ["mod", "ctrl", "meta", "cmd"].includes(word)),
    alt: words.includes("alt"),
    shift: words.includes("shift"),
  };
}

/**
 * True when a key event is this shortcut. Symbol keys ignore Shift, which
 * some layouts need to type them (Shift+7 is "/" on Turkish keyboards).
 */
export function matchesShortcut(event: KeyInput, shortcut: string): boolean {
  const { key, mod, alt, shift } = parseShortcut(shortcut);
  if (!key || (event.ctrlKey || event.metaKey) !== mod || event.altKey !== alt) return false;
  const symbol = key.length === 1 && !/[\p{L}\p{N} ]/u.test(key);
  if (!symbol && event.shiftKey !== shift) return false;
  if (lowerKey(event.key) === key) return true;
  // Alt (and Shift on digits) change what a key types: compare the physical key.
  if (alt && /^[a-z]$/.test(key)) return event.code === `Key${key.toUpperCase()}`;
  return (alt || shift) && /^\d$/.test(key) && event.code === `Digit${key}`;
}

/** True for a shortcut that types a character ("/", "k"), so it cannot work inside a field. */
export function typesText(shortcut: string): boolean {
  const { key, mod, alt } = parseShortcut(shortcut);
  return key.length === 1 && !mod && !alt;
}

/** True on an Apple keyboard, whose keys carry ⌘, ⌥ and ⇧ where others say Ctrl, Alt and Shift. */
export function hasAppleKeys(): boolean {
  return (
    typeof navigator !== "undefined" &&
    /mac|iphone|ipad|ipod/i.test(navigator.platform || navigator.userAgent)
  );
}

/**
 * A shortcut as the keys of this computer name it: "mod+k" → "Ctrl+K", and "⌘K"
 * on an Apple keyboard; "escape" → "Esc".
 */
export function formatShortcut(shortcut: string, apple = hasAppleKeys()): string {
  const { key, mod, alt, shift } = parseShortcut(shortcut);
  // Turkish casing: the "i" key is capped "İ", the "ı" key "I".
  const cap = keyCaps[key] ?? (key.length === 1 ? key.toLocaleUpperCase("tr-TR") : capitalise(key));
  return apple
    ? `${alt ? "⌥" : ""}${shift ? "⇧" : ""}${mod ? "⌘" : ""}${cap}`
    : [mod ? "Ctrl" : "", alt ? "Alt" : "", shift ? "Shift" : "", cap].filter(Boolean).join("+");
}

/** The `aria-keyshortcuts` value of a shortcut: "mod+k" → "Control+K Meta+K". */
export function ariaShortcut(shortcut: string): string {
  const { key, mod, alt, shift } = parseShortcut(shortcut);
  const name = ariaKeys[key] ?? (key.length === 1 ? key.toUpperCase() : capitalise(key));
  const rest = [alt ? "Alt" : "", shift ? "Shift" : "", name].filter(Boolean).join("+");
  return mod ? `Control+${rest} Meta+${rest}` : rest;
}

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

/** One page-wide shortcut and what it does. */
export type ShortcutBinding = {
  shortcut: string;
  run: () => void;
};

/**
 * Page-wide shortcuts while mounted. Combinations with mod or alt fire
 * anywhere, except where Alt is typing a character into a field; other keys
 * not while typing, and Enter or Space not on a button or link. With `owner`,
 * nothing fires while that element is not shown or sits behind a modal. A
 * held key runs once.
 */
export function useShortcuts(bindings: readonly ShortcutBinding[], owner?: RefObject<Element | null>) {
  const latest = useRef(bindings);
  useEffect(() => {
    latest.current = bindings;
  });
  const active = bindings.length > 0;
  useEffect(() => {
    if (!active) return;
    const handler = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.isComposing) return;
      const binding = latest.current.find((b) => matchesShortcut(e, b.shortcut));
      if (!binding) return;
      const { key, mod, alt } = parseShortcut(binding.shortcut);
      if (!mod && !alt) {
        if (isTypingTarget(e.target)) return;
        const activates = e.target instanceof Element && e.target.closest("a[href], button, summary");
        if (activates && (key === "enter" || key === " ")) return;
      }
      // Option on macOS and AltGr type characters ("ç", "@"): leave them to the field.
      const composes = alt && (e.key === "Dead" || (e.key.length === 1 && lowerKey(e.key) !== key));
      if (composes && isTypingTarget(e.target)) return;
      const element = owner?.current;
      if (element && (element.closest('[aria-hidden="true"], [inert]') || !element.getClientRects().length)) {
        return;
      }
      // A held key stays taken (the browser must not act on it) but runs once.
      e.preventDefault();
      if (!e.repeat) binding.run();
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [active, owner]);
}
